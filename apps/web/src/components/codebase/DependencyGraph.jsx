import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ReactFlow, MiniMap, Controls, Background, useNodesState, useEdgesState, Position } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { X } from 'lucide-react';
import dagre from 'dagre';

const fallbackNodes = [
  { id: 'routes', data: { label: 'api.routes.js' }, position: { x: 0, y: 0 }, style: { background: 'hsl(var(--primary))', color: '#fff', border: 'none', borderRadius: '8px' } },
  { id: 'auth.controller', data: { label: 'auth.controller.js' }, position: { x: 0, y: 0 }, style: { background: 'hsl(var(--secondary))', color: '#fff', border: 'none', borderRadius: '8px' } },
  { id: 'repo.controller', data: { label: 'repo.controller.js' }, position: { x: 0, y: 0 }, style: { background: 'hsl(var(--secondary))', color: '#fff', border: 'none', borderRadius: '8px' } },
];

const fallbackEdges = [
  { id: 'e1', source: 'routes', target: 'auth.controller', animated: true, style: { stroke: 'hsl(var(--muted-foreground))' } },
  { id: 'e2', source: 'routes', target: 'repo.controller', animated: true, style: { stroke: 'hsl(var(--muted-foreground))' } }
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

  useEffect(() => {
    fetch(`http://localhost:3000/api/repos/${encodeURIComponent(repoId || 'demo')}/codebase`, { credentials: 'include' })
      .then(res => res.json())
      .then(data => {
        const rawNodes = data?.nodes && data.nodes.length > 0 ? data.nodes : fallbackNodes;
        const rawEdges = data?.edges && data.edges.length > 0 ? data.edges : fallbackEdges;
        
        const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(rawNodes, rawEdges);
        setNodes(layoutedNodes);
        setEdges(layoutedEdges);
      })
      .catch(err => {
        const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(fallbackNodes, fallbackEdges);
        setNodes(layoutedNodes);
        setEdges(layoutedEdges);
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

  return (
    <div className="w-full h-full flex relative rounded-xl overflow-hidden border border-border">
      <div className="flex-1 h-full bg-card">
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
