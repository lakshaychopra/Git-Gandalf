/**
 * LM Studio Provider
 *
 * Connects to LM Studio's OpenAI-compatible local API.
 * Handles timeouts and connection errors gracefully.
 */

const BaseProvider = require('./base-provider');

const DEFAULT_ENDPOINT = 'http://localhost:1234/v1/chat/completions';
const DEFAULT_TIMEOUT = 60000; // 60 seconds

class LMStudioProvider extends BaseProvider {
  constructor(config = {}) {
    super(config);
    this.endpoint = config.endpoint || DEFAULT_ENDPOINT;
    this.model = config.model || 'local-model';
  }

  /**
   * Get display name for this provider
   * @returns {string}
   */
  getName() {
    return 'LM Studio';
  }

  /**
   * Call LM Studio with prompts
   * @param {string} systemPrompt - System message
   * @param {string} userPrompt - User message
   * @returns {Promise<{ok: boolean, response?: string, error?: string}>}
   */
  async call(systemPrompt, userPrompt) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const response = await fetch(this.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: this.model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ],
          temperature: 0.1,
          max_tokens: 2048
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
          error: `LLM timed out after ${this.timeout / 1000} seconds`
        };
      }

      // Connection refused or other network errors
      if (err.cause?.code === 'ECONNREFUSED' || err.message?.includes('ECONNREFUSED')) {
        return {
          ok: false,
          error: 'LM Studio not running. Start LM Studio and load a model.'
        };
      }

      return {
        ok: false,
        error: `LLM error: ${err.message}`
      };
    }
  }

  /**
   * Check if LM Studio is running and responsive
   * @returns {Promise<{ok: boolean, error?: string, details?: string}>}
   */
  async healthCheck() {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      // Check the models endpoint
      const modelsEndpoint = this.endpoint.replace('/chat/completions', '/models');
      const response = await fetch(modelsEndpoint, {
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        return { ok: true, details: 'LM Studio is running' };
      }
      return { ok: false, error: `HTTP ${response.status}` };
    } catch (err) {
      if (err.cause?.code === 'ECONNREFUSED' || err.message?.includes('ECONNREFUSED')) {
        return { ok: false, error: `LM Studio not running at ${this.endpoint}` };
      }
      if (err.name === 'AbortError') {
        return { ok: false, error: 'LM Studio health check timed out' };
      }
      return { ok: false, error: err.message };
    }
  }
}

module.exports = LMStudioProvider;
