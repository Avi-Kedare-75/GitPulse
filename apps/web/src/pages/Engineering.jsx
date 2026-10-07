import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';

const Engineering = () => {
  const prSizeData = [
    { size: '< 100 LOC', count: 45 },
    { size: '100-300', count: 25 },
    { size: '300-500', count: 12 },
    { size: '> 500 LOC', count: 4 },
  ];

  const reviewDistribution = [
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
          <div className="mt-4 p-3 bg-risk/10 border border-risk/20 rounded-lg flex items-start text-sm">
            <span className="text-risk font-semibold mr-2">Bottleneck:</span>
            <span className="text-muted-foreground">Alice is handling over 52% of all code reviews. Consider distributing domain knowledge to Bob and Charlie.</span>
          </div>
        </div>
      </div>
      
      <div className="p-6 rounded-xl border border-border bg-card">
         <h3 className="font-semibold mb-4">Stale & High-Risk PRs</h3>
         <div className="w-full text-center p-8 border-2 border-dashed border-border rounded-lg text-muted-foreground">
           Table component will be populated when Git webhook sync is active in Phase 5.
         </div>
      </div>
    </div>
  );
};

export default Engineering;
