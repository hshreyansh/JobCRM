const { chatCompletion } = require('../llm');
const { SYSTEM_PROMPT } = require('./prompts');
const { toolDefinitions, runTool } = require('./tools');

const MAX_STEPS = 5;

async function runAgent(question, _userRole = 'Viewer') {
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: question },
  ];

  const collectedSources = [];

  for (let step = 0; step < MAX_STEPS; step += 1) {
    const assistantMsg = await chatCompletion({
      messages,
      tools: toolDefinitions,
    });

    messages.push(assistantMsg);

    const toolCalls = assistantMsg.tool_calls || [];
    if (toolCalls.length === 0) {
      return {
        answer: assistantMsg.content || '',
        sources: collectedSources,
        pendingAction: null,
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

      const result = await runTool(fnName, parsedArgs);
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
    answer: 'I could not complete the request within the step limit.',
    sources: collectedSources,
    pendingAction: null,
  };
}

module.exports = { runAgent };
