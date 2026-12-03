const { Octokit } = require('octokit');

let patKnownInvalid = false;

/**
 * Resolve the best available Octokit instance.
 * Ignores placeholder 'demo_token' and skips GITHUB_PAT if it previously failed with 401.
 */
function createOctokit(accessToken) {
  if (accessToken && accessToken !== 'demo_token') {
    return new Octokit({ auth: accessToken });
  }
  if (process.env.GITHUB_PAT && !patKnownInvalid) {
    return new Octokit({ auth: process.env.GITHUB_PAT });
  }
  return new Octokit();
}

/**
 * Execute a GitHub API callback with automatic unauthenticated fallback if a token
 * (such as an expired GITHUB_PAT) returns 401 Bad Credentials on public repos.
 */
async function withOctokit(accessToken, fn) {
  const client = createOctokit(accessToken);
  try {
    return await fn(client);
  } catch (err) {
    if (err?.status === 401) {
      if (!accessToken || accessToken === 'demo_token') {
        patKnownInvalid = true;
      }
      const anonClient = new Octokit();
      return await fn(anonClient);
    }
    throw err;
  }
}

/**
 * Parse "owner/repo" or full GitHub URL into { owner, repo }.
 */
function parseRepoIdentifier(repoFullName, fallbackOwner = 'local') {
  const cleaned = String(repoFullName || '')
    .replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
  const parts = cleaned.split('/').filter(Boolean);
  if (parts.length >= 2) {
    return { owner: parts[0], repo: parts[1] };
  }
  return { owner: fallbackOwner, repo: parts[0] || 'gitpulse' };
}

module.exports = {
  createOctokit,
  withOctokit,
  parseRepoIdentifier
};
