import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, RadarChart, PolarGrid, PolarAngleAxis, Radar } from 'recharts';
import { AlertCircle, ArrowDown, ArrowUp, Activity, CheckCircle2 } from 'lucide-react';

const Overview = () => {
  const { repoId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    if (!repoId || repoId === 'demo') {
      setLoading(false);
      return;
    }
    setLoading(true);
    fetch(`http://localhost:3000/api/repos/${encodeURIComponent(repoId)}/metrics`, { credentials: 'include' })
      .then(res => res.json())
      .then(resData => {
        setData(resData);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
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
    health: { overall: 85, subScores: { prHealth: 90, reviewHealth: 75, codeStability: 85, issueHealth: 88, releaseHealth: 80, activity: 92 } },
    kpis: {
      prCycleTime: { value: '18h', trend: -2, trendDirection: 'down' },
      reviewTime: { value: '3.5h', trend: -0.5, trendDirection: 'down' },
      stalePrs: { value: 3, trend: 1, trendDirection: 'up' },
      openIssues: { value: 12, trend: -4, trendDirection: 'down' },
      releaseFreq: { value: '2/mo', trend: 0, trendDirection: 'flat' }
    },
    activityChart: [
      { date: 'Mon', commits: 12, prs: 3 }, { date: 'Tue', commits: 18, prs: 5 }, { date: 'Wed', commits: 15, prs: 4 },
      { date: 'Thu', commits: 22, prs: 7 }, { date: 'Fri', commits: 19, prs: 6 }, { date: 'Sat', commits: 4, prs: 1 }, { date: 'Sun', commits: 2, prs: 0 },
    ],
    insights: [
      { id: 1, title: 'Review Bottleneck Detected', severity: 'high', description: 'Alice has reviewed 65% of all PRs this week.', action: 'Redistribute reviews' },
      { id: 2, title: 'Code Stability Improving', severity: 'low', description: 'Bug-fix PR ratio decreased by 5% this month.', action: 'Keep it up' }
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
      
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        {Object.entries(metrics.kpis).map(([key, kpi]) => (
          <div key={key} className="p-4 rounded-xl border border-border bg-card">
            <p className="text-sm text-muted-foreground uppercase tracking-wider mb-1 font-medium">
              {key.replace(/([A-Z])/g, ' $1').trim()}
            </p>
            <div className="flex items-baseline space-x-2">
              <span className="text-2xl font-bold font-mono">{kpi.value}</span>
              {kpi.trend !== 0 && (
                <span className={`text-xs font-medium flex items-center ${kpi.trendDirection === 'down' ? 'text-healthy' : 'text-risk'}`}>
                  {kpi.trendDirection === 'down' ? <ArrowDown size={14} /> : <ArrowUp size={14} />}
                  {Math.abs(kpi.trend)}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 p-6 rounded-xl border border-border bg-card flex flex-col items-center">
          <h3 className="font-semibold mb-2 self-start">Engineering Health</h3>
          <div className="relative w-48 h-48 flex items-center justify-center">
            <svg viewBox="0 0 100 100" className="w-full h-full transform -rotate-90">
              <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeWidth="8" className="text-muted" />
              <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeWidth="8" strokeDasharray={`${metrics.health.overall * 2.82} 282`} className="text-primary transition-all duration-1000 ease-out" />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-4xl font-bold font-mono">{metrics.health.overall}</span>
              <span className="text-xs text-muted-foreground">/ 100</span>
            </div>
          </div>
          
          <div className="w-full h-48 mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
                <PolarGrid stroke="hsl(var(--border))" />
                <PolarAngleAxis dataKey="subject" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} />
                <Radar name="Health" dataKey="A" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.3} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-1 p-6 rounded-xl border border-border bg-card flex flex-col">
          <h3 className="font-semibold mb-6">Activity & Throughput</h3>
          <div className="flex-1 min-h-[250px] relative">
            {metrics.activityChart.reduce((sum, item) => sum + (item.commits || 0), 0) === 0 ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-card/50 backdrop-blur-sm rounded-lg border border-dashed border-border p-6 text-center">
                <Activity size={32} className="text-muted-foreground mb-3 opacity-50" />
                <p className="text-sm font-medium text-foreground">No recent activity</p>
                <p className="text-xs text-muted-foreground mt-1 max-w-[250px]">
                  This repository hasn't had any commits in the last 7 days.
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={metrics.activityChart} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorCommits" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }} />
                <Area type="monotone" dataKey="commits" stroke="hsl(var(--primary))" fillOpacity={1} fill="url(#colorCommits)" />
              </AreaChart>
            </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="lg:col-span-1 p-6 rounded-xl border border-border bg-card flex flex-col">
          <h3 className="font-semibold mb-4 flex items-center"><Activity size={18} className="mr-2 text-secondary" /> AI Insights</h3>
          <div className="space-y-4 flex-1 overflow-auto">
            {metrics.insights.map(insight => (
              <div key={insight.id} className="p-4 rounded-lg bg-background border border-border transition-colors hover:border-primary/50">
                <div className="flex items-start justify-between mb-2">
                  <h4 className="font-medium text-sm flex items-center">
                    {insight.severity === 'high' ? <AlertCircle size={14} className="mr-1 text-risk" /> : <CheckCircle2 size={14} className="mr-1 text-healthy" />}
                    {insight.title}
                  </h4>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${insight.severity === 'high' ? 'bg-risk/10 text-risk' : 'bg-healthy/10 text-healthy'}`}>
                    {insight.severity}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mb-3">{insight.description}</p>
                <button className="text-xs text-primary hover:underline">Investigate &rarr;</button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="p-6 rounded-xl border border-border bg-card">
        <h3 className="font-semibold mb-4">Recent Commits History</h3>
        <div className="space-y-4">
          {metrics.recentCommits && metrics.recentCommits.length > 0 ? metrics.recentCommits.map((commit, i) => (
            <div key={i} className="flex items-start space-x-4 border-b border-border/50 pb-4 last:border-0 last:pb-0">
              <div className="w-2 h-2 rounded-full bg-primary mt-2 flex-shrink-0"></div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate" title={commit.message}>{commit.message}</p>
                <div className="flex items-center text-xs text-muted-foreground mt-1 space-x-2">
                  <span className="font-mono bg-muted px-1.5 py-0.5 rounded text-foreground/70">{commit.sha}</span>
                  <span>&bull;</span>
                  <span>{commit.author}</span>
                  <span>&bull;</span>
                  <span>{new Date(commit.date).toLocaleString()}</span>
                </div>
              </div>
              {commit.url && (
                <a href={commit.url} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline flex-shrink-0 mt-1">
                  View &rarr;
                </a>
              )}
            </div>
          )) : (
            <p className="text-sm text-muted-foreground">No recent commits found or data is loading.</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default Overview;
