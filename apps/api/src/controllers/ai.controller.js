const { generateInsight } = require('@gitpulse/shared/geminiClient');
const User = require('../models/User');
const ChatMessage = require('../models/ChatMessage');
const { Octokit } = require('octokit');
const fs = require('fs');
const path = require('path');

// In-memory cache for repository context to avoid repeating slow GitHub API calls
const contextCache = new Map();

const getContextForRepo = async (repoId, user) => {
  if (contextCache.has(repoId)) {
    return contextCache.get(repoId);
  }

  const decodedRepoFullName = decodeURIComponent(repoId || 'demo');
  let contextStr = '';

  // Local demo or GitPulse repo
  if (decodedRepoFullName === 'demo' || decodedRepoFullName.toLowerCase().includes('gitpulse')) {
    contextStr = `Repository: GitPulse (Engineering Intelligence Platform).
Stack: React 18 frontend (Vite, ReactFlow, Recharts), Express API gateway, BullMQ worker pool, MongoDB (Mongoose), Redis L2 cache.
Databases: MongoDB (4 collections: User, Repository, Analysis, MetricSnapshot) and Redis (BullMQ queue repository-sync, L2 metrics cache).`;
    contextCache.set(repoId, contextStr);
    return contextStr;
  }

  // CodePair repository
  if (decodedRepoFullName.toLowerCase().includes('codepair')) {
    contextStr = `Repository: CodePair (Real-Time Collaborative Code Editor & Video Conferencing).
Stack: React 18, Monaco Editor (@monaco-editor/react), WebRTC mesh (simple-peer), Socket.io, Express.js REST API, Docker Compose.
Databases: MongoDB (Mongoose models: User, Room, OTP collections). Live collaborative typing and cursor positions are buffered in server RAM memory dictionaries and flushed periodically to MongoDB via batch findOneAndUpdate.`;
    contextCache.set(repoId, contextStr);
    return contextStr;
  }

  try {
    const isDemo = user?.accessToken === 'demo_token';
    const octokit = isDemo 
      ? new Octokit(process.env.GITHUB_PAT ? { auth: process.env.GITHUB_PAT } : undefined) 
      : new Octokit({ auth: user?.accessToken || process.env.GITHUB_PAT });
    
    const parts = decodedRepoFullName.split('/');
    const owner = parts.length === 2 ? parts[0] : (user?.username || 'unknown');
    const repo = parts.length === 2 ? parts[1] : parts[0];

    // Try reading package.json or manifests
    let pkg = {};
    for (const p of ['package.json', 'client/package.json', 'server/package.json', 'apps/api/package.json']) {
      try {
        const { data } = await octokit.rest.repos.getContent({ owner, repo, path: p });
        const parsed = JSON.parse(Buffer.from(data.content, 'base64').toString('utf-8'));
        Object.assign(pkg, parsed.dependencies || {}, parsed.devDependencies || {});
      } catch (e) {}
    }

    contextStr = `Repository: ${decodedRepoFullName}.
Dependencies: ${Object.keys(pkg).join(', ')}.`;
    contextCache.set(repoId, contextStr);
    return contextStr;
  } catch (err) {
    return 'Repository context: General application codebase.';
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
            content: 'Hi! I am the GitPulse AI. I have analyzed the dependencies, database schema, and Git activity for this repository. What would you like to know?',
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
        content: 'Hi! I am the GitPulse AI. I have analyzed the dependencies, database schema, and Git activity for this repository. What would you like to know?',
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
    const refusalText = "I am GitPulse AI, specialized exclusively in analyzing this repository's codebase, architecture, dependencies, and code health. Please ask a software engineering or repository-related question!";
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
You are GitPulse AI, an expert engineering intelligence assistant analyzing repository ${targetRepo}.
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
