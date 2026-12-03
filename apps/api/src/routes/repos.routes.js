const express = require('express');
const { requireAuth } = require('../middlewares/auth.middleware');
const {
  getVulnerabilityReport,
  getVulnerabilityReportHtml,
  getVulnerabilityReportExport
} = require('../controllers/vulnerability.controller');
const {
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
} = require('../controllers/repos.controller');

const router = express.Router();

router.use(requireAuth);
router.get('/', getMyRepos);
router.post('/analyze', analyzeRepo);
router.post('/:id/sync', syncRepo);
router.get('/:id/metrics', getRepoMetrics);
router.get('/:id/engineering', getRepoEngineering);
router.get('/:id/codebase', getRepoCodebase);
router.get('/:id/file', getFileDetails);
router.get('/:id/hotspots', getRepoHotspots);
router.get('/:id/architecture', getRepoArchitecture);
router.get('/:id/database', getRepoDatabase);
router.get('/:id/dependencies', getRepoDependencies);
router.get('/:id/vulnerabilities', getVulnerabilityReport);
router.get('/:id/vulnerabilities/html', getVulnerabilityReportHtml);
router.get('/:id/vulnerabilities/export', getVulnerabilityReportExport);

module.exports = router;
