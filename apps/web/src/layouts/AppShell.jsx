import { useEffect, useState } from 'react';
import { Outlet, NavLink, useParams } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { LogOut, LayoutDashboard, GitBranch, Database, Boxes, BrainCircuit, RefreshCw, PackageSearch } from 'lucide-react';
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
        <div className="p-4 border-b border-border flex items-center space-x-2">
          <div className="w-8 h-8 rounded bg-gradient-to-br from-primary via-secondary to-accent"></div>
          <span className="text-xl font-bold font-mono">GitPulse</span>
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
      </aside>

      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="h-16 border-b border-border bg-background/80 backdrop-blur flex items-center px-6 shrink-0 justify-between">
          <h1 className="text-lg font-semibold capitalize">{window.location.pathname.split('/').pop() || 'Dashboard'}</h1>
          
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
        <div className="flex-1 overflow-auto p-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default AppShell;
