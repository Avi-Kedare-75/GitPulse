const fs = require('fs');
const path = require('path');
const { Worker } = require('bullmq');
const { connection } = require('../config/redis');
const RepoAnalysis = require('../models/RepoAnalysis');
const VulnerabilityReport = require('../models/VulnerabilityReport');
const { withOctokit } = require('@gitpulse/shared/githubClient');
const {
  isLocalRepoId,
  getLocalRepoRoot,
  getLocalGitTelemetry,
  scanLocalWorkspaceFiles
} = require('@gitpulse/shared/localGitAnalyzer');
const { collectRepoDependencies } = require('@gitpulse/shared/repoDependencies');
const {
  enrichDependencies,
  fetchOpenCve,
  inferOpenCveVendors,
  buildVulnerabilityReport
} = require('@gitpulse/shared/vulnerabilityScanner');

async function runReportJob(job) {
  const startTime = Date.now();
  const { repositoryId, owner, repo, accessToken, vendor = '', product = '', search = '' } = job.data;
  const targetId = repositoryId || `${owner}/${repo}`;

  await job.updateProgress({ progress: 15, step: 'Collecting project dependency manifests...', repoId: targetId });
  const { repoName, deps } = await collectRepoDependencies({
    repoId: targetId,
    accessToken,
    fallbackOwner: owner || 'local'
  });

  await job.updateProgress({ progress: 45, step: `Scanning ${deps.length} packages against OSV.dev & registry...`, repoId: targetId });
  const { data: enrichedDeps, vulnMap } = await enrichDependencies(deps);

  const inferredVendors = inferOpenCveVendors(repoName, enrichedDeps);
  const targetVendor = vendor || (!search && !product && inferredVendors[0]) || '';

  let opencve = null;
  if (targetVendor || product || search) {
    await job.updateProgress({ progress: 75, step: `Querying OpenCVE (${targetVendor || search || product})...`, repoId: targetId });
    try {
      const feed = await fetchOpenCve({ vendor: targetVendor, product, search });
      opencve = {
        vendor: targetVendor || null,
        product: product || null,
        search: search || null,
        sourceUrl: feed.sourceUrl,
        inferredVendors,
        cves: feed.cves
      };
    } catch (err) {
      opencve = {
        vendor: targetVendor || null,
        product: product || null,
        search: search || null,
        sourceUrl: 'https://app.opencve.io/cve/',
        inferredVendors,
        cves: [],
        error: err.message
      };
    }
  }

  const report = buildVulnerabilityReport(repoName, enrichedDeps, vulnMap, opencve);
  const saved = await VulnerabilityReport.create({
    repoId: targetId,
    repository: report.repository,
    source: report.source,
    triggeredBy: 'worker',
    totals: report.totals,
    severitySummary: report.severitySummary,
    ecosystemSummary: report.ecosystemSummary,
    remediationPlan: report.remediationPlan,
    vulnerablePackages: report.vulnerablePackages,
    opencve: report.opencve || undefined,
    generatedAt: new Date(report.generatedAt)
  });

  const durationMs = Date.now() - startTime;
  await job.updateProgress({ progress: 100, step: 'Vulnerability report persisted to MongoDB', repoId: targetId });

  return {
    status: 'success',
    jobType: 'generate-report',
    repoId: targetId,
    reportId: saved._id.toString(),
    vulnerablePackages: report.totals.vulnerablePackages,
    vulnerabilities: report.totals.vulnerabilities,
    durationMs,
    message: `Worker generated security report for ${repoName} (${report.totals.vulnerablePackages} vulnerable packages)`
  };
}

async function runSyncJob(job) {
  const startTime = Date.now();
  const { repositoryId, owner, repo, accessToken, event } = job.data;
  const targetId = repositoryId || `${owner}/${repo}`;
  const isLocal = isLocalRepoId(targetId) || owner === 'local';

  console.log(`\n============================================================`);
  console.log(`[Worker] Sync Job #${job.id} for ${targetId} (${event || 'manual_sync'})`);
  console.log(`============================================================`);

  let stars = 0;
  let forks = 0;
  let openIssues = 0;
  let defaultBranch = 'main';
  let primaryLanguage = 'JavaScript';
  let avgCycleTimeHours = 0;
  let stalePrs = 0;
  let totalFiles = 0;
  let codeFilesCount = 0;
  let totalLoc = 0;
  let avgComplexity = 0;
  let miScore = 100;
  let debtHours = 0;
  let hotspots = [];
  let commitsCount = 0;
  let dbModels = [];

  if (isLocal) {
    await job.updateProgress({ progress: 20, step: 'Scanning local workspace files & git history...', repoId: targetId });
    const [gitTelemetry, workspace] = await Promise.all([
      getLocalGitTelemetry(),
      Promise.resolve(scanLocalWorkspaceFiles())
    ]);

    commitsCount = gitTelemetry.commits.length;
    totalFiles = workspace.allFiles.length;
    codeFilesCount = workspace.codeFiles.length;
    totalLoc = workspace.codeFiles.reduce((s, f) => s + f.loc, 0);
    avgComplexity = codeFilesCount
      ? Number((workspace.codeFiles.reduce((s, f) => s + f.complexity, 0) / codeFilesCount).toFixed(1))
      : 0;
    const locPerFile = Math.max(10, totalLoc / Math.max(1, codeFilesCount));
    miScore = codeFilesCount
      ? Math.max(40, Math.min(98, Math.round(171 - 5.2 * Math.log(locPerFile) - 0.23 * avgComplexity)))
      : 100;
    debtHours = Math.max(0, Math.round((totalLoc / 250) * (Math.max(1, avgComplexity - 1.5) / 2)));
    primaryLanguage = workspace.languages[0]?.name || 'JavaScript';
    hotspots = gitTelemetry.hotspots.slice(0, 8).map(h => ({
      name: h.name,
      path: h.path,
      changes: h.changes,
      risk: h.risk,
      complexity: h.complexity
    }));

    const rootDir = getLocalRepoRoot();
    const modelPaths = workspace.allFiles.filter(p => p.startsWith('packages/shared/models/') || p.startsWith('apps/api/src/models/'));
    for (const mp of modelPaths) {
      try {
        const content = fs.readFileSync(path.join(rootDir, mp), 'utf8');
        if (!content.includes('Schema')) continue;
        const fields = (content.match(/:\s*\{?\s*type\s*:/g) || []).length || 4;
        dbModels.push({ name: path.basename(mp, '.js'), fields });
      } catch (_) {}
    }
  } else {
    await job.updateProgress({ progress: 15, step: `Fetching GitHub metadata for ${owner}/${repo}...`, repoId: targetId });

    await withOctokit(accessToken, async (octokit) => {
      const [{ data: repoData }, { data: pulls }] = await Promise.all([
        octokit.rest.repos.get({ owner, repo }),
        octokit.rest.pulls.list({ owner, repo, state: 'all', per_page: 30 })
      ]);

      stars = repoData.stargazers_count || 0;
      forks = repoData.forks_count || 0;
      openIssues = repoData.open_issues_count || 0;
      defaultBranch = repoData.default_branch || 'main';
      primaryLanguage = repoData.language || 'JavaScript';

      let totalCycleTime = 0;
      let closedPrs = 0;
      pulls.forEach(pr => {
        if (pr.merged_at) {
          totalCycleTime += Math.abs(new Date(pr.merged_at) - new Date(pr.created_at)) / 36e5;
          closedPrs++;
        } else if (pr.state === 'open') {
          if (Math.abs(Date.now() - new Date(pr.created_at)) / 36e5 > 72) stalePrs++;
        }
      });
      avgCycleTimeHours = closedPrs > 0 ? totalCycleTime / closedPrs : 0;

      await job.updateProgress({ progress: 35, step: 'Analyzing repository tree & AST complexity...', repoId: targetId });
      const treeRes = await octokit.rest.git.getTree({ owner, repo, tree_sha: defaultBranch, recursive: 'true' });
      const tree = (treeRes.data?.tree || []).filter(item =>
        !item.path.includes('node_modules/') &&
        !item.path.includes('.git/') &&
        !item.path.includes('dist/') &&
        !item.path.includes('build/')
      );
      totalFiles = tree.length;

      const codeExts = ['.js', '.jsx', '.ts', '.tsx', '.py', '.java', '.go', '.cpp', '.rs', '.php', '.rb'];
      const codeFiles = tree.filter(f => f.type === 'blob' && codeExts.some(ext => f.path.endsWith(ext)));
      codeFilesCount = codeFiles.length;

      let sampledLoc = 0;
      let sampledBranches = 0;
      let sampledCount = 0;
      await Promise.all(codeFiles.slice(0, 15).map(async (file) => {
        try {
          const { data: fileData } = await octokit.rest.repos.getContent({ owner, repo, path: file.path });
          if (!fileData?.content) return;
          const content = Buffer.from(fileData.content, 'base64').toString('utf8');
          sampledLoc += content.split('\n').length;
          const matches = content.match(/\b(if|else\s+if|for|while|case|catch|switch)\b|\?\s*[^:]+:|&&|\|\|/g);
          sampledBranches += matches ? matches.length + 1 : 1;
          sampledCount++;
        } catch (_) {}
      }));

      if (sampledCount > 0) {
        totalLoc = Math.round((sampledLoc / sampledCount) * codeFilesCount);
        avgComplexity = Number((sampledBranches / sampledCount).toFixed(1));
        const locPerFile = Math.max(10, totalLoc / Math.max(1, codeFilesCount));
        miScore = Math.max(40, Math.min(98, Math.round(171 - 5.2 * Math.log(locPerFile) - 0.23 * avgComplexity)));
        debtHours = Math.max(0, Math.round((totalLoc / 250) * (Math.max(1, avgComplexity - 1.5) / 2)));
      }

      await job.updateProgress({ progress: 55, step: 'Computing real commit churn hotspots...', repoId: targetId });
      const commitRes = await octokit.rest.repos.listCommits({ owner, repo, per_page: 25 }).catch(() => ({ data: [] }));
      const commits = commitRes.data || [];
      commitsCount = commits.length;

      const detailed = await Promise.all(
        commits.slice(0, 10).map(c => octokit.rest.repos.getCommit({ owner, repo, ref: c.sha }).catch(() => null))
      );
      const churnMap = {};
      detailed.filter(Boolean).forEach(c => {
        (c.data.files || []).forEach(file => {
          if (!churnMap[file.filename]) {
            churnMap[file.filename] = {
              name: file.filename.split('/').pop(),
              path: file.filename,
              changes: 0,
              locDelta: 0
            };
          }
          churnMap[file.filename].changes += 1;
          churnMap[file.filename].locDelta += (file.additions || 0) + (file.deletions || 0);
        });
      });

      hotspots = Object.values(churnMap)
        .map(h => ({
          name: h.name,
          path: h.path,
          changes: h.changes,
          risk: h.changes >= 4 ? 'high' : h.changes >= 2 ? 'med' : 'low',
          complexity: Number(((h.changes * 1.2) + Math.min(10, h.locDelta / 50)).toFixed(1))
        }))
        .sort((a, b) => b.changes - a.changes)
        .slice(0, 8);

      const modelFiles = tree.filter(f => f.type === 'blob' && (f.path.includes('models/') || /\.model\.(js|ts)$/.test(f.path))).slice(0, 8);
      dbModels = modelFiles.map(m => ({ name: m.path.split('/').pop().replace(/\.(js|ts)$/, ''), fields: 0 }));
    });
  }

  // -----------------------------------------------------------------
  // Real Dependency & OSV.dev + OpenCVE Vulnerability Scan
  // -----------------------------------------------------------------
  await job.updateProgress({ progress: 75, step: 'Scanning dependencies against OSV.dev & OpenCVE...', repoId: targetId });
  const { repoName, deps } = await collectRepoDependencies({
    repoId: targetId,
    accessToken,
    fallbackOwner: owner || 'local'
  });
  const { data: enrichedDeps, stats: depStats, vulnMap } = await enrichDependencies(deps);

  const inferredVendors = inferOpenCveVendors(repoName, enrichedDeps);
  let opencve = null;
  if (inferredVendors.length > 0) {
    try {
      const feed = await fetchOpenCve({ vendor: inferredVendors[0] });
      opencve = {
        vendor: inferredVendors[0],
        product: null,
        search: null,
        sourceUrl: feed.sourceUrl,
        inferredVendors,
        cves: feed.cves
      };
    } catch (_) {}
  }

  const vulnReport = buildVulnerabilityReport(repoName, enrichedDeps, vulnMap, opencve);
  await VulnerabilityReport.create({
    repoId: targetId,
    repository: vulnReport.repository,
    source: vulnReport.source,
    triggeredBy: 'worker',
    totals: vulnReport.totals,
    severitySummary: vulnReport.severitySummary,
    ecosystemSummary: vulnReport.ecosystemSummary,
    remediationPlan: vulnReport.remediationPlan,
    vulnerablePackages: vulnReport.vulnerablePackages,
    opencve: vulnReport.opencve || undefined,
    generatedAt: new Date(vulnReport.generatedAt)
  });

  // -----------------------------------------------------------------
  // Infer Stack & Health Score
  // -----------------------------------------------------------------
  await job.updateProgress({ progress: 90, step: 'Computing health score & persisting snapshot...', repoId: targetId });
  const pkgSet = new Set(deps.map(d => d.name.toLowerCase()));
  const detectedStack = [primaryLanguage];
  if (pkgSet.has('react') || pkgSet.has('next')) detectedStack.push('React');
  if (pkgSet.has('express') || pkgSet.has('fastify')) detectedStack.push('Express');
  if (pkgSet.has('mongoose') || pkgSet.has('mongodb')) detectedStack.push('MongoDB');
  if (pkgSet.has('ioredis') || pkgSet.has('redis') || pkgSet.has('bullmq')) detectedStack.push('Redis / BullMQ');
  if (pkgSet.has('pg') || pkgSet.has('prisma') || pkgSet.has('sequelize')) detectedStack.push('SQL');
  if (pkgSet.has('socket.io')) detectedStack.push('WebSocket');

  const issueHealth = Math.max(30, Math.min(98, 96 - Math.floor(openIssues * 1.2) - depStats.vulnerable * 4));
  let prHealth = 92;
  if (stalePrs > 0) prHealth -= Math.min(35, stalePrs * 7);
  if (avgCycleTimeHours > 48) prHealth -= 15;
  else if (avgCycleTimeHours > 24) prHealth -= 8;
  prHealth = Math.max(35, Math.min(98, prHealth));
  const reviewHealth = Math.max(50, Math.min(98, Math.round(90 - stalePrs * 4)));
  const codeStability = Math.max(45, Math.min(98, miScore));
  const activityScore = Math.max(35, Math.min(98, Math.round(55 + Math.min(40, commitsCount * 1.4))));
  const releaseHealth = 85;

  const overallHealth = Math.round(
    prHealth * 0.25 +
    reviewHealth * 0.20 +
    codeStability * 0.20 +
    issueHealth * 0.15 +
    releaseHealth * 0.10 +
    activityScore * 0.10
  );

  const durationMs = Date.now() - startTime;
  const snapshotData = {
    repoId: targetId,
    owner: isLocal ? 'local' : owner,
    repo: isLocal ? 'gitpulse' : repo,
    defaultBranch,
    metadata: { stars, forks, openIssues, language: primaryLanguage },
    health: {
      overall: overallHealth,
      maintainabilityIndex: miScore,
      cyclomaticComplexity: avgComplexity,
      totalLoc,
      debtHours,
      subScores: { prHealth, reviewHealth, codeStability, issueHealth, releaseHealth, activity: activityScore }
    },
    treeStats: { totalFiles, codeFiles: codeFilesCount },
    hotspots,
    dependencies: {
      total: depStats.total,
      vulnerable: depStats.vulnerable,
      packages: deps.map(d => d.name).slice(0, 60)
    },
    database: {
      detected: dbModels.length > 0 || pkgSet.has('mongoose') || pkgSet.has('redis') || pkgSet.has('ioredis'),
      stack: detectedStack.filter(s => ['MongoDB', 'Redis / BullMQ', 'SQL'].includes(s)),
      models: dbModels
    },
    architecture: {
      framework: detectedStack.find(s => ['React', 'Express'].includes(s)) || primaryLanguage,
      detectedLayers: [...new Set(detectedStack)],
      description: `Detected stack: ${[...new Set(detectedStack)].join(', ')}. ${depStats.vulnerable} vulnerable package(s) flagged.`
    },
    status: 'completed',
    syncedAt: new Date(),
    durationMs
  };

  await RepoAnalysis.findOneAndUpdate(
    { repoId: targetId },
    snapshotData,
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  await job.updateProgress({ progress: 100, step: 'Sync & vulnerability report complete', repoId: targetId });
  console.log(`[Worker] Completed Sync #${job.id} for ${targetId} in ${(durationMs / 1000).toFixed(2)}s (Health: ${overallHealth}, Vuln: ${depStats.vulnerable}/${depStats.total})`);

  return {
    status: 'success',
    jobType: 'sync',
    repoId: targetId,
    overallHealth,
    maintainabilityIndex: miScore,
    vulnerablePackages: depStats.vulnerable,
    totalFiles,
    durationMs,
    message: `Worker synced ${repoName}: Health ${overallHealth}/100, ${depStats.vulnerable} vulnerable packages`
  };
}

const syncWorker = new Worker('repository-sync', async (job) => {
  const targetId = job.data?.repositoryId || `${job.data?.owner}/${job.data?.repo}`;
  try {
    if (job.name === 'generate-report' || job.data?.jobType === 'generate-report') {
      return await runReportJob(job);
    }
    return await runSyncJob(job);
  } catch (fatalErr) {
    console.error(`[Worker] Error processing job #${job.id}:`, fatalErr);
    if (job.name !== 'generate-report' && job.data?.jobType !== 'generate-report') {
      await RepoAnalysis.findOneAndUpdate(
        { repoId: targetId },
        { status: 'failed', syncedAt: new Date() },
        { upsert: true }
      ).catch(() => {});
    }
    throw fatalErr;
  }
}, { connection });

syncWorker.on('completed', job => {
  console.log(`[BullMQ] Job ${job.id} (${job.name}) completed.`);
});

syncWorker.on('failed', (job, err) => {
  console.error(`[BullMQ] Job ${job?.id} (${job?.name}) failed:`, err.message);
});

module.exports = syncWorker;
