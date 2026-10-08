import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { ReactFlow, Background, Controls } from '@xyflow/react';
import '@xyflow/react/dist/style.css';

const Architecture = () => {
  const { repoId } = useParams();
  const [data, setData] = useState({ nodes: [], edges: [], description: '' });

  useEffect(() => {
    fetch(`http://localhost:3000/api/repos/${encodeURIComponent(repoId || 'demo')}/architecture`, { credentials: 'include' })
      .then(res => res.json())
      .then(resData => setData(resData))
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
