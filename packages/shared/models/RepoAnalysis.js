const mongoose = require('mongoose');

const repoAnalysisSchema = new mongoose.Schema({
  repoId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  owner: { type: String, required: true },
  repo: { type: String, required: true },
  defaultBranch: { type: String, default: 'main' },
  metadata: {
    stars: { type: Number, default: 0 },
    forks: { type: Number, default: 0 },
    openIssues: { type: Number, default: 0 },
    language: { type: String, default: 'JavaScript' }
  },
  health: {
    overall: { type: Number, default: 85 },
    maintainabilityIndex: { type: Number, default: 85 },
    cyclomaticComplexity: { type: Number, default: 2.5 },
    totalLoc: { type: Number, default: 0 },
    debtHours: { type: Number, default: 0 },
    subScores: {
      prHealth: { type: Number, default: 85 },
      reviewHealth: { type: Number, default: 80 },
      codeStability: { type: Number, default: 90 },
      issueHealth: { type: Number, default: 85 },
      releaseHealth: { type: Number, default: 75 },
      activity: { type: Number, default: 80 }
    }
  },
  treeStats: {
    totalFiles: { type: Number, default: 0 },
    codeFiles: { type: Number, default: 0 }
  },
  hotspots: [{
    name: String,
    path: String,
    changes: Number,
    risk: { type: String, default: 'medium' },
    complexity: Number
  }],
  dependencies: {
    total: { type: Number, default: 0 },
    vulnerable: { type: Number, default: 0 },
    packages: [String]
  },
  database: {
    detected: { type: Boolean, default: false },
    stack: [String],
    models: [{
      name: String,
      fields: Number
    }]
  },
  architecture: {
    framework: String,
    detectedLayers: [String],
    description: String
  },
  status: {
    type: String,
    enum: ['pending', 'syncing', 'completed', 'failed'],
    default: 'completed'
  },
  syncedAt: { type: Date, default: Date.now },
  durationMs: { type: Number, default: 0 }
}, {
  timestamps: true
});

module.exports = mongoose.models.RepoAnalysis || mongoose.model('RepoAnalysis', repoAnalysisSchema);
