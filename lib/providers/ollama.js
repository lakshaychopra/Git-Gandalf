/**
 * Ollama Provider
 *
 * Connects to Ollama's local LLM server.
 * Uses OpenAI-compatible API for chat completions.
 * Supports model auto-detection via /api/tags endpoint.
 */

const BaseProvider = require('./base-provider');

const DEFAULT_ENDPOINT = 'http://localhost:11434';
const DEFAULT_MODEL = 'llama3.2';
const DEFAULT_TIMEOUT = 120000; // 2 minutes for local inference

class OllamaProvider extends BaseProvider {
  constructor(config = {}) {
    super(config);
    this.endpoint = config.endpoint || DEFAULT_ENDPOINT;
    this.model = config.model || DEFAULT_MODEL;
    // Override default timeout for local models
    this.timeout = config.timeout || DEFAULT_TIMEOUT;
  }

  /**
   * Get display name for this provider
   * @returns {string}
   */
  getName() {
    return 'Ollama';
  }

  /**
   * Call Ollama with prompts
   * @param {string} systemPrompt - System message
   * @param {string} userPrompt - User message
   * @returns {Promise<{ok: boolean, response?: string, error?: string}>}
   */
  async call(systemPrompt, userPrompt) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      // Use OpenAI-compatible endpoint for consistency
      const response = await fetch(`${this.endpoint}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ],
          temperature: 0.1,
          stream: false
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const text = await response.text();
        return {
          ok: false,
          error: `Ollama returned status ${response.status}: ${text}`
        };
      }

      const data = await response.json();

      if (!data.choices?.[0]?.message) {
        return {
          ok: false,
          error: 'Ollama returned unexpected response format'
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
          error: `Ollama timed out after ${this.timeout / 1000} seconds. Model may still be loading.`
        };
      }

      if (err.cause?.code === 'ECONNREFUSED' || err.message?.includes('ECONNREFUSED')) {
        return {
          ok: false,
          error: `Ollama not running at ${this.endpoint}. Start Ollama with: ollama serve`
        };
      }

      return {
        ok: false,
        error: `Ollama error: ${err.message}`
      };
    }
  }

  /**
   * Check if Ollama is running and responsive
   * @returns {Promise<{ok: boolean, error?: string, details?: string}>}
   */
  async healthCheck() {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      const response = await fetch(`${this.endpoint}/api/tags`, {
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        const modelCount = data.models?.length || 0;
        return {
          ok: true,
          details: `${modelCount} model(s) available`
        };
      }
      return { ok: false, error: `HTTP ${response.status}` };
    } catch (err) {
      if (err.cause?.code === 'ECONNREFUSED' || err.message?.includes('ECONNREFUSED')) {
        return { ok: false, error: `Ollama not running at ${this.endpoint}` };
      }
      if (err.name === 'AbortError') {
        return { ok: false, error: 'Ollama health check timed out' };
      }
      return { ok: false, error: err.message };
    }
  }

  /**
   * List available models from Ollama
   * Used by config wizard for model auto-detection
   * @returns {Promise<{ok: boolean, models?: Array<{name: string, size: string, modified: string}>, error?: string}>}
   */
  async listModels() {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      const response = await fetch(`${this.endpoint}/api/tags`, {
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        return { ok: false, error: `HTTP ${response.status}` };
      }

      const data = await response.json();
      const models = (data.models || []).map(m => ({
        name: m.name,
        size: formatBytes(m.size),
        modified: m.modified_at
      }));

      return { ok: true, models };
    } catch (err) {
      if (err.cause?.code === 'ECONNREFUSED' || err.message?.includes('ECONNREFUSED')) {
        return { ok: false, error: `Ollama not running at ${this.endpoint}` };
      }
      return { ok: false, error: err.message };
    }
  }

  /**
   * Get list of running models (currently loaded in memory)
   * @returns {Promise<{ok: boolean, models?: Array<{name: string}>, error?: string}>}
   */
  async listRunningModels() {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      const response = await fetch(`${this.endpoint}/api/ps`, {
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        return { ok: false, error: `HTTP ${response.status}` };
      }

      const data = await response.json();
      const models = (data.models || []).map(m => ({
        name: m.name,
        size: formatBytes(m.size)
      }));

      return { ok: true, models };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }
}

/**
 * Format bytes to human-readable string
 * @param {number} bytes
 * @returns {string}
 */
function formatBytes(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

module.exports = OllamaProvider;
