/**
 * Base Provider Class
 *
 * Defines the interface that all LLM providers must implement.
 * Providers should return {ok: boolean, response?: string, error?: string}
 * and never throw exceptions from call().
 */

class BaseProvider {
  /**
   * @param {Object} config - Provider-specific configuration
   * @param {string} [config.endpoint] - API endpoint URL
   * @param {string} [config.model] - Model identifier
   * @param {number} [config.timeout] - Request timeout in milliseconds
   */
  constructor(config = {}) {
    this.config = config;
    this.timeout = config.timeout || 60000;
  }

  /**
   * Call the LLM with system and user prompts
   * @param {string} systemPrompt - System message defining the LLM's role
   * @param {string} userPrompt - User message with the actual content
   * @returns {Promise<{ok: boolean, response?: string, error?: string}>}
   */
  async call(systemPrompt, userPrompt) {
    throw new Error('call() not implemented - subclass must override');
  }

  /**
   * Check if the provider is available and healthy
   * @returns {Promise<{ok: boolean, error?: string, details?: string}>}
   */
  async healthCheck() {
    throw new Error('healthCheck() not implemented - subclass must override');
  }

  /**
   * Get the display name for this provider
   * @returns {string}
   */
  getName() {
    throw new Error('getName() not implemented - subclass must override');
  }
}

module.exports = BaseProvider;
