import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import DependencyGraph from '../components/codebase/DependencyGraph';
import Hotspots from '../components/codebase/Hotspots';
import Architecture from '../components/codebase/Architecture';
import CodeHealthMetrics from '../components/codebase/CodeHealthMetrics';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { Code2, GitFork, Gauge, Activity, AlertCircle, RefreshCw } from 'lucide-react';

const Codebase = () => {
  const { repoId } = useParams();
  const [activeTab, setActiveTab] = useState('graph');
  const [codebaseData, setCodebaseData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`http://localhost:3000/api/repos/${encodeURIComponent(repoId || 'demo')}/codebase`, { credentials: 'include' })
      .then(res => res.json())
      .then(data => {
        setCodebaseData(data);
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to fetch codebase telemetry:', err);
        setLoading(false);
      });
  }, [repoId]);

  const tabs = [
    { id: 'graph', label: 'Dependency Graph', badge: 'Coupling Map' },
    { id: 'hotspots', label: 'Code Hotspots & Churn', badge: 'Risk Matrix' },
    { id: 'architecture', label: 'Architecture & Tiers', badge: 'System Layers' },
    { id: 'health', label: 'Code Health & Quality Metrics', badge: 'Telemetry' }
  ];

  const metrics = codebaseData?.metrics || {
    totalFiles: 38,
    totalLoc: '7.8K',
    avgComplexity: 3.8,
    maintainabilityIndex: 88,
    maintainabilityGrade: 'Grade A',
    hotspotsCount: 2
  };

  return (
    <div className="h-full flex flex-col space-y-4 animate-in fade-in duration-500">
      {/* Top Codebase Telemetry KPI Bar - Live Calculated Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl border border-border/80 bg-card/60 backdrop-blur-sm shrink-0">
        <div className="flex items-center space-x-3 px-2">
          <div className="p-2 rounded-lg bg-primary/10 text-primary">
            <Code2 size={16} />
          </div>
          <div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">Monitored Volume</div>
            <div className="text-sm font-bold font-mono text-foreground">
              {loading ? 'Scanning...' : `${metrics.totalFiles} Files • ~${metrics.totalLoc} LOC`}
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-3 px-2">
          <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400">
            <Gauge size={16} />
          </div>
          <div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">Maintainability</div>
            <div className="text-sm font-bold font-mono text-emerald-400">
              {loading ? 'Evaluating...' : `${metrics.maintainabilityIndex} / 100 (${metrics.maintainabilityGrade || 'Grade A'})`}
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-3 px-2">
          <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-400">
            <Activity size={16} />
          </div>
          <div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">Avg Complexity</div>
            <div className="text-sm font-bold font-mono text-cyan-400">
              {loading ? 'Parsing AST...' : `${metrics.avgComplexity} Cyclomatic`}
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-3 px-2">
          <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400">
            <AlertCircle size={16} />
          </div>
          <div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">Active Hotspots</div>
            <div className="text-sm font-bold font-mono text-amber-400">
              {loading ? 'Profiling...' : `${metrics.hotspotsCount} Flagged Files`}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs Bar */}
      <div className="flex items-center space-x-6 border-b border-border shrink-0 overflow-x-auto">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`pb-3 text-sm font-medium transition-colors relative flex items-center space-x-2 whitespace-nowrap ${
              activeTab === tab.id ? 'text-foreground font-semibold' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <span>{tab.label}</span>
            <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
              activeTab === tab.id ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground'
            }`}>
              {tab.badge}
            </span>
            {activeTab === tab.id && (
              <div className="absolute bottom-0 left-0 w-full h-0.5 bg-primary rounded-t-full"></div>
            )}
          </button>
        ))}
      </div>
      
      <div className="flex-1 min-h-0 relative">
        <ErrorBoundary>
          {activeTab === 'graph' && <DependencyGraph initialCodebaseData={codebaseData} />}
          {activeTab === 'hotspots' && <Hotspots />}
          {activeTab === 'architecture' && <Architecture />}
          {activeTab === 'health' && <CodeHealthMetrics fileMetrics={codebaseData?.fileMetrics} metrics={codebaseData?.metrics} />}
        </ErrorBoundary>
      </div>
    </div>
  );
};

export default Codebase;
