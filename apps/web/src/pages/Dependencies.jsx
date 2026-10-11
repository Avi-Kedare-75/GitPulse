import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { ShieldAlert, Package, ArrowUpCircle, ShieldCheck, ExternalLink, Loader2, Search, Filter, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { motion } from 'framer-motion';

const Dependencies = () => {
  const { repoId } = useParams();
  const [data, setData] = useState([]);
  const [stats, setStats] = useState({ total: 0, vulnerable: 0, outdated: 0, upToDate: 0 });
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'vulnerable' | 'outdated' | 'up-to-date'
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'dependencies' | 'devDependencies'

  useEffect(() => {
    setLoading(true);
    fetch(`http://localhost:3000/api/repos/${encodeURIComponent(repoId || 'demo')}/dependencies`, { credentials: 'include' })
      .then(res => res.json())
      .then(resData => {
        if (resData && Array.isArray(resData.data)) {
          setData(resData.data);
          setStats(resData.stats || {
            total: resData.data.length,
            vulnerable: resData.data.filter(p => p.status === 'vulnerable').length,
            outdated: resData.data.filter(p => p.status === 'outdated').length,
            upToDate: resData.data.filter(p => p.status === 'up-to-date').length
          });
        }
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to fetch dependencies audit:', err);
        setLoading(false);
      });
  }, [repoId]);

  const filteredPackages = data.filter(pkg => {
    const matchesSearch = pkg.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || pkg.status === statusFilter;
    const matchesType = typeFilter === 'all' || pkg.type === typeFilter;
    return matchesSearch && matchesStatus && matchesType;
  });

  const criticalCount = data.filter(p => p.severity === 'CRITICAL').length;
  const highCount = data.filter(p => p.severity === 'HIGH').length;
  const prodCount = data.filter(p => p.type === 'dependencies').length;
  const devCount = data.filter(p => p.type === 'devDependencies').length;

  const securePct = stats.total > 0 ? Math.round((stats.upToDate / stats.total) * 100) : 0;
  const vulnPct = stats.total > 0 ? Math.round((stats.vulnerable / stats.total) * 100) : 0;
  const outdatedPct = stats.total > 0 ? Math.round((stats.outdated / stats.total) * 100) : 0;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[500px] space-y-4">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        <p className="text-muted-foreground text-sm font-medium">Running deep package audit & CVE scan...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Package Security & Dependency Audit</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Automated CVE vulnerability scanner, outdated semver drift, and license telemetry.</p>
        </div>

        <div className="flex items-center space-x-2">
          <span className="text-xs px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono flex items-center">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mr-1.5 animate-pulse" />
            NPM Registry Live Sync
          </span>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl border border-border bg-card shadow-sm flex items-center space-x-3.5">
          <div className="p-2.5 bg-primary/10 text-primary rounded-lg shrink-0">
            <Package size={22} />
          </div>
          <div>
            <p className="text-2xl font-bold font-mono text-foreground">{stats.total}</p>
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Total Packages</p>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-red-500/30 bg-red-500/5 shadow-sm flex items-center space-x-3.5">
          <div className="p-2.5 bg-red-500/15 text-red-400 rounded-lg shrink-0">
            <ShieldAlert size={22} />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <p className="text-2xl font-bold font-mono text-red-400">{stats.vulnerable}</p>
              {criticalCount > 0 && (
                <span className="text-[10px] bg-red-500/20 text-red-300 px-1.5 py-0.5 rounded font-mono font-bold">
                  {criticalCount} Critical
                </span>
              )}
            </div>
            <p className="text-xs text-red-400/80 font-medium uppercase tracking-wider">CVE Vulnerabilities</p>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/5 shadow-sm flex items-center space-x-3.5">
          <div className="p-2.5 bg-amber-500/15 text-amber-400 rounded-lg shrink-0">
            <ArrowUpCircle size={22} />
          </div>
          <div>
            <p className="text-2xl font-bold font-mono text-amber-400">{stats.outdated}</p>
            <p className="text-xs text-amber-400/80 font-medium uppercase tracking-wider">Outdated Versions</p>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 shadow-sm flex items-center space-x-3.5">
          <div className="p-2.5 bg-emerald-500/15 text-emerald-400 rounded-lg shrink-0">
            <ShieldCheck size={22} />
          </div>
          <div>
            <p className="text-2xl font-bold font-mono text-emerald-400">{stats.upToDate}</p>
            <p className="text-xs text-emerald-400/80 font-medium uppercase tracking-wider">Secure & Up to Date</p>
          </div>
        </div>
      </div>

      {/* Visual Audit Graph & Health Breakdown Section */}
      <div className="p-5 rounded-xl border border-border bg-card shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-foreground flex items-center space-x-2">
              <span>Security Posture & Semver Drift Graph</span>
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">Ratio of secure packages, semver lag, and CVE threat severity</p>
          </div>
          <div className="flex items-center space-x-3 text-xs font-mono">
            <span className="flex items-center text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 mr-1.5" />
              Secure: {securePct}%
            </span>
            <span className="flex items-center text-amber-400">
              <span className="w-2 h-2 rounded-full bg-amber-400 mr-1.5" />
              Outdated: {outdatedPct}%
            </span>
            <span className="flex items-center text-red-400">
              <span className="w-2 h-2 rounded-full bg-red-400 mr-1.5" />
              Vulnerable: {vulnPct}%
            </span>
          </div>
        </div>

        {/* Visual Stacked Progress Bar Graph */}
        <div className="h-4 w-full bg-muted/50 rounded-full overflow-hidden flex p-0.5 border border-border/80">
          <motion.div 
            className="h-full bg-emerald-500 rounded-l-full" 
            style={{ width: `${securePct}%` }}
            title={`Secure: ${stats.upToDate} packages (${securePct}%)`}
          />
          <motion.div 
            className="h-full bg-amber-500" 
            style={{ width: `${outdatedPct}%` }}
            title={`Outdated: ${stats.outdated} packages (${outdatedPct}%)`}
          />
          <motion.div 
            className="h-full bg-red-500 rounded-r-full" 
            style={{ width: `${vulnPct}%` }}
            title={`Vulnerable: ${stats.vulnerable} packages (${vulnPct}%)`}
          />
        </div>

        {/* Breakdown Metric Chips */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-border/60 text-xs">
          <div className="flex items-center justify-between p-2 rounded-lg bg-muted/30 border border-border/50">
            <span className="text-muted-foreground">Production Deps</span>
            <span className="font-mono font-semibold text-foreground">{prodCount}</span>
          </div>
          <div className="flex items-center justify-between p-2 rounded-lg bg-muted/30 border border-border/50">
            <span className="text-muted-foreground">Dev Dependencies</span>
            <span className="font-mono font-semibold text-foreground">{devCount}</span>
          </div>
          <div className="flex items-center justify-between p-2 rounded-lg bg-red-500/10 border border-red-500/20">
            <span className="text-red-400 font-medium">Critical / High CVEs</span>
            <span className="font-mono font-bold text-red-400">{criticalCount + highCount}</span>
          </div>
          <div className="flex items-center justify-between p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
            <span className="text-emerald-400 font-medium">Compliance Health</span>
            <span className="font-mono font-bold text-emerald-400">{securePct >= 70 ? 'Grade A' : 'Grade B'}</span>
          </div>
        </div>
      </div>

      {/* Audit Log Table with Search & Status Filters */}
      <div className="p-5 rounded-xl border border-border bg-card shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search package name..."
              className="w-full bg-muted/40 border border-border rounded-lg pl-9 pr-3 py-1.5 text-xs text-foreground placeholder-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono"
            />
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center p-0.5 rounded-lg bg-muted/40 border border-border text-xs">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${statusFilter === 'all' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
              >
                All ({data.length})
              </button>
              <button
                onClick={() => setStatusFilter('vulnerable')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${statusFilter === 'vulnerable' ? 'bg-red-500/20 text-red-400 font-semibold' : 'text-muted-foreground hover:text-foreground'}`}
              >
                Vulnerable ({stats.vulnerable})
              </button>
              <button
                onClick={() => setStatusFilter('outdated')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${statusFilter === 'outdated' ? 'bg-amber-500/20 text-amber-400 font-semibold' : 'text-muted-foreground hover:text-foreground'}`}
              >
                Outdated ({stats.outdated})
              </button>
              <button
                onClick={() => setStatusFilter('up-to-date')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${statusFilter === 'up-to-date' ? 'bg-emerald-500/20 text-emerald-400 font-semibold' : 'text-muted-foreground hover:text-foreground'}`}
              >
                Secure ({stats.upToDate})
              </button>
            </div>

            <div className="flex items-center p-0.5 rounded-lg bg-muted/40 border border-border text-xs">
              <button
                onClick={() => setTypeFilter('all')}
                className={`px-2 py-1 rounded-md font-medium transition-colors ${typeFilter === 'all' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
              >
                All Types
              </button>
              <button
                onClick={() => setTypeFilter('dependencies')}
                className={`px-2 py-1 rounded-md font-medium transition-colors ${typeFilter === 'dependencies' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
              >
                Prod
              </button>
              <button
                onClick={() => setTypeFilter('devDependencies')}
                className={`px-2 py-1 rounded-md font-medium transition-colors ${typeFilter === 'devDependencies' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
              >
                Dev
              </button>
            </div>
          </div>
        </div>

        {/* Detailed Table */}
        <div className="overflow-x-auto rounded-lg border border-border/80">
          <table className="w-full text-xs text-left">
            <thead className="text-[11px] text-muted-foreground uppercase bg-muted/40 font-mono tracking-wider border-b border-border/80">
              <tr>
                <th className="px-4 py-3">Package</th>
                <th className="px-3 py-3">Type</th>
                <th className="px-3 py-3">Current Version</th>
                <th className="px-3 py-3">Latest Registry</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-4 py-3">Security & Advisory Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {filteredPackages.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-4 py-8 text-center text-muted-foreground">
                    No packages match current filters.
                  </td>
                </tr>
              ) : (
                filteredPackages
                  .sort((a, b) => {
                    if (a.status === 'vulnerable' && b.status !== 'vulnerable') return -1;
                    if (b.status === 'vulnerable' && a.status !== 'vulnerable') return 1;
                    if (a.status === 'outdated' && b.status === 'up-to-date') return -1;
                    return 0;
                  })
                  .map(pkg => (
                    <tr key={pkg.name} className="hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center space-x-2">
                          <Package size={14} className="text-muted-foreground shrink-0" />
                          <span className="font-mono font-semibold text-foreground text-xs">{pkg.name}</span>
                          {pkg.license && (
                            <span className="text-[10px] text-muted-foreground/80 font-mono bg-muted/40 px-1 py-0.2 rounded">
                              {pkg.license}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono text-[11px] text-muted-foreground">
                        {pkg.type === 'dependencies' ? 'prod' : 'dev'}
                      </td>
                      <td className="px-3 py-3 font-mono text-[11px] text-muted-foreground font-medium">
                        {pkg.version || pkg.current}
                      </td>
                      <td className="px-3 py-3 font-mono text-[11px] text-foreground/80">
                        {pkg.latest}
                      </td>
                      <td className="px-3 py-3">
                        {pkg.status === 'vulnerable' && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-red-500/15 text-red-400 border border-red-500/30 text-[10px] font-bold">
                            <AlertTriangle size={10} className="mr-1" />
                            Vulnerable
                          </span>
                        )}
                        {pkg.status === 'outdated' && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30 text-[10px] font-medium">
                            <ArrowUpCircle size={10} className="mr-1" />
                            Drift
                          </span>
                        )}
                        {pkg.status === 'up-to-date' && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-[10px] font-medium">
                            <CheckCircle2 size={10} className="mr-1" />
                            Secure
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {pkg.cve ? (
                          <div className="space-y-1">
                            <div className="flex items-center space-x-2">
                              <span className="font-mono text-red-400 font-bold hover:underline cursor-pointer flex items-center">
                                {pkg.cve}
                                <ExternalLink size={10} className="ml-1" />
                              </span>
                              <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold font-mono ${
                                pkg.severity === 'CRITICAL' ? 'bg-red-500/30 text-red-300' : 'bg-orange-500/20 text-orange-300'
                              }`}>
                                {pkg.severity}
                              </span>
                              {pkg.fixVersion && (
                                <span className="text-[10px] text-muted-foreground">
                                  Patch: <strong className="text-emerald-400 font-mono">{pkg.fixVersion}</strong>
                                </span>
                              )}
                            </div>
                            {pkg.advisory && (
                              <p className="text-[11px] text-muted-foreground line-clamp-1">{pkg.advisory}</p>
                            )}
                          </div>
                        ) : pkg.status === 'outdated' ? (
                          <span className="text-muted-foreground text-[11px]">
                            Update available: <span className="font-mono text-foreground">{pkg.latest}</span>
                          </span>
                        ) : (
                          <span className="text-emerald-400/80 text-[11px] flex items-center">
                            <CheckCircle2 size={11} className="mr-1" />
                            No known vulnerabilities
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Dependencies;
