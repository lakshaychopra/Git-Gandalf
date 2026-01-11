/**
 * OpenAI Provider
 *
 * Connects to OpenAI API.
 * Supports both standard models (GPT-4o) and reasoning models (o1, o3-mini).
 * Reasoning models don't support system messages - handled automatically.
 */

const BaseProvider = require('./base-provider');
const { getApiKey } = require('../config');

const API_ENDPOINT = 'https://api.openai.com/v1/chat/completions';
const MODELS_ENDPOINT = 'https://api.openai.com/v1/models';
const DEFAULT_MODEL = 'gpt-4o';

// Fallback models if API is unavailable
const FALLBACK_MODELS = [
  { id: 'gpt-4o', name: 'GPT-4o' },
  { id: 'gpt-4o-mini', name: 'GPT-4o Mini' },
  { id: 'o1', name: 'o1 (Reasoning)' },
  { id: 'o3-mini', name: 'o3 Mini' }
];

// Models that don't support system messages (reasoning models)
const NO_SYSTEM_MODELS = ['o1', 'o1-mini', 'o3-mini'];

// Model patterns for filtering relevant models from API
const RELEVANT_MODEL_PATTERNS = ['gpt-4', 'gpt-3.5', 'o1', 'o3'];

class OpenAIProvider extends BaseProvider {
  constructor(config = {}) {
    super(config);
    this.model = config.model || DEFAULT_MODEL;
    this.apiKey = getApiKey('openai');
    this.endpoint = config.endpoint || API_ENDPOINT;
  }

  /**
   * Get display name for this provider
   * @returns {string}
   */
  getName() {
    return 'OpenAI';
  }

  /**
   * Call OpenAI with prompts
   * @param {string} systemPrompt - System message
   * @param {string} userPrompt - User message
   * @returns {Promise<{ok: boolean, response?: string, error?: string}>}
   */
  async call(systemPrompt, userPrompt) {
    if (!this.apiKey) {
      return {
        ok: false,
        error: 'OPENAI_API_KEY not set. Run `git-gandalf config` to configure.'
      };
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      // Handle reasoning models that don't support system messages
      let messages;
      if (NO_SYSTEM_MODELS.includes(this.model)) {
        messages = [
          { role: 'user', content: `${systemPrompt}\n\n${userPrompt}` }
        ];
      } else {
        messages = [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ];
      }

      const body = {
        model: this.model,
        messages,
        max_tokens: 2048
      };

      // Reasoning models don't support temperature
      if (!NO_SYSTEM_MODELS.includes(this.model)) {
        body.temperature = 0.1;
      }

      const response = await fetch(this.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`
        },
        body: JSON.stringify(body),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMsg = errorData.error?.message || `HTTP ${response.status}`;

        if (response.status === 401) {
          return { ok: false, error: 'Invalid OPENAI_API_KEY' };
        }
        if (response.status === 429) {
          return { ok: false, error: 'Rate limited. Please try again later.' };
        }
        if (response.status === 402) {
          return { ok: false, error: 'Insufficient credits. Add billing at platform.openai.com' };
        }

        return { ok: false, error: `OpenAI API error: ${errorMsg}` };
      }

      const data = await response.json();

      if (!data.choices?.[0]?.message?.content) {
        return {
          ok: false,
          error: 'OpenAI returned unexpected response format'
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
          error: `OpenAI timed out after ${this.timeout / 1000} seconds`
        };
      }

      return {
        ok: false,
        error: `OpenAI error: ${err.message}`
      };
    }
  }

  /**
   * Check if OpenAI is available
   * @returns {Promise<{ok: boolean, error?: string, details?: string}>}
   */
  async healthCheck() {
    if (!this.apiKey) {
      return { ok: false, error: 'OPENAI_API_KEY not set' };
    }

    // Verify key format
    if (!this.apiKey.startsWith('sk-')) {
      return { ok: false, error: 'OPENAI_API_KEY format looks invalid' };
    }

    return { ok: true, details: `API key configured (${this.model})` };
  }

  /**
   * Get list of available OpenAI models from the API
   * @param {string} [apiKey] - Optional API key (uses secrets if not provided)
   * @returns {Promise<{ok: boolean, models?: Array<{id: string, name: string}>, error?: string}>}
   */
  static async listModels(apiKey) {
    const key = apiKey || getApiKey('openai');
    if (!key) {
      return { ok: true, models: FALLBACK_MODELS };
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      const response = await fetch(MODELS_ENDPOINT, {
        headers: {
          'Authorization': `Bearer ${key}`
        },
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        return { ok: true, models: FALLBACK_MODELS };
      }

      const data = await response.json();

      // Filter to most useful chat models only
      const excludePatterns = [
        'realtime', 'audio', 'instruct', 'vision', 'transcribe',
        'tts', 'search', 'embedding', 'davinci', 'babbage', 'whisper'
      ];

      const models = (data.data || [])
        .filter(m => m.id && RELEVANT_MODEL_PATTERNS.some(p => m.id.includes(p)))
        .filter(m => !excludePatterns.some(p => m.id.includes(p)))
        .filter(m => !m.id.match(/-\d{4}-\d{2}-\d{2}$/)) // Exclude dated versions
        .map(m => ({
          id: m.id,
          name: m.id
        }))
        .sort((a, b) => {
          // Sort: gpt-4o first, then gpt-4o-mini, then o1/o3, then others
          const priority = ['gpt-4o', 'gpt-4o-mini', 'o1', 'o1-mini', 'o3-mini', 'gpt-3.5-turbo'];
          const aIdx = priority.indexOf(a.id);
          const bIdx = priority.indexOf(b.id);
          if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
          if (aIdx !== -1) return -1;
          if (bIdx !== -1) return 1;
          return a.id.localeCompare(b.id);
        })
        .slice(0, 10); // Limit to 10 most relevant models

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

  /**
   * Check if model is a reasoning model
   * @param {string} model - Model ID
   * @returns {boolean}
   */
  static isReasoningModel(model) {
    return NO_SYSTEM_MODELS.includes(model);
  }
}

module.exports = OpenAIProvider;
