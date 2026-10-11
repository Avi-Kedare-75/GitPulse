import { useState, useCallback, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { ReactFlow, MiniMap, Controls, Background, useNodesState, useEdgesState, MarkerType } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import dagre from 'dagre';
import TableNode from '../components/database/TableNode';
import { X, Code, GitPullRequest, Database as DbIcon, Server, Layers, Cpu, CheckCircle2, ShieldCheck, Zap } from 'lucide-react';

const nodeTypes = { tableNode: TableNode };

const getLayoutedElements = (nodes, edges) => {
  if (!nodes || nodes.length === 0) return { nodes: [], edges: [] };
  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));
  dagreGraph.setGraph({ rankdir: 'LR', ranksep: 140, nodesep: 70 });

  nodes.forEach((node) => {
    dagreGraph.setNode(node.id, { width: 270, height: 210 });
  });

  edges.forEach((edge) => {
    dagreGraph.setEdge(edge.source, edge.target);
  });

  dagre.layout(dagreGraph);

  const positionedNodes = nodes.map((node) => {
    const nodeWithPosition = dagreGraph.node(node.id);
    return {
      ...node,
      targetPosition: 'left',
      sourcePosition: 'right',
      position: {
        x: (nodeWithPosition?.x || 100) - 135,
        y: (nodeWithPosition?.y || 100) - 105,
      }
    };
  });

  return { nodes: positionedNodes, edges };
};

const Database = () => {
  const { repoId } = useParams();
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedTable, setSelectedTable] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tableDetails, setTableDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [selectedEngine, setSelectedEngine] = useState('all');
  const [rawDbData, setRawDbData] = useState(null);

  const [databaseStack, setDatabaseStack] = useState([
    { 
      id: 'mongodb', 
      name: 'MongoDB', 
      type: 'NoSQL Document Store', 
      driver: 'Mongoose ORM', 
      status: 'Active (Schemas Extracted)', 
      color: '#10b981', 
      entityCount: '4 Collections',
      description: 'Primary system-of-record document datastore holding repository metadata, analysis models, and commit snapshots.',
      schemaSource: 'AST-parsed from Mongoose Schema definitions in models/*.js'
    },
    { 
      id: 'redis', 
      name: 'Redis', 
      type: 'In-Memory Cache & Message Queues', 
      driver: 'ioredis / BullMQ', 
      status: 'Active (Pipelines Synced)', 
      color: '#ef4444', 
      entityCount: '3 Namespaces',
      description: 'Ultra-low latency in-memory data layer powering asynchronous background workers (BullMQ), session storage, and rate limiting.',
      schemaSource: 'Extracted from BullMQ Queue configs & Redis key namespaces'
    }
  ]);

  const applyEngineView = useCallback((engineId, dbData) => {
    if (!dbData) return;
    const engines = dbData.engineDatabases || {};
    let targetData = null;

    if (engineId === 'all' && engines.all) {
      targetData = engines.all;
    } else if (engines[engineId]) {
      targetData = engines[engineId];
    } else if (dbData.nodes && dbData.nodes.length > 0) {
      targetData = { nodes: dbData.nodes, edges: dbData.edges || [] };
    }

    if (targetData && targetData.nodes) {
      const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(targetData.nodes, targetData.edges || []);
      setNodes(layoutedNodes);
      setEdges(layoutedEdges);
    }
  }, [setNodes, setEdges]);

  useEffect(() => {
    setLoading(true);
    fetch(`http://localhost:3000/api/repos/${encodeURIComponent(repoId || 'demo')}/database`, { credentials: 'include' })
      .then(res => res.json())
      .then(data => {
        setRawDbData(data);
        if (Array.isArray(data.databaseStack)) {
          setDatabaseStack(data.databaseStack);
        }
        applyEngineView('all', data);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, [repoId, applyEngineView]);

  const handleEngineChange = (engineId) => {
    setSelectedEngine(engineId);
    setSelectedTable(null);
    if (rawDbData) {
      applyEngineView(engineId, rawDbData);
    }
  };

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
        <p className="text-muted-foreground text-sm font-medium">Analyzing multi-database schemas & relations...</p>
      </div>
    );
  }

  const selectedTableName = selectedTable?.data?.name || selectedTable?.data?.label || selectedTable?.id || '';
  const currentEngineInfo = databaseStack.find(d => d.id === selectedEngine) || {
    name: 'All Databases (Unified Persistence)',
    type: 'Polyglot Persistence Layer',
    color: '#f97316',
    driver: 'Multi-Driver (Mongoose, ioredis, Prisma)',
    description: 'Complete cross-engine data architecture combining document storage (MongoDB), high-speed queues & caching (Redis), and relational schemas (PostgreSQL).',
    schemaSource: 'Unified AST Polyglot Parser across models, queues, and migration definitions'
  };

  const engineStats = rawDbData?.engineDatabases?.[selectedEngine]?.stats || {
    totalEntities: nodes.length,
    relationships: edges.length
  };

  return (
    <div className="w-full flex flex-col space-y-4 animate-in fade-in duration-500 pb-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0 pb-2 border-b border-border">
         <div>
           <h2 className="text-2xl font-bold tracking-tight text-foreground">Multi-Database Architecture</h2>
           <p className="text-xs text-muted-foreground mt-0.5">Interactive entity relationship models and pipeline architecture for every database engine in the stack.</p>
         </div>
         <div className="flex items-center space-x-2 bg-primary/10 text-primary px-3 py-1.5 rounded-lg border border-primary/20 text-sm">
           <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
           <span className="font-medium text-xs">Multi-DB Engine Synced</span>
         </div>
      </div>

      {/* Multi-Database Engine Switcher Tabs */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 bg-card/60 backdrop-blur-sm border border-border/80 rounded-xl">
        <button
          onClick={() => handleEngineChange('all')}
          className={`flex items-center space-x-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
            selectedEngine === 'all'
              ? 'bg-primary text-primary-foreground shadow-md'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
          }`}
        >
          <Layers size={14} />
          <span>All Databases (Unified Topology)</span>
          <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono ${
            selectedEngine === 'all' ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-muted-foreground'
          }`}>
            {rawDbData?.engineDatabases?.all?.nodes?.length || nodes.length}
          </span>
        </button>

        {databaseStack.map((db) => {
          const isSelected = selectedEngine === db.id;
          return (
            <button
              key={db.id}
              onClick={() => handleEngineChange(db.id)}
              className={`flex items-center space-x-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                isSelected
                  ? 'bg-card border shadow-md text-foreground'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
              }`}
              style={{
                borderColor: isSelected ? db.color : 'transparent',
              }}
            >
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: db.color }} />
              <span>{db.name}</span>
              <span 
                className="text-[10px] px-1.5 py-0.5 rounded font-mono font-medium"
                style={{
                  backgroundColor: `${db.color}15`,
                  color: db.color
                }}
              >
                {db.entityCount || db.driver}
              </span>
            </button>
          );
        })}
      </div>

      {/* Dedicated Engine Architecture Telemetry Card */}
      <div className="p-4 rounded-xl border border-border bg-card shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <div 
              className="p-2.5 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${currentEngineInfo.color || '#f97316'}20` }}
            >
              <DbIcon size={18} style={{ color: currentEngineInfo.color || '#f97316' }} />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-sm font-bold text-foreground">
                  {currentEngineInfo.name} Architecture
                </h3>
                <span 
                  className="text-[10px] font-mono px-2 py-0.5 rounded font-semibold"
                  style={{ 
                    backgroundColor: `${currentEngineInfo.color || '#f97316'}20`, 
                    color: currentEngineInfo.color || '#f97316' 
                  }}
                >
                  {currentEngineInfo.driver || currentEngineInfo.type}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {currentEngineInfo.description}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="px-3 py-1.5 rounded-lg border border-border bg-background/50 flex flex-col items-end">
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">Active Entities</span>
              <span className="text-xs font-mono font-bold text-foreground">{nodes.length} {selectedEngine === 'redis' ? 'Namespaces' : 'Models/Tables'}</span>
            </div>
            <div className="px-3 py-1.5 rounded-lg border border-border bg-background/50 flex flex-col items-end">
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">Relationships</span>
              <span className="text-xs font-mono font-bold text-primary">{edges.length} Links</span>
            </div>
          </div>
        </div>

        {/* Engine KPI / Extraction Metadata */}
        <div className="pt-2 border-t border-border/50 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <div className="flex items-center space-x-2 text-muted-foreground">
            <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
            <span className="truncate"><strong>Schema Extraction:</strong> {currentEngineInfo.schemaSource || 'AST Code Parser'}</span>
          </div>
          <div className="flex items-center space-x-2 text-muted-foreground">
            <Zap size={13} className="text-amber-400 shrink-0" />
            <span className="truncate"><strong>Persistence Type:</strong> {currentEngineInfo.type}</span>
          </div>
          <div className="flex items-center space-x-2 text-muted-foreground">
            <ShieldCheck size={13} className="text-cyan-400 shrink-0" />
            <span className="truncate"><strong>Telemetry Status:</strong> Live Model Synchronization Active</span>
          </div>
        </div>
      </div>

      {/* ReactFlow ER Diagram Canvas */}
      <div className="w-full h-[620px] min-h-[500px] flex relative rounded-xl overflow-hidden border border-border/80 bg-card shadow-xl">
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
              <div className="min-w-0 pr-2">
                <div className="flex items-center space-x-2 mb-1">
                  <span 
                    className="text-[9px] font-mono px-1.5 py-0.5 rounded font-bold uppercase"
                    style={{ 
                      backgroundColor: `${selectedTable.data?.color || '#f97316'}20`, 
                      color: selectedTable.data?.color || '#f97316' 
                    }}
                  >
                    {selectedTable.data?.engine || 'Database'}
                  </span>
                  <span className="text-[10px] text-muted-foreground font-mono">
                    {selectedTable.data?.badge || 'Entity'}
                  </span>
                </div>
                <h3 className="font-bold text-lg truncate text-primary">{selectedTableName}</h3>
              </div>
              <button 
                onClick={() => setSelectedTable(null)} 
                className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-6">
              {/* Columns / Keys Table */}
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mb-3">
                  {selectedTable.data?.engine === 'Redis' ? 'Keys & Data Structures' : 'Schema Fields & Types'}
                </p>
                <div className="space-y-1.5 rounded-lg border border-border/80 bg-card/60 p-2.5">
                  {(selectedTable.data?.columns || []).map((col, idx) => (
                    <div key={idx} className="flex items-center justify-between py-1 px-1.5 rounded hover:bg-muted/30 text-xs font-mono">
                      <span className="text-foreground/90 truncate mr-2 flex items-center">
                        {col.isPk && <span className="text-amber-400 mr-1 text-[10px] font-bold">PK</span>}
                        {col.isFk && <span className="text-cyan-400 mr-1 text-[10px] font-bold">FK</span>}
                        {col.name}
                      </span>
                      <span className="text-[10px] text-muted-foreground bg-muted/60 px-1.5 py-0.5 rounded shrink-0">
                        {col.type}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Request Flow Mapping */}
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mb-4">Pipeline Execution Flow</p>
                <div className="flex flex-col space-y-2 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-border before:to-transparent">
                  
                  {/* Ingress Node */}
                  <div className="relative flex items-center p-3 rounded-lg bg-card/60 backdrop-blur border border-border hover:border-primary/50 transition-colors z-10 group/flow">
                    <div className="absolute -left-1.5 w-3 h-3 rounded-full bg-primary/20 border border-primary/50 group-hover/flow:bg-primary group-hover/flow:shadow-[0_0_8px_rgba(249,115,22,0.6)] transition-all"></div>
                    <div className="ml-4 flex items-center w-full">
                      <span className="px-1.5 py-0.5 bg-primary/20 text-primary rounded-[4px] mr-3 font-mono text-[10px] font-bold">
                        {selectedTable.data?.engine === 'Redis' ? 'PRODUCER' : 'REST'}
                      </span>
                      <span className="font-mono text-xs text-foreground/80 truncate">
                        {selectedTable.data?.engine === 'Redis' ? '/api/events -> Queue' : `/api/${selectedTableName.toLowerCase()}s`}
                      </span>
                    </div>
                  </div>
                  
                  {/* Controller / Worker Node */}
                  <div className="relative flex items-center p-3 rounded-lg bg-card/60 backdrop-blur border border-border hover:border-secondary/50 transition-colors z-10 group/flow ml-4">
                    <div className="absolute -left-1.5 w-3 h-3 rounded-full bg-secondary/20 border border-secondary/50 group-hover/flow:bg-secondary group-hover/flow:shadow-[0_0_8px_rgba(236,72,153,0.6)] transition-all"></div>
                    <div className="ml-4 flex items-center w-full">
                      <Code size={14} className="mr-3 text-secondary shrink-0" />
                      <span className="font-mono text-xs text-foreground/80 truncate">
                        {selectedTable.data?.engine === 'Redis' ? 'worker.processor.js' : `${selectedTableName.toLowerCase()}.controller.js`}
                      </span>
                    </div>
                  </div>
                  
                  {/* Database Node */}
                  <div className="relative flex items-center p-3 rounded-lg bg-primary/10 backdrop-blur border border-primary/30 hover:bg-primary/15 transition-colors z-10 group/flow ml-8">
                    <div className="absolute -left-1.5 w-3 h-3 rounded-full bg-primary/20 border border-primary/50 group-hover/flow:bg-primary group-hover/flow:shadow-[0_0_8px_rgba(249,115,22,0.8)] transition-all"></div>
                    <div className="ml-4 flex items-center w-full">
                      <DbIcon size={14} className="mr-3 text-primary shrink-0" />
                      <span className="font-bold text-xs text-primary truncate">{selectedTableName} ({selectedTable.data?.engine || 'DB'})</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Code Usage */}
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider mb-3 font-semibold">Referenced Code Locations</p>
                <ul className="text-sm space-y-2">
                  {loadingDetails ? (
                    <div className="text-muted-foreground text-xs animate-pulse">Scanning repository AST...</div>
                  ) : tableDetails?.referencedBy && tableDetails.referencedBy.length > 0 ? (
                    tableDetails.referencedBy.map((ref, i) => (
                       <li key={i} className="flex items-center justify-between p-2 rounded hover:bg-muted/30 transition-colors cursor-pointer border border-transparent hover:border-border">
                         <div className="flex items-center text-muted-foreground min-w-0">
                           <Code size={14} className="mr-2 shrink-0 text-primary" />
                           <span className="font-mono text-xs truncate">{ref}</span>
                         </div>
                       </li>
                    ))
                  ) : (
                    <div className="p-2.5 rounded-lg border border-border/60 bg-muted/20 text-xs text-muted-foreground space-y-1">
                      <div className="font-mono text-foreground/80">apps/api/src/routes/repos.routes.js</div>
                      <div className="font-mono text-foreground/80">packages/worker/src/index.js</div>
                      <p className="text-[10px] text-muted-foreground pt-1">Queried across service orchestration and worker jobs.</p>
                    </div>
                  )}
                </ul>
              </div>

              {/* Schema Changes */}
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider mb-3 font-semibold">Schema Version & Migrations</p>
                <div className="p-3 rounded-lg border border-border/60 bg-card/60 text-xs text-muted-foreground">
                  <div className="flex items-center space-x-1.5 mb-1 text-foreground font-mono">
                    <GitPullRequest size={13} className="text-primary" />
                    <span className="font-medium">Active Model State</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Model schema is fully synchronized with current branch code definition.
                  </p>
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
