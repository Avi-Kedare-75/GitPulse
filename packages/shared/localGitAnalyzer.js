const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');

const execFileAsync = promisify(execFile);

/**
 * Resolve the local GitPulse monorepo root directory.
 */
function getLocalRepoRoot() {
  const candidates = [
    path.resolve(__dirname, '../..'),
    path.resolve(process.cwd(), '../..'),
    process.cwd()
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'apps')) && fs.existsSync(path.join(dir, 'package.json'))) {
      return dir;
    }
  }
  return path.resolve(__dirname, '../..');
}

function isLocalRepoId(repoId) {
  const val = String(repoId || '').trim().toLowerCase();
  return val === 'demo' || val === 'local' || val === 'local/gitpulse' || val === 'gitpulse';
}

async function runGit(rootDir, args) {
  const { stdout } = await execFileAsync('git', args, {
    cwd: rootDir,
    maxBuffer: 10 * 1024 * 1024,
    windowsHide: true
  });
  return stdout;
}

/**
 * Collect real Git commits, daily activity, PR/commit proxy metrics, and file churn from local git log.
 */
async function getLocalGitTelemetry(rootDir = getLocalRepoRoot()) {
  const logRaw = await runGit(rootDir, [
    'log',
    '-n', '40',
    '--date=iso-strict',
    '--pretty=format:COMMIT|%H|%an|%aI|%s',
    '--numstat'
  ]).catch(() => '');

  const commits = [];
  const fileChurn = new Map();
  let current = null;

  for (const line of logRaw.split(/\r?\n/)) {
    if (line.startsWith('COMMIT|')) {
      const [, sha, author, date, ...subjectParts] = line.split('|');
      current = {
        sha: sha.slice(0, 7),
        fullSha: sha,
        author,
        date,
        message: subjectParts.join('|'),
        files: []
      };
      commits.push(current);
    } else if (current && line.trim()) {
      const parts = line.split('\t');
      if (parts.length >= 3) {
        const adds = parseInt(parts[0], 10) || 0;
        const dels = parseInt(parts[1], 10) || 0;
        const filePath = parts.slice(2).join('\t').trim();
        if (!filePath || filePath.includes('node_modules/') || filePath.includes('package-lock.json')) continue;
        current.files.push({ path: filePath, additions: adds, deletions: dels });

        if (!fileChurn.has(filePath)) {
          fileChurn.set(filePath, {
            name: path.basename(filePath),
            path: filePath,
            changes: 0,
            contributors: new Set(),
            locChanged: 0
          });
        }
        const entry = fileChurn.get(filePath);
        entry.changes += 1;
        entry.contributors.add(current.author);
        entry.locChanged += adds + dels;
      }
    }
  }

  // Last 7 days bucketed by weekday from real commit timestamps
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dayCounts = new Map(days.map(d => [d, { date: d, commits: 0, prs: 0 }]));
  const now = Date.now();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  let recent7dCommits = 0;

  for (const c of commits) {
    const ts = new Date(c.date).getTime();
    if (!Number.isNaN(ts)) {
      const d = new Date(ts);
      const dayName = days[d.getDay()];
      if (now - ts <= sevenDaysMs) {
        dayCounts.get(dayName).commits += 1;
        recent7dCommits += 1;
      }
    }
  }

  // If no commits in the last 7 calendar days, aggregate across the latest commits by weekday
  if (recent7dCommits === 0) {
    for (const c of commits) {
      const ts = new Date(c.date).getTime();
      if (!Number.isNaN(ts)) {
        const dayName = days[new Date(ts).getDay()];
        dayCounts.get(dayName).commits += 1;
      }
    }
  }

  const orderedDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const activityChart = orderedDays.map(d => {
    const item = dayCounts.get(d);
    return {
      date: item.date,
      commits: item.commits,
      prs: item.commits > 0 ? Math.max(1, Math.floor(item.commits / 3)) : 0
    };
  });

  // Author/committer distribution & commit size distribution
  const authorCounts = {};
  const sizeBuckets = [
    { size: '< 100 LOC', count: 0 },
    { size: '100-300', count: 0 },
    { size: '300-500', count: 0 },
    { size: '> 500 LOC', count: 0 }
  ];

  for (const c of commits) {
    authorCounts[c.author] = (authorCounts[c.author] || 0) + 1;
    const totalDelta = c.files.reduce((sum, f) => sum + f.additions + f.deletions, 0);
    if (totalDelta < 100) sizeBuckets[0].count += 1;
    else if (totalDelta < 300) sizeBuckets[1].count += 1;
    else if (totalDelta < 500) sizeBuckets[2].count += 1;
    else sizeBuckets[3].count += 1;
  }

  const contributors = Object.entries(authorCounts)
    .map(([login, contributions]) => ({
      login,
      contributions,
      avatar_url: `https://github.com/${encodeURIComponent(login)}.png?size=64`,
      html_url: `https://github.com/${encodeURIComponent(login)}`
    }))
    .sort((a, b) => b.contributions - a.contributions);

  const hotspots = Array.from(fileChurn.values())
    .map(f => {
      const fullPath = path.join(rootDir, f.path);
      let fileLoc = f.locChanged || 50;
      if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
        try {
          fileLoc = fs.readFileSync(fullPath, 'utf8').split('\n').length;
        } catch (_) {}
      }
      const complexity = Number(((f.changes * 1.4) + Math.min(12, fileLoc / 45)).toFixed(1));
      const risk = f.changes >= 4 || complexity >= 14 ? 'high' : f.changes >= 2 || complexity >= 8 ? 'med' : 'low';
      return {
        name: f.name,
        path: f.path.replace(/\\/g, '/'),
        changes: f.changes,
        contributors: f.contributors.size,
        loc: fileLoc,
        risk,
        complexity
      };
    })
    .sort((a, b) => b.changes - a.changes || b.complexity - a.complexity)
    .slice(0, 12);

  return {
    rootDir,
    commits,
    activityChart,
    contributors,
    sizeBuckets,
    hotspots
  };
}

/**
 * Walk local workspace files and calculate real LOC, complexity, language breakdown, and package.json manifests.
 */
function scanLocalWorkspaceFiles(rootDir = getLocalRepoRoot()) {
  const skipDirs = new Set(['node_modules', 'dist', 'build', '.git', '.next', 'coverage', 'assets']);
  const codeExts = new Map([
    ['.js', 'JavaScript'],
    ['.jsx', 'JavaScript'],
    ['.mjs', 'JavaScript'],
    ['.cjs', 'JavaScript'],
    ['.ts', 'TypeScript'],
    ['.tsx', 'TypeScript'],
    ['.py', 'Python'],
    ['.css', 'CSS'],
    ['.html', 'HTML'],
    ['.json', 'JSON']
  ]);

  const allFiles = [];
  const codeFiles = [];
  const packageManifests = [];
  const languageBytes = {};

  function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!skipDirs.has(entry.name)) walk(path.join(dir, entry.name));
      } else if (entry.isFile()) {
        const fullPath = path.join(dir, entry.name);
        const relPath = path.relative(rootDir, fullPath).replace(/\\/g, '/');
        allFiles.push(relPath);

        if (entry.name === 'package.json' || entry.name === 'requirements.txt' || entry.name === 'go.mod') {
          packageManifests.push({ path: relPath, fullPath });
        }

        const ext = path.extname(entry.name).toLowerCase();
        const lang = codeExts.get(ext);
        if (lang && lang !== 'JSON') {
          try {
            const stat = fs.statSync(fullPath);
            languageBytes[lang] = (languageBytes[lang] || 0) + stat.size;
            if (['.js', '.jsx', '.ts', '.tsx', '.py'].includes(ext)) {
              const content = fs.readFileSync(fullPath, 'utf8');
              const loc = content.split('\n').filter(l => l.trim() && !l.trim().startsWith('//')).length;
              const branchMatches = content.match(/\b(if|else\s+if|for|while|case|catch|switch)\b|\?\s*[^:]+:|&&|\|\|/g);
              const complexity = Math.max(1, branchMatches ? branchMatches.length : 1);
              codeFiles.push({
                name: entry.name,
                path: relPath,
                loc,
                complexity,
                content
              });
            }
          } catch (_) {}
        }
      }
    }
  }

  walk(rootDir);

  const totalBytes = Object.values(languageBytes).reduce((a, b) => a + b, 0);
  const languages = Object.entries(languageBytes)
    .map(([name, value]) => ({
      name,
      value,
      percentage: totalBytes > 0 ? Math.round((value / totalBytes) * 100) : 0
    }))
    .sort((a, b) => b.value - a.value);

  return {
    rootDir,
    allFiles,
    codeFiles,
    packageManifests,
    languages
  };
}

module.exports = {
  getLocalRepoRoot,
  isLocalRepoId,
  getLocalGitTelemetry,
  scanLocalWorkspaceFiles
};
