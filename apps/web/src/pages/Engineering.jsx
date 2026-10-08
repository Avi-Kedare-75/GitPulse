import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';

const Engineering = () => {
  const { repoId } = useParams();
  const [data, setData] = useState(null);

  useEffect(() => {
    fetch(`http://localhost:3000/api/repos/${encodeURIComponent(repoId || 'demo')}/engineering`, { credentials: 'include' })
      .then(res => res.json())
      .then(setData)
      .catch(console.error);
  }, [repoId]);

  const prSizeData = data?.prSizeData || [
    { size: '< 100 LOC', count: 45 },
    { size: '100-300', count: 25 },
    { size: '300-500', count: 12 },
    { size: '> 500 LOC', count: 4 },
  ];

  const reviewDistribution = data?.reviewDistribution || [
    { reviewer: 'Alice', count: 45 },
    { reviewer: 'Bob', count: 22 },
    { reviewer: 'Charlie', count: 15 },
    { reviewer: 'Dave', count: 4 },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <h2 className="text-2xl font-bold">Engineering Metrics</h2>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-xl border border-border bg-card">
          <h3 className="font-semibold mb-6">PR Size Distribution</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={prSizeData} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={true} vertical={false} />
                <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis dataKey="size" type="category" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip cursor={{fill: 'hsl(var(--muted))'}} contentStyle={{ backgroundColor: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }} />
                <Bar dataKey="count" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} barSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-6 rounded-xl border border-border bg-card">
          <h3 className="font-semibold mb-6">Review Distribution</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={reviewDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="reviewer" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip cursor={{fill: 'hsl(var(--muted))'}} contentStyle={{ backgroundColor: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }} />
                <Bar dataKey="count" fill="hsl(var(--secondary))" radius={[4, 4, 0, 0]} barSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          {data?.bottleneck ? (
            <div className="mt-4 p-3 bg-risk/10 border border-risk/20 rounded-lg flex items-start text-sm">
              <span className="text-risk font-semibold mr-2">Bottleneck:</span>
              <span className="text-muted-foreground">{data.bottleneck}</span>
            </div>
          ) : (
            <div className="mt-4 p-3 bg-healthy/10 border border-healthy/20 rounded-lg flex items-start text-sm">
              <span className="text-healthy font-semibold mr-2">Healthy:</span>
              <span className="text-muted-foreground">Code review distribution is well balanced across the team.</span>
            </div>
          )}
        </div>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-xl border border-border bg-card">
          <h3 className="font-semibold mb-6">Languages Breakdown</h3>
          <div className="space-y-4">
            {data?.languages && data.languages.length > 0 ? data.languages.map((lang, i) => (
              <div key={i} className="flex flex-col space-y-1.5">
                <div className="flex justify-between items-center text-sm">
                  <span className="font-medium">{lang.name}</span>
                  <span className="text-muted-foreground font-mono">{lang.percentage}%</span>
                </div>
                <div className="w-full bg-muted rounded-full h-2">
                  <div className="bg-primary h-2 rounded-full" style={{ width: `${lang.percentage}%` }}></div>
                </div>
              </div>
            )) : (
              <p className="text-sm text-muted-foreground text-center py-4">No language data available.</p>
            )}
          </div>
        </div>

        <div className="p-6 rounded-xl border border-border bg-card">
          <h3 className="font-semibold mb-6">Top Contributors</h3>
          <div className="space-y-4">
            {data?.contributors && data.contributors.length > 0 ? data.contributors.map((contributor, i) => (
              <div key={i} className="flex items-center justify-between border-b border-border/50 pb-3 last:border-0 last:pb-0">
                <div className="flex items-center space-x-3">
                  <img src={contributor.avatar_url} alt={contributor.login} className="w-8 h-8 rounded-full border border-border" />
                  <a href={contributor.html_url} target="_blank" rel="noreferrer" className="text-sm font-medium hover:underline">{contributor.login}</a>
                </div>
                <span className="text-sm text-muted-foreground font-mono">{contributor.contributions} commits</span>
              </div>
            )) : (
              <p className="text-sm text-muted-foreground text-center py-4">No contributor data available.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Engineering;
