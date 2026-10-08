import { Handle, Position } from '@xyflow/react';
import { Database, Key, Link2 } from 'lucide-react';

const TableNode = ({ data }) => {
  return (
    <div className="bg-card border border-border rounded-lg shadow-xl w-56 overflow-hidden">
      <Handle type="target" position={Position.Left} className="w-2 h-2 !bg-muted-foreground border-none" />
      <div className="bg-muted px-3 py-2 border-b border-border font-bold flex justify-between items-center text-sm">
        <span>{data.name}</span>
        <Database size={14} className="text-muted-foreground" />
      </div>
      <div className="p-2 space-y-1">
        {data.columns.map(col => (
          <div key={col.name} className="flex justify-between text-xs px-2 py-1 rounded hover:bg-background/50">
            <span className="flex items-center">
              {col.isPk && <Key size={10} className="text-warning mr-1.5" />}
              {col.isFk && <Link2 size={10} className="text-info mr-1.5" />}
              {!col.isPk && !col.isFk && <span className="w-2.5 h-2.5 mr-1.5 inline-block"></span>}
              <span className={col.isPk ? 'font-bold text-foreground' : 'text-muted-foreground'}>{col.name}</span>
            </span>
            <span className="text-muted-foreground opacity-60 font-mono text-[10px]">{col.type}</span>
          </div>
        ))}
      </div>
      <Handle type="source" position={Position.Right} className="w-2 h-2 !bg-muted-foreground border-none" />
    </div>
  );
};

export default TableNode;
