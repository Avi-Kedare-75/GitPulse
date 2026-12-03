const express = require('express');
const { requireAuth } = require('../middlewares/auth.middleware');
const {
  listReports,
  generateReport,
  getReportById,
  downloadReportById,
  deleteReportById,
  searchOpenCve,
  getWorkersStatus
} = require('../controllers/reports.controller');

const router = express.Router();

router.use(requireAuth);
router.get('/reports', listReports);
router.post('/reports/generate', generateReport);
router.get('/reports/:reportId', getReportById);
router.get('/reports/:reportId/download', downloadReportById);
router.delete('/reports/:reportId', deleteReportById);
router.get('/opencve/search', searchOpenCve);
router.get('/workers/status', getWorkersStatus);

module.exports = router;
