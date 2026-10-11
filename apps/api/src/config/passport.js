const passport = require('passport');
const GitHubStrategy = require('passport-github2').Strategy;
const User = require('../models/User');

const setupPassport = () => {
  if (process.env.MOCK_MODE === 'true' && !process.env.GITHUB_CLIENT_ID) {
    console.warn('MOCK_MODE is enabled, skipping GitHub OAuth setup');
    return;
  }

  passport.use(new GitHubStrategy({
    clientID: process.env.GITHUB_CLIENT_ID,
    clientSecret: process.env.GITHUB_CLIENT_SECRET,
    callbackURL: process.env.GITHUB_CALLBACK_URL,
    scope: ['repo', 'read:user'],
    scopeSeparator: ' ',
    customHeaders: { 'User-Agent': 'GitPulse-App' }
  },
  async function(accessToken, refreshToken, profile, done) {
    try {
      let user = await User.findOne({ githubId: profile.id });
      if (!user) {
        user = await User.create({
          githubId: profile.id,
          username: profile.username,
          displayName: profile.displayName || profile.username,
          avatarUrl: profile.photos && profile.photos.length > 0 ? profile.photos[0].value : '',
          accessToken, // Should encrypt in prod
          refreshToken
        });
      } else {
        user.accessToken = accessToken;
        user.refreshToken = refreshToken;
        await user.save();
      }
      return done(null, user);
    } catch (err) {
      return done(err);
    }
  }));
};

module.exports = setupPassport;
