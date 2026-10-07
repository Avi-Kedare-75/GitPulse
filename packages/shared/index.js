const { z } = require('zod');

const AppConstants = {
  HEALTH_WEIGHTS: {
    PR: 0.25,
    REVIEW: 0.20,
    CODE_STABILITY: 0.20,
    ISSUE: 0.15,
    RELEASE: 0.10,
    ACTIVITY: 0.10
  }
};

const AuthSchemas = {
  // Add zod schemas here for any validation needed
};

module.exports = {
  AppConstants,
  AuthSchemas
};
