const express = require('express');
const passport = require('passport');
const { githubCallback, getMe, logout, demoLogin } = require('../controllers/auth.controller');
const { requireAuth } = require('../middlewares/auth.middleware');

const router = express.Router();

router.get('/github', passport.authenticate('github', { scope: ['repo', 'read:user'] }));

router.get('/github/callback', 
  passport.authenticate('github', { session: false, failureRedirect: '/login' }), 
  githubCallback
);

router.get('/me', requireAuth, getMe);
router.post('/logout', logout);
router.post('/demo', demoLogin);

module.exports = router;
