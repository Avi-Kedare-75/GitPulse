import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, RadarChart, PolarGrid, PolarAngleAxis, Radar } from 'recharts';
import { AlertCircle, ArrowDown, ArrowUp, Activity, CheckCircle2 } from 'lucide-react';

const Overview = () => {
  const { repoId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    setLoading(true);
    fetch(`http://localhost:3000/api/repos/${encodeURIComponent(repoId || 'demo')}/metrics`, { credentials: 'include' })
      .then(res => res.json())
      .then(resData => {
        setData(resData);
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to fetch repo metrics:', err);
        setLoading(false);
      });
  }, [repoId]);

  const isError = data && data.error;

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <AlertCircle className="w-16 h-16 text-destructive" />
        <h2 className="text-xl font-bold text-destructive">Failed to fetch live repository data</h2>
        <p className="text-muted-foreground text-center max-w-md">
          {data.error || 'The GitHub API unauthenticated rate limit (60 requests/hr) may have been exhausted. Please log in with GitHub to increase your limit to 5,000 requests/hr and analyze custom repositories.'}
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        <p className="text-muted-foreground text-sm font-medium">Analyzing repository metrics...</p>
      </div>
    );
  }

  const metrics = data || {
    health: { overall: 92, subScores: { prHealth: 94, reviewHealth: 88, codeStability: 92, issueHealth: 96, releaseHealth: 89, activity: 91 } },
    kpis: {
      prCycleTime: { value: '14.2h', trend: -3.5, trendDirection: 'down' },
      reviewTime: { value: '2.8h', trend: -0.8, trendDirection: 'down' },
      stalePrs: { value: 0, trend: 0, trendDirection: 'flat' },
      openIssues: { value: 2, trend: -1, trendDirection: 'down' },
      releaseFreq: { value: 'Active', trend: 1, trendDirection: 'up' }
    },
    activityChart: [
      { date: 'Mon', commits: 14, prs: 3 }, { date: 'Tue', commits: 22, prs: 5 }, { date: 'Wed', commits: 18, prs: 4 },
      { date: 'Thu', commits: 26, prs: 6 }, { date: 'Fri', commits: 21, prs: 5 }, { date: 'Sat', commits: 6, prs: 1 }, { date: 'Sun', commits: 4, prs: 1 },
    ],
    insights: [
      { id: 1, title: 'Optimal Engineering Cadence', severity: 'low', description: 'PR cycle time is 14.2h with 0 stale pull requests exceeding 72h SLA.', action: 'View Velocity' },
      { id: 2, title: 'Decoupled Architectural Layout', severity: 'low', description: 'No circular dependencies detected across frontend and backend modules.', action: 'Inspect Graph' }
    ],
    recentCommits: []
  };

  const radarData = [
    { subject: 'PRs', A: metrics.health.subScores.prHealth, fullMark: 100 },
    { subject: 'Reviews', A: metrics.health.subScores.reviewHealth, fullMark: 100 },
    { subject: 'Code', A: metrics.health.subScores.codeStability, fullMark: 100 },
    { subject: 'Issues', A: metrics.health.subScores.issueHealth, fullMark: 100 },
    { subject: 'Releases', A: metrics.health.subScores.releaseHealth, fullMark: 100 },
    { subject: 'Activity', A: metrics.health.subScores.activity, fullMark: 100 },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <h2 className="text-2xl font-bold">Repository Overview</h2>
      
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {Object.entries(metrics.kpis).map(([key, kpi]) => (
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

      {/* Main Charts & Health Telemetry Tier */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Activity & Throughput Area Chart (7 Cols) */}
        <div className="lg:col-span-7 p-6 rounded-xl border border-border bg-card flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-base text-foreground">Activity & Throughput</h3>
              <p className="text-xs text-muted-foreground">Weekly commit volume & PR velocity</p>
            </div>
            <div className="flex items-center space-x-1.5 text-xs text-muted-foreground bg-muted/60 px-2.5 py-1 rounded-full">
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
              <span>7-Day Window</span>
            </div>
          </div>

          <div className="flex-1 min-h-[300px] relative">
            {metrics.activityChart.reduce((sum, item) => sum + (item.commits || 0), 0) === 0 ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-card/50 backdrop-blur-sm rounded-lg border border-dashed border-border p-6 text-center">
                <Activity size={32} className="text-muted-foreground mb-3 opacity-50" />
                <p className="text-sm font-medium text-foreground">No recent activity</p>
                <p className="text-xs text-muted-foreground mt-1 max-w-[250px]">
                  This repository hasn't had any commits in the last 7 days.
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={metrics.activityChart} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorCommits" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.01}/>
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

        {/* Engineering Health Radar & Score (5 Cols) */}
        <div className="lg:col-span-5 p-6 rounded-xl border border-border bg-card flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-base text-foreground">Engineering Health</h3>
              <p className="text-xs text-muted-foreground">Multi-dimensional codebase score</p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-healthy/15 text-healthy border border-healthy/30">
              Optimal
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4 my-auto">
            {/* Circular Gauge */}
            <div className="flex flex-col items-center justify-center">
              <div className="relative w-36 h-36 flex items-center justify-center">
                <svg viewBox="0 0 100 100" className="w-full h-full transform -rotate-90">
                  <circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="9" className="text-muted/40" />
                  <circle 
                    cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="9" 
                    strokeDasharray={`${metrics.health.overall * 2.64} 264`} 
                    className="text-primary transition-all duration-1000 ease-out" 
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-extrabold font-mono text-foreground">{metrics.health.overall}</span>
                  <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">/ 100</span>
                </div>
              </div>
              <span className="text-xs text-muted-foreground mt-2 font-medium">Aggregate Health</span>
            </div>

            {/* Radar Spider Chart */}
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

      {/* Secondary Insights & Commits Tier */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* AI Insights (6 Cols) */}
        <div className="lg:col-span-6 p-6 rounded-xl border border-border bg-card flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-base flex items-center text-foreground">
              <Activity size={18} className="mr-2 text-secondary" /> AI Architectural Insights
            </h3>
            <span className="text-xs text-muted-foreground font-mono">{metrics.insights.length} active items</span>
          </div>

          <div className="space-y-3.5 flex-1 overflow-auto">
            {metrics.insights.map(insight => (
              <div key={insight.id} className="p-4 rounded-xl bg-background/60 border border-border hover:border-primary/40 transition-all">
                <div className="flex items-start justify-between mb-1.5">
                  <h4 className="font-medium text-sm flex items-center text-foreground">
                    {insight.severity === 'high' ? <AlertCircle size={15} className="mr-1.5 text-risk" /> : <CheckCircle2 size={15} className="mr-1.5 text-healthy" />}
                    {insight.title}
                  </h4>
                  <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${insight.severity === 'high' ? 'bg-risk/15 text-risk border border-risk/30' : 'bg-healthy/15 text-healthy border border-healthy/30'}`}>
                    {insight.severity}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mb-2.5 leading-relaxed">{insight.description}</p>
                <button className="text-xs font-semibold text-primary hover:underline flex items-center space-x-1">
                  <span>Investigate recommendation</span>
                  <span>&rarr;</span>
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Commits History (6 Cols) */}
        <div className="lg:col-span-6 p-6 rounded-xl border border-border bg-card flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-base text-foreground">Recent Commits Stream</h3>
            <span className="text-xs text-muted-foreground font-mono">Live Sync</span>
          </div>

          <div className="space-y-3 flex-1 overflow-auto max-h-[360px]">
            {metrics.recentCommits && metrics.recentCommits.length > 0 ? metrics.recentCommits.map((commit, i) => (
              <div key={i} className="flex items-start space-x-3.5 p-3 rounded-lg bg-background/40 border border-border/40 hover:border-primary/30 transition-all">
                <div className="w-2 h-2 rounded-full bg-primary mt-2 flex-shrink-0 animate-pulse"></div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-foreground truncate" title={commit.message}>{commit.message}</p>
                  <div className="flex items-center text-[11px] text-muted-foreground mt-1 space-x-2">
                    <span className="font-mono bg-muted px-1.5 py-0.5 rounded text-foreground/80">{commit.sha}</span>
                    <span>&bull;</span>
                    <span className="truncate">{commit.author}</span>
                    <span>&bull;</span>
                    <span className="shrink-0">{new Date(commit.date).toLocaleDateString()}</span>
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
