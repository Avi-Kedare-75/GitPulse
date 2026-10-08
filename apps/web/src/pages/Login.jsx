import { useState } from 'react';
import { motion } from 'framer-motion';
import { Github, ArrowRight, Activity, SearchCode } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { useNavigate } from 'react-router-dom';

const Login = () => {
  const [isDemoLoading, setIsDemoLoading] = useState(false);
  const { setUser } = useAuthStore();
  const navigate = useNavigate();

  const handleDemoLogin = () => {
    setIsDemoLoading(true);
    setTimeout(() => {
      setUser({
        githubId: 'demo-123',
        username: 'demo_user',
        displayName: 'Demo User',
        avatarUrl: 'https://avatars.githubusercontent.com/u/9919?s=200&v=4'
      });
      navigate('/');
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-background flex">
      <div className="hidden lg:flex flex-1 flex-col justify-center px-12 relative overflow-hidden bg-card/50">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-primary/10 via-background to-background pointer-events-none"></div>
        
        <div className="relative z-10 max-w-xl">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <div className="flex items-center space-x-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary via-secondary to-accent shadow-lg shadow-primary/20"></div>
              <h2 className="text-3xl font-bold font-mono">GitPulse</h2>
            </div>
            <h1 className="text-5xl font-bold mb-6 leading-tight text-transparent bg-clip-text bg-gradient-to-r from-foreground to-muted-foreground">
              Understand your engineering, not just your commits.
            </h1>
            <p className="text-xl text-muted-foreground mb-12">
              Connect your repository and build a living intelligence layer over your codebase, database, and PRs.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-card border border-border shadow-sm flex items-start space-x-4">
                <div className="p-2 bg-primary/10 text-primary rounded-lg"><Activity size={24} /></div>
                <div>
                  <h3 className="font-medium">Engineering Health</h3>
                  <p className="text-sm text-muted-foreground">Track cycle times, bottlenecks, and review health.</p>
                </div>
              </div>
              <div className="p-4 rounded-xl bg-card border border-border shadow-sm flex items-start space-x-4">
                <div className="p-2 bg-secondary/10 text-secondary rounded-lg"><SearchCode size={24} /></div>
                <div>
                  <h3 className="font-medium">Codebase Explorer</h3>
                  <p className="text-sm text-muted-foreground">Visualize dependency graphs and find hotspots.</p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      <div className="flex-1 flex flex-col justify-center items-center p-8 bg-background relative z-10 shadow-2xl">
        <motion.div 
          className="w-full max-w-md p-8 rounded-2xl bg-card border border-border shadow-xl relative overflow-hidden"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4 }}
        >
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary via-secondary to-accent"></div>
          
          <div className="text-center mb-8">
            <h3 className="text-2xl font-semibold mb-2">Welcome Back</h3>
            <p className="text-muted-foreground">Sign in to continue to GitPulse</p>
          </div>

          <div className="space-y-4">
            <a href="http://localhost:3000/api/auth/github" className="w-full flex items-center justify-center space-x-2 bg-foreground text-background hover:bg-muted-foreground py-3 px-4 rounded-xl font-medium transition-colors">
              <Github size={20} />
              <span>Continue with GitHub</span>
            </a>
            
            <div className="relative flex items-center py-2">
              <div className="flex-grow border-t border-border"></div>
              <span className="flex-shrink-0 mx-4 text-muted-foreground text-sm">or</span>
              <div className="flex-grow border-t border-border"></div>
            </div>

            <button 
              onClick={handleDemoLogin}
              disabled={isDemoLoading}
              className="w-full flex items-center justify-center space-x-2 bg-card border border-border hover:bg-muted py-3 px-4 rounded-xl font-medium transition-colors mb-4"
            >
              {isDemoLoading ? (
                <div className="w-5 h-5 border-2 border-muted-foreground border-t-foreground rounded-full animate-spin"></div>
              ) : (
                <>
                  <span>Try Demo Workspace</span>
                  <ArrowRight size={18} />
                </>
              )}
            </button>

            <div className="pt-4 border-t border-border mt-4">
              <p className="text-xs text-muted-foreground text-center mb-3">Or paste a public repository URL to analyze instantly</p>
              <form onSubmit={async (e) => {
                e.preventDefault();
                const url = e.target.repoUrl.value;
                if (!url) return;
                setIsDemoLoading(true);
                
                try {
                  // 1. Log in as demo user to get the JWT cookie
                  await fetch('http://localhost:3000/api/auth/demo', { method: 'POST', credentials: 'include' });
                  
                  // 2. Set the zustand store to trick the frontend router
                  setUser({
                    githubId: 'demo-user-123',
                    username: 'guest_user',
                    displayName: 'Guest User',
                    avatarUrl: 'https://github.com/identicons/guest.png'
                  });

                  // 3. Hit the analyze endpoint to queue it in BullMQ
                  const res = await fetch('http://localhost:3000/api/repos/analyze', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ repoUrl: url }),
                    credentials: 'include'
                  });
                  const data = await res.json();
                  
                  if (data.success) {
                    navigate(`/${encodeURIComponent(data.owner + '/' + data.repo)}/overview`);
                  } else {
                    alert('Failed to analyze repository: ' + data.error);
                    setIsDemoLoading(false);
                  }
                } catch(err) {
                  console.error(err);
                  setIsDemoLoading(false);
                }
              }} className="flex items-center space-x-2">
                <input 
                  type="text" 
                  name="repoUrl"
                  placeholder="owner/repo or https://github.com/..." 
                  className="flex-1 bg-muted border border-border rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
                />
                <button 
                  type="submit"
                  disabled={isDemoLoading}
                  className="bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
                >
                  Analyze
                </button>
              </form>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default Login;
