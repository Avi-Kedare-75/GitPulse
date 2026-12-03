const { GoogleGenAI } = require('@google/genai');

async function isOllamaAlive() {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 800);
    const res = await fetch('http://127.0.0.1:11434/api/tags', { signal: controller.signal });
    clearTimeout(timeoutId);
    return res.ok;
  } catch (e) {
    return false;
  }
}

async function fallbackToOllama(prompt) {
  try {
    const alive = await isOllamaAlive();
    if (!alive) return null;

    const targetModel = process.env.OLLAMA_MODEL || 'llama3.2:1b';
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 35000); // 35s safe window for RTX GPU / local generation
    
    console.log(`[AI] Generating response with local Ollama (${targetModel})...`);
    const res = await fetch('http://127.0.0.1:11434/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: targetModel,
        prompt,
        stream: false,
        options: {
          num_predict: 250,
          temperature: 0.7
        }
      }),
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      if (data.response && data.response.trim()) {
        console.log(`[AI] Successfully received response from local Ollama (${targetModel})!`);
        return data.response.trim();
      }
    }
  } catch (e) {
    console.warn('[AI] Ollama generation error:', e.message);
  }
  return null;
}

let aiClient = null;

const initGemini = (apiKey) => {
  if (apiKey) {
    aiClient = new GoogleGenAI({ apiKey });
  }
};

// Contextual synthesis fallback strictly grounded in real repository telemetry when cloud/local LLMs are offline
const extractContextualAnswer = (userQuestion, repoContext = '') => {
  if (repoContext && repoContext.trim()) {
    return `### Repository Telemetry Summary\n\n${repoContext}\n\n_(Generated from live repository telemetry while LLM providers are unavailable.)_`;
  }
  return `No repository telemetry context is available yet for "${userQuestion}". Run a sync or vulnerability report first to populate live repository data.`;
};

let geminiCooldownUntil = 0;

const callGeminiWithTimeout = async (prompt, timeoutMs = 3500) => {
  return Promise.race([
    aiClient.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
    }),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Gemini Cloud request timed out (>3.5s)')), timeoutMs)
    )
  ]);
};

const generateInsight = async (prompt, userQuestion = '', repoContext = '') => {
  const preferLocal = process.env.PREFER_LOCAL_AI === 'true';
  const now = Date.now();
  const isGeminiCoolingDown = now < geminiCooldownUntil;

  // 1. If Local AI preferred or Gemini cooling down, try local Ollama first!
  if (preferLocal || isGeminiCoolingDown) {
    if (isGeminiCoolingDown) {
      const remainingSec = Math.round((geminiCooldownUntil - now) / 1000);
      console.log(`[AI] Gemini Cloud in cool-down (${remainingSec}s remaining). Routing directly to local Ollama...`);
    }
    const ollamaResponse = await fallbackToOllama(prompt);
    if (ollamaResponse) return ollamaResponse;
  }

  // 2. Try Gemini Cloud (with strict 3.5s timeout and circuit breaker)
  if (aiClient && !isGeminiCoolingDown) {
    try {
      const response = await callGeminiWithTimeout(prompt, 3500);
      if (response && response.text) {
        return response.text;
      }
    } catch (error) {
      console.warn('[AI] Gemini cloud unavailable or quota exceeded:', error.message?.slice(0, 100));
      // Trip the circuit breaker for 3 minutes so subsequent queries don't hang in Google SDK retries
      geminiCooldownUntil = Date.now() + 3 * 60 * 1000;
      console.log('[AI] Tripped Gemini circuit breaker for 3 minutes. Routing subsequent queries directly to local Ollama (RTX 3050).');
    }
  }

  // 3. Try Local Llama via Ollama (http://127.0.0.1:11434)
  const ollamaResponse = await fallbackToOllama(prompt);
  if (ollamaResponse) {
    return ollamaResponse;
  }

  // 4. Contextual Synthesis Fallback
  return extractContextualAnswer(userQuestion || prompt, repoContext);
};

module.exports = { initGemini, generateInsight };
