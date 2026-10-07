const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: '../../.env' });

// Initialize Processors
require('./processors/sync.processor');

console.log('Worker processes started and listening to Redis queues.');

const connectDB = async () => {
  try {
    const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/gitpulse';
    await mongoose.connect(uri);
    console.log('Worker: MongoDB Connected');
  } catch (error) {
    console.error('MongoDB Connection Error:', error);
  }
};

connectDB();
