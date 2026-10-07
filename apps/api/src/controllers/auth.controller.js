const { generateToken } = require('../utils/jwt');
const User = require('../models/User');

const githubCallback = (req, res) => {
  const token = generateToken(req.user._id);
  
  res.cookie('jwt', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  });

  res.redirect(process.env.FRONTEND_URL || 'http://localhost:5173');
};

const getMe = async (req, res) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  res.json({ user: req.user });
};

const logout = (req, res) => {
  res.clearCookie('jwt');
  res.json({ message: 'Logged out successfully' });
};

const demoLogin = async (req, res) => {
  if (process.env.MOCK_MODE !== 'true') {
    return res.status(403).json({ error: 'Demo mode is disabled' });
  }
  
  let user = await User.findOne({ githubId: 'demo-user-123' });
  if (!user) {
    user = await User.create({
      githubId: 'demo-user-123',
      username: 'demo_user',
      displayName: 'Demo User',
      avatarUrl: 'https://avatars.githubusercontent.com/u/9919?s=200&v=4',
      accessToken: 'demo_token'
    });
  }

  const token = generateToken(user._id);
  
  res.cookie('jwt', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000
  });

  res.json({ message: 'Demo login successful', user });
};

module.exports = { githubCallback, getMe, logout, demoLogin };
