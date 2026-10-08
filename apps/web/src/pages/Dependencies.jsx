import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { ShieldAlert, Package, ArrowUpCircle, ShieldCheck, ExternalLink, Loader2 } from 'lucide-react';

const Dependencies = () => {
  const { repoId } = useParams();
  const [data, setData] = useState([]);
  const [stats, setStats] = useState({ total: 0, vulnerable: 0, outdated: 0, upToDate: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!repoId || repoId === 'demo') {
      setData([
        { name: 'express', version: '^4.18.2', latest: '4.18.2', type: 'dependencies', status: 'up-to-date', vulnerabilities: 0 },
        { name: 'react', version: '^18.2.0', latest: '18.2.0', type: 'dependencies', status: 'up-to-date', vulnerabilities: 0 },
        { name: 'lodash', version: '^4.17.20', latest: '4.17.21', type: 'dependencies', status: 'vulnerable', vulnerabilities: 2 },
        { name: 'axios', version: '^0.21.1', latest: '1.6.0', type: 'dependencies', status: 'outdated', vulnerabilities: 1 },
        { name: 'typescript', version: '^4.9.5', latest: '5.2.2', type: 'devDependencies', status: 'outdated', vulnerabilities: 0 }
      ]);
      setStats({ total: 42, vulnerable: 3, outdated: 8, upToDate: 31 });
      setLoading(false);
      return;
    }

    fetch(`http://localhost:3000/api/repos/${encodeURIComponent(repoId)}/dependencies`, { credentials: 'include' })
      .then(res => res.json())
      .then(resData => {
        if (resData.data) {
           setData(resData.data);
           setStats(resData.stats);
        }
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, [repoId]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-full space-y-4">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        <p className="text-muted-foreground text-sm font-medium">Analyzing dependencies...</p>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col space-y-6 animate-in fade-in duration-500">
      <div className="flex justify-between items-center shrink-0">
         <h2 className="text-2xl font-bold">Dependency Intelligence</h2>
         <div className="text-sm px-3 py-1.5 bg-muted rounded-full border border-border text-muted-foreground flex items-center">
           <Package size={14} className="mr-2" /> Synced from package.json
         </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 shrink-0">
        <div className="p-4 rounded-xl border border-border bg-card flex items-center space-x-4">
          <div className="p-3 bg-primary/10 text-primary rounded-lg"><Package size={24}/></div>
          <div>
            <p className="text-2xl font-bold">{stats.total}</p>
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Total Packages</p>
          </div>
        </div>
        <div className="p-4 rounded-xl border border-risk/30 bg-risk/5 flex items-center space-x-4 shadow-[0_0_15px_rgba(239,68,68,0.1)]">
          <div className="p-3 bg-risk/20 text-risk rounded-lg"><ShieldAlert size={24}/></div>
          <div>
            <p className="text-2xl font-bold text-risk">{stats.vulnerable}</p>
            <p className="text-xs text-risk/80 uppercase tracking-wider">Vulnerabilities</p>
          </div>
        </div>
        <div className="p-4 rounded-xl border border-warning/30 bg-warning/5 flex items-center space-x-4">
          <div className="p-3 bg-warning/20 text-warning rounded-lg"><ArrowUpCircle size={24}/></div>
          <div>
            <p className="text-2xl font-bold text-warning">{stats.outdated}</p>
            <p className="text-xs text-warning/80 uppercase tracking-wider">Outdated</p>
          </div>
        </div>
        <div className="p-4 rounded-xl border border-healthy/30 bg-healthy/5 flex items-center space-x-4">
          <div className="p-3 bg-healthy/20 text-healthy rounded-lg"><ShieldCheck size={24}/></div>
          <div>
            <p className="text-2xl font-bold text-healthy">{stats.upToDate}</p>
            <p className="text-xs text-healthy/80 uppercase tracking-wider">Up to date</p>
          </div>
        </div>
      </div>

      <div className="flex-1 p-6 rounded-xl border border-border bg-card overflow-auto min-h-[300px]">
        <h3 className="font-semibold mb-6 flex items-center">
          Package Audit Log
          <span className="ml-3 text-xs bg-muted px-2 py-1 rounded text-muted-foreground font-normal">Scanned 1 hour ago</span>
        </h3>
        
        <table className="w-full text-sm text-left">
          <thead className="text-xs text-muted-foreground uppercase bg-muted/50">
            <tr>
              <th className="px-4 py-3 rounded-tl-lg">Package</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Current</th>
              <th className="px-4 py-3">Latest</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 rounded-tr-lg">Security Advisory</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="6" className="px-4 py-8 text-center text-muted-foreground">
                  <Loader2 className="animate-spin mx-auto mb-2" size={24} />
                  Analyzing package.json against NPM Registry...
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan="6" className="px-4 py-8 text-center text-muted-foreground">
                  No dependencies found in repository root.
                </td>
              </tr>
            ) : data.sort((a,b) => (a.status === 'vulnerable' ? -1 : a.status === 'outdated' && b.status !== 'vulnerable' ? -1 : 1)).map(pkg => (
              <tr key={pkg.id} className="border-b border-border last:border-0 hover:bg-muted/30">
                <td className="px-4 py-3 font-mono font-medium text-foreground">{pkg.name}</td>
                <td className="px-4 py-3">
                  <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">{pkg.type}</span>
                </td>
                <td className="px-4 py-3 font-mono text-muted-foreground">{pkg.current}</td>
                <td className="px-4 py-3 font-mono text-muted-foreground">{pkg.latest}</td>
                <td className="px-4 py-3">
                  {pkg.status === 'vulnerable' && <span className="text-xs px-2 py-1 rounded bg-risk/20 text-risk font-medium">Vulnerable</span>}
                  {pkg.status === 'outdated' && <span className="text-xs px-2 py-1 rounded bg-warning/20 text-warning font-medium">Outdated</span>}
                  {pkg.status === 'up-to-date' && <span className="text-xs px-2 py-1 rounded bg-healthy/20 text-healthy font-medium">Secure</span>}
                </td>
                <td className="px-4 py-3">
                  {pkg.cve ? (
                    <div className="flex flex-col">
                       <span className="text-xs font-mono text-risk flex items-center hover:underline cursor-pointer">{pkg.cve} <ExternalLink size={10} className="ml-1"/></span>
                       <span className="text-[10px] text-risk/80 font-bold uppercase mt-0.5">{pkg.severity}</span>
                    </div>
                  ) : (
                    <span className="text-muted-foreground text-xs">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Dependencies;
