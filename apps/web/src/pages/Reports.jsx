import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import {
  ShieldAlert, FileText, Download, ExternalLink, Search, RefreshCw,
  Trash2, CheckCircle2, AlertTriangle, Cpu, Copy, Check, Globe,
  Layers, Activity, Terminal
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from 'recharts';
import { io } from 'socket.io-client';

const API_BASE = 'http://localhost:3000';

const SEV_STYLES = {
  critical: 'bg-red-500/20 text-red-300 border-red-500/40',
  high: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
  medium: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  low: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
  unknown: 'bg-muted text-muted-foreground border-border'
};

const SEV_COLORS = {
  critical: '#ef4444',
  high: '#f97316',
  medium: '#f59e0b',
  low: '#3b82f6',
  unknown: '#64748b'
};

const OPEN_CVE_PRESETS = ['opencv', 'openssl', 'ffmpeg', 'expressjs', 'lodash', 'nodejs', 'python'];

const Reports = () => {
  const { repoId } = useParams();
  const [activeTab, setActiveTab] = useState('generator'); // 'generator' | 'opencve' | 'history'

  // Report Generator form state
  const [targetRepo, setTargetRepo] = useState(repoId || 'demo');
  const [vendor, setVendor] = useState(repoId?.toLowerCase().includes('opencv') ? 'opencv' : '');
  const [product, setProduct] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [generating, setGenerating] = useState(false);
  const [workerProgress, setWorkerProgress] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  // Active report & saved history
  const [activeReport, setActiveReport] = useState(null);
  const [savedReports, setSavedReports] = useState([]);
  const [portfolioSummary, setPortfolioSummary] = useState(null);
  const [workerStatus, setWorkerStatus] = useState(null);
  const [copiedCmd, setCopiedCmd] = useState(null);

  // OpenCVE Standalone Explorer
  const [cveVendor, setCveVendor] = useState('opencv');
  const [cveProduct, setCveProduct] = useState('');
  const [cveSearch, setCveSearch] = useState('');
  const [cveLoading, setCveLoading] = useState(false);
  const [cveResults, setCveResults] = useState(null);
  const [cveError, setCveError] = useState(null);

  useEffect(() => {
    if (repoId) setTargetRepo(repoId);
  }, [repoId]);

  const fetchSavedReports = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/reports`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setSavedReports(data.reports || []);
        setPortfolioSummary(data.portfolioSummary || null);
        if (!activeReport && data.reports?.length > 0) {
          setActiveReport(data.reports[0]);
        }
      }
    } catch (err) {
      console.error('Failed to load saved reports:', err);
    }
  }, [activeReport]);

  const fetchWorkerStatus = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/workers/status`, { credentials: 'include' });
      if (res.ok) {
        setWorkerStatus(await res.json());
      }
    } catch (_) {}
  }, []);

  const runOpenCveQuery = useCallback(async (v = cveVendor, p = cveProduct, s = cveSearch) => {
    setCveLoading(true);
    setCveError(null);
    try {
      const qs = new URLSearchParams();
      if (v.trim()) qs.set('vendor', v.trim());
      if (p.trim()) qs.set('product', p.trim());
      if (s.trim()) qs.set('search', s.trim());

      const res = await fetch(`${API_BASE}/api/opencve/search?${qs.toString()}`, { credentials: 'include' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'OpenCVE lookup failed');
      setCveResults(data);
    } catch (err) {
      setCveError(err.message);
    } finally {
      setCveLoading(false);
    }
  }, [cveVendor, cveProduct, cveSearch]);

  useEffect(() => {
    fetchSavedReports();
    fetchWorkerStatus();
    runOpenCveQuery('opencv', '', '');
  }, []); // initial load

  useEffect(() => {
    const socket = io(API_BASE, { withCredentials: true });
    socket.on('worker:progress', (data) => {
      setWorkerProgress(data);
    });
    socket.on('report:generated', async (data) => {
      setWorkerProgress(null);
      setGenerating(false);
      await fetchSavedReports();
      await fetchWorkerStatus();
      if (data.reportId) {
        const res = await fetch(`${API_BASE}/api/reports/${data.reportId}`, { credentials: 'include' });
        if (res.ok) setActiveReport(await res.json());
      }
    });
    socket.on('worker:failed', (data) => {
      setWorkerProgress(null);
      setGenerating(false);
      setErrorMsg(data.error || 'Worker job failed');
      fetchWorkerStatus();
    });
    return () => socket.disconnect();
  }, [fetchSavedReports, fetchWorkerStatus]);

  const handleGenerateReport = async (useWorker = false) => {
    setGenerating(true);
    setErrorMsg(null);
    if (useWorker) {
      setWorkerProgress({ progress: 5, step: 'Dispatching job to BullMQ Worker...' });
    }
    try {
      const res = await fetch(`${API_BASE}/api/reports/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          repoId: targetRepo.trim() || 'demo',
          vendor: vendor.trim(),
          product: product.trim(),
          search: searchTerm.trim(),
          useWorker
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate report');

      if (!useWorker && data.report) {
        setActiveReport(data.report);
        await fetchSavedReports();
        setGenerating(false);
      } else if (useWorker) {
        setWorkerProgress({ progress: 10, step: `Queued Job #${data.jobId} to Worker...` });
        fetchWorkerStatus();
      }
    } catch (err) {
      setErrorMsg(err.message);
      setWorkerProgress(null);
      setGenerating(false);
    }
  };

  const handleDeleteReport = async (id) => {
    try {
      const res = await fetch(`${API_BASE}/api/reports/${id}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      if (res.ok) {
        setSavedReports(prev => prev.filter(r => r._id !== id));
        if (activeReport?._id === id) setActiveReport(null);
      }
    } catch (_) {}
  };

  const handleCopyCommand = (cmd) => {
    navigator.clipboard.writeText(cmd);
    setCopiedCmd(cmd);
    setTimeout(() => setCopiedCmd(null), 1800);
  };

  const severityChartData = activeReport ? [
    { name: 'Critical', count: activeReport.severitySummary?.critical || 0, color: SEV_COLORS.critical },
    { name: 'High', count: activeReport.severitySummary?.high || 0, color: SEV_COLORS.high },
    { name: 'Medium', count: activeReport.severitySummary?.medium || 0, color: SEV_COLORS.medium },
    { name: 'Low', count: activeReport.severitySummary?.low || 0, color: SEV_COLORS.low }
  ] : [];

  const downloadBase = activeReport?._id
    ? `${API_BASE}/api/reports/${activeReport._id}/download`
    : `${API_BASE}/api/repos/${encodeURIComponent(activeReport?.repoId || targetRepo || 'demo')}/vulnerabilities/export`;

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-12">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-2xl font-bold tracking-tight text-foreground">Security Reports & OpenCVE Intelligence</h2>
            <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/30 whitespace-nowrap shrink-0">
              OSV.dev + OpenCVE
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Generate real-time vulnerability reports with remediation plans, browse OpenCVE advisories, and dispatch BullMQ worker scans.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className={`px-3 py-1.5 rounded-lg border text-xs font-mono flex items-center space-x-2 ${
            workerStatus?.redisOnline
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
          }`}>
            <Cpu size={13} />
            <span>
              Worker: {workerStatus?.redisOnline
                ? `${workerStatus.activeWorkers || 0} active · ${workerStatus.counts?.completed || 0} done`
                : 'Redis Offline'}
            </span>
          </div>
          <button
            onClick={() => { fetchWorkerStatus(); fetchSavedReports(); }}
            className="p-2 rounded-lg border border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            title="Refresh worker and report status"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* Portfolio KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl border border-border bg-card flex items-center space-x-3">
          <div className="p-2.5 rounded-lg bg-primary/10 text-primary"><FileText size={20} /></div>
          <div>
            <p className="text-2xl font-bold font-mono text-foreground">{portfolioSummary?.totalReports || savedReports.length}</p>
            <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-medium">Saved Reports</p>
          </div>
        </div>
        <div className="p-4 rounded-xl border border-border bg-card flex items-center space-x-3">
          <div className="p-2.5 rounded-lg bg-cyan-500/10 text-cyan-400"><Layers size={20} /></div>
          <div>
            <p className="text-2xl font-bold font-mono text-foreground">{portfolioSummary?.uniqueRepos || 0}</p>
            <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-medium">Projects Audited</p>
          </div>
        </div>
        <div className="p-4 rounded-xl border border-red-500/30 bg-red-500/5 flex items-center space-x-3">
          <div className="p-2.5 rounded-lg bg-red-500/15 text-red-400"><ShieldAlert size={20} /></div>
          <div>
            <p className="text-2xl font-bold font-mono text-red-400">{portfolioSummary?.totalVulnerablePackages || 0}</p>
            <p className="text-[11px] text-red-400/80 uppercase tracking-wider font-medium">Vulnerable Packages</p>
          </div>
        </div>
        <div className="p-4 rounded-xl border border-orange-500/30 bg-orange-500/5 flex items-center space-x-3">
          <div className="p-2.5 rounded-lg bg-orange-500/15 text-orange-400"><AlertTriangle size={20} /></div>
          <div>
            <p className="text-2xl font-bold font-mono text-orange-400">
              {(portfolioSummary?.critical || 0) + (portfolioSummary?.high || 0)}
            </p>
            <p className="text-[11px] text-orange-400/80 uppercase tracking-wider font-medium">Critical / High CVEs</p>
          </div>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex items-center space-x-2 border-b border-border">
        {[
          { id: 'generator', label: 'Report Generator & Viewer', icon: ShieldAlert },
          { id: 'opencve', label: 'Live OpenCVE Explorer', icon: Globe },
          { id: 'history', label: `Saved Reports (${savedReports.length})`, icon: FileText }
        ].map(tab => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center space-x-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
                active
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Report Generator & Active Viewer */}
      {activeTab === 'generator' && (
        <div className="space-y-6">
          {/* Generator Form Card */}
          <div className="p-5 rounded-xl border border-border bg-card space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-foreground">Generate Project Vulnerability Report</h3>
                <p className="text-xs text-muted-foreground">
                  Scans all manifests (<code className="text-foreground">package.json</code>, <code className="text-foreground">requirements.txt</code>, <code className="text-foreground">go.mod</code>, <code className="text-foreground">CMakeLists.txt</code>) against OSV.dev &amp; OpenCVE.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: 'Local GitPulse', repo: 'demo', v: '' },
                  { label: 'opencv/opencv', repo: 'opencv/opencv', v: 'opencv' },
                  { label: 'expressjs/express', repo: 'expressjs/express', v: 'expressjs' }
                ].map(ex => (
                  <button
                    key={ex.label}
                    type="button"
                    onClick={() => { setTargetRepo(ex.repo); setVendor(ex.v); }}
                    className="text-[11px] font-mono px-2.5 py-1 rounded-md bg-muted/60 hover:bg-muted border border-border text-foreground/80 hover:text-foreground transition-colors"
                  >
                    {ex.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-muted-foreground uppercase mb-1">Repository (owner/repo or demo)</label>
                <input
                  type="text"
                  value={targetRepo}
                  onChange={e => setTargetRepo(e.target.value)}
                  placeholder="demo or opencv/opencv"
                  className="w-full bg-background border border-border rounded-lg px-3 py-2 text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-muted-foreground uppercase mb-1">OpenCVE Vendor (Optional)</label>
                <input
                  type="text"
                  value={vendor}
                  onChange={e => setVendor(e.target.value)}
                  placeholder="e.g. opencv"
                  className="w-full bg-background border border-border rounded-lg px-3 py-2 text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-muted-foreground uppercase mb-1">OpenCVE Product (Optional)</label>
                <input
                  type="text"
                  value={product}
                  onChange={e => setProduct(e.target.value)}
                  placeholder="e.g. opencv"
                  className="w-full bg-background border border-border rounded-lg px-3 py-2 text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-muted-foreground uppercase mb-1">OpenCVE Keyword (Optional)</label>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder="e.g. buffer overflow"
                  className="w-full bg-background border border-border rounded-lg px-3 py-2 text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  onClick={() => handleGenerateReport(false)}
                  disabled={generating}
                  className="px-4 py-2 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold flex items-center space-x-2 disabled:opacity-50 transition-colors"
                >
                  {generating && !workerProgress ? <RefreshCw size={14} className="animate-spin" /> : <ShieldAlert size={14} />}
                  <span>Generate Report Now</span>
                </button>
                <button
                  onClick={() => handleGenerateReport(true)}
                  disabled={generating || !workerStatus?.redisOnline}
                  className="px-4 py-2 rounded-lg bg-secondary/15 hover:bg-secondary/25 text-secondary border border-secondary/30 text-xs font-semibold flex items-center space-x-2 disabled:opacity-40 transition-colors"
                  title={workerStatus?.redisOnline ? 'Execute scan asynchronously via BullMQ Worker' : 'Requires Redis + Worker online'}
                >
                  <Cpu size={14} />
                  <span>Run via BullMQ Worker</span>
                </button>
              </div>

              {workerProgress && (
                <div className="flex items-center space-x-3 text-xs font-mono text-primary bg-primary/10 px-3 py-1.5 rounded-lg border border-primary/20">
                  <RefreshCw size={13} className="animate-spin" />
                  <span>{workerProgress.progress}% — {workerProgress.step}</span>
                </div>
              )}
            </div>

            {errorMsg && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
                {errorMsg}
              </div>
            )}
          </div>

          {/* Active Report Display */}
          {activeReport && (
            <div className="space-y-5">
              {/* Report Summary & Export Bar */}
              <div className="p-5 rounded-xl border border-border bg-card space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-border/60">
                  <div>
                    <div className="flex items-center space-x-2">
                      <h3 className="text-lg font-bold text-foreground">{activeReport.repository}</h3>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-muted text-muted-foreground border border-border">
                        {activeReport.triggeredBy || 'manual'}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5 font-mono">
                      Generated {new Date(activeReport.generatedAt).toLocaleString()} · {activeReport.source}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={`${downloadBase}?format=html`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-primary/10 text-primary border border-primary/30 hover:bg-primary/20 text-xs font-semibold flex items-center space-x-1.5"
                    >
                      <ExternalLink size={13} />
                      <span>Print / HTML</span>
                    </a>
                    <a
                      href={`${downloadBase}?format=md`}
                      className="px-3 py-1.5 rounded-lg bg-muted/60 hover:bg-muted border border-border text-xs font-medium text-foreground flex items-center space-x-1.5"
                    >
                      <Download size={13} />
                      <span>Markdown</span>
                    </a>
                    <a
                      href={`${downloadBase}?format=csv`}
                      className="px-3 py-1.5 rounded-lg bg-muted/60 hover:bg-muted border border-border text-xs font-medium text-foreground flex items-center space-x-1.5"
                    >
                      <Download size={13} />
                      <span>CSV</span>
                    </a>
                    <a
                      href={`${downloadBase}?format=json`}
                      className="px-3 py-1.5 rounded-lg bg-muted/60 hover:bg-muted border border-border text-xs font-medium text-foreground flex items-center space-x-1.5"
                    >
                      <Download size={13} />
                      <span>JSON</span>
                    </a>
                  </div>
                </div>

                {/* Metrics & Severity Chart */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                  <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="p-3.5 rounded-lg bg-background/60 border border-border">
                      <p className="text-xl font-bold font-mono text-foreground">{activeReport.totals?.dependencies || 0}</p>
                      <p className="text-[11px] text-muted-foreground">Dependencies Scanned</p>
                    </div>
                    <div className="p-3.5 rounded-lg bg-red-500/5 border border-red-500/30">
                      <p className="text-xl font-bold font-mono text-red-400">{activeReport.totals?.vulnerablePackages || 0}</p>
                      <p className="text-[11px] text-red-400/80">Vulnerable Packages</p>
                    </div>
                    <div className="p-3.5 rounded-lg bg-orange-500/5 border border-orange-500/30">
                      <p className="text-xl font-bold font-mono text-orange-400">{activeReport.totals?.vulnerabilities || 0}</p>
                      <p className="text-[11px] text-orange-400/80">Package Advisories</p>
                    </div>
                    <div className="p-3.5 rounded-lg bg-background/60 border border-border">
                      <p className="text-xl font-bold font-mono text-red-400">{activeReport.severitySummary?.critical || 0}</p>
                      <p className="text-[11px] text-muted-foreground">Critical</p>
                    </div>
                    <div className="p-3.5 rounded-lg bg-background/60 border border-border">
                      <p className="text-xl font-bold font-mono text-orange-400">{activeReport.severitySummary?.high || 0}</p>
                      <p className="text-[11px] text-muted-foreground">High</p>
                    </div>
                    <div className="p-3.5 rounded-lg bg-background/60 border border-border">
                      <p className="text-xl font-bold font-mono text-amber-400">{activeReport.severitySummary?.medium || 0}</p>
                      <p className="text-[11px] text-muted-foreground">Medium</p>
                    </div>
                  </div>

                  <div className="lg:col-span-5 h-44 bg-background/40 rounded-lg border border-border/60 p-3">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={severityChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                        <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                        <YAxis allowDecimals={false} stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                        <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }} />
                        <Bar dataKey="count" radius={[4, 4, 0, 0]} barSize={28}>
                          {severityChartData.map((entry, idx) => (
                            <Cell key={idx} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Vulnerable Packages List */}
              <div className="p-5 rounded-xl border border-border bg-card space-y-4">
                <h4 className="text-sm font-bold text-foreground flex items-center space-x-2">
                  <ShieldAlert size={16} className="text-red-400" />
                  <span>Vulnerable Packages ({activeReport.vulnerablePackages?.length || 0})</span>
                </h4>

                {!activeReport.vulnerablePackages?.length ? (
                  <div className="p-6 rounded-lg border border-emerald-500/20 bg-emerald-500/5 flex items-center space-x-3 text-xs text-emerald-400">
                    <CheckCircle2 size={18} />
                    <span>No known package CVEs detected in scanned dependency manifests via OSV.dev.</span>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {activeReport.vulnerablePackages.map((pkg, i) => (
                      <div key={i} className="p-4 rounded-xl border border-border bg-background/50 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-sm text-foreground">{pkg.name}</span>
                            <code className="text-xs px-2 py-0.5 rounded bg-muted text-foreground font-mono">{pkg.version}</code>
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted/60 text-muted-foreground border border-border">
                              {pkg.ecosystem || 'npm'} · {pkg.type}
                            </span>
                            <span className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-full border ${SEV_STYLES[pkg.worstSeverity] || SEV_STYLES.unknown}`}>
                              {pkg.worstSeverity}
                            </span>
                          </div>
                          {pkg.recommendedFix && (
                            <span className="text-xs font-mono text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-md border border-emerald-500/20">
                              Recommended Patch: <strong>{pkg.recommendedFix}</strong>
                            </span>
                          )}
                        </div>

                        <div className="divide-y divide-border/50 border border-border/60 rounded-lg overflow-hidden">
                          {(pkg.vulnerabilities || []).map((v, vi) => (
                            <div key={vi} className="p-3 bg-card/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono font-bold text-red-400">{v.cve || v.id}</span>
                                  <span className={`text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded border ${SEV_STYLES[v.severity] || SEV_STYLES.unknown}`}>
                                    {v.severity}
                                  </span>
                                  {v.fixedIn && (
                                    <span className="text-[11px] font-mono text-emerald-400">Fixed in {v.fixedIn}</span>
                                  )}
                                </div>
                                <p className="text-muted-foreground">{v.summary}</p>
                              </div>
                              <div className="flex items-center space-x-2 shrink-0">
                                <a href={v.url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline font-mono flex items-center gap-1">
                                  <span>OSV</span><ExternalLink size={11} />
                                </a>
                                {v.opencveUrl && (
                                  <a href={v.opencveUrl} target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:underline font-mono flex items-center gap-1">
                                    <span>OpenCVE</span><ExternalLink size={11} />
                                  </a>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Remediation Commands */}
              {activeReport.remediationPlan?.length > 0 && (
                <div className="p-5 rounded-xl border border-border bg-card space-y-3">
                  <h4 className="text-sm font-bold text-foreground flex items-center space-x-2">
                    <Terminal size={16} className="text-emerald-400" />
                    <span>Remediation Upgrade Commands</span>
                  </h4>
                  <div className="space-y-2">
                    {activeReport.remediationPlan.map((rem, idx) => (
                      <div key={idx} className="flex items-center justify-between p-2.5 rounded-lg bg-[#07090e] border border-border font-mono text-xs">
                        <span className="text-emerald-300 truncate">{rem.command}</span>
                        <button
                          onClick={() => handleCopyCommand(rem.command)}
                          className="ml-3 px-2 py-1 rounded bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground flex items-center space-x-1 shrink-0"
                        >
                          {copiedCmd === rem.command ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                          <span>{copiedCmd === rem.command ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Embedded OpenCVE Advisories in Report */}
              {activeReport.opencve?.cves?.length > 0 && (
                <div className="p-5 rounded-xl border border-border bg-card space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-foreground flex items-center space-x-2">
                        <Globe size={16} className="text-primary" />
                        <span>
                          OpenCVE Advisories — {activeReport.opencve.vendor || activeReport.opencve.search}
                          {activeReport.opencve.product ? ` / ${activeReport.opencve.product}` : ''}
                        </span>
                      </h4>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Live feed from{' '}
                        <a href={activeReport.opencve.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline font-mono">
                          {activeReport.opencve.sourceUrl}
                        </a>
                      </p>
                    </div>
                    <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">
                      {activeReport.opencve.cves.length} CVEs
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {activeReport.opencve.cves.slice(0, 12).map(cve => (
                      <div key={cve.id} className="p-3.5 rounded-xl border border-border bg-background/50 space-y-2 hover:border-primary/40 transition-colors">
                        <div className="flex items-center justify-between gap-2">
                          <a href={cve.url} target="_blank" rel="noopener noreferrer" className="font-mono font-bold text-xs text-primary hover:underline flex items-center gap-1">
                            <span>{cve.cve}</span>
                            <ExternalLink size={11} />
                          </a>
                          <div className="flex items-center gap-1.5">
                            {cve.cvssLabel && (
                              <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${SEV_STYLES[cve.severity] || SEV_STYLES.unknown}`}>
                                {cve.cvssLabel}
                              </span>
                            )}
                            {cve.epss && (
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                                EPSS {cve.epss}
                              </span>
                            )}
                          </div>
                        </div>
                        <p className="text-xs font-semibold text-foreground line-clamp-1">{cve.title}</p>
                        <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">{cve.summary}</p>
                        <div className="flex items-center justify-between text-[10px] text-muted-foreground font-mono pt-1 border-t border-border/40">
                          <span>{(cve.vendors || []).join(', ') || 'Vendor'}</span>
                          <span>{cve.updatedAt || ''}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Live OpenCVE Explorer */}
      {activeTab === 'opencve' && (
        <div className="space-y-5">
          <div className="p-5 rounded-xl border border-border bg-card space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-foreground">Live OpenCVE Feed Browser</h3>
                <p className="text-xs text-muted-foreground">
                  Queries <code className="text-foreground">https://app.opencve.io/cve/</code> directly by vendor, product, or keyword.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {OPEN_CVE_PRESETS.map(preset => (
                  <button
                    key={preset}
                    onClick={() => {
                      setCveVendor(preset);
                      setCveProduct('');
                      setCveSearch('');
                      runOpenCveQuery(preset, '', '');
                    }}
                    className={`text-[11px] font-mono px-2.5 py-1 rounded-md border transition-colors ${
                      cveVendor === preset
                        ? 'bg-primary/20 text-primary border-primary/40 font-semibold'
                        : 'bg-muted/50 text-muted-foreground border-border hover:text-foreground'
                    }`}
                  >
                    vendor={preset}
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={(e) => { e.preventDefault(); runOpenCveQuery(cveVendor, cveProduct, cveSearch); }}
              className="flex flex-wrap items-center gap-3"
            >
              <input
                type="text"
                value={cveVendor}
                onChange={e => setCveVendor(e.target.value)}
                placeholder="Vendor (e.g. opencv)"
                className="flex-1 min-w-[140px] bg-background border border-border rounded-lg px-3 py-2 text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
              <input
                type="text"
                value={cveProduct}
                onChange={e => setCveProduct(e.target.value)}
                placeholder="Product (opt.)"
                className="flex-1 min-w-[130px] bg-background border border-border rounded-lg px-3 py-2 text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
              <input
                type="text"
                value={cveSearch}
                onChange={e => setCveSearch(e.target.value)}
                placeholder="Keyword search (opt.)"
                className="flex-1 min-w-[150px] bg-background border border-border rounded-lg px-3 py-2 text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
              <button
                type="submit"
                disabled={cveLoading}
                className="px-4 py-2 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold flex items-center justify-center space-x-2 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {cveLoading ? <RefreshCw size={14} className="animate-spin shrink-0" /> : <Search size={14} className="shrink-0" />}
                <span>Fetch OpenCVE</span>
              </button>
            </form>

            {cveError && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">{cveError}</div>
            )}
          </div>

          {cveResults && (
            <div className="p-5 rounded-xl border border-border bg-card space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-border/60">
                <div className="text-xs text-muted-foreground font-mono">
                  Source:{' '}
                  <a href={cveResults.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                    {cveResults.sourceUrl}
                  </a>
                </div>
                <span className="text-xs font-mono font-semibold text-foreground">{cveResults.count} CVEs loaded</span>
              </div>

              {cveResults.cves?.length === 0 ? (
                <p className="text-xs text-muted-foreground py-8 text-center">No CVEs matched that OpenCVE filter.</p>
              ) : (
                <div className="space-y-3">
                  {cveResults.cves.map(cve => (
                    <div key={cve.id} className="p-4 rounded-xl border border-border bg-background/50 hover:border-primary/40 transition-colors space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <a href={cve.url} target="_blank" rel="noopener noreferrer" className="font-mono font-bold text-sm text-primary hover:underline flex items-center gap-1">
                            <span>{cve.cve}</span>
                            <ExternalLink size={12} />
                          </a>
                          <span className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-full border ${SEV_STYLES[cve.severity] || SEV_STYLES.unknown}`}>
                            {cve.cvssLabel || cve.severity}
                          </span>
                          {cve.epss && (
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-muted text-muted-foreground border border-border">
                              EPSS: {cve.epss}
                            </span>
                          )}
                          {cve.kev && (
                            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/40">
                              CISA KEV
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] font-mono text-muted-foreground">{cve.updatedAt}</span>
                      </div>
                      <h4 className="text-xs font-bold text-foreground">{cve.title}</h4>
                      <p className="text-xs text-muted-foreground leading-relaxed">{cve.summary}</p>
                      {(cve.vendors?.length > 0 || cve.products?.length > 0) && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {(cve.vendors || []).map((v, i) => (
                            <span key={`v-${i}`} className="text-[10px] font-mono px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                              vendor: {v}
                            </span>
                          ))}
                          {(cve.products || []).map((p, i) => (
                            <span key={`p-${i}`} className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                              product: {p}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Saved Reports History */}
      {activeTab === 'history' && (
        <div className="p-5 rounded-xl border border-border bg-card space-y-4">
          <h3 className="text-sm font-bold text-foreground">Persisted Vulnerability Reports (MongoDB)</h3>
          {savedReports.length === 0 ? (
            <p className="text-xs text-muted-foreground py-8 text-center">
              No saved reports yet. Generate a report or sync a repository with the BullMQ Worker to persist one.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-xs text-left">
                <thead className="bg-muted/40 text-[11px] font-mono uppercase text-muted-foreground border-b border-border">
                  <tr>
                    <th className="px-3 py-2.5">Repository</th>
                    <th className="px-2.5 py-2.5 whitespace-nowrap">Vuln / Deps</th>
                    <th className="px-2.5 py-2.5 hidden md:table-cell">Generated</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {savedReports.map(r => (
                    <tr key={r._id} className="hover:bg-muted/20 transition-colors">
                      <td className="px-3 py-2.5">
                        <div className="font-mono font-semibold text-foreground truncate max-w-[200px]">{r.repository}</div>
                        <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-muted-foreground">
                          <span className="font-mono px-1.5 py-0.2 rounded bg-muted border border-border text-foreground">{r.triggeredBy}</span>
                          <span className="truncate max-w-[140px]">{r.source}</span>
                        </div>
                      </td>
                      <td className="px-2.5 py-2.5 font-mono whitespace-nowrap">
                        <span className="font-bold text-red-400">{r.totals?.vulnerablePackages || 0}</span>
                        <span className="text-muted-foreground"> / {r.totals?.dependencies || 0}</span>
                      </td>
                      <td className="px-2.5 py-2.5 text-muted-foreground font-mono whitespace-nowrap hidden md:table-cell">
                        {new Date(r.generatedAt).toLocaleDateString()}
                      </td>
                      <td className="px-3 py-2.5 text-right space-x-2 whitespace-nowrap">
                        <button
                          onClick={() => { setActiveReport(r); setActiveTab('generator'); }}
                          className="text-primary hover:underline font-semibold"
                        >
                          View
                        </button>
                        <a
                          href={`${API_BASE}/api/reports/${r._id}/download?format=html`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-cyan-400 hover:underline font-semibold"
                        >
                          HTML
                        </a>
                        <a
                          href={`${API_BASE}/api/reports/${r._id}/download?format=csv`}
                          className="text-emerald-400 hover:underline font-semibold"
                        >
                          CSV
                        </a>
                        <button
                          onClick={() => handleDeleteReport(r._id)}
                          className="text-red-400 hover:text-red-300 inline-flex items-center"
                          title="Delete report"
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Reports;
