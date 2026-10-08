const { GoogleGenAI } = require('@google/genai');

async function fallbackToOllama(prompt) {
  try {
    console.log('Falling back to local Ollama model...');
    const res = await fetch('http://localhost:11434/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.OLLAMA_MODEL || 'llama3',
        prompt,
        stream: false
      })
    });
    if (res.ok) {
      const data = await res.json();
      return data.response;
    }
  } catch (e) {
    console.error('Ollama fallback failed:', e.message);
  }
  return null;
}

let aiClient = null;

const initGemini = (apiKey) => {
  if (apiKey) {
    aiClient = new GoogleGenAI({ apiKey });
  }
};

const generateInsight = async (prompt) => {
  if (!aiClient) {
    return `[Mock AI Response] Based on the context provided, ${prompt.substring(0, 50)}...`;
  }
  let attempt = 0;
  while (attempt < 5) {
    try {
      const response = await aiClient.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: prompt,
      });
      return response.text;
    } catch (error) {
      if (error?.status === 503 || error?.message?.includes('503')) {
        attempt++;
        if (attempt < 5) {
          console.log(`Gemini 503 High Demand. Retrying attempt ${attempt}...`);
          await new Promise(res => setTimeout(res, 2000 * Math.pow(2, attempt - 1))); // 2s, 4s, 8s, 16s
          continue;
        }
      } else if (error?.status === 429 || error?.message?.includes('429')) {
        console.error('Gemini API Quota Exceeded:', error);
        const ollamaResponse = await fallbackToOllama(prompt);
        return ollamaResponse || 'Error: You have exceeded your Gemini API quota for this model and Ollama fallback failed.';
      }
      console.error('Gemini API Error:', error);
      const ollamaResponse = await fallbackToOllama(prompt);
      return ollamaResponse || 'Error generating AI insight. The AI server is currently overloaded. Please try again later.';
    }
  }
};

module.exports = { initGemini, generateInsight };
