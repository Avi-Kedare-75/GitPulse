import { Handle, Position } from '@xyflow/react';
import { Database, Key, Link2 } from 'lucide-react';

const TableNode = ({ data = {} }) => {
  const tableName = data.name || data.label || 'Table';
  const columns = Array.isArray(data.columns) ? data.columns : [];
  const themeColor = data.color || '#f97316'; // GitPulse Pulse Orange default

  return (
    <div 
      className="bg-[#0b0f17] border border-border/80 rounded-xl w-64 overflow-hidden relative group shadow-2xl transition-all duration-200 hover:border-primary/60 hover:shadow-primary/10"
    >
      <Handle 
        type="target" 
        position={Position.Left} 
        className="w-3 h-3 bg-background border-2 transition-colors" 
        style={{ borderColor: themeColor }} 
      />
      
      {/* Header */}
      <div 
        className="px-3.5 py-2.5 font-bold flex justify-between items-center text-sm relative border-b border-border/60 bg-gradient-to-r from-card to-card/60"
      >
        <div 
          className="absolute top-0 left-0 w-1 h-full" 
          style={{ backgroundColor: themeColor }}
        />
        <div className="flex items-center space-x-2 ml-1 min-w-0">
          <div 
            className="p-1 rounded-md shrink-0 flex items-center justify-center"
            style={{ backgroundColor: `${themeColor}20` }}
          >
            <Database size={13} style={{ color: themeColor }} />
          </div>
          <span className="text-foreground font-semibold font-mono text-xs tracking-wide truncate">
            {tableName}
          </span>
        </div>
        <div className="flex items-center space-x-1.5 shrink-0">
          {data.badge && (
            <span 
              className="text-[9px] font-mono px-1.5 py-0.5 rounded font-semibold tracking-wider"
              style={{ backgroundColor: `${themeColor}22`, color: themeColor }}
            >
              {data.badge}
            </span>
          )}
          <span className="text-[10px] font-mono text-muted-foreground bg-muted/60 px-1.5 py-0.5 rounded shrink-0">
            {columns.length} {data.unit || 'cols'}
          </span>
        </div>
      </div>
      
      {/* Table Rows */}
      <div className="p-2 space-y-1 max-h-56 overflow-y-auto custom-scrollbar">
        {columns.map((col, idx) => (
          <div 
            key={col.name || idx} 
            className="flex justify-between items-center px-2 py-1 rounded-md hover:bg-muted/40 transition-colors group/row text-xs"
          >
            <span className="flex items-center min-w-0 pr-2">
              {col.isPk ? (
                <Key size={11} className="text-amber-400 mr-1.5 shrink-0" title="Primary Key" />
              ) : col.isFk ? (
                <Link2 size={11} className="text-cyan-400 mr-1.5 shrink-0" title="Foreign Key" />
              ) : (
                <span className="w-2.5 h-2.5 mr-1.5 shrink-0 inline-block rounded-full bg-muted-foreground/20"></span>
              )}
              <span className={col.isPk ? 'font-semibold text-foreground font-mono text-[11px] truncate' : 'text-muted-foreground font-mono text-[11px] group-hover/row:text-foreground transition-colors truncate'}>
                {col.name}
              </span>
            </span>
            <span 
              className="px-1.5 py-0.5 rounded text-[9px] font-mono font-medium tracking-wide shrink-0 bg-muted/50 text-muted-foreground"
            >
              {col.type || 'text'}
            </span>
          </div>
        ))}
      </div>
      
      <Handle 
        type="source" 
        position={Position.Right} 
        className="w-3 h-3 bg-background border-2 transition-colors" 
        style={{ borderColor: themeColor }} 
      />
    </div>
  );
};

export default TableNode;
