import { Handle, Position } from '@xyflow/react';
import { Database, Key, Link2 } from 'lucide-react';

const TableNode = ({ data }) => {
  return (
    <div 
      className="bg-[#0f1115] border border-border rounded-xl w-60 overflow-hidden relative group"
      style={{ boxShadow: `0 10px 25px -5px ${data.color || 'var(--primary)'}40, 0 8px 10px -6px rgb(0 0 0 / 0.5)` }}
    >
      <Handle type="target" position={Position.Left} className="w-2.5 h-2.5 bg-background border-2" style={{ borderColor: data.color }} />
      
      {/* Premium Header */}
      <div 
        className="px-4 py-3 font-bold flex justify-between items-center text-sm shadow-sm relative overflow-hidden"
        style={{ 
          background: `linear-gradient(135deg, ${data.color || 'var(--primary)'}20 0%, ${data.color || 'var(--primary)'}05 100%)`,
          borderBottom: `1px solid ${data.color || 'var(--primary)'}40`
        }}
      >
        <div className="absolute top-0 left-0 w-1 h-full" style={{ backgroundColor: data.color }}></div>
        <span className="text-foreground tracking-wide ml-1">{data.name}</span>
        <div className="p-1.5 rounded-md" style={{ backgroundColor: `${data.color}20` }}>
          <Database size={14} style={{ color: data.color }} />
        </div>
      </div>
      
      {/* Table Rows */}
      <div className="p-2 space-y-0.5 max-h-48 overflow-y-auto custom-scrollbar">
        {data.columns.map(col => (
          <div key={col.name} className="flex justify-between items-center px-2 py-1.5 rounded-md hover:bg-white/5 transition-colors group/row">
            <span className="flex items-center">
              {col.isPk ? (
                <Key size={12} className="text-warning mr-2 drop-shadow-sm" />
              ) : col.isFk ? (
                <Link2 size={12} className="text-info mr-2" />
              ) : (
                <span className="w-3 h-3 mr-2 inline-block"></span>
              )}
              <span className={col.isPk ? 'font-semibold text-foreground text-xs' : 'text-muted-foreground text-xs group-hover/row:text-foreground transition-colors'}>
                {col.name}
              </span>
            </span>
            <span 
              className="px-1.5 py-0.5 rounded text-[9px] font-mono font-medium tracking-wider"
              style={{ backgroundColor: `${data.color}15`, color: data.color }}
            >
              {col.type}
            </span>
          </div>
        ))}
      </div>
      
      <Handle type="source" position={Position.Right} className="w-2.5 h-2.5 bg-background border-2" style={{ borderColor: data.color }} />
    </div>
  );
};

export default TableNode;
