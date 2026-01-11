/**
 * Gemini Provider
 *
 * Connects to Google's Gemini API.
 * Requires GEMINI_API_KEY or GOOGLE_API_KEY environment variable or saved in secrets.
 */

const BaseProvider = require('./base-provider');
const { getApiKey } = require('../config');

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const DEFAULT_MODEL = 'gemini-2.0-flash';

// Fallback models if API is unavailable
const FALLBACK_MODELS = [
  { id: 'gemini-2.0-flash', name: 'Gemini 2.0 Flash' },
  { id: 'gemini-1.5-pro', name: 'Gemini 1.5 Pro' },
  { id: 'gemini-1.5-flash', name: 'Gemini 1.5 Flash' }
];

class GeminiProvider extends BaseProvider {
  constructor(config = {}) {
    super(config);
    this.model = config.model || DEFAULT_MODEL;
    this.apiKey = getApiKey('gemini');
  }

  /**
   * Get display name for this provider
   * @returns {string}
   */
  getName() {
    return 'Gemini';
  }

  /**
   * Call Gemini with prompts
   * @param {string} systemPrompt - System message
   * @param {string} userPrompt - User message
   * @returns {Promise<{ok: boolean, response?: string, error?: string}>}
   */
  async call(systemPrompt, userPrompt) {
    if (!this.apiKey) {
      return {
        ok: false,
        error: 'GEMINI_API_KEY not set. Run `git-gandalf config` to configure.'
      };
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    const endpoint = `${API_BASE}/models/${this.model}:generateContent?key=${this.apiKey}`;

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemPrompt }]
          },
          contents: [{
            parts: [{ text: userPrompt }]
          }],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 2048
          }
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMsg = errorData.error?.message || `HTTP ${response.status}`;

        if (response.status === 400 && errorMsg.includes('API key')) {
          return { ok: false, error: 'Invalid GEMINI_API_KEY' };
        }
        if (response.status === 403) {
          return { ok: false, error: 'Invalid or unauthorized GEMINI_API_KEY' };
        }
        if (response.status === 429) {
          return { ok: false, error: 'Rate limited. Please try again later.' };
        }

        return { ok: false, error: `Gemini API error: ${errorMsg}` };
      }

      const data = await response.json();

      // Handle safety filters
      if (data.candidates?.[0]?.finishReason === 'SAFETY') {
        return {
          ok: false,
          error: 'Gemini blocked the response due to safety filters'
        };
      }

      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        return {
          ok: false,
          error: 'Gemini returned unexpected response format'
        };
      }

      return {
        ok: true,
        response: text
      };

    } catch (err) {
      clearTimeout(timeoutId);

      if (err.name === 'AbortError') {
        return {
          ok: false,
          error: `Gemini timed out after ${this.timeout / 1000} seconds`
        };
      }

      return {
        ok: false,
        error: `Gemini error: ${err.message}`
      };
    }
  }

  /**
   * Check if Gemini is available
   * @returns {Promise<{ok: boolean, error?: string, details?: string}>}
   */
  async healthCheck() {
    if (!this.apiKey) {
      return { ok: false, error: 'GEMINI_API_KEY or GOOGLE_API_KEY not set' };
    }
    return { ok: true, details: `API key configured (${this.model})` };
  }

  /**
   * Get list of available Gemini models from the API
   * @param {string} [apiKey] - Optional API key (uses secrets if not provided)
   * @returns {Promise<{ok: boolean, models?: Array<{id: string, name: string}>, error?: string}>}
   */
  static async listModels(apiKey) {
    const key = apiKey || getApiKey('gemini');
    if (!key) {
      return { ok: true, models: FALLBACK_MODELS };
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      const response = await fetch(`${API_BASE}/models?key=${key}`, {
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        return { ok: true, models: FALLBACK_MODELS };
      }

      const data = await response.json();
      const models = (data.models || [])
        .filter(m => m.name && m.supportedGenerationMethods?.includes('generateContent'))
        .filter(m => m.name.includes('gemini'))
        .map(m => ({
          id: m.name.replace('models/', ''),
          name: m.displayName || m.name.replace('models/', '')
        }))
        .sort((a, b) => {
          // Sort: 2.0 first, then 1.5, then others
          if (a.id.includes('2.0') && !b.id.includes('2.0')) return -1;
          if (!a.id.includes('2.0') && b.id.includes('2.0')) return 1;
          return a.id.localeCompare(b.id);
        });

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

module.exports = GeminiProvider;
