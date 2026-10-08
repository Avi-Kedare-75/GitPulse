import { Link } from 'react-router-dom';
import { AlertOctagon } from 'lucide-react';

const NotFound = () => {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6 animate-in fade-in duration-500">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="flex justify-center text-muted-foreground mb-6">
          <AlertOctagon size={80} strokeWidth={1} />
        </div>
        <h1 className="text-4xl font-bold font-mono text-foreground">404</h1>
        <h2 className="text-xl font-semibold text-foreground">Resource Not Found</h2>
        <p className="text-muted-foreground leading-relaxed">
          The intelligence matrix could not locate the requested repository or dashboard page. It might have been deleted, or you don't have access.
        </p>
        <Link 
          to="/"
          className="inline-flex items-center px-6 py-3 bg-primary text-primary-foreground font-semibold rounded-lg hover:bg-primary/90 transition-colors"
        >
          Return to Dashboard
        </Link>
      </div>
    </div>
  );
};

export default NotFound;
