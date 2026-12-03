const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

// Robust .env discovery
const envPaths = [
  path.resolve(__dirname, '../../../.env'),
  path.resolve(__dirname, '../../.env'),
  path.resolve(process.cwd(), '.env')
];
for (const p of envPaths) {
  dotenv.config({ path: p });
}

// Initialize BullMQ Queue Processors
require('./processors/sync.processor');

console.log('====================================================');
console.log('⚡ DevOpsSec Background Worker Service v1.0.0');
console.log('⚡ Listening to BullMQ Queues: [repository-sync]');
console.log('====================================================');

const connectDB = async () => {
  try {
    const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/gitpulse';
    await mongoose.connect(uri);
    console.log('[Worker] 🍃 MongoDB Connected successfully to database:', mongoose.connection.name);
  } catch (error) {
    console.error('[Worker] ❌ MongoDB Connection Error:', error.message);
  }
};

connectDB();

// Periodic heartbeat so the terminal shows the worker is alive and listening
setInterval(() => {
  const time = new Date().toLocaleTimeString();
  console.log(`[Worker] 🟢 Heartbeat (${time}): Worker pool active | BullMQ: repository-sync | Memory: ${(process.memoryUsage().rss / 1024 / 1024).toFixed(1)}MB`);
}, 30000);
