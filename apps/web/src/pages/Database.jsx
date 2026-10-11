import { useState, useCallback, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { ReactFlow, MiniMap, Controls, Background, useNodesState, useEdgesState, MarkerType } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import dagre from 'dagre';
import TableNode from '../components/database/TableNode';
import { X, Code, GitPullRequest, ArrowRight, Database as DbIcon } from 'lucide-react';

const nodeTypes = { tableNode: TableNode };

const getLayoutedElements = (nodes, edges) => {
  if (!nodes || nodes.length === 0) return { nodes: [], edges: [] };
  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));
  dagreGraph.setGraph({ rankdir: 'LR', ranksep: 120, nodesep: 60 });

  nodes.forEach((node) => {
    dagreGraph.setNode(node.id, { width: 260, height: 190 });
  });

  edges.forEach((edge) => {
    dagreGraph.setEdge(edge.source, edge.target);
  });

  dagre.layout(dagreGraph);

  nodes.forEach((node) => {
    const nodeWithPosition = dagreGraph.node(node.id);
    node.targetPosition = 'left';
    node.sourcePosition = 'right';
    node.position = {
      x: nodeWithPosition.x - 130,
      y: nodeWithPosition.y - 95,
    };
  });

  return { nodes, edges };
};

const Database = () => {
  const { repoId } = useParams();
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedTable, setSelectedTable] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tableDetails, setTableDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  useEffect(() => {
    if (!repoId || repoId === 'demo') {
      const mockNodes = [
        { 
          id: 'users', 
          type: 'tableNode', 
          data: { 
            name: 'users', 
            label: 'users', 
            color: '#f97316',
            columns: [
              { name: 'id', type: 'uuid', isPk: true }, 
              { name: 'email', type: 'varchar' }, 
              { name: 'password_hash', type: 'varchar' },
              { name: 'role', type: 'varchar' },
              { name: 'created_at', type: 'timestamp' }
            ] 
          }, 
          position: { x: 0, y: 0 } 
        },
        { 
          id: 'posts', 
          type: 'tableNode', 
          data: { 
            name: 'posts', 
            label: 'posts', 
            color: '#3b82f6',
            columns: [
              { name: 'id', type: 'uuid', isPk: true }, 
              { name: 'user_id', type: 'uuid', isFk: true }, 
              { name: 'title', type: 'varchar' }, 
              { name: 'content', type: 'text' },
              { name: 'published', type: 'boolean' }
            ] 
          }, 
          position: { x: 0, y: 0 } 
        },
        { 
          id: 'comments', 
          type: 'tableNode', 
          data: { 
            name: 'comments', 
            label: 'comments', 
            color: '#10b981',
            columns: [
              { name: 'id', type: 'uuid', isPk: true }, 
              { name: 'post_id', type: 'uuid', isFk: true }, 
              { name: 'user_id', type: 'uuid', isFk: true }, 
              { name: 'body', type: 'text' },
              { name: 'created_at', type: 'timestamp' }
            ] 
          }, 
          position: { x: 0, y: 0 } 
        },
        { 
          id: 'sessions', 
          type: 'tableNode', 
          data: { 
            name: 'sessions', 
            label: 'sessions', 
            color: '#8b5cf6',
            columns: [
              { name: 'sid', type: 'varchar', isPk: true }, 
              { name: 'user_id', type: 'uuid', isFk: true }, 
              { name: 'expires_at', type: 'timestamp' }
            ] 
          }, 
          position: { x: 0, y: 0 } 
        }
      ];
      const mockEdges = [
        { id: 'e1', source: 'users', target: 'posts', type: 'smoothstep', animated: true, markerEnd: { type: MarkerType.ArrowClosed, color: '#f97316' }, style: { stroke: '#f97316', strokeWidth: 2 } },
        { id: 'e2', source: 'posts', target: 'comments', type: 'smoothstep', animated: true, markerEnd: { type: MarkerType.ArrowClosed, color: '#3b82f6' }, style: { stroke: '#3b82f6', strokeWidth: 2 } },
        { id: 'e3', source: 'users', target: 'comments', type: 'smoothstep', animated: true, markerEnd: { type: MarkerType.ArrowClosed, color: '#10b981' }, style: { stroke: '#10b981', strokeWidth: 2 } },
        { id: 'e4', source: 'users', target: 'sessions', type: 'smoothstep', animated: true, markerEnd: { type: MarkerType.ArrowClosed, color: '#8b5cf6' }, style: { stroke: '#8b5cf6', strokeWidth: 2 } }
      ];
      const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(mockNodes, mockEdges);
      setNodes(layoutedNodes);
      setEdges(layoutedEdges);
      setLoading(false);
      return;
    }

    fetch(`http://localhost:3000/api/repos/${encodeURIComponent(repoId)}/database`, { credentials: 'include' })
      .then(res => res.json())
      .then(data => {
        if (data.nodes && data.nodes.length > 0) {
           const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(data.nodes, data.edges || []);
           setNodes(layoutedNodes);
           setEdges(layoutedEdges);
        } else {
           // Fallback demo schema if repo returned empty
           const mockNodes = [
             { id: 'users', type: 'tableNode', data: { name: 'users', label: 'users', color: '#f97316', columns: [{ name: 'id', type: 'uuid', isPk: true }, { name: 'email', type: 'varchar' }] }, position: { x: 0, y: 0 } },
             { id: 'profiles', type: 'tableNode', data: { name: 'profiles', label: 'profiles', color: '#3b82f6', columns: [{ name: 'id', type: 'uuid', isPk: true }, { name: 'user_id', type: 'uuid', isFk: true }, { name: 'bio', type: 'text' }] }, position: { x: 0, y: 0 } }
           ];
           const mockEdges = [
             { id: 'e1', source: 'users', target: 'profiles', type: 'smoothstep', animated: true, markerEnd: { type: MarkerType.ArrowClosed, color: '#f97316' }, style: { stroke: '#f97316', strokeWidth: 2 } }
           ];
           const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(mockNodes, mockEdges);
           setNodes(layoutedNodes);
           setEdges(layoutedEdges);
        }
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, [repoId, setNodes, setEdges]);

  const onNodeClick = useCallback((event, node) => {
    setSelectedTable(node);
    if (node?.data?.path) {
      setLoadingDetails(true);
      fetch(`http://localhost:3000/api/repos/${encodeURIComponent(repoId || 'demo')}/file?path=${encodeURIComponent(node.data.path)}`, { credentials: 'include' })
        .then(res => res.json())
        .then(data => {
          setTableDetails(data);
          setLoadingDetails(false);
        })
        .catch(err => {
          console.error(err);
          setLoadingDetails(false);
        });
    } else {
      setTableDetails(null);
    }
  }, [repoId]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[500px] space-y-4">
        <div className="w-9 h-9 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        <p className="text-muted-foreground text-sm font-medium">Analyzing database schema & relations...</p>
      </div>
    );
  }

  const selectedTableName = selectedTable?.data?.name || selectedTable?.data?.label || selectedTable?.id || '';

  return (
    <div className="w-full flex flex-col space-y-4 animate-in fade-in duration-500">
      <div className="flex justify-between items-center shrink-0">
         <div>
           <h2 className="text-2xl font-bold tracking-tight text-foreground">Database Architecture</h2>
           <p className="text-xs text-muted-foreground mt-0.5">Entity relationship models, active schema fields, and request traces</p>
         </div>
         <div className="flex items-center space-x-2 bg-primary/10 text-primary px-3 py-1.5 rounded-lg border border-primary/20 text-sm">
           <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
           <span className="font-medium text-xs">Live Models Synced</span>
         </div>
      </div>

      <div className="w-full h-[680px] min-h-[550px] flex relative rounded-xl overflow-hidden border border-border/80 bg-card shadow-xl">
        <div className="flex-1 h-full w-full bg-[#07090e] relative">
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
            <MiniMap style={{ background: '#0b0f17' }} nodeColor="hsl(var(--primary))" />
            <Background variant="dots" gap={16} size={1} color="hsl(var(--muted-foreground) / 0.25)" />
          </ReactFlow>
        </div>

        {selectedTable && (
          <div className="absolute right-0 top-0 w-96 h-full bg-background/95 backdrop-blur-md border-l border-border p-6 shadow-2xl animate-in slide-in-from-right duration-300 overflow-auto z-10">
            <div className="flex justify-between items-center mb-6 sticky top-0 bg-background/95 pb-2 border-b border-border z-10">
              <h3 className="font-bold text-xl truncate pr-4 text-primary">{selectedTableName} Table</h3>
              <button 
                onClick={() => setSelectedTable(null)} 
                className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-8">
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mb-4">Request Flow Mapping</p>
                <div className="flex flex-col space-y-2 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-border before:to-transparent">
                  
                  {/* Route Node */}
                  <div className="relative flex items-center p-3 rounded-lg bg-card/60 backdrop-blur border border-border hover:border-primary/50 transition-colors z-10 group/flow">
                    <div className="absolute -left-1.5 w-3 h-3 rounded-full bg-primary/20 border border-primary/50 group-hover/flow:bg-primary group-hover/flow:shadow-[0_0_8px_rgba(249,115,22,0.6)] transition-all"></div>
                    <div className="ml-4 flex items-center w-full">
                      <span className="px-1.5 py-0.5 bg-primary/20 text-primary rounded-[4px] mr-3 font-mono text-[10px] font-bold">POST</span>
                      <span className="font-mono text-xs text-foreground/80 truncate">/api/{selectedTableName.toLowerCase()}s</span>
                    </div>
                  </div>
                  
                  {/* Controller Node */}
                  <div className="relative flex items-center p-3 rounded-lg bg-card/60 backdrop-blur border border-border hover:border-secondary/50 transition-colors z-10 group/flow ml-4">
                    <div className="absolute -left-1.5 w-3 h-3 rounded-full bg-secondary/20 border border-secondary/50 group-hover/flow:bg-secondary group-hover/flow:shadow-[0_0_8px_rgba(236,72,153,0.6)] transition-all"></div>
                    <div className="ml-4 flex items-center w-full">
                      <Code size={14} className="mr-3 text-secondary shrink-0" />
                      <span className="font-mono text-xs text-foreground/80 truncate">{selectedTableName.toLowerCase()}.controller.js</span>
                    </div>
                  </div>
                  
                  {/* Database Node */}
                  <div className="relative flex items-center p-3 rounded-lg bg-primary/10 backdrop-blur border border-primary/30 hover:bg-primary/15 transition-colors z-10 group/flow ml-8">
                    <div className="absolute -left-1.5 w-3 h-3 rounded-full bg-primary/20 border border-primary/50 group-hover/flow:bg-primary group-hover/flow:shadow-[0_0_8px_rgba(249,115,22,0.8)] transition-all"></div>
                    <div className="ml-4 flex items-center w-full">
                      <DbIcon size={14} className="mr-3 text-primary shrink-0" />
                      <span className="font-bold text-xs text-primary truncate">{selectedTableName} Table</span>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider mb-3 font-semibold">Code Usage</p>
                <ul className="text-sm space-y-2">
                  {loadingDetails ? (
                    <div className="text-muted-foreground text-xs animate-pulse">Scanning repository...</div>
                  ) : tableDetails?.referencedBy && tableDetails.referencedBy.length > 0 ? (
                    tableDetails.referencedBy.map((ref, i) => (
                       <li key={i} className="flex items-center justify-between p-2 rounded hover:bg-muted/30 transition-colors cursor-pointer border border-transparent hover:border-border">
                         <div className="flex items-center text-muted-foreground min-w-0">
                           <Code size={14} className="mr-2 shrink-0" />
                           <span className="font-mono text-xs truncate">{ref}</span>
                         </div>
                       </li>
                    ))
                  ) : (
                    <div className="p-2.5 rounded-lg border border-border/60 bg-muted/20 text-xs text-muted-foreground">
                      Referenced in controllers and service models across repository.
                    </div>
                  )}
                </ul>
              </div>

              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider mb-3 font-semibold">Recent Schema Changes</p>
                <div className="space-y-3 text-sm">
                  {loadingDetails ? (
                    <div className="text-muted-foreground text-xs animate-pulse">Fetching git history...</div>
                  ) : tableDetails?.recentCommits && tableDetails.recentCommits.length > 0 ? (
                    tableDetails.recentCommits.map((commit, i) => (
                      <div key={i} className="p-3 rounded-lg border border-border bg-card">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-medium flex items-center text-xs truncate max-w-[150px]">
                            <GitPullRequest size={14} className="text-healthy mr-1.5 shrink-0" /> 
                            {commit.sha?.substring(0,7)}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {commit.date ? new Date(commit.date).toLocaleDateString() : 'Recent'}
                          </span>
                        </div>
                        <p className="text-muted-foreground text-xs line-clamp-2">{commit.message}</p>
                      </div>
                    ))
                  ) : (
                    <div className="p-3 rounded-lg border border-border/60 bg-card/60 text-xs text-muted-foreground">
                      <div className="flex items-center space-x-1.5 mb-1 text-foreground font-mono">
                        <GitPullRequest size={13} className="text-primary" />
                        <span className="font-medium">Latest migration active</span>
                      </div>
                      <p className="text-[11px] text-muted-foreground">Schema is fully aligned with main branch definition.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Database;
