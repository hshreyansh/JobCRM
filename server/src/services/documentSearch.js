const Document = require('../models/Document');

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'and', 'or',
  'what', 'which', 'who', 'whom', 'how', 'when', 'where', 'why', 'do', 'does',
  'did', 'can', 'could', 'should', 'would', 'will', 'about', 'into', 'our',
]);

/**
 * Split document text into clean, indexed chunks by paragraph / size limit.
 */
function chunkText(text, maxChars = 450) {
  const paragraphs = String(text || '')
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks = [];
  let current = '';

  for (const para of paragraphs) {
    if (current && current.length + para.length + 2 > maxChars) {
      chunks.push({ index: chunks.length, text: current });
      current = para;
    } else {
      current = current ? `${current}\n\n${para}` : para;
    }
  }

  if (current) {
    chunks.push({ index: chunks.length, text: current });
  }

  return chunks;
}

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));
}

/**
 * Score chunks across all stored documents using plain keyword overlap.
 */
async function searchDocuments(query, topK = 3) {
  const queryTerms = [...new Set(tokenize(query))];
  if (queryTerms.length === 0) {
    return [];
  }

  const docs = await Document.find({});
  const scored = [];

  for (const doc of docs) {
    for (const chunk of doc.chunks) {
      const chunkTextLower = chunk.text.toLowerCase();
      const chunkTokens = tokenize(chunk.text);
      let score = 0;

      for (const term of queryTerms) {
        const matches = chunkTokens.filter((t) => t === term).length;
        if (matches > 0) {
          score += 2 + Math.min(matches, 3);
        } else if (chunkTextLower.includes(term)) {
          score += 1;
        }
      }

      if (score > 0) {
        scored.push({
          documentName: doc.name,
          chunkIndex: chunk.index,
          text: chunk.text,
          score,
        });
      }
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}

module.exports = { chunkText, searchDocuments };
