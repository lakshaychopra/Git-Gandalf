/**
 * LLM Runner Module
 *
 * Thin HTTP wrapper around LM Studio's OpenAI-compatible API.
 * Handles timeouts and connection errors gracefully.
 * No retries, no fallbacks - treat LLM as unreliable external binary.
 */

const LLM_ENDPOINT = 'http://localhost:1234/v1/chat/completions';
const LLM_TIMEOUT_MS = 60000; // 60 seconds (increased for larger context)

/**
 * Call local LLM with a prompt
 * @param {string} systemPrompt - System message for the LLM
 * @param {string} userPrompt - User message (the actual content to review)
 * @returns {Promise<{ok: boolean, response?: string, error?: string}>}
 */
async function callLLM(systemPrompt, userPrompt) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);

  try {
    const response = await fetch(LLM_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'local-model', // LM Studio ignores this, uses loaded model
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.1, // Low temperature for consistent judgments
        max_tokens: 2048  // Increased for larger context responses
      }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      return {
        ok: false,
        error: `LLM returned status ${response.status}: ${response.statusText}`
      };
    }

    const data = await response.json();

    if (!data.choices || !data.choices[0] || !data.choices[0].message) {
      return {
        ok: false,
        error: 'LLM returned unexpected response format'
      };
    }

    return {
      ok: true,
      response: data.choices[0].message.content
    };

  } catch (err) {
    clearTimeout(timeoutId);

    if (err.name === 'AbortError') {
      return {
        ok: false,
        error: `LLM timed out after ${LLM_TIMEOUT_MS / 1000} seconds`
      };
    }

    // Connection refused or other network errors
    if (err.cause?.code === 'ECONNREFUSED' || err.message?.includes('ECONNREFUSED')) {
      return {
        ok: false,
        error: 'LLM not running. Start LM Studio and load a model.'
      };
    }

    return {
      ok: false,
      error: `LLM error: ${err.message}`
    };
  }
}

module.exports = { callLLM, LLM_ENDPOINT, LLM_TIMEOUT_MS };
