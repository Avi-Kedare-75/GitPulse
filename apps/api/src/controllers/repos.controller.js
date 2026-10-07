const { calculateOverallHealth } = require('@gitpulse/shared/healthEngine');

const MOCK_METRICS = {
  avgCycleTimeHours: 18,
  avgPrSizeLines: 250,
  timeToFirstReviewHours: 3.5,
  reviewDistributionFactor: 0.8,
  bugFixRatio: 0.15,
  revertRate: 0.05,
  openIssues: 12,
  avgResolutionTimeDays: 5,
  daysSinceLastRelease: 8,
  releasesPerMonth: 2,
  commitsPerWeek: 45,
  activeContributors: 6
};

const getRepoMetrics = (req, res) => {
  const { id } = req.params;
  
  if (process.env.MOCK_MODE !== 'true') {
    return res.status(501).json({ error: 'Real DB not implemented until Phase 5' });
  }

  const health = calculateOverallHealth(MOCK_METRICS);

  res.json({
    id,
    name: 'gitpulse-backend',
    health,
    kpis: {
      prCycleTime: { value: '18h', trend: -2, trendDirection: 'down' },
      reviewTime: { value: '3.5h', trend: -0.5, trendDirection: 'down' },
      stalePrs: { value: 3, trend: 1, trendDirection: 'up' },
      openIssues: { value: 12, trend: -4, trendDirection: 'down' },
      releaseFreq: { value: '2/mo', trend: 0, trendDirection: 'flat' }
    },
    activityChart: [
      { date: 'Mon', commits: 12, prs: 3 },
      { date: 'Tue', commits: 18, prs: 5 },
      { date: 'Wed', commits: 15, prs: 4 },
      { date: 'Thu', commits: 22, prs: 7 },
      { date: 'Fri', commits: 19, prs: 6 },
      { date: 'Sat', commits: 4, prs: 1 },
      { date: 'Sun', commits: 2, prs: 0 },
    ],
    insights: [
      { id: 1, title: 'Review Bottleneck Detected', severity: 'high', description: 'Alice has reviewed 65% of all PRs this week.', action: 'Redistribute reviews' },
      { id: 2, title: 'Code Stability Improving', severity: 'low', description: 'Bug-fix PR ratio decreased by 5% this month.', action: 'Keep it up' }
    ]
  });
};

module.exports = {
  getRepoMetrics
};
