const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const dotenv = require('dotenv');
const passport = require('passport');
const connectDB = require('./config/db');
const setupPassport = require('./config/passport');
const authRoutes = require('./routes/auth.routes');

dotenv.config({ path: '../../.env' }); // Load from root

const app = express();
const PORT = process.env.PORT || 3000;

// Connect to MongoDB
connectDB();

// Middlewares
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());
app.use(cookieParser());
app.use(passport.initialize());

// Setup Auth Strategies
setupPassport();

// Routes
app.use('/api/auth', authRoutes);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', mockMode: process.env.MOCK_MODE === 'true' });
});

app.listen(PORT, () => {
  console.log(`API Server running on port ${PORT}`);
});
