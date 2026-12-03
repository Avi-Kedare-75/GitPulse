import { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, RadarChart, PolarGrid, PolarAngleAxis, Radar } from 'recharts';
import { AlertCircle, ArrowDown, ArrowUp, Activity, CheckCircle2, RefreshCw, ShieldAlert } from 'lucide-react';
import { io } from 'socket.io-client';

const API_BASE = 'http://localhost:3000';

const Overview = () => {
  const { repoId } = useParams();
  const targetRepo = repoId || 'demo';
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState(null);

  const fetchMetrics = useCallback(() => {
    setLoading(true);
    fetch(`${API_BASE}/api/repos/${encodeURIComponent(targetRepo)}/metrics`, { credentials: 'include' })
      .then(async res => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to fetch metrics');
        return json;
      })
      .then(resData => {
        setData(resData);
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to fetch repo metrics:', err);
        setData({ error: err.message });
        setLoading(false);
      });
  }, [targetRepo]);

  useEffect(() => {
    fetchMetrics();
  }, [fetchMetrics]);

  useEffect(() => {
    const socket = io(API_BASE, { withCredentials: true });
    socket.on('connect', () => {
      socket.emit('subscribe', { repositoryId: targetRepo });
    });
    socket.on('analysis:progress', (ev) => {
      setSyncStatus(`Worker ${ev.progress}% — ${ev.step}`);
    });
    socket.on('repo:updated', (ev) => {
      setSyncStatus(ev.message || 'Worker sync complete');
      fetchMetrics();
      setTimeout(() => setSyncStatus(null), 5000);
    });
    return () => {
      socket.emit('unsubscribe', { repositoryId: targetRepo });
      socket.disconnect();
    };
  }, [targetRepo, fetchMetrics]);

  const handleTriggerSync = async () => {
    setSyncing(true);
    setSyncStatus('Dispatching job to BullMQ Worker...');
    try {
      const res = await fetch(`${API_BASE}/api/repos/${encodeURIComponent(targetRepo)}/sync`, {
        method: 'POST',
        credentials: 'include'
      });
      const result = await res.json();
      if (result.success) {
        setSyncStatus(`Job #${result.jobId} queued to BullMQ Worker`);
      } else {
        setSyncStatus('Failed: ' + (result.error || 'Unknown error'));
        setTimeout(() => setSyncStatus(null), 5000);
      }
    } catch (err) {
      setSyncStatus('Error connecting to worker');
      setTimeout(() => setSyncStatus(null), 4000);
    } finally {
      setSyncing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        <p className="text-muted-foreground text-sm font-medium">Analyzing live repository telemetry...</p>
      </div>
    );
  }

  if (!data || data.error) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <AlertCircle className="w-16 h-16 text-destructive" />
        <h2 className="text-xl font-bold text-destructive">Failed to fetch live repository data</h2>
        <p className="text-muted-foreground text-center max-w-md text-sm">
          {data?.error || 'Could not retrieve repository telemetry.'}
        </p>
      </div>
    );
  }

  const overallScore = data.health?.overall ?? 0;
  const healthBadge = overallScore >= 85
    ? { label: 'Optimal', cls: 'bg-healthy/15 text-healthy border-healthy/30' }
    : overallScore >= 70
      ? { label: 'Healthy', cls: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30' }
      : overallScore >= 50
        ? { label: 'Needs Attention', cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30' }
        : { label: 'Critical', cls: 'bg-risk/15 text-risk border-risk/30' };

  const sub = data.health?.subScores || {};
  const radarData = [
    { subject: 'PRs', A: sub.prHealth ?? 0, fullMark: 100 },
    { subject: 'Reviews', A: sub.reviewHealth ?? 0, fullMark: 100 },
    { subject: 'Code', A: sub.codeStability ?? 0, fullMark: 100 },
    { subject: 'Issues', A: sub.issueHealth ?? 0, fullMark: 100 },
    { subject: 'Releases', A: sub.releaseHealth ?? 0, fullMark: 100 },
    { subject: 'Activity', A: sub.activity ?? 0, fullMark: 100 },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">{data.name || 'Repository Overview'}</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Real-time health telemetry &amp; BullMQ pipeline
            {data.workerSync?.syncedAt && (
              <span className="ml-2 font-mono text-emerald-400">
                · Last Worker Sync: {new Date(data.workerSync.syncedAt).toLocaleTimeString()}
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {syncStatus && (
            <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 animate-pulse">
              {syncStatus}
            </span>
          )}
          <Link
            to={`/${encodeURIComponent(targetRepo)}/reports`}
            className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary text-xs font-semibold border border-primary/30 transition-all"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Security Report</span>
          </Link>
          <button
            onClick={handleTriggerSync}
            disabled={syncing}
            className="flex items-center space-x-2 px-3.5 py-1.5 rounded-lg bg-secondary/80 hover:bg-secondary text-secondary-foreground text-xs font-semibold border border-border shadow-sm transition-all disabled:opacity-50"
            title="Trigger BullMQ background worker to sync repository & vulnerabilities"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin text-primary' : ''}`} />
            <span>{syncing ? 'Dispatching...' : 'Sync with Worker'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {Object.entries(data.kpis || {}).map(([key, kpi]) => (
          <div key={key} className="p-4 rounded-xl border border-border bg-card/80 hover:border-primary/40 transition-all">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1.5 font-medium">
              {key.replace(/([A-Z])/g, ' $1').trim()}
            </p>
            <div className="flex items-baseline space-x-2">
              <span className="text-2xl font-bold font-mono text-foreground">{kpi.value}</span>
              {kpi.trend !== 0 && (
                <span className={`text-xs font-semibold flex items-center ${kpi.trendDirection === 'down' ? 'text-healthy' : 'text-risk'}`}>
                  {kpi.trendDirection === 'down' ? <ArrowDown size={13} /> : <ArrowUp size={13} />}
                  {Math.abs(kpi.trend)}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-6 rounded-xl border border-border bg-card flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-base text-foreground">Activity &amp; Throughput</h3>
              <p className="text-xs text-muted-foreground">Commit volume across weekday window</p>
            </div>
            <div className="flex items-center space-x-1.5 text-xs text-muted-foreground bg-muted/60 px-2.5 py-1 rounded-full">
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
              <span>Live Git Telemetry</span>
            </div>
          </div>

          <div className="flex-1 min-h-[300px] relative">
            {(data.activityChart || []).reduce((sum, item) => sum + (item.commits || 0), 0) === 0 ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-card/50 backdrop-blur-sm rounded-lg border border-dashed border-border p-6 text-center">
                <Activity size={32} className="text-muted-foreground mb-3 opacity-50" />
                <p className="text-sm font-medium text-foreground">No commits in this window</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={data.activityChart} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorCommits" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} opacity={0.6} />
                  <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px', color: 'hsl(var(--foreground))' }} />
                  <Area type="monotone" dataKey="commits" stroke="hsl(var(--primary))" strokeWidth={2} fillOpacity={1} fill="url(#colorCommits)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 p-6 rounded-xl border border-border bg-card flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-base text-foreground">Engineering Health</h3>
              <p className="text-xs text-muted-foreground">Multi-dimensional codebase score</p>
            </div>
            <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${healthBadge.cls}`}>
              {healthBadge.label}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4 my-auto">
            <div className="flex flex-col items-center justify-center">
              <div className="relative w-36 h-36 flex items-center justify-center">
                <svg viewBox="0 0 100 100" className="w-full h-full transform -rotate-90">
                  <circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="9" className="text-muted/40" />
                  <circle
                    cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="9"
                    strokeDasharray={`${overallScore * 2.64} 264`}
                    className="text-primary transition-all duration-1000 ease-out"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-extrabold font-mono text-foreground">{overallScore}</span>
                  <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">/ 100</span>
                </div>
              </div>
              <span className="text-xs text-muted-foreground mt-2 font-medium">Aggregate Health</span>
            </div>

            <div className="w-full h-44 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="68%" data={radarData}>
                  <PolarGrid stroke="hsl(var(--border))" />
                  <PolarAngleAxis dataKey="subject" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} />
                  <Radar name="Health" dataKey="A" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.2} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 p-6 rounded-xl border border-border bg-card flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-base flex items-center text-foreground">
              <Activity size={18} className="mr-2 text-secondary" /> Live Repository Insights
            </h3>
            <span className="text-xs text-muted-foreground font-mono">{(data.insights || []).length} active</span>
          </div>

          <div className="space-y-3.5 flex-1 overflow-auto">
            {(data.insights || []).map(insight => (
              <div key={insight.id} className="p-4 rounded-xl bg-background/60 border border-border hover:border-primary/40 transition-all">
                <div className="flex items-start justify-between mb-1.5">
                  <h4 className="font-medium text-sm flex items-center text-foreground">
                    {insight.severity === 'high' ? <AlertCircle size={15} className="mr-1.5 text-risk" /> : <CheckCircle2 size={15} className="mr-1.5 text-healthy" />}
                    {insight.title}
                  </h4>
                  <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    insight.severity === 'high'
                      ? 'bg-risk/15 text-risk border border-risk/30'
                      : 'bg-healthy/15 text-healthy border border-healthy/30'
                  }`}>
                    {insight.severity}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{insight.description}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 p-6 rounded-xl border border-border bg-card flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-base text-foreground">Recent Commits Stream</h3>
            <span className="text-xs text-muted-foreground font-mono">Live Git</span>
          </div>

          <div className="space-y-3 flex-1 overflow-auto max-h-[360px]">
            {data.recentCommits && data.recentCommits.length > 0 ? data.recentCommits.map((commit, i) => (
              <div key={i} className="flex items-start space-x-3.5 p-3 rounded-lg bg-background/40 border border-border/40 hover:border-primary/30 transition-all">
                <div className="w-2 h-2 rounded-full bg-primary mt-2 flex-shrink-0"></div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-foreground truncate" title={commit.message}>{commit.message}</p>
                  <div className="flex items-center text-[11px] text-muted-foreground mt-1 space-x-2">
                    <span className="font-mono bg-muted px-1.5 py-0.5 rounded text-foreground/80">{commit.sha}</span>
                    <span>&bull;</span>
                    <span className="truncate">{commit.author}</span>
                    <span>&bull;</span>
                    <span className="shrink-0">{commit.date ? new Date(commit.date).toLocaleDateString() : ''}</span>
                  </div>
                </div>
                {commit.url && (
                  <a href={commit.url} target="_blank" rel="noreferrer" className="text-xs font-medium text-primary hover:underline flex-shrink-0 self-center">
                    View &rarr;
                  </a>
                )}
              </div>
            )) : (
              <div className="flex flex-col items-center justify-center p-8 text-center text-muted-foreground">
                <p className="text-xs">No recent commits detected in this window.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Overview;
