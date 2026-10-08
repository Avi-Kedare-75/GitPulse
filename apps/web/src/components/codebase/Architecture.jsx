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

  useEffect(() => {
    fetch(`http://localhost:3000/api/repos/${encodeURIComponent(repoId || 'demo')}/architecture`, { credentials: 'include' })
      .then(res => res.json())
      .then(resData => {
        if (resData.nodes && resData.edges) {
          const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(resData.nodes, resData.edges);
          setData({ nodes: layoutedNodes, edges: layoutedEdges, description: resData.description });
        } else {
          setData(resData);
        }
      })
      .catch(console.error);
  }, [repoId]);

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
