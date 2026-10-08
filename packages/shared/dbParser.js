/**
 * GitPulse Database Schema Parser
 * Extracts Tables, Columns, and Relationships from Prisma/SQL.
 */

function parsePrismaSchema(schemaString) {
  // Simplistic regex-based parser for demonstration
  const tables = [];
  const modelRegex = /model\s+(\w+)\s+{([^}]+)}/g;
  
  let match;
  while ((match = modelRegex.exec(schemaString)) !== null) {
    const tableName = match[1];
    const body = match[2];
    const columns = [];
    
    body.trim().split('\n').forEach(line => {
      line = line.trim();
      if (!line || line.startsWith('//')) return;
      
      const parts = line.split(/\s+/);
      const colName = parts[0];
      const colType = parts[1];
      const isPk = line.includes('@id');
      const isFk = line.includes('@relation');
      
      if (colName && !colName.startsWith('@@')) {
        columns.push({ name: colName, type: colType, isPk, isFk });
      }
    });
    
    tables.push({ name: tableName, columns });
  }
  
  return tables;
}

module.exports = { parsePrismaSchema };
