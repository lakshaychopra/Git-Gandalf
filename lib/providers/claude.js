/**
 * Claude Provider
 *
 * Connects to Anthropic's Claude API.
 * Requires ANTHROPIC_API_KEY environment variable or saved in secrets.
 */

const BaseProvider = require('./base-provider');
const { getApiKey } = require('../config');

const API_ENDPOINT = 'https://api.anthropic.com/v1/messages';
const MODELS_ENDPOINT = 'https://api.anthropic.com/v1/models';
const DEFAULT_MODEL = 'claude-sonnet-4-20250514';

// Fallback models if API is unavailable
const FALLBACK_MODELS = [
  { id: 'claude-sonnet-4-20250514', name: 'Claude Sonnet 4' },
  { id: 'claude-opus-4-20250514', name: 'Claude Opus 4' }
];

class ClaudeProvider extends BaseProvider {
  constructor(config = {}) {
    super(config);
    this.model = config.model || DEFAULT_MODEL;
    this.apiKey = getApiKey('claude');
  }

  /**
   * Get display name for this provider
   * @returns {string}
   */
  getName() {
    return 'Claude';
  }

  /**
   * Call Claude with prompts
   * @param {string} systemPrompt - System message
   * @param {string} userPrompt - User message
   * @returns {Promise<{ok: boolean, response?: string, error?: string}>}
   */
  async call(systemPrompt, userPrompt) {
    if (!this.apiKey) {
      return {
        ok: false,
        error: 'ANTHROPIC_API_KEY not set. Run `git-gandalf config` to configure.'
      };
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const response = await fetch(API_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model: this.model,
          max_tokens: 2048,
          system: systemPrompt,
          messages: [
            { role: 'user', content: userPrompt }
          ]
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMsg = errorData.error?.message || `HTTP ${response.status}`;

        if (response.status === 401) {
          return { ok: false, error: 'Invalid ANTHROPIC_API_KEY' };
        }
        if (response.status === 429) {
          return { ok: false, error: 'Rate limited. Please try again later.' };
        }

        return { ok: false, error: `Claude API error: ${errorMsg}` };
      }

      const data = await response.json();

      if (!data.content?.[0]?.text) {
        return {
          ok: false,
          error: 'Claude returned unexpected response format'
        };
      }

      return {
        ok: true,
        response: data.content[0].text
      };

    } catch (err) {
      clearTimeout(timeoutId);

      if (err.name === 'AbortError') {
        return {
          ok: false,
          error: `Claude timed out after ${this.timeout / 1000} seconds`
        };
      }

      return {
        ok: false,
        error: `Claude error: ${err.message}`
      };
    }
  }

  /**
   * Check if Claude is available
   * @returns {Promise<{ok: boolean, error?: string, details?: string}>}
   */
  async healthCheck() {
    if (!this.apiKey) {
      return { ok: false, error: 'ANTHROPIC_API_KEY not set' };
    }
    // Verify the key format (starts with sk-ant-)
    if (!this.apiKey.startsWith('sk-ant-')) {
      return { ok: false, error: 'ANTHROPIC_API_KEY format looks invalid' };
    }
    return { ok: true, details: `API key configured (${this.model})` };
  }

  /**
   * Get list of available Claude models from the API
   * @param {string} [apiKey] - Optional API key (uses secrets if not provided)
   * @returns {Promise<{ok: boolean, models?: Array<{id: string, name: string}>, error?: string}>}
   */
  static async listModels(apiKey) {
    const key = apiKey || getApiKey('claude');
    if (!key) {
      return { ok: true, models: FALLBACK_MODELS };
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      const response = await fetch(MODELS_ENDPOINT, {
        headers: {
          'x-api-key': key,
          'anthropic-version': '2023-06-01'
        },
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        return { ok: true, models: FALLBACK_MODELS };
      }

      const data = await response.json();
      const models = (data.data || [])
        .filter(m => m.id && m.id.startsWith('claude'))
        .map(m => ({
          id: m.id,
          name: m.display_name || m.id
        }));

      if (models.length === 0) {
        return { ok: true, models: FALLBACK_MODELS };
      }

      return { ok: true, models };
    } catch {
      return { ok: true, models: FALLBACK_MODELS };
    }
  }

  /**
   * Get fallback models list
   * @returns {Array<{id: string, name: string}>}
   */
  static getAvailableModels() {
    return FALLBACK_MODELS;
  }
}

module.exports = ClaudeProvider;
