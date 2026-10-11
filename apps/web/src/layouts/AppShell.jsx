import { useEffect, useState } from 'react';
import { Outlet, NavLink, useParams } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { LogOut, LayoutDashboard, GitBranch, Database, Boxes, BrainCircuit, RefreshCw, PackageSearch, Github, Activity } from 'lucide-react';
import { twMerge } from 'tailwind-merge';
import { io } from 'socket.io-client';

const AppShell = () => {
  const { user, clearUser } = useAuthStore();
  const { repoId } = useParams();
  const defaultRepo = repoId || 'demo';
  const [liveEvent, setLiveEvent] = useState(null);

  useEffect(() => {
    const socket = io('http://localhost:3000', {
      withCredentials: true
    });

    socket.on('connect', () => {
      console.log('Connected to realtime server');
      socket.emit('subscribe', { repositoryId: defaultRepo });
    });

    socket.on('repo:updated', (data) => {
      setLiveEvent(data.message);
      setTimeout(() => setLiveEvent(null), 4000);
    });
    
    socket.on('analysis:progress', (data) => {
      setLiveEvent(`Analysis: ${data.progress}% - ${data.step}`);
    });

    return () => {
      socket.emit('unsubscribe', { repositoryId: defaultRepo });
      socket.disconnect();
    };
  }, [defaultRepo]);

  const handleLogout = async () => {
    clearUser();
  };

  const navLinkClasses = ({ isActive }) => 
    twMerge(
      'flex items-center space-x-3 px-3 py-2 rounded-lg transition-colors',
      isActive 
        ? 'bg-primary/10 text-primary font-medium' 
        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
    );

  return (
    <div className="min-h-screen bg-background flex">
      <aside className="w-64 border-r border-border bg-card flex flex-col">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <img src="/logo.png" alt="GitPulse" className="w-7 h-7 rounded-md object-contain bg-background border border-border" />
            <span className="text-lg font-bold font-mono tracking-tight text-foreground">GitPulse</span>
          </div>
        </div>
        
        <nav className="flex-1 p-4 space-y-2">
          <NavLink to={`/${encodeURIComponent(defaultRepo)}/overview`} className={navLinkClasses}>
            <LayoutDashboard size={18} />
            <span>Overview</span>
          </NavLink>
          <NavLink to={`/${encodeURIComponent(defaultRepo)}/engineering`} className={navLinkClasses}>
            <GitBranch size={18} />
            <span>Engineering</span>
          </NavLink>
          <NavLink to={`/${encodeURIComponent(defaultRepo)}/codebase`} className={navLinkClasses}>
            <Boxes size={18} />
            <span>Codebase</span>
          </NavLink>
          <NavLink to={`/${encodeURIComponent(defaultRepo)}/database`} className={navLinkClasses}>
            <Database size={18} />
            <span>Database</span>
          </NavLink>
          <NavLink to={`/${encodeURIComponent(defaultRepo)}/dependencies`} className={navLinkClasses}>
            <PackageSearch size={18} />
            <span>Dependencies</span>
          </NavLink>
          <NavLink to={`/${encodeURIComponent(defaultRepo)}/insights`} className={navLinkClasses}>
            <BrainCircuit size={18} />
            <span>AI Insights</span>
          </NavLink>
        </nav>

        <div className="p-4 border-t border-border">
          <div className="flex items-center space-x-3 mb-4">
            <img src={user?.avatarUrl || "https://github.com/identicons/gitpulse.png"} alt="Avatar" className="w-10 h-10 rounded-full border border-border" />
            <div className="overflow-hidden">
              <p className="text-sm font-medium truncate">{user?.displayName}</p>
              <p className="text-xs text-muted-foreground truncate">@{user?.username}</p>
            </div>
          </div>
          <NavLink to="/" className="flex items-center space-x-2 w-full px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors mb-2">
            <RefreshCw size={16} />
            <span>Change Repository</span>
          </NavLink>
          <button onClick={handleLogout} className="flex items-center space-x-2 w-full px-3 py-2 text-sm text-muted-foreground hover:text-risk hover:bg-risk/10 rounded-lg transition-colors">
            <LogOut size={16} />
            <span>Log out</span>
          </button>
        </div>

        <div className="px-4 py-3 border-t border-border/60 bg-muted/20 text-xs text-muted-foreground flex items-center justify-between">
          <div className="flex items-center space-x-1.5 truncate">
            <span>By</span>
            <a 
              href="https://github.com/Avi-Kedare-75" 
              target="_blank" 
              rel="noopener noreferrer"
              className="font-medium text-foreground hover:text-primary transition-colors truncate"
            >
              Avi Kedare
            </a>
          </div>
          <a 
            href="https://github.com/Avi-Kedare-75" 
            target="_blank" 
            rel="noopener noreferrer"
            title="GitHub: Avi Kedare"
            className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors shrink-0"
          >
            <Github size={14} />
          </a>
        </div>
      </aside>

      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="h-16 border-b border-border bg-background/80 backdrop-blur flex items-center px-6 shrink-0 justify-between">
          <h1 className="text-base font-semibold capitalize text-foreground">
            {window.location.pathname === '/' ? 'Repositories' : (window.location.pathname.split('/').pop() || 'Dashboard')}
          </h1>
          
          <div className="flex items-center space-x-4">
            {liveEvent && (
              <div className="text-sm px-3 py-1 bg-secondary/10 border border-secondary/20 rounded-full text-secondary flex items-center animate-in fade-in duration-300">
                <RefreshCw size={14} className="mr-2 animate-spin" />
                {liveEvent}
              </div>
            )}
            <div className="text-sm px-3 py-1 bg-muted rounded-full text-muted-foreground border border-border flex items-center">
              <span className="w-2 h-2 rounded-full bg-healthy mr-2 animate-pulse"></span>
              Live Sync: <strong className="ml-1 text-foreground">{defaultRepo}</strong>
            </div>
          </div>
        </header>

        {/* Unobstructed, natural scroll container: footer is at the very bottom of the document flow */}
        <div className="flex-1 overflow-y-auto">
          <div className="min-h-full flex flex-col justify-between p-6 pb-8 max-w-7xl mx-auto">
            <div className="flex-1">
              <Outlet />
            </div>

            {/* Bottom Footer - in normal flow, will NEVER float or overlap repository cards */}
            <footer className="mt-16 pt-6 border-t border-border/40 flex flex-col sm:flex-row items-center justify-between text-xs text-muted-foreground gap-3 shrink-0">
              <div className="flex items-center space-x-2">
                <span className="font-semibold text-foreground font-mono">GitPulse</span>
                <span>•</span>
                <span>Living Intelligence Layer</span>
              </div>
              <div className="flex items-center space-x-2">
                <span>Developed by</span>
                <a 
                  href="https://github.com/Avi-Kedare-75" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="font-medium text-foreground hover:text-primary transition-colors underline decoration-border hover:decoration-primary underline-offset-4"
                >
                  Avi Kedare
                </a>
                <a 
                  href="https://github.com/Avi-Kedare-75" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  title="GitHub: Avi Kedare"
                  className="text-muted-foreground hover:text-foreground transition-colors ml-1"
                >
                  <Github size={14} />
                </a>
              </div>
            </footer>
          </div>
        </div>
      </main>
    </div>
  );
};

export default AppShell;
