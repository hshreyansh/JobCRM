const { LLM_API_KEY, LLM_BASE_URL, LLM_MODEL } = require('../config/env');

/**
 * Thin OpenAI-compatible chat completion wrapper using built-in fetch.
 * Works with Groq, OpenAI, or any OpenAI-compatible endpoint supporting tool calling.
 */
async function chatCompletion({ messages, tools = [], toolChoice = 'auto' }) {
  if (!LLM_API_KEY || LLM_API_KEY === 'your_api_key_here') {
    const err = new Error('LLM_API_KEY is not configured in .env');
    err.status = 500;
    throw err;
  }

  const baseUrl = LLM_BASE_URL.replace(/\/+$/, '');
  const body = {
    model: LLM_MODEL,
    messages,
    temperature: 0,
  };

  if (tools.length > 0) {
    body.tools = tools;
    body.tool_choice = toolChoice;
  }

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${LLM_API_KEY}`,
    },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const msg = data.error?.message || `LLM request failed with status ${response.status}`;
    const err = new Error(msg);
    err.status = 502;
    throw err;
  }

  return data.choices[0].message;
}

module.exports = { chatCompletion };
