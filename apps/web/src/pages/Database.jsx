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
  dagreGraph.setGraph({ rankdir: 'LR', ranksep: 100, nodesep: 50 });

  nodes.forEach((node) => {
    dagreGraph.setNode(node.id, { width: 224, height: 150 });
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
      x: nodeWithPosition.x - 112,
      y: nodeWithPosition.y - 75,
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
    fetch(`http://localhost:3000/api/repos/${encodeURIComponent(repoId || 'demo')}/database`, { credentials: 'include' })
      .then(res => res.json())
      .then(data => {
        if (data.nodes) {
           const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(data.nodes, data.edges);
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
    if (node.data.path) {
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

  return (
    <div className="w-full h-full flex flex-col space-y-4 animate-in fade-in duration-500">
      <div className="flex justify-between items-center shrink-0">
         <h2 className="text-2xl font-bold">Database Intelligence</h2>
         <div className="flex items-center space-x-2 bg-primary/10 text-primary px-3 py-1.5 rounded-lg border border-primary/20 text-sm">
           <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
           <span>Live Models Synced</span>
         </div>
      </div>

      <div className="flex-1 w-full flex relative rounded-xl overflow-hidden border border-border">
        <div className="flex-1 h-full bg-card">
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
            <Background variant="dots" gap={16} size={1} color="hsl(var(--muted-foreground))" />
          </ReactFlow>
        </div>

        {selectedTable && (
          <div className="absolute right-0 top-0 w-96 h-full bg-background border-l border-border p-6 shadow-2xl animate-in slide-in-from-right duration-300 overflow-auto z-10">
            <div className="flex justify-between items-center mb-6 sticky top-0 bg-background pb-2 border-b border-border z-10">
              <h3 className="font-bold text-xl truncate pr-4 text-primary">{selectedTable.data.name} Table</h3>
              <button onClick={() => setSelectedTable(null)} className="text-muted-foreground hover:text-foreground">
                <X size={20} />
              </button>
            </div>

            <div className="space-y-8">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider mb-4 font-semibold">Request Flow Mapping</p>
                <div className="flex flex-col space-y-2">
                  <div className="flex items-center p-2 rounded bg-muted/30 border border-border text-sm">
                    <span className="px-2 py-1 bg-accent/20 text-accent rounded mr-3 font-mono text-xs">POST</span>
                    <span className="font-mono">/api/{selectedTable.data.name.toLowerCase()}s</span>
                  </div>
                  <div className="flex justify-center text-muted-foreground">
                    <ArrowRight size={16} className="rotate-90" />
                  </div>
                  <div className="flex items-center p-2 rounded bg-muted/30 border border-border text-sm">
                    <Code size={14} className="mr-3 text-secondary" />
                    <span className="font-mono">{selectedTable.data.name.toLowerCase()}.controller.js</span>
                  </div>
                  <div className="flex justify-center text-muted-foreground">
                    <ArrowRight size={16} className="rotate-90" />
                  </div>
                  <div className="flex items-center p-2 rounded border border-primary/50 bg-primary/10 text-primary font-bold text-sm">
                    <DbIcon size={14} className="mr-3" />
                    <span>{selectedTable.data.name} Table</span>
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
                         <div className="flex items-center text-muted-foreground">
                           <Code size={14} className="mr-2" />
                           <span className="font-mono">{ref}</span>
                         </div>
                       </li>
                    ))
                  ) : (
                    <div className="text-muted-foreground text-xs">No references found.</div>
                  )}
                </ul>
              </div>

              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider mb-3 font-semibold">Recent Schema Changes</p>
                <div className="space-y-3 text-sm">
                  {loadingDetails ? (
                    <div className="text-muted-foreground text-xs animate-pulse">Fetching git history...</div>
                  ) : tableDetails?.recentCommits ? (
                    tableDetails.recentCommits.map((commit, i) => (
                      <div key={i} className="p-3 rounded-lg border border-border bg-card">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-medium flex items-center text-xs truncate max-w-[150px]">
                            <GitPullRequest size={14} className="text-healthy mr-1.5" /> 
                            {commit.sha.substring(0,7)}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {new Date(commit.date).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-muted-foreground text-xs line-clamp-2">{commit.message}</p>
                      </div>
                    ))
                  ) : (
                    <div className="text-muted-foreground text-xs">No commits found for this schema.</div>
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
