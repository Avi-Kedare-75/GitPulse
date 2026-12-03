const {
  parseManifestContent,
  enrichDependencies,
  buildVulnerabilityReport,
  fetchOpenCve
} = require('./vulnerabilityScanner');

/**
 * Real dependency & vulnerability analyzer (OSV.dev + npm Registry + OpenCVE).
 */
const analyzeDependencies = async (packageJson, repoName = 'workspace', openCveVendor = '') => {
  const deps = parseManifestContent('package.json', JSON.stringify(packageJson || {}));
  const { data, stats, vulnMap } = await enrichDependencies(deps);
  const opencve = openCveVendor ? await fetchOpenCve({ vendor: openCveVendor }).catch(() => null) : null;
  const report = buildVulnerabilityReport(repoName, data, vulnMap, opencve);
  return {
    ...stats,
    details: data,
    report
  };
};

module.exports = { analyzeDependencies };
