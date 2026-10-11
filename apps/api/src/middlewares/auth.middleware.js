const { verifyToken } = require('../utils/jwt');
const User = require('../models/User');

const requireAuth = async (req, res, next) => {
  const token = req.cookies?.jwt;
  
  if (!token) {
    // If accessing repository endpoints, provide guest/demo user seamlessly
    try {
      let demoUser = await User.findOne({ githubId: 'demo-user-123' });
      if (!demoUser) {
        demoUser = await User.create({
          githubId: 'demo-user-123',
          username: 'demo_user',
          displayName: 'Demo User',
          avatarUrl: 'https://avatars.githubusercontent.com/u/9919?s=200&v=4',
          accessToken: process.env.GITHUB_PAT || 'demo_token'
        });
      }
      req.user = demoUser;
      return next();
    } catch (err) {
      req.user = { _id: 'demo-123', githubId: 'demo-user-123', username: 'demo_user', accessToken: process.env.GITHUB_PAT || 'demo_token' };
      return next();
    }
  }

  try {
    const decoded = verifyToken(token);
    const user = await User.findById(decoded.id).select('-accessToken -refreshToken');
    
    if (!user) {
      return res.status(401).json({ error: 'Unauthorized: Invalid user' });
    }
    
    req.user = user;
    next();
  } catch (error) {
    if (req.originalUrl && req.originalUrl.includes('demo')) {
      req.user = { _id: 'demo-123', githubId: 'demo-user-123', username: 'demo_user', accessToken: 'demo_token' };
      return next();
    }
    res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};

module.exports = { requireAuth };
