import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ReactFlow, MiniMap, Controls, Background, useNodesState, useEdgesState, Position } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { X } from 'lucide-react';
import dagre from 'dagre';

const nodeStyle = (bg) => ({
  background: bg, color: '#ffffff', border: 'none', borderRadius: '8px',
  padding: '10px 16px', fontWeight: '600', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.3)'
});

const fallbackNodes = [
  { id: 'index.js', data: { label: 'index.js' }, position: { x: 0, y: 0 }, style: nodeStyle('#3b82f6') },
  { id: 'app.js', data: { label: 'app.js' }, position: { x: 0, y: 0 }, style: nodeStyle('#3b82f6') },
  { id: 'routes.js', data: { label: 'api/routes.js' }, position: { x: 0, y: 0 }, style: nodeStyle('#8b5cf6') },
  { id: 'auth.controller', data: { label: 'auth.controller.js' }, position: { x: 0, y: 0 }, style: nodeStyle('#ec4899') },
  { id: 'user.controller', data: { label: 'user.controller.js' }, position: { x: 0, y: 0 }, style: nodeStyle('#ec4899') },
  { id: 'user.model', data: { label: 'user.model.js' }, position: { x: 0, y: 0 }, style: nodeStyle('#10b981') },
  { id: 'db.js', data: { label: 'db/connection.js' }, position: { x: 0, y: 0 }, style: nodeStyle('#10b981') },
  { id: 'utils.js', data: { label: 'utils/helpers.js' }, position: { x: 0, y: 0 }, style: nodeStyle('#f59e0b') }
];

const fallbackEdges = [
  { id: 'e1', source: 'index.js', target: 'app.js', animated: true, style: { stroke: 'hsl(var(--muted-foreground))' } },
  { id: 'e2', source: 'app.js', target: 'routes.js', animated: true, style: { stroke: 'hsl(var(--muted-foreground))' } },
  { id: 'e3', source: 'app.js', target: 'db.js', animated: true, style: { stroke: 'hsl(var(--muted-foreground))' } },
  { id: 'e4', source: 'routes.js', target: 'auth.controller', animated: true, style: { stroke: 'hsl(var(--muted-foreground))' } },
  { id: 'e5', source: 'routes.js', target: 'user.controller', animated: true, style: { stroke: 'hsl(var(--muted-foreground))' } },
  { id: 'e6', source: 'auth.controller', target: 'user.model', animated: true, style: { stroke: 'hsl(var(--muted-foreground))' } },
  { id: 'e7', source: 'user.controller', target: 'user.model', animated: true, style: { stroke: 'hsl(var(--muted-foreground))' } },
  { id: 'e8', source: 'user.model', target: 'db.js', animated: true, style: { stroke: 'hsl(var(--muted-foreground))' } },
  { id: 'e9', source: 'auth.controller', target: 'utils.js', animated: true, style: { stroke: 'hsl(var(--muted-foreground))' } }
];

const getLayoutedElements = (nodes, edges) => {
  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));
  // LR layout and larger spacing so it is not congested
  dagreGraph.setGraph({ rankdir: 'LR', ranksep: 200, nodesep: 100 });

  nodes.forEach((node) => {
    dagreGraph.setNode(node.id, { width: 200, height: 40 });
  });

  edges.forEach((edge) => {
    dagreGraph.setEdge(edge.source, edge.target);
  });

  dagre.layout(dagreGraph);

  nodes.forEach((node) => {
    const nodeWithPosition = dagreGraph.node(node.id);
    node.targetPosition = Position.Left;
    node.sourcePosition = Position.Right;
    node.position = {
      x: nodeWithPosition.x - 100,
      y: nodeWithPosition.y - 20,
    };
  });

  return { nodes, edges };
};

const DependencyGraph = () => {
  const { repoId } = useParams();
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedNode, setSelectedNode] = useState(null);
  const [fileDetails, setFileDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!repoId || repoId === 'demo') {
      const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(fallbackNodes, fallbackEdges);
      setNodes(layoutedNodes);
      setEdges(layoutedEdges);
      setLoading(false);
      return;
    }
    
    setLoading(true);

    fetch(`http://localhost:3000/api/repos/${encodeURIComponent(repoId)}/codebase`, { credentials: 'include' })
      .then(res => res.json())
      .then(data => {
        if (!data || data.error || !data.nodes || data.nodes.length === 0) {
          const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(fallbackNodes, fallbackEdges);
          setNodes(layoutedNodes);
          setEdges(layoutedEdges);
          setLoading(false);
          return;
        }
        
        const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(data.nodes, data.edges || []);
        setNodes(layoutedNodes);
        setEdges(layoutedEdges);
        setLoading(false);
      })
      .catch(err => {
        console.warn('Codebase API fallback:', err);
        const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(fallbackNodes, fallbackEdges);
        setNodes(layoutedNodes);
        setEdges(layoutedEdges);
        setLoading(false);
      });
  }, [repoId, setNodes, setEdges]);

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
