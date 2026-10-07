import { useState } from 'react';
import { motion } from 'framer-motion';

const Dashboard = () => {
  const [analyzing, setAnalyzing] = useState(false);

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8">
        <h2 className="text-2xl font-bold mb-2">Select a Repository</h2>
        <p className="text-muted-foreground">Choose a repository to begin analysis and generate engineering insights.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        {[
          { name: 'gitpulse-backend', owner: 'acme-corp', language: 'JavaScript' },
          { name: 'payments-service', owner: 'acme-corp', language: 'JavaScript' }
        ].map((repo, i) => (
          <motion.div 
            key={i}
            whileHover={{ y: -2, scale: 1.01 }}
            className="p-5 rounded-xl border border-border bg-card cursor-pointer hover:border-primary/50 transition-colors"
            onClick={() => setAnalyzing(true)}
          >
            <div className="flex justify-between items-start mb-2">
              <h3 className="font-semibold text-lg">{repo.owner} / {repo.name}</h3>
              <span className="text-xs px-2 py-1 bg-muted rounded-full text-muted-foreground">{repo.language}</span>
            </div>
            <p className="text-sm text-muted-foreground">Last updated 2 days ago</p>
          </motion.div>
        ))}
      </div>

      {analyzing && (
        <motion.div 
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="p-6 rounded-xl border border-primary/30 bg-primary/5 relative overflow-hidden"
        >
          <div className="absolute top-0 left-0 w-full h-1 bg-muted">
            <motion.div 
              className="h-full bg-primary"
              initial={{ width: '0%' }}
              animate={{ width: '45%' }}
              transition={{ duration: 2 }}
            ></motion.div>
          </div>
          
          <h3 className="text-xl font-medium mb-4 flex items-center">
            <div className="w-4 h-4 rounded-full bg-primary animate-pulse mr-3"></div>
            Analyzing Repository...
          </h3>
          
          <div className="space-y-3 pl-7">
            <div className="flex items-center text-sm text-healthy">
              <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
              Cloning repository metadata
            </div>
            <div className="flex items-center text-sm text-healthy">
              <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
              Parsing 243 commits & PRs
            </div>
            <div className="flex items-center text-sm text-foreground">
              <div className="w-3 h-3 rounded-full border-2 border-primary border-t-transparent animate-spin mr-2 ml-0.5"></div>
              Building Codebase dependency graph (AST parsing)
            </div>
            <div className="flex items-center text-sm text-muted-foreground opacity-50">
              <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground mr-3 ml-1.5"></div>
              Mapping Database Schema
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
};

export default Dashboard;
