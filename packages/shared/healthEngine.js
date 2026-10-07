/**
 * GitPulse Engineering Health Score Engine
 * Pure, unit-testable functions to calculate the health of a repository.
 */

const WEIGHTS = {
  PR_HEALTH: 0.25,
  REVIEW_HEALTH: 0.20,
  CODE_STABILITY: 0.20,
  ISSUE_HEALTH: 0.15,
  RELEASE_HEALTH: 0.10,
  ACTIVITY: 0.10
};

function calculatePRHealth(metrics) {
  const { avgCycleTimeHours, avgPrSizeLines } = metrics;
  let score = 100;
  if (avgCycleTimeHours > 24) {
    score -= Math.min(50, (avgCycleTimeHours - 24) * 0.5);
  }
  if (avgPrSizeLines > 400) {
    score -= Math.min(30, (avgPrSizeLines - 400) * 0.1);
  }
  return Math.max(0, Math.min(100, score));
}

function calculateReviewHealth(metrics) {
  const { timeToFirstReviewHours, reviewDistributionFactor } = metrics;
  let score = 100;
  if (timeToFirstReviewHours > 4) {
    score -= Math.min(40, (timeToFirstReviewHours - 4) * 1.5);
  }
  score -= (1 - reviewDistributionFactor) * 30;
  return Math.max(0, Math.min(100, score));
}

function calculateCodeStability(metrics) {
  const { bugFixRatio, revertRate } = metrics;
  let score = 100;
  score -= bugFixRatio * 100; 
  score -= revertRate * 200;  
  return Math.max(0, Math.min(100, score));
}

function calculateIssueHealth(metrics) {
  const { openIssues, avgResolutionTimeDays } = metrics;
  let score = 100;
  score -= Math.min(40, openIssues * 0.5);
  if (avgResolutionTimeDays > 7) {
    score -= Math.min(40, (avgResolutionTimeDays - 7) * 2);
  }
  return Math.max(0, Math.min(100, score));
}

function calculateReleaseHealth(metrics) {
  const { daysSinceLastRelease, releasesPerMonth } = metrics;
  let score = 100;
  if (daysSinceLastRelease > 14) {
    score -= Math.min(50, (daysSinceLastRelease - 14) * 2);
  }
  if (releasesPerMonth < 1) {
    score -= 30;
  }
  return Math.max(0, Math.min(100, score));
}

function calculateActivity(metrics) {
  const { commitsPerWeek, activeContributors } = metrics;
  let score = 50; 
  score += Math.min(25, commitsPerWeek * 0.5);
  score += Math.min(25, activeContributors * 2);
  return Math.max(0, Math.min(100, score));
}

function calculateOverallHealth(metrics) {
  const prHealth = calculatePRHealth(metrics);
  const reviewHealth = calculateReviewHealth(metrics);
  const codeStability = calculateCodeStability(metrics);
  const issueHealth = calculateIssueHealth(metrics);
  const releaseHealth = calculateReleaseHealth(metrics);
  const activity = calculateActivity(metrics);
  
  const totalScore = 
    (prHealth * WEIGHTS.PR_HEALTH) +
    (reviewHealth * WEIGHTS.REVIEW_HEALTH) +
    (codeStability * WEIGHTS.CODE_STABILITY) +
    (issueHealth * WEIGHTS.ISSUE_HEALTH) +
    (releaseHealth * WEIGHTS.RELEASE_HEALTH) +
    (activity * WEIGHTS.ACTIVITY);
    
  return {
    overall: Math.round(totalScore),
    subScores: {
      prHealth: Math.round(prHealth),
      reviewHealth: Math.round(reviewHealth),
      codeStability: Math.round(codeStability),
      issueHealth: Math.round(issueHealth),
      releaseHealth: Math.round(releaseHealth),
      activity: Math.round(activity)
    }
  };
}

module.exports = {
  calculateOverallHealth,
  calculatePRHealth,
  calculateReviewHealth,
  calculateCodeStability,
  calculateIssueHealth,
  calculateReleaseHealth,
  calculateActivity,
  WEIGHTS
};
