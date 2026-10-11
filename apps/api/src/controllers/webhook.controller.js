const crypto = require('crypto');
const { Queue } = require('bullmq');

const connection = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  maxRetriesPerRequest: null,
  retryStrategy: () => null
};

const syncQueue = new Queue('repository-sync', { connection });
syncQueue.on('error', () => { /* Suppress unhandled ECONNREFUSED when Redis is down */ });

const verifyGitHubWebhook = (req, res, next) => {
  const signature = req.headers['x-hub-signature-256'];
  if (!signature) {
    return res.status(401).send('No signature found');
  }

  if (process.env.MOCK_MODE === 'true' && !process.env.GITHUB_WEBHOOK_SECRET) {
    return next();
  }

  const payload = JSON.stringify(req.body);
  const hmac = crypto.createHmac('sha256', process.env.GITHUB_WEBHOOK_SECRET || 'secret');
  const digest = 'sha256=' + hmac.update(payload).digest('hex');

  if (signature !== digest) {
    return res.status(401).send('Invalid signature');
  }

  next();
};

const handlePush = async (req, res) => {
  const payload = req.body;
  
  if (payload.repository) {
    const repoId = payload.repository.id.toString();
    const owner = payload.repository.owner.login;
    const name = payload.repository.name;
    
    console.log(`Webhook received for ${owner}/${name}`);

    await syncQueue.add('sync', {
      repositoryId: repoId,
      owner,
      repo: name,
      event: 'push'
    });
    
    try {
      const { getIo } = require('../socket');
      const io = getIo();
      io.to(`repo:${repoId}`).emit('repo:updated', { type: 'push', message: 'New commits detected - analyzing...' });
    } catch(e) {
      console.error('Socket not initialized', e);
    }

    return res.status(200).json({ status: 'queued' });
  }
  
  res.status(200).send('Ignored');
};

module.exports = { verifyGitHubWebhook, handlePush };
