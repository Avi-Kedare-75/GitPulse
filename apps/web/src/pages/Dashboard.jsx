import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Search, FolderGit2, ArrowRight, Sparkles, Terminal, Lock, Globe, Info } from 'lucide-react';

const Dashboard = () => {
  const [analyzing, setAnalyzing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [visibilityFilter, setVisibilityFilter] = useState('all'); // 'all' | 'public' | 'private'
  const [repos, setRepos] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const handleSelect = (repoFullName) => {
    setAnalyzing(true);
    setTimeout(() => {
      navigate(`/${encodeURIComponent(repoFullName)}/overview`);
    }, 1200);
  };

  useEffect(() => {
    fetch('http://localhost:3000/api/repos', { credentials: 'include' })
      .then(res => res.json())
      .then(data => {
        setRepos(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, []);

  const publicCount = repos.filter(r => !r.private).length;
  const privateCount = repos.filter(r => !!r.private).length;

  const filteredRepos = repos.filter(repo => {
    const query = searchQuery.toLowerCase();
    const matchesSearch = repo.name.toLowerCase().includes(query) || 
           (repo.owner?.login || '').toLowerCase().includes(query) ||
           (repo.language || '').toLowerCase().includes(query);
    
    if (!matchesSearch) return false;
    if (visibilityFilter === 'public') return !repo.private;
    if (visibilityFilter === 'private') return !!repo.private;
    return true;
  });

  const getLanguageColor = (lang) => {
    switch ((lang || '').toLowerCase()) {
      case 'javascript': return 'bg-[#f1e05a]';
      case 'typescript': return 'bg-[#3178c6]';
      case 'python': return 'bg-[#3572A5]';
      case 'html': return 'bg-[#e34c26]';
      case 'css': return 'bg-[#563d7c]';
      case 'go': return 'bg-[#00ADD8]';
      case 'rust': return 'bg-[#dea584]';
      default: return 'bg-muted-foreground';
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <div className="flex items-center space-x-2.5">
            <h2 className="text-2xl font-bold tracking-tight text-foreground">Repositories</h2>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-muted text-muted-foreground font-mono font-medium border border-border">
              {repos.length} total
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">Select a connected repository to view engineering intelligence.</p>
        </div>

        <button
          onClick={() => handleSelect('demo')}
          className="inline-flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-card border border-border hover:border-primary/40 text-xs font-semibold text-foreground transition-all shrink-0 shadow-sm"
        >
          <Terminal size={14} className="text-primary" />
          <span>Demo Workspace</span>
          <ArrowRight size={13} className="text-muted-foreground" />
        </button>
      </div>

      {/* Search Input & Visibility Filters */}
      {repos.length > 0 && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search repositories by name or language..."
              className="w-full bg-card border border-border rounded-xl pl-10 pr-4 py-2 text-xs text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all font-mono"
            />
          </div>

          <div className="flex items-center p-1 rounded-xl bg-card border border-border shrink-0 self-start sm:self-auto">
            <button
              onClick={() => setVisibilityFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                visibilityFilter === 'all'
                  ? 'bg-primary/10 text-primary font-semibold'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              All ({repos.length})
            </button>
            <button
              onClick={() => setVisibilityFilter('public')}
              className={`flex items-center px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                visibilityFilter === 'public'
                  ? 'bg-primary/10 text-primary font-semibold'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Globe size={12} className="mr-1.5" />
              Public ({publicCount})
            </button>
            <button
              onClick={() => setVisibilityFilter('private')}
              className={`flex items-center px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                visibilityFilter === 'private'
                  ? 'bg-amber-500/10 text-amber-400 font-semibold border border-amber-500/20'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Lock size={12} className="mr-1.5 text-amber-400" />
              Private ({privateCount})
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center p-16 space-y-3">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs text-muted-foreground font-medium">Loading repositories...</p>
        </div>
      ) : repos.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredRepos.map((repo, i) => (
            <motion.div 
              key={repo.id || i}
              whileHover={{ y: -2 }}
              className="p-4 rounded-xl border border-border bg-card hover:border-primary/40 hover:bg-card/90 cursor-pointer transition-all duration-200 group flex flex-col justify-between"
              onClick={() => handleSelect(repo.full_name)}
            >
              <div>
                <div className="flex justify-between items-start mb-2">
                  <div className="flex items-center space-x-2 min-w-0 pr-2">
                    <FolderGit2 size={16} className="text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
                    <h3 className="font-semibold text-sm text-foreground truncate group-hover:text-primary transition-colors">
                      {repo.name}
                    </h3>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full border shrink-0 font-medium flex items-center space-x-1 ${
                    repo.private 
                      ? 'bg-amber-500/10 text-amber-400 border-amber-500/30' 
                      : 'bg-muted text-muted-foreground border-border'
                  }`}>
                    {repo.private && <Lock size={10} className="mr-1 inline" />}
                    <span>{repo.private ? 'Private' : 'Public'}</span>
                  </span>
                </div>
                <p className="text-xs text-muted-foreground truncate mb-3">
                  {repo.description || `${repo.owner?.login} / ${repo.name}`}
                </p>
              </div>

              <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-3 border-t border-border/50">
                <div className="flex items-center space-x-1.5">
                  <span className={`w-2 h-2 rounded-full ${getLanguageColor(repo.language)}`}></span>
                  <span className="font-medium text-foreground/80">{repo.language || 'Code'}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <span>Updated {new Date(repo.updated_at).toLocaleDateString()}</span>
                  <ArrowRight size={12} className="opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 text-primary transition-all" />
                </div>
              </div>
            </motion.div>
          ))}
          {filteredRepos.length === 0 && (
            <div className="col-span-2 p-10 rounded-xl border border-dashed border-border text-center text-muted-foreground space-y-2">
              <p className="text-xs">
                {visibilityFilter === 'private'
                  ? 'No private repositories found under this account.'
                  : `No repositories match "${searchQuery}".`}
              </p>
              {visibilityFilter === 'private' && (
                <p className="text-[11px] text-muted-foreground/80 max-w-md mx-auto">
                  Tip: If your private repositories belong to an organization, ensure your organization admin has granted third-party access to GitPulse in GitHub Settings &rarr; Applications.
                </p>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="p-6 rounded-2xl border border-border bg-card flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="space-y-1 text-center sm:text-left">
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                Recommended
              </span>
              <h3 className="text-lg font-bold text-foreground">Interactive Demo Workspace</h3>
              <p className="text-xs text-muted-foreground max-w-md">
                Preloaded with live telemetry graphs, PR cycle metrics, and database schema radar.
              </p>
            </div>
            <button
              onClick={() => handleSelect('demo')}
              className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-all shrink-0 shadow-sm"
            >
              Open Demo Workspace &rarr;
            </button>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
              Or explore public open-source repositories:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { name: 'facebook/react', desc: 'React Core Engine', lang: 'JavaScript' },
                { name: 'vercel/next.js', desc: 'Next.js Framework', lang: 'TypeScript' },
                { name: 'tailwindlabs/tailwindcss', desc: 'Utility CSS Engine', lang: 'CSS' }
              ].map((sample) => (
                <motion.div
                  key={sample.name}
                  whileHover={{ y: -2 }}
                  onClick={() => handleSelect(sample.name)}
                  className="p-4 rounded-xl border border-border bg-card hover:border-primary/40 cursor-pointer transition-all"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono text-xs font-semibold text-foreground truncate">{sample.name}</span>
                    <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded text-muted-foreground">{sample.lang}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">{sample.desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Analyzing Progress Overlay */}
      {analyzing && (
        <motion.div 
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="p-6 rounded-xl border border-border bg-card shadow-lg relative overflow-hidden"
        >
          <div className="absolute top-0 left-0 w-full h-1 bg-muted">
            <motion.div 
              className="h-full bg-primary"
              initial={{ width: '0%' }}
              animate={{ width: '100%' }}
              transition={{ duration: 1.2 }}
            ></motion.div>
          </div>
          
          <h3 className="text-base font-semibold mb-3 flex items-center text-foreground">
            <div className="w-3.5 h-3.5 rounded-full bg-primary animate-pulse mr-2.5"></div>
            Analyzing Repository Architecture...
          </h3>
          
          <div className="space-y-2 pl-6 text-xs text-muted-foreground">
            <div className="flex items-center text-healthy">
              <span className="mr-2">✓</span> Syncing commits & PR cycle data
            </div>
            <div className="flex items-center text-foreground">
              <div className="w-2.5 h-2.5 rounded-full border-2 border-primary border-t-transparent animate-spin mr-2"></div>
              Computing codebase dependency graph
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
};

export default Dashboard;
