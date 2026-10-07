const { Worker } = require('bullmq');
const { connection } = require('../config/redis');

const syncWorker = new Worker('repository-sync', async job => {
  const { repositoryId, owner, repo } = job.data;
  
  console.log(`[Worker] Starting sync for ${owner}/${repo} (ID: ${repositoryId})`);
  
  await job.updateProgress(10);
  await new Promise(r => setTimeout(r, 1000));
  
  await job.updateProgress(50);
  await new Promise(r => setTimeout(r, 1000));
  
  console.log(`[Worker] Completed sync for ${owner}/${repo}`);
  await job.updateProgress(100);
  
  return { status: 'success', syncedCommits: 42 };
}, { connection });

syncWorker.on('completed', job => {
  console.log(`Job ${job.id} has completed!`);
});

syncWorker.on('failed', (job, err) => {
  console.error(`Job ${job.id} has failed with ${err.message}`);
});

module.exports = syncWorker;
