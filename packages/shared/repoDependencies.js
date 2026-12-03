const fs = require('fs');
const path = require('path');
const { withOctokit, parseRepoIdentifier } = require('./githubClient');
const { getLocalRepoRoot, isLocalRepoId, scanLocalWorkspaceFiles } = require('./localGitAnalyzer');
const { parseManifestContent } = require('./vulnerabilityScanner');

const MANIFEST_NAMES = new Set([
  'package.json',
  'requirements.txt',
  'pyproject.toml',
  'go.mod',
  'cargo.toml',
  'cmakelists.txt'
]);

/**
 * Deduplicate dependency rows by ecosystem + name (preferring production dependencies over dev).
 */
function deduplicateDeps(rawDeps) {
  const map = new Map();
  for (const dep of rawDeps) {
    const key = `${dep.ecosystem || 'npm'}:${dep.name}`;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, dep);
    } else if (existing.type !== 'dependencies' && dep.type === 'dependencies') {
      map.set(key, dep);
    }
  }
  return Array.from(map.values());
}

/**
 * Collect real dependency manifest entries from either the local workspace
 * or a remote GitHub repository via Octokit.
 */
async function collectRepoDependencies({ repoId, accessToken, fallbackOwner = 'local' }) {
  const decoded = decodeURIComponent(repoId || 'demo');

  if (isLocalRepoId(decoded)) {
    const rootDir = getLocalRepoRoot();
    const { packageManifests } = scanLocalWorkspaceFiles(rootDir);
    const rawDeps = [];

    for (const m of packageManifests) {
      try {
        const content = fs.readFileSync(m.fullPath, 'utf8');
        rawDeps.push(...parseManifestContent(m.path, content));
      } catch (_) {}
    }

    // Also inspect top-level workspace CMake/Python files if present
    for (const extraName of ['requirements.txt', 'pyproject.toml', 'CMakeLists.txt']) {
      const p = path.join(rootDir, extraName);
      if (fs.existsSync(p)) {
        try {
          rawDeps.push(...parseManifestContent(extraName, fs.readFileSync(p, 'utf8')));
        } catch (_) {}
      }
    }

    return {
      repoName: 'GitPulse (Local Workspace)',
      deps: deduplicateDeps(rawDeps)
    };
  }

  const { owner, repo } = parseRepoIdentifier(decoded, fallbackOwner);
  const fullName = `${owner}/${repo}`;

  return withOctokit(accessToken, async (octokit) => {
    const { data: repoData } = await octokit.rest.repos.get({ owner, repo });
    const { data: treeData } = await octokit.rest.git.getTree({
      owner,
      repo,
      tree_sha: repoData.default_branch,
      recursive: 'true'
    });

    const manifestFiles = (treeData.tree || [])
      .filter(f => {
        if (f.type !== 'blob') return false;
        const lower = f.path.toLowerCase();
        if (lower.includes('node_modules/') || lower.includes('vendor/') || lower.includes('.git/') || lower.includes('3rdparty/')) return false;
        const base = path.posix.basename(lower);
        return MANIFEST_NAMES.has(base);
      })
      .sort((a, b) => a.path.split('/').length - b.path.split('/').length || a.path.localeCompare(b.path))
      .slice(0, 12);

    const rawDeps = [];
    await Promise.all(manifestFiles.map(async (file) => {
      try {
        const { data: fileData } = await octokit.rest.repos.getContent({ owner, repo, path: file.path });
        if (!fileData?.content) return;
        const content = Buffer.from(fileData.content, 'base64').toString('utf8');
        rawDeps.push(...parseManifestContent(file.path, content));
      } catch (_) {}
    }));

    return {
      repoName: fullName,
      deps: deduplicateDeps(rawDeps)
    };
  });
}

module.exports = {
  collectRepoDependencies,
  deduplicateDeps
};
