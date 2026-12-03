import { useState, useEffect, Fragment } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ShieldAlert, Package, ArrowUpCircle, ShieldCheck, ExternalLink,
  Search, AlertTriangle, CheckCircle2, Download, FileText, ChevronDown, ChevronRight
} from 'lucide-react';
import { motion } from 'framer-motion';

const API_BASE = 'http://localhost:3000';

const Dependencies = () => {
  const { repoId } = useParams();
  const targetRepo = repoId || 'demo';
  const [data, setData] = useState([]);
  const [stats, setStats] = useState({ total: 0, vulnerable: 0, outdated: 0, upToDate: 0 });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [expandedPkg, setExpandedPkg] = useState(null);

  useEffect(() => {
    setLoading(true);
    setErrorMsg(null);
    fetch(`${API_BASE}/api/repos/${encodeURIComponent(targetRepo)}/dependencies`, { credentials: 'include' })
      .then(async res => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to fetch dependency audit');
        return json;
      })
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
        setErrorMsg(err.message);
        setLoading(false);
      });
  }, [targetRepo]);

  const filteredPackages = data.filter(pkg => {
    const matchesSearch = pkg.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || pkg.status === statusFilter;
    const matchesType = typeFilter === 'all' || pkg.type === typeFilter;
    return matchesSearch && matchesStatus && matchesType;
  });

  const criticalCount = data.filter(p => (p.severity || '').toUpperCase() === 'CRITICAL').length;
  const highCount = data.filter(p => (p.severity || '').toUpperCase() === 'HIGH').length;
  const prodCount = data.filter(p => p.type === 'dependencies').length;
  const devCount = data.filter(p => p.type === 'devDependencies').length;

  const securePct = stats.total > 0 ? Math.round((stats.upToDate / stats.total) * 100) : 0;
  const vulnPct = stats.total > 0 ? Math.round((stats.vulnerable / stats.total) * 100) : 0;
  const outdatedPct = stats.total > 0 ? Math.round((stats.outdated / stats.total) * 100) : 0;

  const complianceGrade = stats.vulnerable === 0 && securePct >= 75
    ? 'Grade A'
    : stats.vulnerable === 0
      ? 'Grade B'
      : criticalCount > 0
        ? 'Action Required'
        : 'Grade C';

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[500px] space-y-4">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        <p className="text-muted-foreground text-sm font-medium">Scanning manifests against npm/PyPI &amp; OSV.dev CVE database...</p>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-3">
        <ShieldAlert className="w-12 h-12 text-destructive" />
        <h3 className="text-lg font-bold text-destructive">Dependency Scan Failed</h3>
        <p className="text-xs text-muted-foreground max-w-md text-center">{errorMsg}</p>
      </div>
    );
  }

  const encodedRepo = encodeURIComponent(targetRepo);

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-10">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Package Security &amp; Dependency Audit</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Live OSV.dev CVE scanner, registry version drift, license telemetry, and report export.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/${encodedRepo}/reports`}
            className="text-xs px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 font-semibold flex items-center gap-1.5 transition-colors"
          >
            <FileText className="w-3.5 h-3.5" />
            Reports &amp; OpenCVE
          </Link>
          <a
            href={`${API_BASE}/api/repos/${encodedRepo}/vulnerabilities/html`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs px-3 py-1.5 rounded-lg bg-primary/10 text-primary border border-primary/30 hover:bg-primary/20 font-medium flex items-center gap-1.5 transition-colors"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            HTML Report
          </a>
          <a
            href={`${API_BASE}/api/repos/${encodedRepo}/vulnerabilities/export?format=csv`}
            className="text-xs px-2.5 py-1.5 rounded-lg bg-card border border-border hover:bg-muted text-foreground font-medium flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </a>
          <a
            href={`${API_BASE}/api/repos/${encodedRepo}/vulnerabilities/export?format=md`}
            className="text-xs px-2.5 py-1.5 rounded-lg bg-card border border-border hover:bg-muted text-foreground font-medium flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            MD
          </a>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl border border-border bg-card shadow-sm flex items-center space-x-3.5">
          <div className="p-2.5 bg-primary/10 text-primary rounded-lg shrink-0"><Package size={22} /></div>
          <div>
            <p className="text-2xl font-bold font-mono text-foreground">{stats.total}</p>
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Total Packages</p>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-red-500/30 bg-red-500/5 shadow-sm flex items-center space-x-3.5">
          <div className="p-2.5 bg-red-500/15 text-red-400 rounded-lg shrink-0"><ShieldAlert size={22} /></div>
          <div>
            <div className="flex items-center space-x-2">
              <p className="text-2xl font-bold font-mono text-red-400">{stats.vulnerable}</p>
              {criticalCount > 0 && (
                <span className="text-[10px] bg-red-500/20 text-red-300 px-1.5 py-0.5 rounded font-mono font-bold">
                  {criticalCount} Critical
                </span>
              )}
            </div>
            <p className="text-xs text-red-400/80 font-medium uppercase tracking-wider">Vulnerable Packages</p>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/5 shadow-sm flex items-center space-x-3.5">
          <div className="p-2.5 bg-amber-500/15 text-amber-400 rounded-lg shrink-0"><ArrowUpCircle size={22} /></div>
          <div>
            <p className="text-2xl font-bold font-mono text-amber-400">{stats.outdated}</p>
            <p className="text-xs text-amber-400/80 font-medium uppercase tracking-wider">Outdated Versions</p>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 shadow-sm flex items-center space-x-3.5">
          <div className="p-2.5 bg-emerald-500/15 text-emerald-400 rounded-lg shrink-0"><ShieldCheck size={22} /></div>
          <div>
            <p className="text-2xl font-bold font-mono text-emerald-400">{stats.upToDate}</p>
            <p className="text-xs text-emerald-400/80 font-medium uppercase tracking-wider">Secure &amp; Up to Date</p>
          </div>
        </div>
      </div>

      {/* Visual Audit Graph */}
      <div className="p-5 rounded-xl border border-border bg-card shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Security Posture &amp; Semver Drift</h3>
            <p className="text-xs text-muted-foreground mt-0.5">Live ratio of secure packages, semver lag, and CVE advisories</p>
          </div>
          <div className="flex items-center space-x-3 text-xs font-mono">
            <span className="flex items-center text-emerald-400"><span className="w-2 h-2 rounded-full bg-emerald-400 mr-1.5" />Secure: {securePct}%</span>
            <span className="flex items-center text-amber-400"><span className="w-2 h-2 rounded-full bg-amber-400 mr-1.5" />Outdated: {outdatedPct}%</span>
            <span className="flex items-center text-red-400"><span className="w-2 h-2 rounded-full bg-red-400 mr-1.5" />Vulnerable: {vulnPct}%</span>
          </div>
        </div>

        <div className="h-4 w-full bg-muted/50 rounded-full overflow-hidden flex p-0.5 border border-border/80">
          <motion.div className="h-full bg-emerald-500 rounded-l-full" style={{ width: `${securePct}%` }} />
          <motion.div className="h-full bg-amber-500" style={{ width: `${outdatedPct}%` }} />
          <motion.div className="h-full bg-red-500 rounded-r-full" style={{ width: `${vulnPct}%` }} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-border/60 text-xs">
          <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-muted/30 border border-border/50">
            <span className="text-muted-foreground truncate">Production Deps</span>
            <span className="font-mono font-semibold text-foreground shrink-0">{prodCount}</span>
          </div>
          <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-muted/30 border border-border/50">
            <span className="text-muted-foreground truncate">Dev Dependencies</span>
            <span className="font-mono font-semibold text-foreground shrink-0">{devCount}</span>
          </div>
          <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-red-500/10 border border-red-500/20">
            <span className="text-red-400 font-medium truncate">Critical / High</span>
            <span className="font-mono font-bold text-red-400 shrink-0">{criticalCount + highCount}</span>
          </div>
          <div className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border ${
            stats.vulnerable > 0 ? 'bg-amber-500/10 border-amber-500/20' : 'bg-emerald-500/10 border-emerald-500/20'
          }`}>
            <span className={`truncate ${stats.vulnerable > 0 ? 'text-amber-400 font-medium' : 'text-emerald-400 font-medium'}`}>Health Grade</span>
            <span className={`font-mono font-bold whitespace-nowrap shrink-0 ${stats.vulnerable > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>{complianceGrade}</span>
          </div>
        </div>
      </div>

      {/* Audit Table */}
      <div className="p-5 rounded-xl border border-border bg-card shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search package name..."
              className="w-full bg-muted/40 border border-border rounded-lg pl-9 pr-3 py-1.5 text-xs text-foreground placeholder-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex flex-wrap items-center p-0.5 rounded-lg bg-muted/40 border border-border text-xs">
              {[
                { id: 'all', label: `All (${data.length})` },
                { id: 'vulnerable', label: `Vulnerable (${stats.vulnerable})` },
                { id: 'outdated', label: `Outdated (${stats.outdated})` },
                { id: 'up-to-date', label: `Secure (${stats.upToDate})` }
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap transition-colors ${
                    statusFilter === f.id ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex items-center p-0.5 rounded-lg bg-muted/40 border border-border text-xs">
              {[
                { id: 'all', label: 'All' },
                { id: 'dependencies', label: 'Prod' },
                { id: 'devDependencies', label: 'Dev' }
              ].map(t => (
                <button
                  key={t.id}
                  onClick={() => setTypeFilter(t.id)}
                  className={`px-2 py-1 rounded-md font-medium whitespace-nowrap transition-colors ${
                    typeFilter === t.id ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-border/80">
          <table className="w-full text-xs text-left">
            <thead className="text-[11px] text-muted-foreground uppercase bg-muted/40 font-mono tracking-wider border-b border-border/80">
              <tr>
                <th className="px-3 py-2.5">Package</th>
                <th className="px-2.5 py-2.5">Version</th>
                <th className="px-2.5 py-2.5">Status</th>
                <th className="px-3 py-2.5">Security &amp; Advisory</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {filteredPackages.length === 0 ? (
                <tr>
                  <td colSpan="4" className="px-4 py-8 text-center text-muted-foreground">
                    No packages match current filters.
                  </td>
                </tr>
              ) : (
                [...filteredPackages]
                  .sort((a, b) => {
                    const order = { vulnerable: 0, outdated: 1, 'up-to-date': 2 };
                    return (order[a.status] ?? 3) - (order[b.status] ?? 3);
                  })
                  .map(pkg => {
                    const isExpanded = expandedPkg === pkg.name;
                    const hasMultiple = (pkg.vulnList?.length || 0) > 1;
                    return (
                      <Fragment key={`${pkg.ecosystem}-${pkg.name}-${pkg.manifestPath}`}>
                        <tr
                          className={`hover:bg-muted/20 transition-colors ${pkg.vulnList?.length ? 'cursor-pointer' : ''}`}
                          onClick={() => pkg.vulnList?.length && setExpandedPkg(isExpanded ? null : pkg.name)}
                        >
                          <td className="px-3 py-2.5">
                            <div className="flex items-center space-x-1.5">
                              {pkg.vulnList?.length ? (
                                isExpanded ? <ChevronDown size={14} className="text-primary shrink-0" /> : <ChevronRight size={14} className="text-muted-foreground shrink-0" />
                              ) : (
                                <Package size={14} className="text-muted-foreground shrink-0" />
                              )}
                              <span className="font-mono font-semibold text-foreground text-xs">{pkg.name}</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1 mt-0.5 pl-5">
                              <span className="text-[10px] font-mono bg-muted px-1 py-0.2 rounded text-muted-foreground">
                                {pkg.type === 'dependencies' ? 'prod' : 'dev'}
                              </span>
                              {pkg.ecosystem && (
                                <span className="text-[10px] font-mono bg-muted/60 px-1 py-0.2 rounded text-muted-foreground">{pkg.ecosystem}</span>
                              )}
                              {pkg.license && pkg.license !== 'Unknown' && (
                                <span className="text-[10px] text-muted-foreground/80 font-mono">{pkg.license}</span>
                              )}
                            </div>
                          </td>
                          <td className="px-2.5 py-2.5 font-mono text-[11px] whitespace-nowrap">
                            <span className="text-muted-foreground">{pkg.version || pkg.current}</span>
                            {pkg.latest && pkg.latest !== pkg.current && (
                              <span className="text-foreground/80"> → {pkg.latest}</span>
                            )}
                          </td>
                          <td className="px-2.5 py-2.5 whitespace-nowrap">
                            {pkg.status === 'vulnerable' && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-red-500/15 text-red-400 border border-red-500/30 text-[10px] font-bold">
                                <AlertTriangle size={10} className="mr-1" />
                                {pkg.vulnerabilities} CVE{pkg.vulnerabilities > 1 ? 's' : ''}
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
                          <td className="px-3 py-2.5 max-w-[280px]">
                            {pkg.cve ? (
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <a
                                    href={pkg.advisoryUrl || '#'}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={e => e.stopPropagation()}
                                    className="font-mono text-red-400 font-bold hover:underline flex items-center"
                                  >
                                    {pkg.cve}
                                    <ExternalLink size={10} className="ml-1" />
                                  </a>
                                  <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold font-mono ${
                                    pkg.severity === 'CRITICAL' ? 'bg-red-500/30 text-red-300' :
                                    pkg.severity === 'HIGH' ? 'bg-orange-500/20 text-orange-300' :
                                    'bg-amber-500/20 text-amber-300'
                                  }`}>
                                    {pkg.severity}
                                  </span>
                                  {pkg.fixVersion && (
                                    <span className="text-[10px] text-muted-foreground">
                                      Patch: <strong className="text-emerald-400 font-mono">{pkg.fixVersion}</strong>
                                    </span>
                                  )}
                                  {hasMultiple && (
                                    <span className="text-[10px] text-primary font-mono">+{pkg.vulnList.length - 1} more</span>
                                  )}
                                </div>
                                {pkg.advisory && <p className="text-[11px] text-muted-foreground truncate">{pkg.advisory}</p>}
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
                        {isExpanded && pkg.vulnList?.map((v, idx) => (
                          <tr key={`${pkg.name}-v-${idx}`} className="bg-muted/10">
                            <td colSpan="4" className="px-8 py-2.5 text-[11px]">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="space-y-0.5">
                                  <div className="flex items-center gap-2 font-mono">
                                    <span className="font-bold text-red-400">{v.cve || v.id}</span>
                                    <span className="uppercase text-[10px] px-1.5 py-0.5 rounded bg-muted text-foreground">{v.severity}</span>
                                    {v.fixedIn && <span className="text-emerald-400">Fixed in {v.fixedIn}</span>}
                                  </div>
                                  <p className="text-muted-foreground">{v.summary}</p>
                                </div>
                                <div className="flex items-center gap-3 font-mono">
                                  <a href={v.url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">OSV.dev</a>
                                  {v.opencveUrl && <a href={v.opencveUrl} target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:underline">OpenCVE</a>}
                                </div>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </Fragment>
                    );
                  })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Dependencies;
