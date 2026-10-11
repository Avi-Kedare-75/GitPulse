const Redis = require('ioredis');

const redisOptions = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  maxRetriesPerRequest: null,
  retryStrategy(times) {
    // Throttle reconnection attempts when Redis is offline
    return Math.min(times * 3000, 15000);
  }
};

const connection = new Redis(redisOptions);

let warned = false;
connection.on('error', (err) => {
  if (err.code === 'ECONNREFUSED') {
    if (!warned) {
      console.warn('[Redis] Redis server not detected at localhost:6379. Background queue jobs will pause until Redis starts.');
      warned = true;
    }
    return;
  }
  console.warn('[Redis] Connection error:', err.message);
});

module.exports = { connection };
