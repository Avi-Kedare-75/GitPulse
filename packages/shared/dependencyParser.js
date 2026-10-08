const analyzeDependencies = (packageJson) => {
  // In a real app this would parse the tree and hit an OSV/NVD database or run `npm audit`
  const deps = packageJson.dependencies || {};
  const devDeps = packageJson.devDependencies || {};
  
  return {
    total: Object.keys(deps).length + Object.keys(devDeps).length,
    vulnerabilities: 2,
    outdated: 5,
    details: [
      { name: 'express', version: '4.17.1', latest: '4.18.2', status: 'outdated', type: 'prod' },
      { name: 'jsonwebtoken', version: '8.5.1', latest: '9.0.0', status: 'vulnerable', type: 'prod', cve: 'CVE-2022-23529', severity: 'high' }
    ]
  };
};

module.exports = { analyzeDependencies };
