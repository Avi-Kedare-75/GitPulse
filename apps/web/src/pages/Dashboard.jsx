import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate, Link } from 'react-router-dom';
import { Search, FolderGit2, ArrowRight, Terminal, Lock, ShieldAlert, PlusCircle } from 'lucide-react';

const Dashboard = () => {
  const [analyzing, setAnalyzing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [repoUrlInput, setRepoUrlInput] = useState('');
  const [visibilityFilter, setVisibilityFilter] = useState('all');
  const [repos, setRepos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [analyzeError, setAnalyzeError] = useState(null);
  const navigate = useNavigate();

  const handleSelect = (repoFullName) => {
    setAnalyzing(true);
    setTimeout(() => {
      navigate(`/${encodeURIComponent(repoFullName)}/overview`);
    }, 600);
  };

  const handleAnalyzeRepo = async (e) => {
    e.preventDefault();
    if (!repoUrlInput.trim()) return;
    setAnalyzeError(null);
    setAnalyzing(true);
    try {
      const res = await fetch('http://localhost:3000/api/repos/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ repoUrl: repoUrlInput.trim() })
      });
      const data = await res.json();
      if (data.success) {
        navigate(`/${encodeURIComponent(data.repoId || `${data.owner}/${data.repo}`)}/overview`);
      } else {
        setAnalyzeError(data.error || 'Failed to queue repository');
        setAnalyzing(false);
      }
    } catch (err) {
      setAnalyzeError(err.message);
      setAnalyzing(false);
    }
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

  const filteredRepos = repos.filter(repo => {
    const query = searchQuery.toLowerCase();
    const matchesQuery =
      repo.name.toLowerCase().includes(query) ||
      (repo.owner?.login || '').toLowerCase().includes(query) ||
      (repo.language || '').toLowerCase().includes(query);
    const matchesVisibility =
      visibilityFilter === 'all' ||
      (visibilityFilter === 'private' && repo.private) ||
      (visibilityFilter === 'public' && !repo.private);
    return matchesQuery && matchesVisibility;
  });

  const getLanguageColor = (lang) => {
    switch ((lang || '').toLowerCase()) {
      case 'javascript': return 'bg-[#f1e05a]';
      case 'typescript': return 'bg-[#3178c6]';
      case 'python': return 'bg-[#3572A5]';
      case 'c++': return 'bg-[#f34b7d]';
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
              {repos.length} active
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">Select a connected workspace, analyze any public GitHub repo, or open Security Reports.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/reports"
            className="inline-flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-primary/10 border border-primary/30 hover:bg-primary/20 text-xs font-semibold text-primary transition-all shrink-0"
          >
            <ShieldAlert size={14} />
            <span>Security Reports &amp; OpenCVE</span>
          </Link>
          <button
            onClick={() => handleSelect('demo')}
            className="inline-flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-card border border-border hover:border-primary/40 text-xs font-semibold text-foreground transition-all shrink-0 shadow-sm"
          >
            <Terminal size={14} className="text-primary" />
            <span>Local Workspace</span>
            <ArrowRight size={13} className="text-muted-foreground" />
          </button>
        </div>
      </div>

      {/* Analyze Any GitHub Repo Bar */}
      <div className="p-4 rounded-xl border border-border bg-card space-y-2.5">
        <form onSubmit={handleAnalyzeRepo} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1">
            <PlusCircle size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-primary" />
            <input
              type="text"
              value={repoUrlInput}
              onChange={(e) => setRepoUrlInput(e.target.value)}
              placeholder="Analyze any GitHub repository (e.g. opencv/opencv or expressjs/express)..."
              className="w-full bg-background border border-border rounded-xl pl-10 pr-4 py-2.5 text-xs text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 font-mono"
            />
          </div>
          <button
            type="submit"
            disabled={!repoUrlInput.trim() || analyzing}
            className="px-4 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold transition-colors disabled:opacity-50 shrink-0"
          >
            Analyze &amp; Queue Worker
          </button>
        </form>
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          <span>Quick open-source targets:</span>
          {['opencv/opencv', 'expressjs/express', 'facebook/react'].map(sample => (
            <button
              key={sample}
              type="button"
              onClick={() => handleSelect(sample)}
              className="font-mono px-2 py-0.5 rounded bg-muted/60 hover:bg-muted text-foreground/80 hover:text-primary border border-border transition-colors"
            >
              {sample}
            </button>
          ))}
        </div>
        {analyzeError && <p className="text-xs text-red-400">{analyzeError}</p>}
      </div>

      {/* Search & Visibility Filters */}
      {repos.length > 0 && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter repositories by name or language..."
              className="w-full bg-card border border-border rounded-xl pl-10 pr-4 py-2.5 text-xs text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all font-mono"
            />
          </div>
          <div className="flex items-center p-1 rounded-xl bg-card border border-border text-xs shrink-0">
            {['all', 'public', 'private'].map(v => (
              <button
                key={v}
                onClick={() => setVisibilityFilter(v)}
                className={`px-3 py-1.5 rounded-lg capitalize font-medium transition-colors ${
                  visibilityFilter === v ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {v}
              </button>
            ))}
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
                    <span>{repo.isLocal ? 'Local Git' : repo.private ? 'Private' : 'Public'}</span>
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
            </div>
          )}
        </div>
      ) : null}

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
              transition={{ duration: 0.6 }}
            ></motion.div>
          </div>
          <h3 className="text-base font-semibold flex items-center text-foreground">
            <div className="w-3.5 h-3.5 rounded-full bg-primary animate-pulse mr-2.5"></div>
            Loading Repository Intelligence...
          </h3>
        </motion.div>
      )}
    </div>
  );
};

export default Dashboard;
