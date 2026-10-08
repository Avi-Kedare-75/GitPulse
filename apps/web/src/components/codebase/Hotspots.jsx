import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ZAxis } from 'recharts';
import { AlertCircle } from 'lucide-react';

const Hotspots = () => {
  const { repoId } = useParams();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`http://localhost:3000/api/repos/${encodeURIComponent(repoId || 'demo')}/hotspots`, { credentials: 'include' })
      .then(res => res.json())
      .then(resData => {
        setData(resData.hotspots || []);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, [repoId]);

  const topHotspot = data.length > 0 ? data[0] : null;

  return (
    <div className="h-full flex flex-col space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 shrink-0">
        <div className="lg:col-span-2 p-6 rounded-xl border border-border bg-card">
          <h3 className="font-semibold mb-6">Risk Hotspots Chart</h3>
          <p className="text-xs text-muted-foreground mb-4">X = Change Frequency | Y = Contributors | Bubble Size = Lines of Code</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis type="number" dataKey="changes" name="Changes" stroke="hsl(var(--muted-foreground))" tickLine={false} axisLine={false} />
                <YAxis type="number" dataKey="contributors" name="Contributors" stroke="hsl(var(--muted-foreground))" tickLine={false} axisLine={false} />
                <ZAxis type="number" dataKey="loc" range={[60, 400]} name="LOC" />
                <Tooltip cursor={{ strokeDasharray: '3 3' }} contentStyle={{ backgroundColor: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }} />
                <Scatter name="Files" data={data} fill="hsl(var(--risk))" fillOpacity={0.7} />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-1 p-6 rounded-xl border border-border bg-card flex flex-col">
           <h3 className="font-semibold mb-4 text-risk flex items-center"><AlertCircle size={18} className="mr-2"/> AI Analysis</h3>
           <p className="text-sm text-muted-foreground leading-relaxed flex-1">
             {loading ? 'Analyzing repository commit history...' : topHotspot ? (
               <>
                 The <strong className="text-foreground">{topHotspot.name}</strong> file is a severe hotspot. It has been changed {topHotspot.changes} times by {topHotspot.contributors} different contributors and contains approximately {topHotspot.loc} lines of change volume. It is highly coupled to recent activity.
                 <br/><br/>
                 <strong className="text-foreground">Recommendation:</strong> Consider reviewing this file for technical debt or breaking it down into smaller domain-specific modules.
               </>
             ) : 'No hotspot data available.'}
           </p>
        </div>
      </div>

      <div className="flex-1 p-6 rounded-xl border border-border bg-card overflow-auto min-h-[300px]">
        <h3 className="font-semibold mb-4">Ranked Hotspot Table</h3>
        <table className="w-full text-sm text-left">
          <thead className="text-xs text-muted-foreground uppercase bg-muted/50">
            <tr>
              <th className="px-4 py-3 rounded-tl-lg">File</th>
              <th className="px-4 py-3">Changes</th>
              <th className="px-4 py-3">Contributors</th>
              <th className="px-4 py-3">LOC</th>
              <th className="px-4 py-3 rounded-tr-lg">Risk</th>
            </tr>
          </thead>
          <tbody>
            {data.sort((a, b) => b.changes - a.changes).map((file, i) => (
              <tr key={i} className="border-b border-border last:border-0 hover:bg-muted/30">
                <td className="px-4 py-3 font-mono text-foreground">{file.name}</td>
                <td className="px-4 py-3">{file.changes}</td>
                <td className="px-4 py-3">{file.contributors}</td>
                <td className="px-4 py-3">{file.loc}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded-full text-xs ${file.risk === 'high' ? 'bg-risk/20 text-risk' : file.risk === 'med' ? 'bg-warning/20 text-warning' : 'bg-healthy/20 text-healthy'}`}>
                    {file.risk}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Hotspots;
