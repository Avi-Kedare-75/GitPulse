import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { ReactFlow, Background, Controls, Position } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import dagre from 'dagre';

const getLayoutedElements = (nodes, edges) => {
  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));
  dagreGraph.setGraph({ rankdir: 'TB', ranksep: 100, nodesep: 150 });

  nodes.forEach((node) => {
    dagreGraph.setNode(node.id, { width: 250, height: 60 });
  });

  edges.forEach((edge) => {
    dagreGraph.setEdge(edge.source, edge.target);
  });

  dagre.layout(dagreGraph);

  nodes.forEach((node) => {
    const nodeWithPosition = dagreGraph.node(node.id);
    node.targetPosition = Position.Top;
    node.sourcePosition = Position.Bottom;
    node.position = {
      x: nodeWithPosition.x - 125,
      y: nodeWithPosition.y - 30,
    };
  });

  return { nodes, edges };
};

const Architecture = () => {
  const { repoId } = useParams();
  const [data, setData] = useState({ nodes: [], edges: [], description: '' });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!repoId || repoId === 'demo') {
      const nodeStyle = (bg) => ({ background: bg, color: '#ffffff', border: 'none', borderRadius: '8px', padding: '10px 16px', fontWeight: '600', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.3)' });
      const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(
        [
          { id: 'client', data: { label: 'Client (React/Vite)' }, position: { x: 0, y: 0 }, style: nodeStyle('#8b5cf6') }, 
          { id: 'api', data: { label: 'API Gateway (Node.js)' }, position: { x: 0, y: 0 }, style: nodeStyle('#3b82f6') },
          { id: 'auth', data: { label: 'Auth Service (JWT)' }, position: { x: 0, y: 0 }, style: nodeStyle('#ec4899') },
          { id: 'db', data: { label: 'Database (MongoDB)' }, position: { x: 0, y: 0 }, style: nodeStyle('#10b981') },
          { id: 'cache', data: { label: 'Cache (Redis)' }, position: { x: 0, y: 0 }, style: nodeStyle('#f59e0b') }
        ],
        [
          { id: 'e1', source: 'client', target: 'api', animated: true, style: { stroke: 'hsl(var(--muted-foreground))' } },
          { id: 'e2', source: 'api', target: 'auth', animated: true, style: { stroke: 'hsl(var(--muted-foreground))' } },
          { id: 'e3', source: 'api', target: 'db', animated: true, style: { stroke: 'hsl(var(--muted-foreground))' } },
          { id: 'e4', source: 'api', target: 'cache', animated: true, style: { stroke: 'hsl(var(--muted-foreground))' } },
          { id: 'e5', source: 'auth', target: 'db', animated: true, style: { stroke: 'hsl(var(--muted-foreground))' } }
        ]
      );
      setData({ nodes: layoutedNodes, edges: layoutedEdges, description: 'Microservices architecture detected with React client, Node gateway, and Redis caching.' });
      setLoading(false);
      return;
    }
    
    setLoading(true);

    fetch(`http://localhost:3000/api/repos/${encodeURIComponent(repoId)}/architecture`, { credentials: 'include' })
      .then(res => res.json())
      .then(resData => {
        if (resData.error) {
          setData({ error: resData.error });
          setLoading(false);
          return;
        }
        if (resData.nodes && resData.edges) {
          const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(resData.nodes, resData.edges);
          setData({ nodes: layoutedNodes, edges: layoutedEdges, description: resData.description });
        } else {
          setData(resData);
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
        <p className="text-muted-foreground text-sm font-medium">Detecting architecture...</p>
      </div>
    );
  }

  if (data.error) {
    return (
      <div className="flex flex-col items-center justify-center h-full space-y-4">
        <h2 className="text-xl font-bold text-destructive">Failed to fetch architecture map</h2>
        <p className="text-muted-foreground text-center max-w-md">
          {data.error || 'The GitHub API unauthenticated rate limit may have been exhausted. Please log in with GitHub to analyze custom repositories.'}
        </p>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col space-y-4">
      <div className="p-4 rounded-xl border border-border bg-card shrink-0">
        <h3 className="font-semibold text-lg">Auto-detected Architecture Map</h3>
        <p className="text-sm text-muted-foreground">{data.description || 'Detecting stack from package.json...'}</p>
      </div>

      <div className="flex-1 rounded-xl overflow-hidden border border-border bg-card relative min-h-[400px]">
        <ReactFlow
          nodes={data.nodes || []}
          edges={data.edges || []}
          fitView
          colorMode="dark"
        >
          <Background color="hsl(var(--muted-foreground))" gap={16} />
          <Controls />
        </ReactFlow>
      </div>
    </div>
  );
};

export default Architecture;
