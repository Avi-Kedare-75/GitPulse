import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ReactFlow, MiniMap, Controls, Background, useNodesState, useEdgesState, Position } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { X } from 'lucide-react';
import DependencyNode from './DependencyNode';

const nodeTypes = {
  dependencyNode: DependencyNode
};

const fallbackNodes = [
  { id: 'apps/web/src/pages/Dashboard.jsx', data: { label: 'Dashboard.jsx', path: 'apps/web/src/pages/Dashboard.jsx', loc: 320, complexity: 6.5, color: '#ec4899' } },
  { id: 'apps/web/src/pages/Codebase.jsx', data: { label: 'Codebase.jsx', path: 'apps/web/src/pages/Codebase.jsx', loc: 278, complexity: 5.2, color: '#ec4899' } },
  { id: 'apps/api/src/routes/repos.routes.js', data: { label: 'repos.routes.js', path: 'apps/api/src/routes/repos.routes.js', loc: 40, complexity: 2.0, color: '#8b5cf6' } },
  { id: 'apps/api/src/controllers/auth.controller.js', data: { label: 'auth.controller.js', path: 'apps/api/src/controllers/auth.controller.js', loc: 140, complexity: 6.4, color: '#3b82f6' } },
  { id: 'apps/api/src/models/Repository.js', data: { label: 'Repository.js', path: 'apps/api/src/models/Repository.js', loc: 50, complexity: 3.1, color: '#10b981' } },
  { id: 'apps/api/src/models/User.js', data: { label: 'User.js', path: 'apps/api/src/models/User.js', loc: 45, complexity: 2.8, color: '#10b981' } },
  { id: 'packages/worker/src/index.js', data: { label: 'worker.js', path: 'packages/worker/src/index.js', loc: 160, complexity: 5.0, color: '#f59e0b' } },
  { id: 'apps/api/src/config/passport.js', data: { label: 'passport.js', path: 'apps/api/src/config/passport.js', loc: 65, complexity: 6.2, color: '#f59e0b' } }
];

const fallbackEdges = [
  { id: 'e1', source: 'apps/web/src/pages/Dashboard.jsx', target: 'apps/api/src/routes/repos.routes.js', animated: false, style: { stroke: '#ec4899', strokeWidth: 1.5, opacity: 0.65 } },
  { id: 'e2', source: 'apps/web/src/pages/Codebase.jsx', target: 'apps/api/src/routes/repos.routes.js', animated: false, style: { stroke: '#ec4899', strokeWidth: 1.5, opacity: 0.65 } },
  { id: 'e3', source: 'apps/api/src/routes/repos.routes.js', target: 'apps/api/src/models/Repository.js', animated: false, style: { stroke: '#8b5cf6', strokeWidth: 1.5, opacity: 0.65 } },
  { id: 'e4', source: 'apps/api/src/routes/repos.routes.js', target: 'apps/api/src/models/User.js', animated: false, style: { stroke: '#8b5cf6', strokeWidth: 1.5, opacity: 0.65 } },
  { id: 'e5', source: 'apps/api/src/controllers/auth.controller.js', target: 'apps/api/src/models/User.js', animated: false, style: { stroke: '#3b82f6', strokeWidth: 1.5, opacity: 0.65 } },
  { id: 'e6', source: 'apps/api/src/routes/repos.routes.js', target: 'packages/worker/src/index.js', animated: false, style: { stroke: '#8b5cf6', strokeWidth: 1.5, opacity: 0.65 } }
];

const formatAndLayoutNodes = (rawNodes = [], rawEdges = []) => {
  if (!rawNodes || rawNodes.length === 0) return { nodes: [], edges: [] };

  const getTier = (pathStr = '', label = '') => {
    const p = (pathStr + '/' + label).toLowerCase();
    if (p.includes('pages/') || p.includes('views/') || p.includes('component') || p.endsWith('.jsx') || p.endsWith('.tsx')) return 0;
    if (p.includes('routes/') || p.includes('router') || p.includes('api/')) return 1;
    if (p.includes('controllers/') || p.includes('handlers/')) return 2;
    if (p.includes('models/') || p.includes('db/') || p.includes('schema')) return 3;
    return 4; // Utils, Config, Services, Worker
  };

  const tierCounters = [0, 0, 0, 0, 0];
  const formattedNodes = rawNodes.map((n) => {
    const label = n.data?.label || n.data?.name || n.id?.split('/').pop() || 'file.js';
    const path = n.data?.path || n.id || label;
    const tier = getTier(path, label);
    
    // Always use consistent column coordinates
    const colX = tier * 300 + 40;
    const rowY = tierCounters[tier] * 110 + 40;
    tierCounters[tier]++;

    return {
      ...n,
      id: n.id || path,
      type: 'dependencyNode',
      targetPosition: Position.Left,
      sourcePosition: Position.Right,
      position: { x: colX, y: rowY },
      data: {
        ...n.data,
        label,
        name: label,
        path,
        loc: n.data?.loc || null,
        complexity: n.data?.complexity || null,
        color: n.data?.color || null
      }
    };
  });

  const formattedEdges = (rawEdges || []).map(e => ({
    ...e,
    type: 'smoothstep',
    animated: false,
    style: { stroke: 'hsl(var(--primary))', strokeWidth: 1.5, opacity: 0.65, ...(e.style || {}) }
  }));

  return { nodes: formattedNodes, edges: formattedEdges };
};

const DependencyGraph = ({ initialCodebaseData = null }) => {
  const { repoId } = useParams();
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedNode, setSelectedNode] = useState(null);
  const [fileDetails, setFileDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [loading, setLoading] = useState(!initialCodebaseData);

  useEffect(() => {
    if (initialCodebaseData && initialCodebaseData.nodes && initialCodebaseData.nodes.length > 0) {
      const { nodes: lNodes, edges: lEdges } = formatAndLayoutNodes(initialCodebaseData.nodes, initialCodebaseData.edges);
      setNodes(lNodes);
      setEdges(lEdges);
      setLoading(false);
      return;
    }

    setLoading(true);
    fetch(`http://localhost:3000/api/repos/${encodeURIComponent(repoId || 'demo')}/codebase`, { credentials: 'include' })
      .then(res => res.json())
      .then(data => {
        if (!data || data.error || !data.nodes || data.nodes.length === 0) {
          const { nodes: lNodes, edges: lEdges } = formatAndLayoutNodes(fallbackNodes, fallbackEdges);
          setNodes(lNodes);
          setEdges(lEdges);
          setLoading(false);
          return;
        }
        
        const { nodes: lNodes, edges: lEdges } = formatAndLayoutNodes(data.nodes, data.edges || []);
        setNodes(lNodes);
        setEdges(lEdges);
        setLoading(false);
      })
      .catch(err => {
        console.warn('Codebase API fallback:', err);
        const { nodes: lNodes, edges: lEdges } = formatAndLayoutNodes(fallbackNodes, fallbackEdges);
        setNodes(lNodes);
        setEdges(lEdges);
        setLoading(false);
      });
  }, [repoId, initialCodebaseData, setNodes, setEdges]);

  const onNodeClick = useCallback((event, node) => {
    setSelectedNode(node);
    setLoadingDetails(true);
    setFileDetails(null);
    
    // Compute inbound references from the graph
    const inboundEdges = edges.filter(e => e.target === node.id);
    const referencedBy = inboundEdges.map(e => {
      const sourceNode = nodes.find(n => n.id === e.source);
      return sourceNode ? sourceNode.data.label : e.source.split('/').pop();
    });

    fetch(`http://localhost:3000/api/repos/${encodeURIComponent(repoId || 'demo')}/file?path=${encodeURIComponent(node.id)}`, { credentials: 'include' })
      .then(res => res.json())
      .then(data => {
        setFileDetails({ ...data, referencedBy });
        setLoadingDetails(false);
      })
      .catch(err => {
        console.error(err);
        setLoadingDetails(false);
      });
  }, [repoId, edges, nodes]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-full space-y-4">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        <p className="text-muted-foreground text-sm font-medium">Analyzing dependency graph...</p>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="flex flex-col items-center justify-center h-full space-y-4">
        <h2 className="text-xl font-bold text-destructive">Failed to fetch dependency graph</h2>
        <p className="text-muted-foreground text-center max-w-md">
          {errorMsg || 'The GitHub API unauthenticated rate limit may have been exhausted. Please log in with GitHub to analyze custom repositories.'}
        </p>
      </div>
    );
  }

  return (
    <div className="w-full h-[640px] min-h-[500px] flex relative rounded-xl overflow-hidden border border-border bg-card">
      <div className="flex-1 h-full w-full bg-card">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeClick={onNodeClick}
          fitView
          colorMode="dark"
        >
          <Controls />
          <MiniMap style={{ background: 'hsl(var(--background))' }} nodeColor="hsl(var(--muted))" />
          <Background variant="dots" gap={12} size={1} color="hsl(var(--muted-foreground))" />
        </ReactFlow>
      </div>

      {selectedNode && (
        <div className="absolute right-0 top-0 w-80 h-full bg-background border-l border-border p-6 shadow-2xl animate-in slide-in-from-right duration-300 overflow-auto">
          <div className="flex justify-between items-center mb-6">
            <h3 className="font-bold text-lg truncate pr-4">{selectedNode.data.label}</h3>
            <button onClick={() => setSelectedNode(null)} className="text-muted-foreground hover:text-foreground">
              <X size={20} />
            </button>
          </div>

          <div className="space-y-6">
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Metrics</p>
              <div className="grid grid-cols-2 gap-2">
                <div className="p-3 bg-card rounded-lg border border-border">
                  <div className="text-xl font-mono font-bold">
                    {loadingDetails ? '...' : (fileDetails?.changes || 0)}
                  </div>
                  <div className="text-xs text-muted-foreground">Changes</div>
                </div>
                <div className="p-3 bg-card rounded-lg border border-border">
                  <div className="text-xl font-mono font-bold">
                    {loadingDetails ? '...' : (fileDetails?.contributors || 0)}
                  </div>
                  <div className="text-xs text-muted-foreground">Contributors</div>
                </div>
              </div>
            </div>

            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2 flex items-center">
                <svg className="w-3.5 h-3.5 mr-1 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                AI Explanation
              </p>
              <div className="text-sm bg-card text-card-foreground p-4 rounded-xl border border-border shadow-sm leading-relaxed tracking-wide">
                {loadingDetails ? (
                  <div className="flex items-center space-x-2 animate-pulse">
                    <div className="w-4 h-4 rounded-full bg-primary/40"></div>
                    <span className="text-muted-foreground">Analyzing file with AI...</span>
                  </div>
                ) : (
                  fileDetails?.explanation || 'No explanation available.'
                )}
              </div>
            </div>
            
            <div className="flex-1 min-h-0 flex flex-col">
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Source Code</p>
              <div className="rounded-xl overflow-hidden border border-border bg-[#0d1117] shadow-xl flex flex-col">
                <div className="flex items-center px-3 py-2 bg-[#161b22] border-b border-border/40 space-x-1.5 shrink-0">
                  <div className="w-2.5 h-2.5 rounded-full bg-risk/80"></div>
                  <div className="w-2.5 h-2.5 rounded-full bg-warning/80"></div>
                  <div className="w-2.5 h-2.5 rounded-full bg-healthy/80"></div>
                  <span className="ml-2 text-[10px] text-muted-foreground font-mono truncate">{selectedNode?.data?.label || 'code'}</span>
                </div>
                <div className="p-4 overflow-auto text-[11px] md:text-xs text-foreground/90 whitespace-pre font-mono leading-relaxed max-h-80">
                  {loadingDetails ? 'Loading code...' : (fileDetails?.content || 'No content available.')}
                </div>
              </div>
            </div>
            
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Referenced By</p>
              <ul className="text-sm space-y-2">
                {loadingDetails ? (
                  <li className="text-muted-foreground">Loading...</li>
                ) : fileDetails?.referencedBy?.length > 0 ? (
                  fileDetails.referencedBy.map((ref, idx) => (
                    <li key={idx} className="flex items-center text-muted-foreground">
                      <span className="w-1.5 h-1.5 rounded-full bg-muted mr-2"></span> {ref}
                    </li>
                  ))
                ) : (
                  <li className="text-muted-foreground italic">No known inbound references</li>
                )}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DependencyGraph;
