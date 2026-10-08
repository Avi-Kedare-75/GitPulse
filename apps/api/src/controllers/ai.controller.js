const { generateInsight } = require('@gitpulse/shared/geminiClient');
const User = require('../models/User');
const { Octokit } = require('octokit');

const askAi = async (req, res) => {
  const { prompt, repoId } = req.body;
  if (!prompt) return res.status(400).json({ error: 'Prompt is required' });

  let contextSnippet = 'No additional context available.';
  try {
    const decodedRepoFullName = decodeURIComponent(repoId);
    const fullUser = await User.findById(req.user._id);
    if (fullUser && fullUser.accessToken && decodedRepoFullName) {
      const isDemo = fullUser.accessToken === 'demo_token';
      const octokit = isDemo 
        ? new Octokit(process.env.GITHUB_PAT ? { auth: process.env.GITHUB_PAT } : undefined) 
        : new Octokit({ auth: fullUser.accessToken });
      const parts = decodedRepoFullName.split('/');
      const owner = parts.length === 2 ? parts[0] : fullUser.username;
      const repo = parts.length === 2 ? parts[1] : parts[0];

      // Try to fetch package.json for context
      let pkgContent = '{}';
      try {
        const { data: fileData } = await octokit.rest.repos.getContent({ owner, repo, path: 'package.json' });
        pkgContent = Buffer.from(fileData.content, 'base64').toString('utf-8');
      } catch(e) {
        try {
          const { data: fileData2 } = await octokit.rest.repos.getContent({ owner, repo, path: 'apps/api/package.json' });
          pkgContent = Buffer.from(fileData2.content, 'base64').toString('utf-8');
        } catch(e2) {}
      }
      
      const pkg = JSON.parse(pkgContent);
      let contextStr = `Dependencies: ${Object.keys(pkg.dependencies || {}).join(', ')}. `;
      
      // Fetch repo tree
      try {
        const { data: repoData } = await octokit.rest.repos.get({ owner, repo });
        const { data: treeData } = await octokit.rest.git.getTree({ owner, repo, tree_sha: repoData.default_branch, recursive: 'true' });
        const files = treeData.tree.map(t => t.path).filter(p => !p.includes('node_modules') && !p.includes('.git/')).slice(0, 100);
        contextStr += `\nRepository Structure (top 100 files):\n${files.join('\n')}`;
      } catch(e) {}
      
      contextSnippet = contextStr;
    }
  } catch (err) {
    console.error('Failed to build RAG context:', err.message);
  }

  const enhancedPrompt = `
  Context: You are GitPulse AI, an expert developer assistant. You are analyzing repository ${repoId || 'unknown'}.
  Repository Context: ${contextSnippet}
  
  CRITICAL INSTRUCTION: You must ONLY answer questions directly related to software engineering, this specific codebase, or the provided repository context. If the user asks a general knowledge question (e.g., "what is 2+2", "tell me a joke", "who is the president"), you MUST politely decline and state that you are strictly a codebase analysis assistant.
  
  The user is asking a question about their codebase. Provide a direct, helpful, and concise answer.
  
  Question: ${prompt}
  `;

  const responseText = await generateInsight(enhancedPrompt);
  res.json({ text: responseText });
};

module.exports = { askAi };
