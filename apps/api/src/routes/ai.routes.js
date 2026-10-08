const express = require('express');
const { requireAuth } = require('../middlewares/auth.middleware');
const { askAi } = require('../controllers/ai.controller');

const router = express.Router();

router.use(requireAuth);
router.post('/ask', askAi);

module.exports = router;
