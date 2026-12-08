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
  if (!/^https?:\/\//i.test(baseUrl)) {
    const err = new Error(`Invalid LLM_BASE_URL "${LLM_BASE_URL}". Must start with https://`);
    err.status = 500;
    throw err;
  }

  const body = {
    model: LLM_MODEL,
    messages,
    temperature: 0,
  };

  if (tools.length > 0) {
    body.tools = tools;
    body.tool_choice = toolChoice;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  let response;
  try {
    response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${LLM_API_KEY}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      const timeoutErr = new Error('LLM request timed out after 25s. Please try again.');
      timeoutErr.status = 504;
      throw timeoutErr;
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }

  const rawText = await response.text();
  let data = {};
  try {
    data = rawText ? JSON.parse(rawText) : {};
  } catch {
    data = {};
  }

  if (!response.ok) {
    const detail =
      data.error?.message ||
      (Array.isArray(data) && data[0]?.error?.message) ||
      rawText.slice(0, 160) ||
      `status ${response.status}`;
    const err = new Error(`LLM request failed (${response.status}): ${detail}`);
    err.status = 502;
    throw err;
  }

  const message = data.choices?.[0]?.message;
  if (!message) {
    const err = new Error('LLM returned an empty or unexpected response format');
    err.status = 502;
    throw err;
  }

  return message;
}

module.exports = { chatCompletion };
