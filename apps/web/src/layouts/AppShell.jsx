import { Outlet } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { LogOut, LayoutDashboard, GitBranch, Database, Boxes, BrainCircuit } from 'lucide-react';

const AppShell = () => {
  const { user, clearUser } = useAuthStore();

  const handleLogout = async () => {
    clearUser();
  };

  return (
    <div className="min-h-screen bg-background flex">
      <aside className="w-64 border-r border-border bg-card flex flex-col">
        <div className="p-4 border-b border-border flex items-center space-x-2">
          <div className="w-8 h-8 rounded bg-gradient-to-br from-primary via-secondary to-accent"></div>
          <span className="text-xl font-bold font-mono">GitPulse</span>
        </div>
        
        <nav className="flex-1 p-4 space-y-2">
          <a href="#" className="flex items-center space-x-3 px-3 py-2 bg-primary/10 text-primary rounded-lg transition-colors">
            <LayoutDashboard size={18} />
            <span>Overview</span>
          </a>
          <a href="#" className="flex items-center space-x-3 px-3 py-2 text-muted-foreground hover:bg-muted hover:text-foreground rounded-lg transition-colors">
            <GitBranch size={18} />
            <span>Engineering</span>
          </a>
          <a href="#" className="flex items-center space-x-3 px-3 py-2 text-muted-foreground hover:bg-muted hover:text-foreground rounded-lg transition-colors">
            <Boxes size={18} />
            <span>Codebase</span>
          </a>
          <a href="#" className="flex items-center space-x-3 px-3 py-2 text-muted-foreground hover:bg-muted hover:text-foreground rounded-lg transition-colors">
            <Database size={18} />
            <span>Database</span>
          </a>
          <a href="#" className="flex items-center space-x-3 px-3 py-2 text-muted-foreground hover:bg-muted hover:text-foreground rounded-lg transition-colors">
            <BrainCircuit size={18} />
            <span>AI Insights</span>
          </a>
        </nav>

        <div className="p-4 border-t border-border">
          <div className="flex items-center space-x-3 mb-4">
            <img src={user?.avatarUrl || "https://github.com/identicons/gitpulse.png"} alt="Avatar" className="w-10 h-10 rounded-full border border-border" />
            <div className="overflow-hidden">
              <p className="text-sm font-medium truncate">{user?.displayName}</p>
              <p className="text-xs text-muted-foreground truncate">@{user?.username}</p>
            </div>
          </div>
          <button onClick={handleLogout} className="flex items-center space-x-2 w-full px-3 py-2 text-sm text-muted-foreground hover:text-risk hover:bg-risk/10 rounded-lg transition-colors">
            <LogOut size={16} />
            <span>Log out</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="h-16 border-b border-border bg-background/80 backdrop-blur flex items-center px-6 shrink-0">
          <h1 className="text-lg font-semibold">Dashboard</h1>
        </header>
        <div className="flex-1 overflow-auto p-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default AppShell;
