const express = require('express');
const { requireAuth } = require('../middlewares/auth.middleware');
const { askAi, getChatHistory, clearChatHistory } = require('../controllers/ai.controller');

const router = express.Router();

router.use(requireAuth);
router.get('/chat/:repoId', getChatHistory);
router.delete('/chat/:repoId', clearChatHistory);
router.post('/ask', askAi);

module.exports = router;
