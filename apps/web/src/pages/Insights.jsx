import { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Sparkles, Zap, ShieldAlert, Activity } from 'lucide-react';
import { useParams } from 'react-router-dom';

const Insights = () => {
  const { repoId } = useParams();
  const [messages, setMessages] = useState([
    { role: 'ai', content: 'Hi! I am the GitPulse AI. I have analyzed the dependencies, database schema, and Git activity for this repository. What would you like to know?' }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const chatEndRef = useRef(null);

  const [insights, setInsights] = useState([]);
  const [loadingInsights, setLoadingInsights] = useState(true);

  useEffect(() => {
    const fetchInsights = async () => {
      try {
        if (!repoId || repoId === 'demo') {
          setInsights([
            { id: 1, title: 'Stack Detected', content: 'Microservices architecture detected with React client, Node gateway, and Redis caching.', time: 'Just now', icon: Sparkles, color: 'text-primary', bg: 'bg-primary/10' },
            { id: 2, title: 'Security Alert', content: 'Found 3 vulnerable packages in package.json (lodash, axios).', time: '1m ago', icon: ShieldAlert, color: 'text-risk', bg: 'bg-risk/10' },
            { id: 3, title: 'Refactor Opportunity', content: 'api.routes.js is a complex file. Consider breaking it down.', time: '2m ago', icon: Zap, color: 'text-warning', bg: 'bg-warning/10' }
          ]);
          setLoadingInsights(false);
          return;
        }

        const repoUrl = `http://localhost:3000/api/repos/${encodeURIComponent(repoId)}`;
        
        // Fetch data from multiple intelligence endpoints
        const [hotspotsRes, depsRes, archRes] = await Promise.all([
          fetch(`${repoUrl}/hotspots`, { credentials: 'include' }).then(r => r.json().catch(() => ({}))),
          fetch(`${repoUrl}/dependencies`, { credentials: 'include' }).then(r => r.json().catch(() => ({}))),
          fetch(`${repoUrl}/architecture`, { credentials: 'include' }).then(r => r.json().catch(() => ({})))
        ]);

        const newInsights = [];
        let idCounter = 0;

        // 1. Architecture Insight
        if (archRes.description) {
          newInsights.push({
            id: idCounter++,
            title: 'Stack Detected',
            content: archRes.description,
            time: 'Just now',
            icon: Sparkles,
            color: 'text-primary',
            bg: 'bg-primary/10'
          });
        }

        // 2. Dependency Insight
        if (depsRes.stats) {
          if (depsRes.stats.vulnerable > 0) {
            newInsights.push({
              id: idCounter++,
              title: 'Security Vulnerability',
              content: `Found ${depsRes.stats.vulnerable} vulnerable packages in your dependencies. Highly recommended to update them immediately to patch security flaws.`,
              time: 'Recently',
              icon: ShieldAlert,
              color: 'text-risk',
              bg: 'bg-risk/10'
            });
          } else {
            newInsights.push({
              id: idCounter++,
              title: 'Dependency Health',
              content: `Analyzed ${depsRes.stats.total} packages. No critical vulnerabilities found. Your dependency tree is healthy.`,
              time: 'Recently',
              icon: Zap,
              color: 'text-healthy',
              bg: 'bg-healthy/10'
            });
          }
        }

        // 3. Hotspot Insight
        if (hotspotsRes.hotspots && hotspotsRes.hotspots.length > 0) {
          const topHotspot = hotspotsRes.hotspots[0];
          newInsights.push({
            id: idCounter++,
            title: topHotspot.risk === 'high' ? 'High Risk Hotspot' : 'Active Development Zone',
            content: `The file \`${topHotspot.name}\` has high churn (${topHotspot.changes} modifications). ${topHotspot.risk === 'high' ? 'This indicates high complexity and is a strong candidate for refactoring.' : 'This seems to be the current focus of active development.'}`,
            time: 'Based on git history',
            icon: Activity,
            color: topHotspot.risk === 'high' ? 'text-warning' : 'text-secondary',
            bg: topHotspot.risk === 'high' ? 'bg-warning/10' : 'bg-secondary/10'
          });
        }

        if (newInsights.length === 0) {
           newInsights.push({ id: 0, title: 'Codebase Healthy', content: 'Analysis completed. No immediate actions required.', icon: Zap, color: 'text-healthy', bg: 'bg-healthy/10' });
        }

        setInsights(newInsights);
      } catch (err) {
        console.error('Failed to generate insights:', err);
      } finally {
        setLoadingInsights(false);
      }
    };

    fetchInsights();
  }, [repoId]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;

    const userMsg = input.trim();
    setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    setInput('');
    setIsTyping(true);

    try {
      const res = await fetch('http://localhost:3000/api/ai/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: userMsg, repoId }),
        credentials: 'include'
      });
      const data = await res.json();
      setMessages(prev => [...prev, { role: 'ai', content: data.text || data.error }]);
    } catch (err) {
      setMessages(prev => [...prev, { role: 'ai', content: 'Network error communicating with the AI brain.' }]);
    } finally {
      setIsTyping(false);
    }
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const formatMessage = (content) => {
    if (!content) return null;
    return content.split('\n').map((line, i) => {
      // Split by bold (**...**) and code (`...`)
      const parts = line.split(/(\*\*.*?\*\*|`.*?`)/g);
      return (
        <span key={i} className="block min-h-[1em]">
          {parts.map((part, j) => {
            if (part.startsWith('**') && part.endsWith('**')) {
               return <strong key={j} className="font-bold text-foreground">{part.slice(2, -2)}</strong>;
            }
            if (part.startsWith('`') && part.endsWith('`')) {
               return <code key={j} className="bg-background/80 px-1.5 py-0.5 rounded text-[13px] border border-border/50 text-secondary mx-0.5 font-mono">{part.slice(1, -1)}</code>;
            }
            return <span key={j}>{part}</span>;
          })}
        </span>
      );
    });
  };

  return (
    <div className="h-full flex flex-col lg:flex-row gap-6 animate-in fade-in duration-500">
      
      {/* Left: Feed */}
      <div className="lg:w-1/3 flex flex-col space-y-6">
        <div className="shrink-0">
          <h2 className="text-2xl font-bold flex items-center"><Sparkles size={24} className="mr-2 text-primary" /> AI Insights</h2>
          <p className="text-sm text-muted-foreground mt-1">Automated analysis of your codebase health.</p>
        </div>

        <div className="flex-1 overflow-auto space-y-4 pr-2">
          {loadingInsights ? (
            <div className="p-4 rounded-xl border border-border bg-card animate-pulse text-muted-foreground text-sm">
              Analyzing repository health...
            </div>
          ) : insights.map(insight => {
            const Icon = insight.icon;
            return (
              <div key={insight.id} className="p-4 rounded-xl border border-border bg-card">
                <div className="flex items-center space-x-3 mb-2">
                  <div className={`p-2 rounded-lg ${insight.bg} ${insight.color}`}>
                    <Icon size={16} />
                  </div>
                  <div>
                    <h4 className="font-semibold text-sm">{insight.title}</h4>
                    <span className="text-xs text-muted-foreground">{insight.time}</span>
                  </div>
                </div>
                <p className="text-sm text-foreground/80 leading-relaxed pl-11">{formatMessage(insight.content)}</p>
              </div>
            )
          })}
        </div>
      </div>

      {/* Right: Chat */}
      <div className="lg:w-2/3 bg-card border border-border rounded-xl flex flex-col shadow-lg overflow-hidden">
        <div className="h-14 border-b border-border flex items-center px-6 bg-muted/30 shrink-0">
           <h3 className="font-semibold flex items-center"><Bot size={18} className="mr-2 text-primary"/> GitPulse Assistant</h3>
        </div>
        
        <div className="flex-1 overflow-auto p-6 space-y-6">
          {messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`flex max-w-[80%] ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${msg.role === 'user' ? 'bg-primary/20 text-primary ml-3' : 'bg-secondary/20 text-secondary mr-3'}`}>
                  {msg.role === 'user' ? <User size={16}/> : <Bot size={16}/>}
                </div>
                <div className={`p-4 rounded-2xl text-sm leading-relaxed ${msg.role === 'user' ? 'bg-primary text-primary-foreground rounded-tr-sm' : 'bg-muted border border-border rounded-tl-sm text-foreground/90'}`}>
                  {msg.role === 'user' ? msg.content : formatMessage(msg.content)}
                </div>
              </div>
            </div>
          ))}
          {isTyping && (
             <div className="flex justify-start">
               <div className="flex flex-row max-w-[80%]">
                 <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 bg-secondary/20 text-secondary mr-3">
                    <Bot size={16}/>
                 </div>
                 <div className="p-4 rounded-2xl bg-muted border border-border rounded-tl-sm text-sm flex items-center space-x-2">
                   <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce"></span>
                   <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></span>
                   <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></span>
                 </div>
               </div>
             </div>
          )}
          <div ref={chatEndRef} />
        </div>

        <div className="p-4 bg-background border-t border-border shrink-0">
          <form onSubmit={handleSend} className="relative flex items-center">
            <input 
              type="text" 
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything about the codebase..." 
              className="w-full bg-muted border border-border rounded-full pl-6 pr-14 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
            />
            <button 
              type="submit"
              disabled={!input.trim() || isTyping}
              className="absolute right-2 p-2 bg-primary text-primary-foreground rounded-full disabled:opacity-50 hover:bg-primary/90 transition-colors flex items-center justify-center"
            >
              <Send size={16} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Insights;
