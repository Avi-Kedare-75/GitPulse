const express = require('express');
const { requireAuth } = require('../middlewares/auth.middleware');
const { getRepoMetrics } = require('../controllers/repos.controller');

const router = express.Router();

router.use(requireAuth);
router.get('/:id/metrics', getRepoMetrics);

module.exports = router;
