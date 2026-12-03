const { generateInsight } = require('@gitpulse/shared/geminiClient');
const { collectRepoDependencies } = require('@gitpulse/shared/repoDependencies');
const { withOctokit, parseRepoIdentifier } = require('@gitpulse/shared/githubClient');
const { isLocalRepoId, getLocalGitTelemetry, scanLocalWorkspaceFiles } = require('@gitpulse/shared/localGitAnalyzer');
const User = require('../models/User');
const ChatMessage = require('../models/ChatMessage');
const RepoAnalysis = require('../models/RepoAnalysis');
const VulnerabilityReport = require('../models/VulnerabilityReport');

// In-memory cache (short TTL) for repository context
const contextCache = new Map();

const getContextForRepo = async (repoId, user) => {
  const decodedRepoFullName = decodeURIComponent(repoId || 'demo');
  const cached = contextCache.get(decodedRepoFullName);
  if (cached && Date.now() - cached.ts < 120000) {
    return cached.val;
  }

  try {
    const [{ repoName, deps }, latestAnalysis, latestReport] = await Promise.all([
      collectRepoDependencies({
        repoId: decodedRepoFullName,
        accessToken: user?.accessToken,
        fallbackOwner: user?.username || 'local'
      }).catch(() => ({ repoName: decodedRepoFullName, deps: [] })),
      RepoAnalysis.findOne({ repoId: decodedRepoFullName }).sort({ syncedAt: -1 }).lean().catch(() => null),
      VulnerabilityReport.findOne({ repoId: decodedRepoFullName }).sort({ createdAt: -1 }).lean().catch(() => null)
    ]);

    const parts = [`Repository: ${repoName}`];

    if (isLocalRepoId(decodedRepoFullName)) {
      const [gitTelemetry, workspace] = await Promise.all([
        getLocalGitTelemetry().catch(() => ({ commits: [], hotspots: [] })),
        Promise.resolve(scanLocalWorkspaceFiles())
      ]);
      parts.push(`Source Files: ${workspace.codeFiles.length} files, Languages: ${workspace.languages.map(l => `${l.name} (${l.percentage}%)`).join(', ')}`);
      if (gitTelemetry.hotspots.length) {
        parts.push(`Top Hotspots: ${gitTelemetry.hotspots.slice(0, 5).map(h => `${h.path} (${h.changes} changes, risk: ${h.risk})`).join('; ')}`);
      }
    } else {
      const { owner, repo } = parseRepoIdentifier(decodedRepoFullName, user?.username || 'github');
      await withOctokit(user?.accessToken, async (octokit) => {
        const { data: repoData } = await octokit.rest.repos.get({ owner, repo });
        parts.push(`Description: ${repoData.description || 'N/A'} | Language: ${repoData.language || 'N/A'} | Stars: ${repoData.stargazers_count} | Open Issues: ${repoData.open_issues_count}`);
      }).catch(() => {});
    }

    if (deps.length) {
      parts.push(`Dependencies (${deps.length} total): ${deps.slice(0, 35).map(d => `${d.name}@${d.version}`).join(', ')}`);
    }
    if (latestAnalysis) {
      parts.push(`Worker Health Score: ${latestAnalysis.health?.overall ?? 'N/A'}/100 | Maintainability: ${latestAnalysis.health?.maintainabilityIndex ?? 'N/A'} | Database Stack: ${(latestAnalysis.database?.stack || []).join(', ') || 'None'}`);
    }
    if (latestReport) {
      parts.push(`Latest Security Report (${latestReport.generatedAt?.toISOString?.() || ''}): ${latestReport.totals?.vulnerablePackages || 0} vulnerable packages (${latestReport.totals?.vulnerabilities || 0} advisories). Vulnerable: ${(latestReport.vulnerablePackages || []).slice(0, 10).map(p => `${p.name}@${p.version} [${p.worstSeverity}]`).join(', ')}`);
    }

    const contextStr = parts.join('\n');
    contextCache.set(decodedRepoFullName, { ts: Date.now(), val: contextStr });
    return contextStr;
  } catch (err) {
    return `Repository context: ${decodedRepoFullName}`;
  }
};

const getChatHistory = async (req, res) => {
  const { repoId } = req.params;
  const targetRepo = decodeURIComponent(repoId || 'demo');

  try {
    const messages = await ChatMessage.find({ repoId: targetRepo })
      .sort({ createdAt: 1 })
      .limit(100);

    if (messages.length === 0) {
      // Default initial welcome greeting
      return res.json({
        messages: [
          {
            role: 'ai',
            content: 'Hi! I am the DevOpsSec AI. I have analyzed the dependencies, database schema, and Git activity for this repository. What would you like to know?',
            createdAt: new Date()
          }
        ]
      });
    }

    res.json({ messages });
  } catch (error) {
    console.error('Error fetching chat history from MongoDB:', error);
    res.status(500).json({ error: 'Failed to fetch chat history' });
  }
};

const clearChatHistory = async (req, res) => {
  const { repoId } = req.params;
  const targetRepo = decodeURIComponent(repoId || 'demo');

  try {
    await ChatMessage.deleteMany({ repoId: targetRepo });
    res.json({
      success: true,
      message: 'Chat history cleared successfully',
      initialMessage: {
        role: 'ai',
        content: 'Hi! I am the DevOpsSec AI. I have analyzed the dependencies, database schema, and Git activity for this repository. What would you like to know?',
        createdAt: new Date()
      }
    });
  } catch (error) {
    console.error('Error clearing chat history:', error);
    res.status(500).json({ error: 'Failed to clear chat history' });
  }
};

const isPureOffTopic = (text) => {
  const trimmed = text.trim();
  // Pure math/arithmetic patterns (e.g., "2+2", "what is 5*10", "4 / 2")
  if (/^(\d+\s*[\+\-\*\/\^]\s*\d+(\s*[\+\-\*\/\^]\s*\d+)*\??)$/i.test(trimmed)) return true;
  if (/^(what\s+is\s+)?\d+\s*[\+\-\*\/]\s*\d+\??$/i.test(trimmed)) return true;
  // Generic non-technical chit-chat/spam
  if (/^(tell me a joke|write a poem|who is the president|sing a song|how is the weather|what is the weather)/i.test(trimmed)) return true;
  return false;
};

const askAi = async (req, res) => {
  const { prompt, repoId } = req.body;
  if (!prompt) return res.status(400).json({ error: 'Prompt is required' });

  const targetRepo = decodeURIComponent(repoId || 'demo');

  // 1. Save user message to MongoDB database immediately
  try {
    await ChatMessage.create({
      repoId: targetRepo,
      userId: req.user?._id,
      role: 'user',
      content: prompt.trim()
    });
  } catch (dbErr) {
    console.warn('Failed to save user chat to MongoDB:', dbErr.message);
  }

  // 2. Pre-guardrail: Fast refusal for pure off-topic / arithmetic queries (0ms cost, saves LLM compute)
  if (isPureOffTopic(prompt)) {
    const refusalText = "I am DevOpsSec AI, specialized exclusively in analyzing this repository's codebase, architecture, dependencies, and code health. Please ask a software engineering or repository-related question!";
    try {
      await ChatMessage.create({
        repoId: targetRepo,
        userId: req.user?._id,
        role: 'ai',
        content: refusalText
      });
    } catch (e) {}
    return res.json({ text: refusalText });
  }

  // 3. Fast RAG Context Retrieval (Cached)
  const fullUser = req.user ? await User.findById(req.user._id).catch(() => null) : null;
  const contextSnippet = await getContextForRepo(repoId, fullUser || req.user);

  const enhancedPrompt = `
You are DevOpsSec AI, an expert engineering intelligence assistant analyzing repository ${targetRepo}.
Repository Context:
${contextSnippet}

STRICT SCOPE POLICY:
- You must ONLY answer questions directly related to software engineering, architecture, database schemas, code, or this repository.
- REFUSE all off-topic arithmetic, math (such as "2+2"), trivia, creative writing, or non-engineering inquiries.
- If the user combines an on-topic question with off-topic elements (e.g. "what is codepair and 2+2"), ONLY answer the codebase part and state: "Note: General arithmetic and off-topic queries are outside my engineering scope."
- Never solve math homework, tell jokes, or discuss topics unrelated to this codebase.

User Question: ${prompt}
`;

  // 4. Generate response with fast fallback to local Llama 3 (Ollama) or context engine
  const responseText = await generateInsight(enhancedPrompt, prompt, contextSnippet);

  // 5. Save AI response to MongoDB database
  try {
    await ChatMessage.create({
      repoId: targetRepo,
      userId: req.user?._id,
      role: 'ai',
      content: responseText
    });
  } catch (dbErr) {
    console.warn('Failed to save AI chat response to MongoDB:', dbErr.message);
  }

  res.json({ text: responseText });
};

module.exports = { askAi, getChatHistory, clearChatHistory };
