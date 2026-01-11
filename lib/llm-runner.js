/**
 * LLM Runner Module
 *
 * @deprecated This module is deprecated. Use lib/providers/lmstudio.js instead.
 *
 * This file is kept for backward compatibility with any code that may
 * still import from it. All functionality has been moved to the
 * provider abstraction layer.
 */

const LMStudioProvider = require('./providers/lmstudio');

// Legacy constants (kept for backward compatibility)
const LLM_ENDPOINT = 'http://localhost:1234/v1/chat/completions';
const LLM_TIMEOUT_MS = 60000;

// Create a default provider instance
const defaultProvider = new LMStudioProvider({
  endpoint: LLM_ENDPOINT,
  timeout: LLM_TIMEOUT_MS
});

/**
 * @deprecated Use createProvider('lmstudio', config).call() instead
 *
 * Call local LLM with a prompt
 * @param {string} systemPrompt - System message for the LLM
 * @param {string} userPrompt - User message (the actual content to review)
 * @returns {Promise<{ok: boolean, response?: string, error?: string}>}
 */
async function callLLM(systemPrompt, userPrompt) {
  return defaultProvider.call(systemPrompt, userPrompt);
}

module.exports = { callLLM, LLM_ENDPOINT, LLM_TIMEOUT_MS };
