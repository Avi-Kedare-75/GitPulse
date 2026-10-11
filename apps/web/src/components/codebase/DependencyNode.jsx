import { memo } from 'react';
import { Handle, Position } from '@xyflow/react';
import { FileCode2, Layers, Server, Database, Wrench, Globe } from 'lucide-react';

const getCategoryDetails = (label = '', path = '') => {
  const full = (path + '/' + label).toLowerCase();
  if (full.includes('component') || full.includes('.jsx') || full.includes('.tsx') || full.includes('view') || full.includes('page')) {
    return { category: 'Component', color: '#ec4899', icon: Layers };
  }
  if (full.includes('route') || full.includes('api') || full.includes('endpoint')) {
    return { category: 'Route', color: '#8b5cf6', icon: Globe };
  }
  if (full.includes('controller') || full.includes('handler')) {
    return { category: 'Controller', color: '#3b82f6', icon: Server };
  }
  if (full.includes('model') || full.includes('schema') || full.includes('entity') || full.includes('db')) {
    return { category: 'Model', color: '#10b981', icon: Database };
  }
  if (full.includes('util') || full.includes('helper') || full.includes('config') || full.includes('hook') || full.includes('store')) {
    return { category: 'Utility', color: '#f59e0b', icon: Wrench };
  }
  return { category: 'Module', color: '#64748b', icon: FileCode2 };
};

const DependencyNode = ({ data = {}, selected }) => {
  const fileName = data.label || data.name || 'module.js';
  const filePath = data.path || data.id || fileName;
  const loc = data.loc || null;

  const { category, color, icon: IconComponent } = getCategoryDetails(fileName, filePath);
  const themeColor = data.color || color;

  // Extract parent folder for subtle path display
  const parts = filePath.split('/');
  const dirName = parts.length > 1 ? parts.slice(0, parts.length - 1).join('/') : '';

  return (
    <div 
      className={`bg-[#0b0f17] border rounded-xl w-[230px] overflow-hidden relative group shadow-xl transition-all duration-200 ${
        selected ? 'border-primary ring-2 ring-primary/30 shadow-primary/20' : 'border-border/80 hover:border-primary/50'
      }`}
    >
      <Handle 
        type="target" 
        position={Position.Left} 
        className="w-2.5 h-2.5 bg-background border-2 transition-colors" 
        style={{ borderColor: themeColor }} 
      />

      {/* Header Accent Bar */}
      <div 
        className="h-1 w-full"
        style={{ backgroundColor: themeColor }}
      />

      <div className="p-3 space-y-1.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-1.5 min-w-0">
            <div 
              className="p-1 rounded shrink-0 flex items-center justify-center"
              style={{ backgroundColor: `${themeColor}20` }}
            >
              <IconComponent size={12} style={{ color: themeColor }} />
            </div>
            <span 
              className="text-[9px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 rounded"
              style={{ backgroundColor: `${themeColor}15`, color: themeColor }}
            >
              {category}
            </span>
          </div>

          {loc && (
            <span className="text-[10px] font-mono text-muted-foreground bg-muted/60 px-1.5 py-0.2 rounded shrink-0">
              {loc} LOC
            </span>
          )}
        </div>

        {/* File Name */}
        <div className="pt-0.5">
          <h4 className="font-mono text-xs font-semibold text-foreground truncate group-hover:text-primary transition-colors" title={fileName}>
            {fileName}
          </h4>
          {dirName && (
            <p className="font-mono text-[9px] text-muted-foreground truncate" title={dirName}>
              {dirName}
            </p>
          )}
        </div>
      </div>

      <Handle 
        type="source" 
        position={Position.Right} 
        className="w-2.5 h-2.5 bg-background border-2 transition-colors" 
        style={{ borderColor: themeColor }} 
      />
    </div>
  );
};

export default memo(DependencyNode);
