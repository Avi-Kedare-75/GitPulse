import { useState } from 'react';
import { motion } from 'framer-motion';
import { Github, ArrowRight, Activity, Database } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { useNavigate } from 'react-router-dom';
import Footer from '../components/Footer.jsx';

const Login = () => {
  const [isDemoLoading, setIsDemoLoading] = useState(false);
  const [repoInput, setRepoInput] = useState('');
  const { setUser } = useAuthStore();
  const navigate = useNavigate();

  const handleDemoLogin = async () => {
    setIsDemoLoading(true);
    try {
      await fetch('http://localhost:3000/api/auth/demo', { method: 'POST', credentials: 'include' });
    } catch(err) {
      console.warn('Demo session init:', err);
    }
    setUser({
      githubId: 'demo-user-123',
      username: 'demo_user',
      displayName: 'Demo User',
      avatarUrl: 'https://avatars.githubusercontent.com/u/9919?s=200&v=4'
    });
    navigate('/demo/overview');
  };

  const handleAnalyze = async (e) => {
    if (e) e.preventDefault();
    if (!repoInput.trim()) return;
    setIsDemoLoading(true);
    
    try {
      await fetch('http://localhost:3000/api/auth/demo', { method: 'POST', credentials: 'include' });
      
      setUser({
        githubId: 'demo-user-123',
        username: 'guest_user',
        displayName: 'Guest User',
        avatarUrl: 'https://github.com/identicons/guest.png'
      });

      const res = await fetch('http://localhost:3000/api/repos/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repoUrl: repoInput }),
        credentials: 'include'
      });
      const data = await res.json();
      
      if (data.success) {
        navigate(`/${encodeURIComponent(data.owner + '/' + data.repo)}/overview`);
      } else {
        alert('Failed to analyze repository: ' + (data.error || 'Unknown error'));
        setIsDemoLoading(false);
      }
    } catch(err) {
      console.error(err);
      setIsDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#020408] text-foreground flex flex-col justify-between selection:bg-primary selection:text-primary-foreground overflow-x-hidden">
      {/* 2-Section Split with distinct backgrounds & balanced sizing */}
      <div className="flex-1 flex flex-col lg:flex-row relative w-full">
        
        {/* Left Section: Technical Obsidian Slate with Dot Pattern & Ambient Glow */}
        <div className="lg:w-[56%] xl:w-[58%] flex flex-col justify-between px-8 sm:px-12 lg:px-16 xl:px-20 py-8 lg:py-12 relative overflow-hidden bg-[#090d16] border-b lg:border-b-0 lg:border-r border-white/10">
          {/* Subtle Ambient Radial Glow */}
          <div className="absolute -top-32 -left-32 w-96 h-96 bg-primary/15 rounded-full blur-[130px] pointer-events-none" />
          <div className="absolute -bottom-32 right-0 w-80 h-80 bg-secondary/10 rounded-full blur-[130px] pointer-events-none" />
          
          {/* Subtle Tech Dot Grid Overlay */}
          <div 
            className="absolute inset-0 opacity-[0.18] pointer-events-none" 
            style={{
              backgroundImage: 'radial-gradient(circle, #94a3b8 1px, transparent 1px)',
              backgroundSize: '24px 24px'
            }}
          />

          {/* Top Logo */}
          <div className="relative z-10 flex items-center space-x-3 mb-6 lg:mb-0">
            <img 
              src="/logo.png" 
              alt="DevOpsSec Logo" 
              className="w-11 h-11 object-contain rounded-xl p-1 bg-[#0b0f19] border border-white/15 shadow-md shadow-primary/10"
            />
            <span className="text-2xl lg:text-3xl font-bold font-mono tracking-tight text-foreground">DevOpsSec</span>
          </div>

          {/* Center Hero Content */}
          <div className="relative z-10 my-auto py-6 max-w-xl">
            <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-medium mb-5">
                <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                <span>Next-Gen Engineering Intelligence</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-[1.15] tracking-tight text-foreground mb-4">
                Understand your engineering,{' '}
                <span className="bg-gradient-to-r from-primary via-orange-400 to-amber-300 bg-clip-text text-transparent">
                  not just your commits.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-muted-foreground leading-relaxed mb-8">
                Connect your repository to build a living intelligence layer over codebase architecture, database schema drifts, and PR health.
              </p>

              {/* Feature Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="p-3.5 rounded-xl bg-[#0e1422]/90 border border-white/10 shadow-sm flex items-start space-x-3 hover:border-primary/40 transition-colors">
                  <div className="p-2 bg-primary/10 text-primary rounded-lg shrink-0">
                    <Activity size={18} />
                  </div>
                  <div>
                    <h3 className="font-semibold text-xs text-foreground">Engineering Health</h3>
                    <p className="text-[11px] text-muted-foreground mt-0.5 leading-normal">Track cycle times, bottlenecks, and review latency.</p>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#0e1422]/90 border border-white/10 shadow-sm flex items-start space-x-3 hover:border-primary/40 transition-colors">
                  <div className="p-2 bg-secondary/10 text-secondary rounded-lg shrink-0">
                    <Database size={18} />
                  </div>
                  <div>
                    <h3 className="font-semibold text-xs text-foreground">Database Architecture</h3>
                    <p className="text-[11px] text-muted-foreground mt-0.5 leading-normal">Live schema visualizer, model relations & request flow.</p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>

        {/* Right Section: Deep Pitch Obsidian Background with Elevated Auth Card */}
        <div className="lg:w-[44%] xl:w-[42%] flex flex-col justify-center items-center px-6 sm:px-10 lg:px-14 py-10 lg:py-14 bg-[#020408] relative z-10">
          <motion.div 
            className="w-full max-w-[420px] p-7 sm:p-9 rounded-2xl bg-[#0c101a]/95 border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.8)] relative overflow-hidden backdrop-blur-sm"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4 }}
          >
            {/* Subtle card top glow line */}
            <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-primary/50 to-transparent" />

            <div className="text-center mb-6">
              <h3 className="text-2xl font-bold mb-1.5 text-foreground tracking-tight">Welcome Back</h3>
              <p className="text-xs text-muted-foreground">Sign in to continue to DevOpsSec</p>
            </div>

            <div className="space-y-4">
              {/* GitHub Login Button */}
              <a 
                href="http://localhost:3000/api/auth/github" 
                className="w-full flex items-center justify-center space-x-2.5 bg-foreground text-background hover:bg-white/90 py-2.5 px-4 rounded-xl font-semibold text-xs tracking-wide transition-colors shadow-sm active:scale-[0.99]"
              >
                <Github size={16} />
                <span>Continue with GitHub</span>
              </a>
              
              {/* Divider */}
              <div className="relative flex items-center py-0.5">
                <div className="flex-grow border-t border-border/80"></div>
                <span className="flex-shrink-0 mx-3 text-muted-foreground text-[10px] uppercase tracking-wider font-semibold">or</span>
                <div className="flex-grow border-t border-border/80"></div>
              </div>

              {/* Open Local Workspace */}
              <button 
                onClick={handleDemoLogin}
                disabled={isDemoLoading}
                className="w-full flex items-center justify-center space-x-2 bg-[#121826] border border-border/80 hover:bg-[#182032] py-2.5 px-4 rounded-xl font-medium text-xs transition-colors text-foreground group"
              >
                {isDemoLoading ? (
                  <div className="w-4 h-4 border-2 border-muted-foreground border-t-foreground rounded-full animate-spin"></div>
                ) : (
                  <>
                    <span>Open Local Workspace</span>
                    <ArrowRight size={14} className="group-hover:translate-x-0.5 transition-transform text-primary" />
                  </>
                )}
              </button>

              {/* Direct Public Repo Analysis */}
              <div className="pt-4 border-t border-white/5 mt-4 space-y-2">
                <p className="text-[11px] text-muted-foreground text-center">
                  Or paste a public repository URL to analyze instantly
                </p>
                <form onSubmit={handleAnalyze} className="flex items-center space-x-2">
                  <input 
                    type="text" 
                    value={repoInput}
                    onChange={(e) => setRepoInput(e.target.value)}
                    placeholder="owner/repo or https://github.com/..." 
                    className="flex-1 bg-[#121826] border border-border/80 rounded-lg px-3 py-2 text-xs text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 font-mono"
                  />
                  <button 
                    type="submit"
                    disabled={isDemoLoading || !repoInput.trim()}
                    className="bg-primary hover:bg-primary/90 text-primary-foreground px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 shrink-0"
                  >
                    {isDemoLoading ? (
                      <div className="w-3.5 h-3.5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      'Analyze'
                    )}
                  </button>
                </form>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Clean Footer with Phenomenals Attribution */}
      <Footer />
    </div>
  );
};

export default Login;
