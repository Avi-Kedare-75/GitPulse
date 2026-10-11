import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { ReactFlow, Background, Controls, Position, Handle } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import dagre from 'dagre';
import { Layers, Server, Cpu, Database, Shield, Zap, Layout, Globe, Sparkles, X, ChevronRight, CheckCircle2 } from 'lucide-react';

const getCategoryIcon = (category = '') => {
  const cat = category.toLowerCase();
  if (cat.includes('presentation') || cat.includes('ui') || cat.includes('client')) return <Layout size={15} className="text-cyan-400" />;
  if (cat.includes('realtime') || cat.includes('transport') || cat.includes('signaling')) return <Zap size={15} className="text-purple-400" />;
  if (cat.includes('api') || cat.includes('security') || cat.includes('gateway')) return <Shield size={15} className="text-blue-400" />;
  if (cat.includes('compute') || cat.includes('worker') || cat.includes('runtime') || cat.includes('execution')) return <Cpu size={15} className="text-amber-400" />;
  if (cat.includes('ai') || cat.includes('intelligence')) return <Sparkles size={15} className="text-pink-400" />;
  if (cat.includes('persistence') || cat.includes('database')) return <Database size={15} className="text-emerald-400" />;
  if (cat.includes('container') || cat.includes('devops') || cat.includes('cache')) return <Server size={15} className="text-indigo-400" />;
  return <Layers size={15} className="text-slate-400" />;
};

const ArchitectureNode = ({ data, selected }) => {
  const color = data.color || '#3b82f6';

  return (
    <div
      className={`relative w-[320px] rounded-xl bg-[#0b0f17] border text-card-foreground shadow-2xl transition-all duration-200 overflow-hidden cursor-pointer ${
        selected ? 'ring-2 ring-primary border-primary shadow-primary/20 shadow-2xl' : 'border-border/70 hover:border-border'
      }`}
      style={{
        boxShadow: selected ? `0 0 25px ${color}33` : '0 10px 25px -5px rgba(0, 0, 0, 0.5)'
      }}
    >
      {/* Top Accent Strip */}
      <div className="h-1.5 w-full" style={{ background: color }} />

      {/* Connection Handles */}
      <Handle
        type="target"
        position={Position.Top}
        className="!w-2.5 !h-2.5 !bg-primary !border-2 !border-[#0b0f17] !-top-1.5 transition-transform hover:scale-125"
      />

      <div className="p-3.5 space-y-2.5">
        {/* Header: Category & Badge */}
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center space-x-1.5 min-w-0">
            {getCategoryIcon(data.category)}
            <span
              className="text-[9px] font-mono uppercase tracking-wider font-bold truncate px-1.5 py-0.5 rounded"
              style={{ color, backgroundColor: `${color}18` }}
            >
              {data.category || 'SYSTEM TIER'}
            </span>
          </div>

          {data.badge && (
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-muted/60 text-muted-foreground border border-border/50 shrink-0">
              {data.badge}
            </span>
          )}
        </div>

        {/* Title */}
        <div>
          <h4 className="font-bold text-sm text-foreground tracking-tight leading-snug">
            {data.name || data.label}
          </h4>
        </div>

        {/* Tech Stack Chips */}
        {data.tech && data.tech.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-0.5">
            {data.tech.slice(0, 4).map((t, idx) => (
              <span
                key={idx}
                className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted/40 text-foreground/80 border border-border/40"
              >
                {t}
              </span>
            ))}
            {data.tech.length > 4 && (
              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-muted/20 text-muted-foreground">
                +{data.tech.length - 4}
              </span>
            )}
          </div>
        )}

        {/* Responsibilities list */}
        {data.responsibilities && data.responsibilities.length > 0 && (
          <div className="pt-1 border-t border-border/40 space-y-1">
            {data.responsibilities.slice(0, 2).map((res, i) => (
              <div key={i} className="flex items-start text-[11px] text-muted-foreground leading-snug">
                <span className="w-1.5 h-1.5 rounded-full mr-1.5 mt-1 shrink-0" style={{ backgroundColor: color }} />
                <span className="line-clamp-1">{res}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-2.5 !h-2.5 !bg-primary !border-2 !border-[#0b0f17] !-bottom-1.5 transition-transform hover:scale-125"
      />
    </div>
  );
};

const nodeTypes = {
  architectureNode: ArchitectureNode
};

const getLayoutedElements = (nodes, edges) => {
  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));
  dagreGraph.setGraph({ rankdir: 'TB', ranksep: 50, nodesep: 35 });

  nodes.forEach((node) => {
    dagreGraph.setNode(node.id, { width: 330, height: 210 });
  });

  edges.forEach((edge) => {
    dagreGraph.setEdge(edge.source, edge.target);
  });

  dagre.layout(dagreGraph);

  const layoutedNodes = nodes.map((node) => {
    const nodeWithPosition = dagreGraph.node(node.id);
    return {
      ...node,
      targetPosition: Position.Top,
      sourcePosition: Position.Bottom,
      position: {
        x: nodeWithPosition ? nodeWithPosition.x - 165 : 0,
        y: nodeWithPosition ? nodeWithPosition.y - 105 : 0,
      }
    };
  });

  const layoutedEdges = edges.map((e) => ({
    ...e,
    type: 'smoothstep',
    animated: e.animated !== false,
    style: { stroke: 'hsl(var(--primary))', strokeWidth: 2, ...(e.style || {}) }
  }));

  return { nodes: layoutedNodes, edges: layoutedEdges };
};

const Architecture = () => {
  const { repoId } = useParams();
  const [data, setData] = useState({ nodes: [], edges: [], description: '', tiers: [], architectureType: '' });
  const [loading, setLoading] = useState(true);
  const [selectedNode, setSelectedNode] = useState(null);

  useEffect(() => {
    setLoading(true);
    fetch(`http://localhost:3000/api/repos/${encodeURIComponent(repoId || 'demo')}/architecture`, { credentials: 'include' })
      .then(res => res.json())
      .then(resData => {
        if (resData.error) {
          setData({ error: resData.error });
          setLoading(false);
          return;
        }
        if (resData.nodes && resData.edges) {
          const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(resData.nodes, resData.edges);
          setData({
            ...resData,
            nodes: layoutedNodes,
            edges: layoutedEdges
          });
        } else {
          setData(resData);
        }
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to load architecture:', err);
        setLoading(false);
      });
  }, [repoId]);

  const onNodeClick = useCallback((_, node) => {
    setSelectedNode(node);
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[400px] space-y-4">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        <p className="text-muted-foreground text-sm font-medium">Synthesizing repository architecture & manifests...</p>
      </div>
    );
  }

  if (data.error) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[400px] space-y-4 p-6">
        <h2 className="text-xl font-bold text-destructive">Failed to fetch architecture map</h2>
        <p className="text-muted-foreground text-center max-w-md text-sm">
          {data.error || 'The GitHub API unauthenticated rate limit may have been exhausted. Please log in with GitHub to analyze custom repositories.'}
        </p>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col space-y-6 pb-6 relative">
      {/* Top Banner */}
      <div className="p-4 rounded-xl border border-border bg-card shrink-0 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center space-x-2">
              <h3 className="font-semibold text-lg text-foreground">
                {data.architectureType || 'Auto-detected Architecture Map'}
              </h3>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            </div>
            <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
              {data.description || 'Live architectural topology detected from package manifests, Docker configurations, and repository AST.'}
            </p>
          </div>
          <div className="flex items-center space-x-2 shrink-0">
            <span className="text-[11px] font-mono px-2.5 py-1 rounded-md bg-primary/10 text-primary border border-primary/20">
              {data.nodes ? `${data.nodes.length} System Layers Detected` : 'Multi-Tier'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Canvas & Inspection Drawer */}
      <div className="h-[520px] rounded-xl overflow-hidden border border-border bg-[#07090e] relative shadow-inner">
        <ReactFlow
          nodes={data.nodes || []}
          edges={data.edges || []}
          nodeTypes={nodeTypes}
          onNodeClick={onNodeClick}
          fitView
          fitViewOptions={{ padding: 0.15 }}
          colorMode="dark"
          minZoom={0.2}
          maxZoom={1.5}
        >
          <Background color="hsl(var(--muted-foreground) / 0.15)" gap={20} size={1} />
          <Controls position="bottom-left" />
        </ReactFlow>

        {/* Selected Layer Drawer */}
        {selectedNode && (
          <div className="absolute top-0 right-0 w-80 md:w-96 h-full bg-[#0d121c]/95 backdrop-blur-md border-l border-border p-5 overflow-y-auto shadow-2xl z-20 flex flex-col space-y-4 animate-in slide-in-from-right duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-border/60">
              <div className="flex items-center space-x-2">
                {getCategoryIcon(selectedNode.data?.category)}
                <span className="text-xs font-mono uppercase font-bold text-muted-foreground">Layer Inspection</span>
              </div>
              <button
                onClick={() => setSelectedNode(null)}
                className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <div>
              <span
                className="text-[10px] font-mono uppercase tracking-wider font-bold px-2 py-0.5 rounded"
                style={{ color: selectedNode.data?.color, backgroundColor: `${selectedNode.data?.color}18` }}
              >
                {selectedNode.data?.category}
              </span>
              <h3 className="text-base font-bold text-foreground mt-1.5">{selectedNode.data?.name}</h3>
              {selectedNode.data?.badge && (
                <div className="text-xs font-mono text-muted-foreground mt-0.5">{selectedNode.data?.badge}</div>
              )}
            </div>

            {/* Responsibilities */}
            {selectedNode.data?.responsibilities && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Core Responsibilities</p>
                <ul className="space-y-1.5 text-xs text-foreground/90">
                  {selectedNode.data.responsibilities.map((r, idx) => (
                    <li key={idx} className="flex items-start">
                      <ChevronRight size={13} className="text-primary mr-1 shrink-0 mt-0.5" />
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Tech Stack */}
            {selectedNode.data?.tech && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Detected Tech & Libraries</p>
                <div className="flex flex-wrap gap-1.5">
                  {selectedNode.data.tech.map((t, idx) => (
                    <span key={idx} className="text-xs font-mono px-2 py-0.5 rounded-md bg-muted/50 border border-border/60 text-foreground">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Key Files */}
            {selectedNode.data?.files && selectedNode.data.files.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Key Representative Files</p>
                <div className="space-y-1">
                  {selectedNode.data.files.map((f, idx) => (
                    <div key={idx} className="font-mono text-[11px] p-2 rounded bg-muted/20 border border-border/40 text-muted-foreground truncate">
                      {f}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-border/60 flex items-center justify-between text-xs text-muted-foreground">
              <span className="flex items-center text-emerald-400">
                <CheckCircle2 size={13} className="mr-1" /> Active Layer
              </span>
              <span>Decoupled Architecture</span>
            </div>
          </div>
        )}
      </div>

      {/* Dynamic System Tiers Breakdown */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            System Tiers & Architectural Breakdown
          </h4>
          <span className="text-[11px] text-muted-foreground">
            {data.tiers ? `${data.tiers.length} Active Tiers` : 'Tiers'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(data.tiers && data.tiers.length > 0 ? data.tiers : [
            { category: 'Presentation Tier', title: 'React 18 Frontend', tech: 'React • Vite', description: 'Application UI rendering and state coordination.', color: '#06b6d4' },
            { category: 'Transport Tier', title: 'Realtime Gateway', tech: 'WebSockets • REST', description: 'Low-latency transport protocol handling.', color: '#8b5cf6' },
            { category: 'API Service Tier', title: 'Backend Business Logic', tech: 'Node.js Express', description: 'Domain orchestration and authentication.', color: '#3b82f6' },
            { category: 'Persistence Tier', title: 'Datastore Layer', tech: 'MongoDB • Redis', description: 'Persistent records and in-memory cache.', color: '#10b981' }
          ]).map((tier, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-xl border border-border/80 bg-card hover:border-primary/50 transition-all duration-200 shadow-sm flex flex-col justify-between"
              style={{ borderLeftWidth: '3px', borderLeftColor: tier.color || '#3b82f6' }}
            >
              <div>
                <div className="flex items-center space-x-2 mb-1.5">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: tier.color || '#3b82f6' }} />
                  <span className="font-bold text-xs text-foreground truncate">{tier.title}</span>
                </div>
                <div className="text-[11px] font-mono mb-2" style={{ color: tier.color || '#3b82f6' }}>
                  {tier.tech}
                </div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  {tier.description}
                </p>
              </div>
              <div className="pt-2 mt-2 border-t border-border/30 flex items-center justify-between text-[10px] text-muted-foreground font-mono">
                <span>{tier.category}</span>
                <span className="text-emerald-400">Synchronized</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Architecture;
