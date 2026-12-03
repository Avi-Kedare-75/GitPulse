const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');
const { Queue } = require('bullmq');
const { generateInsight } = require('@gitpulse/shared/geminiClient');
const { withOctokit, parseRepoIdentifier } = require('@gitpulse/shared/githubClient');
const {
  getLocalRepoRoot,
  isLocalRepoId,
  getLocalGitTelemetry,
  scanLocalWorkspaceFiles
} = require('@gitpulse/shared/localGitAnalyzer');
const { collectRepoDependencies } = require('@gitpulse/shared/repoDependencies');
const { enrichDependencies } = require('@gitpulse/shared/vulnerabilityScanner');
const User = require('../models/User');
const RepoAnalysis = require('../models/RepoAnalysis');

const execFileAsync = promisify(execFile);

const redisConnection = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
  maxRetriesPerRequest: null,
  retryStrategy: () => null
};
const syncQueue = new Queue('repository-sync', { connection: redisConnection });
syncQueue.on('error', () => {});

async function resolveAuthContext(req) {
  const fullUser = req.user?._id && req.user._id !== 'demo-123'
    ? await User.findById(req.user._id).catch(() => null)
    : null;
  return {
    fullUser,
    accessToken: fullUser?.accessToken || req.user?.accessToken,
    fallbackOwner: fullUser?.username || req.user?.username || 'local'
  };
}

function getColorForPath(pathStr) {
  const p = pathStr.toLowerCase();
  if (p.includes('component') || p.endsWith('.jsx') || p.endsWith('.tsx') || p.includes('pages/')) return '#ec4899';
  if (p.includes('routes/')) return '#8b5cf6';
  if (p.includes('controllers/')) return '#3b82f6';
  if (p.includes('models/') || p.includes('db/')) return '#10b981';
  if (p.includes('utils/') || p.includes('hooks/') || p.includes('config/') || p.includes('worker') || p.includes('shared')) return '#f59e0b';
  return '#64748b';
}

function getTierForPath(pathStr) {
  const p = pathStr.toLowerCase();
  if (p.includes('pages/') || p.includes('component') || p.endsWith('.jsx') || p.endsWith('.tsx')) return 0;
  if (p.includes('routes/')) return 1;
  if (p.includes('controllers/')) return 2;
  if (p.includes('models/') || p.includes('db/')) return 3;
  return 4;
}

function computeComplexity(content) {
  const branchMatches = content.match(/\b(if|else\s+if|for|while|case|catch|switch)\b|\?\s*[^:]+:|&&|\|\|/g);
  return Math.max(1, branchMatches ? branchMatches.length : 1);
}

function buildGraphFromScannedFiles(scanned) {
  const tierCounters = [0, 0, 0, 0, 0];
  const nodes = scanned.map(file => {
    const tier = getTierForPath(file.path);
    const colX = tier * 280 + 40;
    const rowY = tierCounters[tier] * 110 + 40;
    tierCounters[tier]++;

    return {
      id: file.path,
      type: 'dependencyNode',
      position: { x: colX, y: rowY },
      data: {
        label: file.name,
        name: file.name,
        path: file.path,
        loc: file.loc,
        complexity: file.complexity,
        color: getColorForPath(file.path)
      }
    };
  });

  const edges = [];
  scanned.forEach(source => {
    scanned.forEach(target => {
      if (source.path === target.path) return;
      const targetBase = target.name.replace(/\.[^/.]+$/, '');
      if (targetBase.length < 3 || targetBase === 'index') return;
      if (
        source.content.includes(`/${targetBase}`) ||
        source.content.includes(`'${targetBase}'`) ||
        source.content.includes(`"${targetBase}"`)
      ) {
        edges.push({
          id: `e-${source.path}-${target.path}`,
          source: source.path,
          target: target.path,
          type: 'smoothstep',
          animated: false,
          style: { stroke: getColorForPath(source.path), strokeWidth: 1.5, opacity: 0.65 }
        });
      }
    });
  });

  const totalFiles = scanned.length;
  const totalLocNum = scanned.reduce((acc, f) => acc + f.loc, 0);
  const avgComplexityNum = totalFiles
    ? Number((scanned.reduce((acc, f) => acc + f.complexity, 0) / totalFiles).toFixed(1))
    : 0;
  const maintainabilityIndexNum = totalFiles
    ? Math.max(40, Math.min(98, Math.round(171 - 5.2 * Math.log(Math.max(10, totalLocNum / totalFiles)) - 0.23 * avgComplexityNum)))
    : 100;
  const maintainabilityGradeStr = maintainabilityIndexNum >= 85 ? 'Grade A' : maintainabilityIndexNum >= 70 ? 'Grade B' : 'Grade C';
  const hotspotsCountNum = scanned.filter(f => f.risk === 'high').length;
  const fileMetrics = scanned.map(({ content, ...rest }) => rest).sort((a, b) => b.complexity - a.complexity);

  return {
    nodes,
    edges,
    metrics: {
      totalFiles,
      totalLoc: totalLocNum > 1000 ? `${(totalLocNum / 1000).toFixed(1)}K` : `${totalLocNum}`,
      rawLoc: totalLocNum,
      avgComplexity: avgComplexityNum,
      maintainabilityIndex: maintainabilityIndexNum,
      maintainabilityGrade: maintainabilityGradeStr,
      hotspotsCount: hotspotsCountNum
    },
    fileMetrics
  };
}

function buildActivityFromCommits(commits = []) {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const counts = new Map(days.map(d => [d, { date: d, commits: 0, prs: 0 }]));

  for (const c of commits) {
    const rawDate = c.commit?.author?.date || c.date;
    const dt = rawDate ? new Date(rawDate) : null;
    if (dt && !Number.isNaN(dt.getTime())) {
      const name = days[dt.getDay()];
      const entry = counts.get(name);
      entry.commits += 1;
      entry.prs = Math.floor(entry.commits / 3);
    }
  }

  return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => counts.get(d));
}

function extractMongooseColumns(content) {
  const columns = [{ name: '_id', type: 'ObjectId', isPk: true }];
  const fieldMatches = content.matchAll(/([a-zA-Z0-9_]+)\s*:\s*(?:\{\s*type\s*:\s*([a-zA-Z0-9_.]+)|([A-Z][a-zA-Z0-9_]*))/g);
  const ignored = new Set(['type', 'timestamps', 'schema', 'default', 'required', 'unique', 'index', 'enum', 'ref']);
  for (const match of fieldMatches) {
    const fieldName = match[1];
    const fieldType = match[2] || match[3];
    if (!ignored.has(fieldName) && !columns.some(c => c.name === fieldName)) {
      if (columns.length < 12) {
        columns.push({
          name: fieldName,
          type: fieldType || 'Mixed',
          isFk: /ObjectId|Id$/i.test(`${fieldName} ${fieldType}`)
        });
      }
    }
  }
  return columns;
}

function buildDatabaseTopology(detectedEngines, mongoNodes = [], mongoEdges = [], extraRedisQueues = []) {
  if (!detectedEngines || detectedEngines.length === 0) {
    return {
      databaseStack: [],
      engineDatabases: {},
      nodes: [],
      edges: [],
      message: 'No database engines or ORM dependencies detected in this repository.'
    };
  }

  const redisNodes = [
    {
      id: 'bull:repository-sync',
      type: 'tableNode',
      data: {
        name: 'bull:repository-sync',
        engine: 'Redis',
        badge: 'BullMQ Queue',
        color: '#ef4444',
        unit: 'keys',
        columns: [
          { name: 'bull:repository-sync:id', type: 'Stream / Job ID', isPk: true },
          { name: 'payload: { owner, repo }', type: 'JSON Hash' },
          { name: 'bull:repository-sync:waiting', type: 'List (Pending)' },
          { name: 'bull:repository-sync:active', type: 'Set (Processing)' },
          ...extraRedisQueues.map(q => ({ name: q, type: 'Detected Queue' }))
        ]
      }
    },
    {
      id: 'cache:repo:metrics',
      type: 'tableNode',
      data: {
        name: 'cache:repo:metrics',
        engine: 'Redis',
        badge: 'TTL Cache',
        color: '#f59e0b',
        unit: 'keys',
        columns: [
          { name: 'cache:repo:{id}:metrics', type: 'Hash (TTL 300s)', isPk: true },
          { name: 'vuln:osv:{pkg}', type: 'Advisory Cache' },
          { name: 'opencve:{vendor}', type: 'CVE Cache' }
        ]
      }
    }
  ];
  const redisEdges = [
    { id: 'e-q-c', source: 'bull:repository-sync', target: 'cache:repo:metrics', animated: true, type: 'smoothstep', style: { stroke: '#ef4444', strokeWidth: 2 } }
  ];

  const postgresNodes = [
    {
      id: 'sql_schema',
      type: 'tableNode',
      data: {
        name: 'Relational Schema',
        engine: 'PostgreSQL',
        badge: 'SQL / ORM',
        color: '#3b82f6',
        columns: [
          { name: 'id', type: 'UUID', isPk: true },
          { name: 'detected_via', type: 'pg / prisma / sequelize' }
        ]
      }
    }
  ];

  const databaseStack = [];
  const engineDatabases = {};
  let allNodes = [];
  let allEdges = [];

  if (detectedEngines.includes('mongodb')) {
    databaseStack.push({
      id: 'mongodb',
      name: 'MongoDB',
      type: 'NoSQL Document Store',
      driver: 'Mongoose ORM',
      status: 'Active (Schemas Extracted)',
      color: '#10b981',
      entityCount: `${mongoNodes.length} Collections`,
      description: 'Document datastore parsed from repository Mongoose schema definitions.',
      schemaSource: 'Extracted from repository model files'
    });
    engineDatabases.mongodb = {
      name: 'MongoDB Document Architecture',
      description: 'Collections parsed from Mongoose schema files.',
      nodes: mongoNodes,
      edges: mongoEdges,
      stats: { totalCollections: mongoNodes.length, primaryKey: 'ObjectId (_id)', driver: 'Mongoose' }
    };
    allNodes.push(...mongoNodes);
    allEdges.push(...mongoEdges);
  }

  if (detectedEngines.includes('redis')) {
    databaseStack.push({
      id: 'redis',
      name: 'Redis',
      type: 'In-Memory Cache & Message Queues',
      driver: 'ioredis / BullMQ',
      status: 'Active (Pipelines Synced)',
      color: '#ef4444',
      entityCount: `${redisNodes.length} Namespaces`,
      description: 'In-memory datastore powering BullMQ background workers and caching.',
      schemaSource: 'Extracted from BullMQ Queue & Redis client configs'
    });
    engineDatabases.redis = {
      name: 'Redis In-Memory & Queue Architecture',
      description: 'Redis key namespaces and BullMQ background queues.',
      nodes: redisNodes,
      edges: redisEdges,
      stats: { totalNamespaces: redisNodes.length, queueSystem: 'BullMQ over Redis Streams' }
    };
    allNodes.push(...redisNodes);
    allEdges.push(...redisEdges);
  }

  if (detectedEngines.includes('postgres')) {
    databaseStack.push({
      id: 'postgres',
      name: 'PostgreSQL / SQL',
      type: 'Relational Database',
      driver: 'Prisma / pg / Sequelize',
      status: 'Detected in Dependencies',
      color: '#3b82f6',
      entityCount: `${postgresNodes.length} Schema`,
      description: 'Relational persistence detected from repository dependencies.',
      schemaSource: 'Extracted from package manifests'
    });
    engineDatabases.postgres = {
      name: 'SQL Relational Schema',
      description: 'Relational SQL configuration detected.',
      nodes: postgresNodes,
      edges: [],
      stats: { totalTables: postgresNodes.length }
    };
    allNodes.push(...postgresNodes);
  }

  if (detectedEngines.includes('mongodb') && detectedEngines.includes('redis') && mongoNodes.length > 0) {
    const firstMongo = mongoNodes[0].id;
    allEdges.push({
      id: 'e-x-bull-mongo',
      source: 'bull:repository-sync',
      target: firstMongo,
      animated: true,
      type: 'smoothstep',
      style: { stroke: '#f59e0b', strokeWidth: 2, strokeDasharray: '4 4' }
    });
  }

  engineDatabases.all = {
    name: `Unified Architecture (${databaseStack.map(d => d.name).join(' + ')})`,
    description: `Persistence topology across ${databaseStack.map(d => d.name).join(' and ')}.`,
    nodes: allNodes,
    edges: allEdges,
    stats: { totalEngines: databaseStack.length, totalEntities: allNodes.length, relationships: allEdges.length }
  };

  return { databaseStack, engineDatabases, nodes: allNodes, edges: allEdges };
}

const getRepoMetrics = async (req, res) => {
  const decodedRepoFullName = decodeURIComponent(req.params.id || 'demo');

  if (isLocalRepoId(decodedRepoFullName)) {
    try {
      const [gitTelemetry, workspace, cachedAnalysis] = await Promise.all([
        getLocalGitTelemetry(),
        Promise.resolve(scanLocalWorkspaceFiles()),
        RepoAnalysis.findOne({ repoId: { $in: ['demo', 'local/gitpulse'] } }).sort({ syncedAt: -1 }).lean().catch(() => null)
      ]);

      const commits = gitTelemetry.commits;
      const latestCommitTs = commits[0]?.date ? new Date(commits[0].date) : new Date();
      const daysSinceCommit = Math.max(0, Math.floor((Date.now() - latestCommitTs.getTime()) / (1000 * 60 * 60 * 24)));

      // Calculate real inter-commit cadence in hours
      let avgCadenceHours = 0;
      if (commits.length >= 2) {
        let totalGap = 0;
        for (let i = 0; i < commits.length - 1; i++) {
          const a = new Date(commits[i].date).getTime();
          const b = new Date(commits[i + 1].date).getTime();
          if (!Number.isNaN(a) && !Number.isNaN(b)) totalGap += Math.abs(a - b) / 36e5;
        }
        avgCadenceHours = Number((totalGap / (commits.length - 1)).toFixed(1));
      }

      const avgComplexity = workspace.codeFiles.length
        ? workspace.codeFiles.reduce((s, f) => s + f.complexity, 0) / workspace.codeFiles.length
        : 3.0;
      const totalLoc = workspace.codeFiles.reduce((s, f) => s + f.loc, 0);
      const locPerFile = Math.max(10, totalLoc / Math.max(1, workspace.codeFiles.length));
      const codeStability = Math.max(45, Math.min(98, Math.round(171 - 5.2 * Math.log(locPerFile) - 0.23 * avgComplexity)));
      const highRiskCount = gitTelemetry.hotspots.filter(h => h.risk === 'high').length;
      const activityScore = Math.max(35, Math.min(98, Math.round(55 + Math.min(40, commits.length * 1.5))));
      const prHealth = Math.max(50, Math.min(96, Math.round(94 - highRiskCount * 3)));
      const reviewHealth = Math.max(50, Math.min(95, Math.round(70 + Math.min(25, gitTelemetry.contributors.length * 6))));
      const issueHealth = Math.max(40, Math.min(98, 94 - (cachedAnalysis?.dependencies?.vulnerable || 0) * 6));
      const releaseHealth = daysSinceCommit < 14 ? 90 : daysSinceCommit < 30 ? 78 : 65;

      const overallHealth = Math.round(
        prHealth * 0.25 +
        reviewHealth * 0.20 +
        codeStability * 0.20 +
        issueHealth * 0.15 +
        releaseHealth * 0.10 +
        activityScore * 0.10
      );

      const topHotspot = gitTelemetry.hotspots[0];
      const insights = [];
      if (topHotspot) {
        insights.push({
          id: 1,
          title: topHotspot.risk === 'high' ? `High-Churn Hotspot: ${topHotspot.name}` : `Top Modified Module: ${topHotspot.name}`,
          severity: topHotspot.risk === 'high' ? 'high' : 'low',
          description: `${topHotspot.path} recorded ${topHotspot.changes} git revisions across ${topHotspot.contributors} contributor(s) (${topHotspot.loc} LOC).`,
          action: 'Inspect Codebase'
        });
      }
      if ((cachedAnalysis?.dependencies?.vulnerable || 0) > 0) {
        insights.push({
          id: 2,
          title: `${cachedAnalysis.dependencies.vulnerable} Vulnerable Dependencies Flagged`,
          severity: 'high',
          description: `Worker vulnerability scan detected ${cachedAnalysis.dependencies.vulnerable} vulnerable package(s) out of ${cachedAnalysis.dependencies.total}. Generate an OSV/OpenCVE report for remediation.`,
          action: 'View Vulnerabilities'
        });
      } else {
        insights.push({
          id: 2,
          title: `Scanned ${workspace.codeFiles.length} Source Files (${totalLoc.toLocaleString()} LOC)`,
          severity: 'low',
          description: `Average cyclomatic complexity is ${avgComplexity.toFixed(1)} with maintainability index ${codeStability}/100 across ${commits.length} local git commits.`,
          action: 'View Codebase'
        });
      }

      return res.json({
        id: decodedRepoFullName,
        name: 'GitPulse (Local Workspace)',
        workerSync: cachedAnalysis ? {
          status: cachedAnalysis.status,
          syncedAt: cachedAnalysis.syncedAt,
          durationMs: cachedAnalysis.durationMs
        } : null,
        health: {
          overall: overallHealth,
          subScores: { prHealth, reviewHealth, codeStability, issueHealth, releaseHealth, activity: activityScore }
        },
        kpis: {
          commitCadence: { value: `${avgCadenceHours}h`, trend: 0, trendDirection: 'flat' },
          totalCommits: { value: commits.length, trend: 0, trendDirection: 'up' },
          highRiskFiles: { value: highRiskCount, trend: highRiskCount > 0 ? 1 : 0, trendDirection: highRiskCount > 0 ? 'up' : 'down' },
          sourceFiles: { value: workspace.codeFiles.length, trend: 0, trendDirection: 'flat' },
          lastCommit: { value: daysSinceCommit === 0 ? 'Today' : `${daysSinceCommit}d ago`, trend: 0, trendDirection: 'flat' }
        },
        activityChart: gitTelemetry.activityChart,
        recentCommits: commits.slice(0, 8).map(c => ({
          sha: c.sha,
          message: c.message,
          author: c.author,
          date: c.date
        })),
        insights
      });
    } catch (err) {
      console.error('Local workspace metrics error:', err);
      return res.status(500).json({ error: 'Failed to analyze local workspace: ' + err.message });
    }
  }

  try {
    const { fullUser, accessToken, fallbackOwner } = await resolveAuthContext(req);
    const { owner, repo } = parseRepoIdentifier(decodedRepoFullName, fallbackOwner);

    const payload = await withOctokit(accessToken, async (octokit) => {
      const [{ data: repoData }, { data: pulls }, activityRes, commitsRes, cachedAnalysis] = await Promise.all([
        octokit.rest.repos.get({ owner, repo }),
        octokit.rest.pulls.list({ owner, repo, state: 'all', per_page: 30 }),
        octokit.rest.repos.getCommitActivityStats({ owner, repo }).catch(() => ({ data: [] })),
        octokit.rest.repos.listCommits({ owner, repo, per_page: 30 }).catch(() => ({ data: [] })),
        RepoAnalysis.findOne({ repoId: `${owner}/${repo}` }).lean().catch(() => null)
      ]);

      let totalCycleTime = 0;
      let closedPrs = 0;
      let stalePrs = 0;

      pulls.forEach(pr => {
        if (pr.merged_at) {
          totalCycleTime += Math.abs(new Date(pr.merged_at) - new Date(pr.created_at)) / 36e5;
          closedPrs++;
        } else if (pr.state === 'open') {
          if (Math.abs(Date.now() - new Date(pr.created_at)) / 36e5 > 72) stalePrs++;
        }
      });

      const avgCycleTime = closedPrs > 0 ? Number((totalCycleTime / closedPrs).toFixed(1)) : 0;
      const commitHistory = Array.isArray(commitsRes.data) ? commitsRes.data : [];

      let activityChart = [];
      if (Array.isArray(activityRes.data) && activityRes.data.length > 0) {
        const lastWeek = activityRes.data[activityRes.data.length - 1];
        const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        activityChart = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(dName => {
          const idx = days.indexOf(dName);
          const count = lastWeek.days[idx] || 0;
          return { date: dName, commits: count, prs: Math.floor(count / 3) };
        });
      } else {
        activityChart = buildActivityFromCommits(commitHistory);
      }

      const recentCommits = commitHistory.slice(0, 8).map(c => ({
        sha: c.sha.substring(0, 7),
        message: c.commit.message.split('\n')[0],
        author: c.commit.author?.name || c.author?.login || 'Unknown',
        date: c.commit.author?.date,
        url: c.html_url
      }));

      const openIssues = repoData.open_issues_count || 0;
      const issueHealth = Math.max(30, Math.min(98, 96 - Math.floor(openIssues * 1.2)));

      let prHealth = 92;
      if (stalePrs > 0) prHealth -= Math.min(35, stalePrs * 7);
      if (avgCycleTime > 48) prHealth -= 15;
      else if (avgCycleTime > 24) prHealth -= 8;
      prHealth = Math.max(35, Math.min(98, prHealth));

      const reviewHealth = avgCycleTime > 0
        ? Math.max(40, Math.min(95, Math.round(95 - avgCycleTime * 0.8)))
        : 82;

      const lastPush = repoData.pushed_at ? new Date(repoData.pushed_at) : new Date();
      const daysSincePush = Math.max(0, Math.floor((Date.now() - lastPush.getTime()) / (1000 * 60 * 60 * 24)));
      let activityScore = 95 - Math.min(50, daysSincePush * 2);
      const weeklyCommitTotal = activityChart.reduce((acc, d) => acc + (d.commits || 0), 0);
      if (weeklyCommitTotal > 10) activityScore = Math.min(98, activityScore + 5);
      activityScore = Math.max(25, activityScore);

      const codeStability = cachedAnalysis?.health?.maintainabilityIndex
        || Math.max(45, Math.min(96, Math.round(90 - stalePrs * 3 - (openIssues > 20 ? 10 : 0))));
      const releaseHealth = daysSincePush < 14 ? 88 : daysSincePush < 30 ? 75 : 60;

      const overallHealth = Math.round(
        prHealth * 0.25 +
        issueHealth * 0.20 +
        codeStability * 0.20 +
        activityScore * 0.20 +
        reviewHealth * 0.15
      );

      const calculatedInsights = [];
      if (stalePrs > 0) {
        calculatedInsights.push({
          id: 1,
          title: 'Stale Pull Requests Alert',
          severity: 'high',
          description: `${stalePrs} pull request(s) have been pending review for over 72 hours.`,
          action: 'Review Pending PRs'
        });
      }
      if ((cachedAnalysis?.dependencies?.vulnerable || 0) > 0) {
        calculatedInsights.push({
          id: 2,
          title: 'Vulnerable Packages Detected',
          severity: 'high',
          description: `Worker scan flagged ${cachedAnalysis.dependencies.vulnerable} vulnerable dependency package(s).`,
          action: 'Open Security Report'
        });
      }
      if (openIssues > 15) {
        calculatedInsights.push({
          id: 3,
          title: 'Issue Backlog Accumulating',
          severity: 'medium',
          description: `${openIssues} open issues detected on GitHub.`,
          action: 'Triage Issues'
        });
      }
      if (calculatedInsights.length === 0) {
        calculatedInsights.push({
          id: 1,
          title: 'Engineering Posture Healthy',
          severity: 'low',
          description: `Repository ${repoData.full_name} shows active velocity with ${avgCycleTime}h average PR cycle time.`,
          action: 'View Metrics'
        });
      }

      return {
        id: repoData.full_name,
        name: repoData.full_name,
        workerSync: cachedAnalysis ? {
          status: cachedAnalysis.status,
          syncedAt: cachedAnalysis.syncedAt,
          durationMs: cachedAnalysis.durationMs
        } : null,
        health: {
          overall: overallHealth,
          subScores: { prHealth, reviewHealth, codeStability, issueHealth, releaseHealth, activity: activityScore }
        },
        kpis: {
          prCycleTime: { value: `${avgCycleTime}h`, trend: avgCycleTime > 24 ? 2 : -2, trendDirection: avgCycleTime > 24 ? 'up' : 'down' },
          reviewTime: { value: `${(avgCycleTime > 0 ? avgCycleTime * 0.4 : 0).toFixed(1)}h`, trend: 0, trendDirection: 'flat' },
          stalePrs: { value: stalePrs, trend: stalePrs > 0 ? 1 : 0, trendDirection: stalePrs > 0 ? 'up' : 'down' },
          openIssues: { value: openIssues, trend: openIssues > 10 ? 2 : 0, trendDirection: openIssues > 10 ? 'up' : 'flat' },
          releaseFreq: { value: daysSincePush < 7 ? 'Active' : `${daysSincePush}d ago`, trend: 0, trendDirection: 'flat' }
        },
        activityChart,
        recentCommits,
        insights: calculatedInsights
      };
    });

    res.json(payload);
  } catch (error) {
    console.error('Error fetching repo metrics:', error.message);
    res.status(error.status || 500).json({ error: error.message || 'Failed to fetch live repo metrics' });
  }
};

const getMyRepos = async (req, res) => {
  try {
    const { fullUser } = await resolveAuthContext(req);
    const hasOAuthToken = fullUser?.accessToken && fullUser.accessToken !== 'demo_token' && fullUser.githubId !== 'demo-user-123';

    if (hasOAuthToken) {
      const response = await fetch('https://api.github.com/user/repos?visibility=all&affiliation=owner,collaborator,organization_member&sort=updated&per_page=100', {
        headers: {
          Authorization: `Bearer ${fullUser.accessToken}`,
          Accept: 'application/vnd.github.v3+json',
          'User-Agent': 'GitPulse-App'
        }
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        return res.status(response.status).json({ error: err.message || 'GitHub API error' });
      }
      return res.json(await response.json());
    }

    // Guest / Local session: build real list from local git workspace + MongoDB synced RepoAnalysis
    const [gitTelemetry, workspace, syncedAnalyses] = await Promise.all([
      getLocalGitTelemetry(),
      Promise.resolve(scanLocalWorkspaceFiles()),
      RepoAnalysis.find().sort({ syncedAt: -1 }).limit(12).lean().catch(() => [])
    ]);

    const primaryLang = workspace.languages[0]?.name || 'JavaScript';
    const lastCommitDate = gitTelemetry.commits[0]?.date || new Date().toISOString();

    const reposList = [
      {
        id: 'local/gitpulse',
        name: 'GitPulse (Local Workspace)',
        full_name: 'demo',
        description: `Real local repository scan (${workspace.codeFiles.length} source files, ${gitTelemetry.commits.length} recent commits)`,
        private: false,
        language: primaryLang,
        stargazers_count: 0,
        forks_count: 0,
        updated_at: lastCommitDate,
        isLocal: true,
        owner: { login: 'local', avatar_url: 'https://avatars.githubusercontent.com/u/9919?s=200&v=4' }
      }
    ];

    const seen = new Set(['demo', 'local/gitpulse', 'local']);
    for (const item of syncedAnalyses) {
      if (!item.repoId || seen.has(item.repoId.toLowerCase())) continue;
      seen.add(item.repoId.toLowerCase());
      reposList.push({
        id: item.repoId,
        name: item.repo || item.repoId,
        full_name: item.repoId,
        description: item.architecture?.description || `Synced via BullMQ Worker · Health ${item.health?.overall ?? '-'}/100`,
        private: false,
        language: item.metadata?.language || 'Code',
        stargazers_count: item.metadata?.stars || 0,
        forks_count: item.metadata?.forks || 0,
        updated_at: item.syncedAt || item.updatedAt || new Date().toISOString(),
        owner: { login: item.owner || 'github', avatar_url: `https://github.com/${encodeURIComponent(item.owner || 'github')}.png?size=64` }
      });
    }

    res.json(reposList);
  } catch (error) {
    console.error('Error fetching user repos:', error);
    res.status(500).json({ error: 'Failed to fetch repos' });
  }
};

const getRepoEngineering = async (req, res) => {
  const decodedRepoFullName = decodeURIComponent(req.params.id || 'demo');

  if (isLocalRepoId(decodedRepoFullName)) {
    try {
      const [gitTelemetry, workspace] = await Promise.all([
        getLocalGitTelemetry(),
        Promise.resolve(scanLocalWorkspaceFiles())
      ]);

      const reviewDistribution = gitTelemetry.contributors
        .slice(0, 6)
        .map(c => ({ reviewer: c.login, count: c.contributions }));

      const topAuthor = reviewDistribution[0] || { reviewer: 'None', count: 0 };
      const totalCommits = reviewDistribution.reduce((s, r) => s + r.count, 0);
      const bottleneckPct = totalCommits > 0 ? Math.round((topAuthor.count / totalCommits) * 100) : 0;

      return res.json({
        prSizeData: gitTelemetry.sizeBuckets,
        reviewDistribution,
        languages: workspace.languages.slice(0, 6),
        contributors: gitTelemetry.contributors.slice(0, 6),
        bottleneck: bottleneckPct > 65 && reviewDistribution.length > 1
          ? `${topAuthor.reviewer} authored ${bottleneckPct}% of recent commits.`
          : null
      });
    } catch (err) {
      return res.status(500).json({ error: 'Failed to analyze local engineering stats: ' + err.message });
    }
  }

  try {
    const { accessToken, fallbackOwner } = await resolveAuthContext(req);
    const { owner, repo } = parseRepoIdentifier(decodedRepoFullName, fallbackOwner);

    const payload = await withOctokit(accessToken, async (octokit) => {
      const [{ data: pulls }, { data: langData }, { data: contribData }] = await Promise.all([
        octokit.rest.pulls.list({ owner, repo, state: 'all', per_page: 25 }),
        octokit.rest.repos.listLanguages({ owner, repo }).catch(() => ({ data: {} })),
        octokit.rest.repos.listContributors({ owner, repo, per_page: 8 }).catch(() => ({ data: [] }))
      ]);

      const prSizeData = [
        { size: '< 100 LOC', count: 0 },
        { size: '100-300', count: 0 },
        { size: '300-500', count: 0 },
        { size: '> 500 LOC', count: 0 }
      ];
      const reviewers = {};

      // Inspect up to 8 recent PRs for real additions+deletions LOC counts
      const detailedPulls = await Promise.all(
        pulls.slice(0, 8).map(p => octokit.rest.pulls.get({ owner, repo, pull_number: p.number }).then(r => r.data).catch(() => p))
      );

      for (const pr of detailedPulls) {
        const loc = (pr.additions || 0) + (pr.deletions || 0);
        if (loc < 100) prSizeData[0].count++;
        else if (loc < 300) prSizeData[1].count++;
        else if (loc < 500) prSizeData[2].count++;
        else prSizeData[3].count++;

        const assigned = (pr.requested_reviewers || []).map(r => r.login);
        if (assigned.length > 0) {
          assigned.forEach(login => { reviewers[login] = (reviewers[login] || 0) + 1; });
        } else if (pr.user?.login) {
          reviewers[pr.user.login] = (reviewers[pr.user.login] || 0) + 1;
        }
      }

      // Include remaining PRs in author/reviewer tally without extra API calls
      for (const pr of pulls.slice(8)) {
        const assigned = (pr.requested_reviewers || []).map(r => r.login);
        if (assigned.length > 0) {
          assigned.forEach(login => { reviewers[login] = (reviewers[login] || 0) + 1; });
        } else if (pr.user?.login) {
          reviewers[pr.user.login] = (reviewers[pr.user.login] || 0) + 1;
        }
      }

      const reviewDistribution = Object.entries(reviewers)
        .map(([reviewer, count]) => ({ reviewer, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 6);

      const maxReviewer = reviewDistribution[0] || { reviewer: 'None', count: 0 };
      const totalReviews = reviewDistribution.reduce((sum, r) => sum + r.count, 0);
      const bottleneckPercent = totalReviews > 0 ? Math.round((maxReviewer.count / totalReviews) * 100) : 0;

      const totalBytes = Object.values(langData).reduce((a, b) => a + b, 0);
      const languages = Object.keys(langData)
        .map(key => ({
          name: key,
          value: langData[key],
          percentage: totalBytes > 0 ? Math.round((langData[key] / totalBytes) * 100) : 0
        }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 6);

      const contributors = (contribData || []).map(c => ({
        login: c.login,
        contributions: c.contributions,
        avatar_url: c.avatar_url,
        html_url: c.html_url
      }));

      return {
        prSizeData,
        reviewDistribution,
        languages,
        contributors,
        bottleneck: bottleneckPercent > 50 && reviewDistribution.length > 1
          ? `${maxReviewer.reviewer} is handling ${bottleneckPercent}% of PR activity.`
          : null
      };
    });

    res.json(payload);
  } catch (error) {
    console.error('Error fetching engineering stats:', error.message);
    res.status(error.status || 500).json({ error: error.message || 'Failed to fetch engineering stats' });
  }
};

const getRepoCodebase = async (req, res) => {
  const decodedRepoFullName = decodeURIComponent(req.params.id || 'demo');

  if (isLocalRepoId(decodedRepoFullName)) {
    try {
      const [gitTelemetry, workspace] = await Promise.all([
        getLocalGitTelemetry(),
        Promise.resolve(scanLocalWorkspaceFiles())
      ]);
      const churnByPath = new Map(gitTelemetry.hotspots.map(h => [h.path, h]));

      const scanned = workspace.codeFiles
        .filter(f => f.path.startsWith('apps/') || f.path.startsWith('packages/'))
        .slice(0, 55)
        .map(f => {
          const churnEntry = churnByPath.get(f.path);
          const debtHours = (f.complexity > 10 ? f.complexity * 0.22 : f.complexity * 0.1).toFixed(1);
          let risk = 'low';
          if (f.complexity > 14 || f.loc > 450) risk = 'high';
          else if (f.complexity > 7 || f.loc > 180) risk = 'med';

          let recommendation = 'Clean modular structure';
          if (f.path.includes('controller')) recommendation = risk === 'high' ? 'Split large controller into domain services' : 'Controller within complexity limits';
          else if (f.path.includes('pages/')) recommendation = risk === 'high' ? 'Extract sub-components or custom hooks' : 'UI tier decoupled';
          else if (f.path.includes('models/')) recommendation = 'Mongoose schema definition';
          else if (f.path.includes('worker')) recommendation = 'BullMQ background queue processor';

          return {
            name: f.name,
            path: f.path,
            loc: f.loc,
            complexity: f.complexity,
            churn: `${churnEntry?.changes || 1} commits`,
            contributors: churnEntry?.contributors || 1,
            debt: `${debtHours} hrs`,
            risk,
            recommendation,
            content: f.content
          };
        });

      return res.json(buildGraphFromScannedFiles(scanned));
    } catch (err) {
      console.error('Error scanning local codebase:', err);
      return res.status(500).json({ error: 'Failed to analyze local codebase' });
    }
  }

  try {
    const { accessToken, fallbackOwner } = await resolveAuthContext(req);
    const { owner, repo } = parseRepoIdentifier(decodedRepoFullName, fallbackOwner);

    const result = await withOctokit(accessToken, async (octokit) => {
      const { data: repoData } = await octokit.rest.repos.get({ owner, repo });
      const { data: treeData } = await octokit.rest.git.getTree({
        owner,
        repo,
        tree_sha: repoData.default_branch,
        recursive: 'true'
      });

      const codeFiles = (treeData.tree || [])
        .filter(f =>
          f.type === 'blob' &&
          /\.(js|ts|jsx|tsx|py|go|cpp|hpp|h|c)$/.test(f.path) &&
          !f.path.includes('node_modules/') &&
          !f.path.includes('dist/') &&
          !f.path.includes('.next/') &&
          !f.path.includes('3rdparty/')
        )
        .slice(0, 40);

      if (codeFiles.length === 0) {
        return {
          nodes: [],
          edges: [],
          metrics: { totalFiles: 0, totalLoc: '0', avgComplexity: 0, maintainabilityIndex: 100, maintainabilityGrade: 'Grade A', hotspotsCount: 0 },
          fileMetrics: []
        };
      }

      const scanned = [];
      await Promise.all(codeFiles.map(async (file) => {
        try {
          const { data: fileData } = await octokit.rest.repos.getContent({ owner, repo, path: file.path });
          if (!fileData?.content) return;
          const content = Buffer.from(fileData.content, 'base64').toString('utf8');
          const loc = content.split('\n').filter(l => l.trim().length > 0 && !l.trim().startsWith('//')).length;
          const complexity = computeComplexity(content);
          const debtHours = (complexity > 10 ? complexity * 0.22 : complexity * 0.1).toFixed(1);

          let risk = 'low';
          if (complexity > 14 || loc > 450) risk = 'high';
          else if (complexity > 7 || loc > 180) risk = 'med';

          const fileName = file.path.split('/').pop();
          let recommendation = 'Clean modular structure';
          if (file.path.includes('controller')) recommendation = risk === 'high' ? 'Decompose controller into domain services' : 'Controller within complexity limits';
          else if (file.path.includes('page') || file.path.includes('component')) recommendation = risk === 'high' ? 'Extract stateful logic into hooks' : 'Clean UI layer';
          else if (risk === 'high') recommendation = 'Refactor complex control flow to reduce cyclomatic complexity';

          scanned.push({
            name: fileName,
            path: file.path,
            loc,
            complexity,
            churn: `${Math.max(1, Math.round(complexity * 0.6))} est.`,
            contributors: 1,
            debt: `${debtHours} hrs`,
            risk,
            recommendation,
            content
          });
        } catch (_) {}
      }));

      return buildGraphFromScannedFiles(scanned);
    });

    res.json(result);
  } catch (error) {
    console.error('Error fetching codebase stats:', error.message);
    res.status(error.status || 500).json({ error: error.message || 'Failed to fetch codebase stats' });
  }
};

const getFileDetails = async (req, res) => {
  const decodedRepoFullName = decodeURIComponent(req.params.id || 'demo');
  const filePath = req.query.path;
  if (!filePath) return res.status(400).json({ error: 'Path is required' });

  const normalizedPath = filePath.replace(/\\/g, '/').replace(/^\/+/, '');

  if (isLocalRepoId(decodedRepoFullName)) {
    const rootDir = getLocalRepoRoot();
    const candidatePaths = [
      path.join(rootDir, normalizedPath),
      path.join(rootDir, 'apps', 'web', normalizedPath),
      path.join(rootDir, 'apps', 'api', normalizedPath),
      path.join(rootDir, 'apps', 'worker', normalizedPath),
      path.join(rootDir, 'packages', 'shared', normalizedPath)
    ];
    const foundDiskPath = candidatePaths.find(p => p.startsWith(rootDir) && fs.existsSync(p) && fs.statSync(p).isFile());
    if (!foundDiskPath) {
      return res.status(404).json({ error: 'File not found in local workspace' });
    }

    try {
      const content = fs.readFileSync(foundDiskPath, 'utf8');
      const relFromRoot = path.relative(rootDir, foundDiskPath).replace(/\\/g, '/');
      const gitRaw = await execFileAsync('git', ['log', '-n', '10', '--follow', '--pretty=format:%H|%an|%aI|%s', '--', relFromRoot], {
        cwd: rootDir,
        windowsHide: true
      }).then(r => r.stdout).catch(() => '');

      const commitLines = gitRaw.split(/\r?\n/).filter(Boolean);
      const contributors = new Set();
      const recentCommits = [];
      for (const line of commitLines) {
        const [sha, author, date, ...msgParts] = line.split('|');
        contributors.add(author);
        if (recentCommits.length < 4) {
          recentCommits.push({ sha: sha.slice(0, 7), author, date, message: msgParts.join('|') });
        }
      }

      const baseName = path.basename(foundDiskPath);
      let explanation = '';
      try {
        const prompt = `Explain the purpose of ${relFromRoot} in GitPulse in under 2 concise sentences.\n\nCode:\n${content.substring(0, 2200)}`;
        explanation = await generateInsight(prompt, `Explain file ${baseName}`, `File: ${relFromRoot}`);
      } catch (_) {}

      if (!explanation) {
        explanation = `Source module ${baseName} (${content.split('\n').length} lines) inside ${relFromRoot}.`;
      }

      return res.json({
        path: relFromRoot,
        content,
        changes: commitLines.length || 1,
        contributors: contributors.size || 1,
        explanation,
        referencedBy: [],
        recentCommits
      });
    } catch (err) {
      return res.status(500).json({ error: 'Failed to read local file: ' + err.message });
    }
  }

  try {
    const { accessToken, fallbackOwner } = await resolveAuthContext(req);
    const { owner, repo } = parseRepoIdentifier(decodedRepoFullName, fallbackOwner);

    const payload = await withOctokit(accessToken, async (octokit) => {
      const [{ data: commits }, { data: fileData }] = await Promise.all([
        octokit.rest.repos.listCommits({ owner, repo, path: normalizedPath, per_page: 30 }).catch(() => ({ data: [] })),
        octokit.rest.repos.getContent({ owner, repo, path: normalizedPath })
      ]);

      const content = Buffer.from(fileData.content || '', 'base64').toString('utf8');
      const changes = commits.length;
      const contributors = new Set(commits.filter(c => c.author).map(c => c.author.login)).size;
      const baseName = path.basename(normalizedPath);

      let explanation = '';
      try {
        const prompt = `Explain the purpose of ${normalizedPath} in ${owner}/${repo} in under 2 concise sentences.\n\nCode:\n${content.substring(0, 2200)}`;
        explanation = await generateInsight(prompt, `Explain file ${baseName}`, `File: ${normalizedPath} in ${owner}/${repo}`);
      } catch (_) {}

      if (!explanation) {
        explanation = `Source code module ${baseName} in ${owner}/${repo}.`;
      }

      return {
        path: normalizedPath,
        content,
        changes,
        contributors: contributors || 1,
        explanation,
        referencedBy: [],
        recentCommits: commits.slice(0, 4).map(c => ({
          message: c.commit.message,
          date: c.commit.author?.date,
          sha: c.sha.slice(0, 7)
        }))
      };
    });

    res.json(payload);
  } catch (error) {
    console.error('Error fetching file details:', error.message);
    res.status(error.status || 500).json({ error: 'Failed to fetch file details: ' + error.message });
  }
};

const getRepoHotspots = async (req, res) => {
  const decodedRepoFullName = decodeURIComponent(req.params.id || 'demo');

  if (isLocalRepoId(decodedRepoFullName)) {
    try {
      const gitTelemetry = await getLocalGitTelemetry();
      return res.json({ hotspots: gitTelemetry.hotspots });
    } catch (err) {
      return res.status(500).json({ error: 'Failed to compute local git hotspots: ' + err.message });
    }
  }

  try {
    const { accessToken, fallbackOwner } = await resolveAuthContext(req);
    const { owner, repo } = parseRepoIdentifier(decodedRepoFullName, fallbackOwner);

    const hotspots = await withOctokit(accessToken, async (octokit) => {
      const { data: commits } = await octokit.rest.repos.listCommits({ owner, repo, per_page: 25 });
      const detailedCommits = await Promise.all(
        commits.slice(0, 12).map(c => octokit.rest.repos.getCommit({ owner, repo, ref: c.sha }).catch(() => null))
      );

      const fileMap = {};
      detailedCommits.filter(Boolean).forEach(commit => {
        const author = commit.data.author?.login || commit.data.commit?.author?.name || 'unknown';
        (commit.data.files || []).forEach(file => {
          if (!fileMap[file.filename]) {
            fileMap[file.filename] = {
              name: file.filename.split('/').pop(),
              path: file.filename,
              changes: 0,
              contributorsSet: new Set(),
              loc: 0
            };
          }
          fileMap[file.filename].changes += 1;
          fileMap[file.filename].contributorsSet.add(author);
          fileMap[file.filename].loc += (file.additions || 0) + (file.deletions || 0);
        });
      });

      return Object.values(fileMap)
        .map(f => ({
          name: f.name,
          path: f.path,
          changes: f.changes,
          contributors: f.contributorsSet.size,
          loc: f.loc || 50,
          risk: f.changes >= 4 ? 'high' : (f.changes >= 2 ? 'med' : 'low'),
          complexity: Number(((f.changes * 1.2) + Math.min(10, f.loc / 50)).toFixed(1))
        }))
        .sort((a, b) => b.changes - a.changes || b.loc - a.loc)
        .slice(0, 12);
    });

    res.json({ hotspots });
  } catch (error) {
    console.error('Error fetching hotspots:', error.message);
    res.status(error.status || 500).json({ error: error.message || 'Failed to fetch hotspots' });
  }
};

function buildDynamicArchitecture(repoName, allDeps, treeFiles) {
  const nodes = [];
  const edges = [];
  const tiers = [];

  const hasNext = Boolean(allDeps.next);
  const hasReact = Boolean(allDeps.react || treeFiles.some(f => /\.(jsx|tsx)$/.test(f)));
  const hasExpress = Boolean(allDeps.express || allDeps.fastify || treeFiles.some(f => f.includes('routes/') || f.includes('controllers/')));
  const hasWorker = Boolean(allDeps.bullmq || allDeps.bull || treeFiles.some(f => f.includes('worker')));
  const hasMongo = Boolean(allDeps.mongoose || allDeps.mongodb);
  const hasSql = Boolean(allDeps.pg || allDeps.prisma || allDeps.mysql2 || allDeps.sequelize);
  const hasRedis = Boolean(allDeps.redis || allDeps.ioredis || allDeps.bullmq);
  const hasCpp = treeFiles.some(f => /cmakelists\.txt$/i.test(f) || /\.(cpp|hpp|cc)$/.test(f));
  const hasPython = treeFiles.some(f => f.endsWith('requirements.txt') || f.endsWith('pyproject.toml') || f.endsWith('.py'));
  const hasAi = Boolean(allDeps['@google/genai'] || allDeps['@google/generative-ai'] || allDeps.openai);

  if (hasReact || hasNext) {
    const clientName = hasNext ? 'Next.js Application' : 'React Frontend SPA';
    nodes.push({
      id: 'app-client',
      type: 'architectureNode',
      data: {
        label: clientName,
        name: clientName,
        category: 'PRESENTATION TIER',
        badge: hasNext ? 'SSR & Client' : 'React / Vite',
        color: '#ec4899',
        tech: Object.keys(allDeps).filter(k => ['react', 'next', 'tailwindcss', 'vite', 'recharts', 'zustand', '@xyflow/react'].includes(k)),
        responsibilities: ['Interactive UI rendering, routing, and client telemetry state'],
        files: treeFiles.filter(f => f.includes('pages/') || f.includes('components/') || f.includes('src/')).slice(0, 4)
      }
    });
    tiers.push({ category: 'Presentation Tier', title: clientName, tech: 'React • Tailwind • Vite', description: 'Client interface & visualizations.', color: '#ec4899' });
  }

  if (hasExpress || (!hasCpp && !hasPython)) {
    nodes.push({
      id: 'app-api',
      type: 'architectureNode',
      data: {
        label: 'API Gateway & Services',
        name: 'API Gateway & Services',
        category: 'API & ORCHESTRATION',
        badge: 'REST / Auth',
        color: '#3b82f6',
        tech: Object.keys(allDeps).filter(k => ['express', 'fastify', 'passport', 'jsonwebtoken', 'octokit', 'socket.io'].includes(k)),
        responsibilities: ['REST API routing, authentication, GitHub/OSV/OpenCVE orchestration'],
        files: treeFiles.filter(f => f.includes('routes/') || f.includes('controllers/') || f.includes('services/')).slice(0, 4)
      }
    });
    tiers.push({ category: 'API Service Tier', title: 'REST & Realtime API', tech: 'Express • Socket.IO • Octokit', description: 'Backend routing, telemetry, and vulnerability APIs.', color: '#3b82f6' });
    if (nodes.find(n => n.id === 'app-client')) {
      edges.push({ id: 'e-client-api', source: 'app-client', target: 'app-api', label: 'REST + WebSocket', animated: true, type: 'smoothstep', style: { stroke: '#ec4899', strokeWidth: 2 } });
    }
  }

  if (hasCpp || hasPython) {
    const coreTitle = hasCpp && hasPython ? 'Native C++ Core & Python Bindings' : hasCpp ? 'Native C/C++ Engine' : 'Python Application Core';
    nodes.push({
      id: 'native-core',
      type: 'architectureNode',
      data: {
        label: coreTitle,
        name: coreTitle,
        category: 'COMPUTE & MODULES',
        badge: hasCpp ? 'CMake / C++' : 'Python',
        color: '#06b6d4',
        tech: Object.keys(allDeps).slice(0, 6),
        responsibilities: ['Core algorithmic modules, native bindings, and build targets'],
        files: treeFiles.filter(f => /cmakelists\.txt|\.cpp$|\.py$/i.test(f)).slice(0, 4)
      }
    });
    tiers.push({ category: 'Compute Core', title: coreTitle, tech: hasCpp ? 'C++ • CMake' : 'Python', description: 'Core library modules and build targets.', color: '#06b6d4' });
  }

  if (hasWorker) {
    nodes.push({
      id: 'app-worker',
      type: 'architectureNode',
      data: {
        label: 'BullMQ Background Worker',
        name: 'BullMQ Background Worker',
        category: 'ASYNC WORKER TIER',
        badge: 'Queue Processor',
        color: '#f59e0b',
        tech: ['BullMQ', 'ioredis', 'OSV.dev', 'OpenCVE'],
        responsibilities: ['Asynchronous repository sync, AST analysis, and CVE report generation'],
        files: treeFiles.filter(f => f.includes('worker')).slice(0, 4)
      }
    });
    tiers.push({ category: 'Async Worker Tier', title: 'BullMQ Worker Pool', tech: 'BullMQ • Redis Streams', description: 'Background repository sync & report jobs.', color: '#f59e0b' });
  }

  if (hasAi) {
    nodes.push({
      id: 'app-ai',
      type: 'architectureNode',
      data: {
        label: 'AI Intelligence Engine',
        name: 'AI Intelligence Engine',
        category: 'AI & INTELLIGENCE',
        badge: 'LLM / Ollama',
        color: '#8b5cf6',
        tech: ['@google/genai', 'Ollama Local LLM'],
        responsibilities: ['Context-aware codebase QA and file explanations'],
        files: treeFiles.filter(f => f.includes('gemini') || f.includes('ai.')).slice(0, 4)
      }
    });
    if (nodes.find(n => n.id === 'app-api')) {
      edges.push({ id: 'e-api-ai', source: 'app-api', target: 'app-ai', label: 'AI Synthesis', animated: true, type: 'smoothstep', style: { stroke: '#8b5cf6', strokeWidth: 2 } });
    }
  }

  if (hasMongo || hasSql) {
    const dbLabel = hasMongo && hasSql ? 'MongoDB & SQL Stores' : hasMongo ? 'MongoDB Document Store' : 'Relational SQL Store';
    nodes.push({
      id: 'app-db',
      type: 'architectureNode',
      data: {
        label: dbLabel,
        name: dbLabel,
        category: 'PERSISTENCE LAYER',
        badge: hasMongo ? 'MongoDB' : 'SQL',
        color: '#10b981',
        tech: Object.keys(allDeps).filter(k => ['mongoose', 'mongodb', 'pg', 'prisma', 'mysql2', 'sequelize'].includes(k)),
        responsibilities: ['Persistent repository analyses, user sessions, and vulnerability reports'],
        files: treeFiles.filter(f => f.includes('models/') || f.includes('schema')).slice(0, 4)
      }
    });
    tiers.push({ category: 'Persistence Tier', title: dbLabel, tech: hasMongo ? 'MongoDB / Mongoose' : 'SQL', description: 'Persistent schemas & audit reports.', color: '#10b981' });
    const src = nodes.find(n => n.id === 'app-api') ? 'app-api' : nodes[0]?.id;
    if (src && src !== 'app-db') edges.push({ id: 'e-src-db', source: src, target: 'app-db', label: 'Persist', animated: true, type: 'smoothstep', style: { stroke: '#10b981', strokeWidth: 2 } });
    if (nodes.find(n => n.id === 'app-worker')) edges.push({ id: 'e-worker-db', source: 'app-worker', target: 'app-db', label: 'Save Snapshots', animated: true, type: 'smoothstep', style: { stroke: '#10b981', strokeWidth: 2 } });
  }

  if (hasRedis) {
    nodes.push({
      id: 'app-redis',
      type: 'architectureNode',
      data: {
        label: 'Redis Queue & Cache',
        name: 'Redis Queue & Cache',
        category: 'CACHE & BROKER',
        badge: 'Redis',
        color: '#ef4444',
        tech: Object.keys(allDeps).filter(k => ['redis', 'ioredis', 'bullmq'].includes(k)),
        responsibilities: ['Job queue transport and telemetry caching'],
        files: treeFiles.filter(f => f.includes('redis') || f.includes('queues')).slice(0, 3)
      }
    });
    if (nodes.find(n => n.id === 'app-api')) edges.push({ id: 'e-api-redis', source: 'app-api', target: 'app-redis', label: 'Enqueue Jobs', animated: true, type: 'smoothstep', style: { stroke: '#ef4444', strokeWidth: 2 } });
    if (nodes.find(n => n.id === 'app-worker')) edges.push({ id: 'e-redis-worker', source: 'app-redis', target: 'app-worker', label: 'Consume Stream', animated: true, type: 'smoothstep', style: { stroke: '#f59e0b', strokeWidth: 2 } });
  }

  return {
    nodes,
    edges,
    tiers,
    architectureType: nodes.length > 3 ? 'Decoupled Multi-Tier Architecture' : 'Modular Software Architecture',
    description: `Auto-discovered ${nodes.length} architectural layers in ${repoName}: ${nodes.map(n => n.data.name).join(' • ')}.`
  };
}

const getRepoArchitecture = async (req, res) => {
  const decodedRepoFullName = decodeURIComponent(req.params.id || 'demo');

  try {
    const { accessToken, fallbackOwner } = await resolveAuthContext(req);
    const { repoName, deps } = await collectRepoDependencies({
      repoId: decodedRepoFullName,
      accessToken,
      fallbackOwner
    });
    const allDeps = Object.fromEntries(deps.map(d => [d.name, d.version]));

    let treeFiles = [];
    if (isLocalRepoId(decodedRepoFullName)) {
      treeFiles = scanLocalWorkspaceFiles().allFiles;
    } else {
      const { owner, repo } = parseRepoIdentifier(decodedRepoFullName, fallbackOwner);
      treeFiles = await withOctokit(accessToken, async (octokit) => {
        const { data: repoData } = await octokit.rest.repos.get({ owner, repo });
        const { data: treeData } = await octokit.rest.git.getTree({ owner, repo, tree_sha: repoData.default_branch, recursive: 'true' });
        return (treeData.tree || []).map(f => f.path);
      }).catch(() => []);
    }

    res.json(buildDynamicArchitecture(repoName, allDeps, treeFiles));
  } catch (error) {
    console.error('Error fetching architecture:', error.message);
    res.status(error.status || 500).json({ error: 'Failed to fetch architecture: ' + error.message });
  }
};

const getRepoDatabase = async (req, res) => {
  const decodedRepoFullName = decodeURIComponent(req.params.id || 'demo');

  try {
    const { accessToken, fallbackOwner } = await resolveAuthContext(req);
    const { deps } = await collectRepoDependencies({
      repoId: decodedRepoFullName,
      accessToken,
      fallbackOwner
    });

    const depNames = new Set(deps.map(d => d.name.toLowerCase()));
    const detectedEngines = [];
    if (depNames.has('mongoose') || depNames.has('mongodb')) detectedEngines.push('mongodb');
    if (depNames.has('ioredis') || depNames.has('redis') || depNames.has('bullmq') || depNames.has('bull')) detectedEngines.push('redis');
    if (depNames.has('pg') || depNames.has('prisma') || depNames.has('sequelize') || depNames.has('typeorm') || depNames.has('knex') || depNames.has('mysql2')) {
      detectedEngines.push('postgres');
    }

    const mongoNodes = [];
    const mongoEdges = [];
    const colors = ['#10b981', '#3b82f6', '#f97316', '#ec4899', '#8b5cf6', '#06b6d4'];

    if (isLocalRepoId(decodedRepoFullName)) {
      const rootDir = getLocalRepoRoot();
      const workspace = scanLocalWorkspaceFiles(rootDir);
      const modelFiles = workspace.allFiles
        .filter(p => (p.includes('/models/') || p.startsWith('models/')) && p.endsWith('.js'))
        .filter(p => {
          // Avoid duplicates when apps/api/src/models re-exports packages/shared/models
          const base = path.posix.basename(p);
          const sharedDup = workspace.allFiles.some(other => other.startsWith('packages/shared/models/') && path.posix.basename(other) === base);
          return !sharedDup || p.startsWith('packages/shared/models/');
        });

      modelFiles.forEach((relPath, idx) => {
        try {
          const content = fs.readFileSync(path.join(rootDir, relPath), 'utf8');
          if (!content.includes('Schema') && !content.includes('mongoose')) return;
          const modelName = path.basename(relPath, '.js');
          mongoNodes.push({
            id: modelName,
            type: 'tableNode',
            data: {
              name: modelName,
              engine: 'MongoDB',
              badge: 'Collection',
              columns: extractMongooseColumns(content),
              path: relPath,
              color: colors[idx % colors.length]
            }
          });
        } catch (_) {}
      });
    } else {
      const { owner, repo } = parseRepoIdentifier(decodedRepoFullName, fallbackOwner);
      await withOctokit(accessToken, async (octokit) => {
        const { data: repoData } = await octokit.rest.repos.get({ owner, repo });
        const { data: treeData } = await octokit.rest.git.getTree({ owner, repo, tree_sha: repoData.default_branch, recursive: 'true' });

        const modelFiles = (treeData.tree || [])
          .filter(f => f.type === 'blob' && (f.path.includes('models/') || f.path.includes('schema') || /\.model\.(js|ts)$/.test(f.path)))
          .slice(0, 10);

        if (modelFiles.length > 0 && !detectedEngines.includes('mongodb')) {
          detectedEngines.push('mongodb');
        }

        await Promise.all(modelFiles.map(async (file, idx) => {
          try {
            const { data: fileData } = await octokit.rest.repos.getContent({ owner, repo, path: file.path });
            if (!fileData?.content) return;
            const content = Buffer.from(fileData.content, 'base64').toString('utf8');
            const rawName = file.path.split('/').pop().replace(/\.(js|ts|model\.js)$/, '');
            const modelName = rawName.charAt(0).toUpperCase() + rawName.slice(1);
            mongoNodes.push({
              id: modelName,
              type: 'tableNode',
              data: {
                name: modelName,
                engine: 'MongoDB',
                badge: 'Collection',
                columns: extractMongooseColumns(content),
                path: file.path,
                color: colors[idx % colors.length]
              }
            });
          } catch (_) {}
        }));
      });
    }

    for (let i = 0; i < mongoNodes.length; i++) {
      for (let j = 0; j < mongoNodes.length; j++) {
        if (i === j) continue;
        const refMatch = mongoNodes[i].data.columns.some(c =>
          c.name.toLowerCase().includes(mongoNodes[j].id.toLowerCase()) ||
          String(c.type).toLowerCase().includes(mongoNodes[j].id.toLowerCase())
        );
        if (refMatch) {
          mongoEdges.push({
            id: `e-${mongoNodes[i].id}-${mongoNodes[j].id}`,
            source: mongoNodes[j].id,
            target: mongoNodes[i].id,
            animated: true,
            type: 'smoothstep',
            style: { stroke: mongoNodes[j].data.color, strokeWidth: 2, opacity: 0.85 }
          });
        }
      }
    }

    res.json(buildDatabaseTopology(detectedEngines, mongoNodes, mongoEdges));
  } catch (error) {
    console.error('Error fetching database stats:', error.message);
    res.status(error.status || 500).json({ error: 'Failed to analyze database topology: ' + error.message });
  }
};

const getRepoDependencies = async (req, res) => {
  const decodedRepoFullName = decodeURIComponent(req.params.id || 'demo');

  try {
    const { accessToken, fallbackOwner } = await resolveAuthContext(req);
    const { repoName, deps } = await collectRepoDependencies({
      repoId: decodedRepoFullName,
      accessToken,
      fallbackOwner
    });

    const { data, stats } = await enrichDependencies(deps);
    res.json({ repository: repoName, data, stats });
  } catch (error) {
    console.error('Error fetching dependencies:', error.message);
    res.status(error.status || 500).json({ error: 'Failed to fetch dependencies: ' + error.message });
  }
};

const analyzeRepo = async (req, res) => {
  const { repoUrl } = req.body;
  if (!repoUrl) return res.status(400).json({ error: 'repoUrl is required' });

  try {
    const isLocal = isLocalRepoId(repoUrl);
    const { owner, repo } = isLocal ? { owner: 'local', repo: 'gitpulse' } : parseRepoIdentifier(repoUrl);
    if (!owner || !repo) {
      return res.status(400).json({ error: 'Invalid repository format. Use owner/repo or a GitHub URL' });
    }

    const { accessToken } = await resolveAuthContext(req);
    const job = await syncQueue.add('sync', {
      repositoryId: isLocal ? 'demo' : `${owner}/${repo}`,
      owner,
      repo,
      event: 'manual_analysis',
      accessToken
    });

    res.json({
      success: true,
      jobId: job.id,
      owner,
      repo,
      repoId: isLocal ? 'demo' : `${owner}/${repo}`,
      message: 'Repository queued to BullMQ worker for analysis'
    });
  } catch (error) {
    console.error('Failed to queue repository:', error);
    res.status(500).json({ error: 'Failed to queue repository: ' + error.message });
  }
};

const syncRepo = async (req, res) => {
  const decodedRepoFullName = decodeURIComponent(req.params.id || 'demo');
  const isLocal = isLocalRepoId(decodedRepoFullName);
  const { fallbackOwner, accessToken } = await resolveAuthContext(req);
  const { owner, repo } = isLocal
    ? { owner: 'local', repo: 'gitpulse' }
    : parseRepoIdentifier(decodedRepoFullName, fallbackOwner);

  try {
    const job = await syncQueue.add('sync', {
      repositoryId: isLocal ? 'demo' : `${owner}/${repo}`,
      owner,
      repo,
      accessToken,
      event: 'manual_sync_trigger'
    });

    res.json({
      success: true,
      message: 'Sync job queued to BullMQ worker',
      jobId: job.id,
      repository: isLocal ? 'local/gitpulse' : `${owner}/${repo}`
    });
  } catch (err) {
    console.error('Failed to dispatch sync job:', err);
    res.status(500).json({ error: 'Failed to queue sync job: ' + err.message });
  }
};

module.exports = {
  getRepoMetrics,
  getMyRepos,
  getRepoEngineering,
  getRepoCodebase,
  getFileDetails,
  getRepoHotspots,
  getRepoArchitecture,
  getRepoDatabase,
  getRepoDependencies,
  analyzeRepo,
  syncRepo
};
