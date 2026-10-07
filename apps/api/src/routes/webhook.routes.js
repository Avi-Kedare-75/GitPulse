const express = require('express');
const { verifyGitHubWebhook, handlePush } = require('../controllers/webhook.controller');

const router = express.Router();

router.post('/github', express.json(), verifyGitHubWebhook, handlePush);

module.exports = router;
