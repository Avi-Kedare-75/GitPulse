const { Queue } = require('bullmq');
const { connection } = require('../config/redis');

const syncQueue = new Queue('repository-sync', { connection });
const codeAnalysisQueue = new Queue('code-analysis', { connection });
const aiAnalysisQueue = new Queue('ai-analysis', { connection });

module.exports = {
  syncQueue,
  codeAnalysisQueue,
  aiAnalysisQueue
};
