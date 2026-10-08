import { useState } from 'react';
import DependencyGraph from '../components/codebase/DependencyGraph';
import Hotspots from '../components/codebase/Hotspots';
import Architecture from '../components/codebase/Architecture';
import { ErrorBoundary } from '../components/ErrorBoundary';

const Codebase = () => {
  const [activeTab, setActiveTab] = useState('graph');

  const tabs = [
    { id: 'graph', label: 'Dependency Graph' },
    { id: 'hotspots', label: 'Code Hotspots' },
    { id: 'architecture', label: 'Architecture Map' }
  ];

  return (
    <div className="h-full flex flex-col animate-in fade-in duration-500">
      <div className="flex items-center space-x-6 border-b border-border mb-4 shrink-0">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`pb-3 text-sm font-medium transition-colors relative ${activeTab === tab.id ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
          >
            {tab.label}
            {activeTab === tab.id && (
              <div className="absolute bottom-0 left-0 w-full h-0.5 bg-primary rounded-t-full"></div>
            )}
          </button>
        ))}
      </div>
      
      <div className="flex-1 min-h-0 relative">
        <ErrorBoundary>
          {activeTab === 'graph' && <DependencyGraph />}
          {activeTab === 'hotspots' && <Hotspots />}
          {activeTab === 'architecture' && <Architecture />}
        </ErrorBoundary>
      </div>
    </div>
  );
};

export default Codebase;
