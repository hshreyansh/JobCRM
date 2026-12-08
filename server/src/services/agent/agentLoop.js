const { chatCompletion } = require('../llm');
const { SYSTEM_PROMPT } = require('./prompts');
const { toolDefinitions, runTool } = require('./tools');

const MAX_STEPS = 5;
const FALLBACK_ANSWER =
  "I could not answer this question based on the current candidate, job, or policy records. Please ensure the relevant information or policy document is available and try again.";

const GREETING_RE =
  /^(hi+|hii+|hello+|hey+|hola|good\s+(morning|afternoon|evening)|thanks?|thank\s+you)[!.\s]*$/i;

function deduplicateSources(sources) {
  const seen = new Set();
  return sources.filter((src) => {
    const key =
      src.type === 'document'
        ? `doc:${src.name}:${src.chunk}`
        : src.type === 'file'
          ? `file:${src.name}`
          : `${src.type}:${src.id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function runAgent(question, _userRole = 'Viewer') {
  if (GREETING_RE.test(String(question || '').trim())) {
    return {
      answer:
        "Hello! I'm Looker AI. I can help you find candidates by skill, role, or notice period, answer company policy questions, or propose stage updates.",
      sources: [],
      pendingAction: null,
    };
  }

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: question },
  ];

  const collectedSources = [];
  let anyUsefulData = false;
  let pendingAction = null;

  for (let step = 0; step < MAX_STEPS; step += 1) {
    const assistantMsg = await chatCompletion({
      messages,
      tools: toolDefinitions,
    });

    messages.push(assistantMsg);

    const toolCalls = assistantMsg.tool_calls || [];
    if (toolCalls.length === 0) {
      // Rule 5: Enforce fallback in code if no tool returned usable data
      if (!anyUsefulData) {
        return {
          answer: FALLBACK_ANSWER,
          sources: [],
          pendingAction: null,
        };
      }

      return {
        answer: assistantMsg.content || FALLBACK_ANSWER,
        sources: deduplicateSources(collectedSources),
        pendingAction,
      };
    }

    for (const call of toolCalls) {
      const fnName = call.function?.name;
      let parsedArgs = {};
      try {
        parsedArgs = call.function?.arguments ? JSON.parse(call.function.arguments) : {};
      } catch {
        parsedArgs = {};
      }

      const result = await runTool(fnName, parsedArgs, _userRole);
      if (result.hasData) {
        anyUsefulData = true;
      }
      if (result.pendingAction) {
        pendingAction = result.pendingAction;
      }
      if (result.sources && result.sources.length > 0) {
        collectedSources.push(...result.sources);
      }

      messages.push({
        role: 'tool',
        tool_call_id: call.id,
        content: JSON.stringify(result.data),
      });
    }
  }

  return {
    answer: FALLBACK_ANSWER,
    sources: deduplicateSources(collectedSources),
    pendingAction,
  };
}

module.exports = { runAgent, FALLBACK_ANSWER };
