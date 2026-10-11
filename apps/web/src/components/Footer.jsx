import { Github, ExternalLink } from 'lucide-react';

const Footer = ({ className = '' }) => {
  return (
    <footer className={`w-full border-t border-border/80 bg-card/60 backdrop-blur-md relative z-20 ${className}`}>
      <div className="max-w-7xl mx-auto px-6 py-4 flex flex-col md:flex-row items-center justify-between gap-4 text-xs">
        {/* Left: Branding & Status */}
        <div className="flex items-center space-x-3 text-muted-foreground">
          <div className="flex items-center space-x-2">
            <img src="/logo.png" alt="GitPulse" className="w-5 h-5 rounded object-contain bg-background border border-border" />
            <span className="font-semibold text-foreground font-mono tracking-tight">GitPulse</span>
          </div>
          <span className="text-border">|</span>
          <div className="flex items-center space-x-1.5 text-muted-foreground">
            <span className="w-2 h-2 rounded-full bg-healthy animate-pulse"></span>
            <span>All Systems Operational</span>
          </div>
        </div>

        {/* Center: Author Attribution */}
        <div className="flex items-center space-x-1.5 text-muted-foreground">
          <span>Developed by</span>
          <a
            href="https://github.com/Avi-Kedare-75"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-foreground hover:text-primary transition-colors underline decoration-border hover:decoration-primary underline-offset-4"
          >
            Avi Kedare
          </a>
        </div>

        {/* Right: GitHub profile button */}
        <div className="flex items-center space-x-3">
          <a
            href="https://github.com/Avi-Kedare-75"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-md border border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground font-medium transition-colors"
          >
            <Github size={13} className="text-foreground" />
            <span>@Avi-Kedare-75</span>
            <ExternalLink size={10} className="opacity-50" />
          </a>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
