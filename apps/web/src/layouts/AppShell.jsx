import { useEffect, useState } from 'react';
import { Outlet, NavLink, useParams, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import {
  LogOut, LayoutDashboard, GitBranch, Database, Boxes,
  BrainCircuit, RefreshCw, PackageSearch, Github, FileText, Cpu
} from 'lucide-react';
import { twMerge } from 'tailwind-merge';
import { io } from 'socket.io-client';

const AppShell = () => {
  const { user, clearUser } = useAuthStore();
  const { repoId } = useParams();
  const location = useLocation();
  const defaultRepo = repoId || 'demo';
  const [liveEvent, setLiveEvent] = useState(null);
  const [workerOnline, setWorkerOnline] = useState(null);

  useEffect(() => {
    fetch('http://localhost:3000/api/workers/status', { credentials: 'include' })
      .then(r => r.json())
      .then(d => setWorkerOnline(Boolean(d.redisOnline && (d.activeWorkers ?? 0) >= 0)))
      .catch(() => setWorkerOnline(false));
  }, [location.pathname]);

  useEffect(() => {
    const socket = io('http://localhost:3000', {
      withCredentials: true
    });

    socket.on('connect', () => {
      socket.emit('subscribe', { repositoryId: defaultRepo });
    });

    socket.on('repo:updated', (data) => {
      setLiveEvent(data.message || 'Repository updated');
      setTimeout(() => setLiveEvent(null), 5000);
    });

    socket.on('analysis:progress', (data) => {
      setLiveEvent(`Worker ${data.progress}% — ${data.step}`);
    });

    socket.on('report:generated', (data) => {
      setLiveEvent(data.message || 'Security report generated');
      setTimeout(() => setLiveEvent(null), 5000);
    });

    return () => {
      socket.emit('unsubscribe', { repositoryId: defaultRepo });
      socket.disconnect();
    };
  }, [defaultRepo]);

  const handleLogout = async () => {
    await fetch('http://localhost:3000/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    clearUser();
  };

  const navLinkClasses = ({ isActive }) =>
    twMerge(
      'flex items-center space-x-3 px-3 py-2 rounded-lg transition-colors text-sm',
      isActive
        ? 'bg-primary/10 text-primary font-semibold border border-primary/20'
        : 'text-muted-foreground hover:bg-muted hover:text-foreground border border-transparent'
    );

  const pageTitle = location.pathname === '/'
    ? 'Repositories'
    : (location.pathname.split('/').filter(Boolean).pop() || 'Dashboard');

  return (
    <div className="min-h-screen bg-background flex">
      <aside className="w-64 border-r border-border bg-card flex flex-col shrink-0">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <NavLink to="/" className="flex items-center space-x-2.5">
            <img src="/logo.png" alt="DevOpsSec" className="w-7 h-7 rounded-md object-contain bg-background border border-border" />
            <span className="text-lg font-bold font-mono tracking-tight text-foreground">DevOpsSec</span>
          </NavLink>
        </div>

        <nav className="flex-1 p-4 space-y-1.5">
          <NavLink to={`/${encodeURIComponent(defaultRepo)}/overview`} className={navLinkClasses}>
            <LayoutDashboard size={17} />
            <span>Overview</span>
          </NavLink>
          <NavLink to={`/${encodeURIComponent(defaultRepo)}/engineering`} className={navLinkClasses}>
            <GitBranch size={17} />
            <span>Engineering</span>
          </NavLink>
          <NavLink to={`/${encodeURIComponent(defaultRepo)}/codebase`} className={navLinkClasses}>
            <Boxes size={17} />
            <span>Codebase</span>
          </NavLink>
          <NavLink to={`/${encodeURIComponent(defaultRepo)}/database`} className={navLinkClasses}>
            <Database size={17} />
            <span>Database</span>
          </NavLink>
          <NavLink to={`/${encodeURIComponent(defaultRepo)}/dependencies`} className={navLinkClasses}>
            <PackageSearch size={17} />
            <span>Dependencies</span>
          </NavLink>
          <NavLink to={repoId ? `/${encodeURIComponent(defaultRepo)}/reports` : '/reports'} className={navLinkClasses}>
            <FileText size={17} />
            <span>Reports &amp; OpenCVE</span>
          </NavLink>
          <NavLink to={`/${encodeURIComponent(defaultRepo)}/insights`} className={navLinkClasses}>
            <BrainCircuit size={17} />
            <span>AI Insights</span>
          </NavLink>
        </nav>

        <div className="p-4 border-t border-border">
          <div className="flex items-center space-x-3 mb-4">
            <img src={user?.avatarUrl || 'https://github.com/identicons/gitpulse.png'} alt="Avatar" className="w-10 h-10 rounded-full border border-border" />
            <div className="overflow-hidden">
              <p className="text-sm font-medium truncate">{user?.displayName || 'Guest Analyst'}</p>
              <p className="text-xs text-muted-foreground truncate">@{user?.username || 'guest_analyst'}</p>
            </div>
          </div>
          <NavLink to="/" className="flex items-center space-x-2 w-full px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors mb-1.5">
            <RefreshCw size={15} />
            <span>Change Repository</span>
          </NavLink>
          <button onClick={handleLogout} className="flex items-center space-x-2 w-full px-3 py-2 text-sm text-muted-foreground hover:text-risk hover:bg-risk/10 rounded-lg transition-colors">
            <LogOut size={15} />
            <span>Log out</span>
          </button>
        </div>

        <div className="px-4 py-3 border-t border-border/60 bg-muted/20 text-xs text-muted-foreground flex items-center justify-between">
          <div className="flex items-center space-x-1.5 truncate">
            <span>By</span>
            <span className="font-semibold text-foreground">Phenomenals</span>
          </div>
          <div className="p-1 rounded-md text-muted-foreground shrink-0" title="Phenomenals">
            <Github size={14} />
          </div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col h-screen overflow-hidden min-w-0">
        <header className="h-16 border-b border-border bg-background/80 backdrop-blur flex items-center px-6 shrink-0 justify-between gap-3">
          <h1 className="text-base font-semibold capitalize text-foreground truncate">
            {pageTitle}
          </h1>

          <div className="flex items-center space-x-3 shrink-0">
            {liveEvent && (
              <div className="text-xs px-3 py-1 bg-primary/10 border border-primary/30 rounded-full text-primary flex items-center animate-in fade-in duration-300">
                <RefreshCw size={12} className="mr-2 animate-spin" />
                <span className="max-w-[260px] truncate">{liveEvent}</span>
              </div>
            )}
            <div className={`text-xs px-2.5 py-1 rounded-full border flex items-center space-x-1.5 font-mono ${
              workerOnline ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-muted border-border text-muted-foreground'
            }`}>
              <Cpu size={12} />
              <span>{workerOnline ? 'BullMQ Ready' : 'Queue Standby'}</span>
            </div>
            <div className="text-xs px-3 py-1 bg-muted rounded-full text-muted-foreground border border-border flex items-center">
              <span className="w-2 h-2 rounded-full bg-healthy mr-2 animate-pulse"></span>
              Active: <strong className="ml-1 text-foreground font-mono">{defaultRepo === 'demo' ? 'local/gitpulse' : defaultRepo}</strong>
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto">
          <div className="min-h-full flex flex-col justify-between p-6 pb-8 max-w-7xl mx-auto">
            <div className="flex-1">
              <Outlet />
            </div>

            <footer className="mt-16 pt-6 border-t border-border/40 flex flex-col sm:flex-row items-center justify-between text-xs text-muted-foreground gap-3 shrink-0">
              <div className="flex items-center space-x-2">
                <span className="font-semibold text-foreground font-mono">DevOpsSec</span>
                <span>•</span>
                <span>Living Engineering &amp; CVE Intelligence</span>
              </div>
              <div className="flex items-center space-x-2">
                <span>Developed by</span>
                <span className="font-semibold text-foreground">Phenomenals</span>
                <div title="Phenomenals" className="text-muted-foreground ml-1">
                  <Github size={14} />
                </div>
              </div>
            </footer>
          </div>
        </div>
      </main>
    </div>
  );
};

export default AppShell;
