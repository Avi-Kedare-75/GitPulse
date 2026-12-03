const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const dotenv = require('dotenv');
const passport = require('passport');
const connectDB = require('./config/db');
const setupPassport = require('./config/passport');
const authRoutes = require('./routes/auth.routes');
const reposRoutes = require('./routes/repos.routes');
const reportsRoutes = require('./routes/reports.routes');
const webhookRoutes = require('./routes/webhook.routes');
const aiRoutes = require('./routes/ai.routes');
const { initSocket } = require('./socket');
const { initGemini } = require('@gitpulse/shared/geminiClient');

dotenv.config({ path: '../../.env' }); // Load from root

initGemini(process.env.GEMINI_API_KEY);

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 3000;

connectDB();

app.use(helmet({
  contentSecurityPolicy: false
}));
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));

initSocket(server);

app.use(express.json());
app.use(cookieParser());
app.use(passport.initialize());

setupPassport();

app.use('/api/auth', authRoutes);
app.use('/api/repos', reposRoutes);
app.use('/api', reportsRoutes);
app.use('/api/webhooks', webhookRoutes);
app.use('/api/ai', aiRoutes);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', mockMode: false });
});

server.listen(PORT, () => {
  console.log(`API Server running on port ${PORT}`);
});
