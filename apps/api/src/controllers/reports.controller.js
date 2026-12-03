const { Queue } = require('bullmq');
const Redis = require('ioredis');
const VulnerabilityReport = require('../models/VulnerabilityReport');
const RepoAnalysis = require('../models/RepoAnalysis');
const User = require('../models/User');
const { buildReport } = require('./vulnerability.controller');
const {
  fetchOpenCve,
  reportToHtml,
  reportToMarkdown,
  reportToCsv
} = require('@gitpulse/shared/vulnerabilityScanner');
const { parseRepoIdentifier } = require('@gitpulse/shared/githubClient');

const redisConfig = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
  maxRetriesPerRequest: null,
  retryStrategy: () => null
};

const syncQueue = new Queue('repository-sync', { connection: redisConfig });
syncQueue.on('error', () => {});

/**
 * List saved vulnerability reports across all projects + portfolio summary.
 */
const listReports = async (req, res) => {
  try {
    const repoFilter = req.query.repoId ? { repoId: decodeURIComponent(req.query.repoId) } : {};
    const reports = await VulnerabilityReport.find(repoFilter)
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const uniqueRepos = new Set(reports.map(r => r.repoId));
    const portfolioSummary = reports.reduce((acc, r) => {
      acc.totalVulnerablePackages += r.totals?.vulnerablePackages || 0;
      acc.totalAdvisories += r.totals?.vulnerabilities || 0;
      acc.critical += r.severitySummary?.critical || 0;
      acc.high += r.severitySummary?.high || 0;
      acc.medium += r.severitySummary?.medium || 0;
      acc.low += r.severitySummary?.low || 0;
      return acc;
    }, {
      totalReports: reports.length,
      uniqueRepos: uniqueRepos.size,
      totalVulnerablePackages: 0,
      totalAdvisories: 0,
      critical: 0,
      high: 0,
      medium: 0,
      low: 0
    });

    res.json({ reports, portfolioSummary });
  } catch (err) {
    console.error('Failed to list vulnerability reports:', err);
    res.status(500).json({ error: 'Failed to list reports: ' + err.message });
  }
};

/**
 * Generate a vulnerability report for any repository (directly or via BullMQ worker).
 */
const generateReport = async (req, res) => {
  try {
    const { repoId = 'demo', vendor = '', product = '', search = '', useWorker = false } = req.body || {};
    const decodedRepoId = decodeURIComponent(String(repoId).trim() || 'demo');

    if (useWorker) {
      const fullUser = req.user?._id && req.user._id !== 'demo-123'
        ? await User.findById(req.user._id).catch(() => null)
        : null;
      const accessToken = fullUser?.accessToken || req.user?.accessToken;
      const fallbackOwner = fullUser?.username || req.user?.username || 'local';
      const isLocal = ['demo', 'local', 'local/gitpulse', 'gitpulse'].includes(decodedRepoId.toLowerCase());
      const { owner, repo } = isLocal
        ? { owner: 'local', repo: 'gitpulse' }
        : parseRepoIdentifier(decodedRepoId, fallbackOwner);

      const job = await syncQueue.add('generate-report', {
        jobType: 'generate-report',
        repositoryId: isLocal ? 'demo' : `${owner}/${repo}`,
        owner,
        repo,
        vendor: String(vendor || '').trim(),
        product: String(product || '').trim(),
        search: String(search || '').trim(),
        accessToken,
        event: 'manual_report_generation'
      });

      return res.json({
        queued: true,
        jobId: job.id,
        repoId: isLocal ? 'demo' : `${owner}/${repo}`,
        message: 'Report generation job queued to BullMQ Worker'
      });
    }

    req.params = { id: encodeURIComponent(decodedRepoId) };
    req.query = { ...req.query, vendor, product, search };
    const report = await buildReport(req, { save: true, triggeredBy: 'manual' });
    res.json({ queued: false, report });
  } catch (err) {
    console.error('Failed to generate report:', err);
    res.status(500).json({ error: 'Failed to generate report: ' + err.message });
  }
};

/**
 * Get a single saved vulnerability report by ID.
 */
const getReportById = async (req, res) => {
  try {
    const report = await VulnerabilityReport.findById(req.params.reportId).lean();
    if (!report) return res.status(404).json({ error: 'Report not found' });
    res.json(report);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch report: ' + err.message });
  }
};

/**
 * Download or render a saved report in html, md, csv, or json format.
 */
const downloadReportById = async (req, res) => {
  try {
    const report = await VulnerabilityReport.findById(req.params.reportId).lean();
    if (!report) return res.status(404).json({ error: 'Report not found' });

    const format = String(req.query.format || 'html').toLowerCase();
    const safeName = String(report.repository || 'report').replace(/[^a-zA-Z0-9._-]+/g, '_');

    if (format === 'html') {
      if (req.query.download === '1') {
        res.setHeader('Content-Disposition', `attachment; filename="${safeName}-report.html"`);
      }
      return res.type('html').send(reportToHtml(report));
    }
    if (format === 'md' || format === 'markdown') {
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}-report.md"`);
      return res.type('text/markdown; charset=utf-8').send(reportToMarkdown(report));
    }
    if (format === 'csv') {
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}-report.csv"`);
      return res.type('text/csv; charset=utf-8').send(reportToCsv(report));
    }

    res.setHeader('Content-Disposition', `attachment; filename="${safeName}-report.json"`);
    return res.json(report);
  } catch (err) {
    res.status(500).json({ error: 'Failed to export report: ' + err.message });
  }
};

/**
 * Delete a saved report by ID.
 */
const deleteReportById = async (req, res) => {
  try {
    const deleted = await VulnerabilityReport.findByIdAndDelete(req.params.reportId);
    if (!deleted) return res.status(404).json({ error: 'Report not found' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete report: ' + err.message });
  }
};

/**
 * Query OpenCVE live feed (https://app.opencve.io/cve/?vendor=opencv etc.).
 */
const searchOpenCve = async (req, res) => {
  try {
    const vendor = String(req.query.vendor || '').trim();
    const product = String(req.query.product || '').trim();
    const search = String(req.query.search || req.query.q || '').trim();
    const page = parseInt(req.query.page || '1', 10) || 1;

    if (!vendor && !product && !search) {
      return res.status(400).json({ error: 'Provide at least one of vendor, product, or search query' });
    }

    const data = await fetchOpenCve({ vendor, product, search, page });
    res.json({
      vendor: vendor || null,
      product: product || null,
      search: search || null,
      page,
      count: data.cves.length,
      sourceUrl: data.sourceUrl,
      cves: data.cves
    });
  } catch (err) {
    console.error('OpenCVE search failed:', err);
    res.status(502).json({ error: 'OpenCVE lookup failed: ' + err.message });
  }
};

/**
 * Inspect real BullMQ queue status, Redis connection, and recent worker job snapshots.
 */
const getWorkersStatus = async (req, res) => {
  let redisOnline = false;
  const pingClient = new Redis({ ...redisConfig, connectTimeout: 1500 });
  pingClient.on('error', () => {});

  try {
    const pong = await pingClient.ping();
    redisOnline = pong === 'PONG';
  } catch (_) {
    redisOnline = false;
  } finally {
    pingClient.disconnect();
  }

  let counts = { waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0 };
  let recentJobs = [];
  let activeWorkers = 0;

  if (redisOnline) {
    try {
      const [jobCounts, workersList, completed, failed, active, waiting] = await Promise.all([
        syncQueue.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed'),
        syncQueue.getWorkers().catch(() => []),
        syncQueue.getJobs(['completed'], 0, 5),
        syncQueue.getJobs(['failed'], 0, 3),
        syncQueue.getJobs(['active'], 0, 5),
        syncQueue.getJobs(['waiting'], 0, 5)
      ]);
      counts = jobCounts;
      activeWorkers = Array.isArray(workersList) ? workersList.length : 0;

      recentJobs = [...active, ...waiting, ...completed, ...failed]
        .map(j => ({
          id: j.id,
          name: j.name,
          repoId: j.data?.repositoryId || `${j.data?.owner}/${j.data?.repo}`,
          event: j.data?.event || 'sync',
          progress: j.progress || 0,
          state: j.finishedOn ? (j.failedReason ? 'failed' : 'completed') : (j.processedOn ? 'active' : 'waiting'),
          failedReason: j.failedReason || null,
          timestamp: j.timestamp,
          finishedOn: j.finishedOn || null
        }))
        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
        .slice(0, 10);
    } catch (_) {}
  }

  const recentAnalyses = await RepoAnalysis.find()
    .sort({ syncedAt: -1 })
    .limit(8)
    .select('repoId status health.overall dependencies.vulnerable dependencies.total syncedAt durationMs')
    .lean()
    .catch(() => []);

  res.json({
    redisOnline,
    queue: 'repository-sync',
    activeWorkers,
    counts,
    recentJobs,
    recentAnalyses
  });
};

module.exports = {
  listReports,
  generateReport,
  getReportById,
  downloadReportById,
  deleteReportById,
  searchOpenCve,
  getWorkersStatus
};
