const { Server } = require('socket.io');
const { QueueEvents } = require('bullmq');

let io;
let queueEvents;

const initSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost:5173',
      credentials: true
    }
  });

  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);

    socket.on('subscribe', ({ repositoryId }) => {
      if (repositoryId) {
        socket.join(`repo:${repositoryId}`);
      }
    });

    socket.on('unsubscribe', ({ repositoryId }) => {
      if (repositoryId) {
        socket.leave(`repo:${repositoryId}`);
      }
    });

    socket.on('disconnect', () => {
      console.log('Client disconnected:', socket.id);
    });
  });

  // Bridge BullMQ worker QueueEvents -> Socket.IO live broadcasts
  try {
    const connection = {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
      maxRetriesPerRequest: null,
      retryStrategy: (times) => Math.min(times * 3000, 15000)
    };
    queueEvents = new QueueEvents('repository-sync', { connection });
    queueEvents.on('error', () => {});

    queueEvents.on('progress', ({ jobId, data }) => {
      const progress = typeof data === 'number' ? data : (data?.progress ?? 0);
      const step = typeof data === 'object' && data?.step ? data.step : 'Processing repository telemetry...';
      const repoId = typeof data === 'object' ? data?.repoId : null;
      const payload = { jobId, progress, step, repoId };
      if (repoId) io.to(`repo:${repoId}`).emit('analysis:progress', payload);
      io.emit('worker:progress', payload);
    });

    queueEvents.on('completed', ({ jobId, returnvalue }) => {
      let parsed = returnvalue;
      if (typeof returnvalue === 'string') {
        try { parsed = JSON.parse(returnvalue); } catch (_) {}
      }
      const repoId = parsed?.repoId || null;
      const payload = {
        jobId,
        type: parsed?.jobType || 'sync',
        repoId,
        reportId: parsed?.reportId || null,
        message: parsed?.message || `Worker job #${jobId} completed`
      };
      if (repoId) io.to(`repo:${repoId}`).emit('repo:updated', payload);
      io.emit('worker:completed', payload);
      if (parsed?.jobType === 'generate-report') {
        io.emit('report:generated', payload);
      }
    });

    queueEvents.on('failed', ({ jobId, failedReason }) => {
      io.emit('worker:failed', { jobId, error: failedReason });
    });
  } catch (err) {
    console.warn('Socket QueueEvents bridge inactive:', err.message);
  }

  return io;
};

const getIo = () => {
  if (!io) {
    throw new Error('Socket.io not initialized');
  }
  return io;
};

module.exports = { initSocket, getIo };
