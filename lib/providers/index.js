/**
 * Provider Factory Module
 *
 * Central registry for all LLM providers.
 * Use createProvider() to instantiate providers by name.
 */

const LMStudioProvider = require('./lmstudio');
const ClaudeProvider = require('./claude');
const OllamaProvider = require('./ollama');
const OpenAIProvider = require('./openai');
const GeminiProvider = require('./gemini');

/**
 * Registry of available providers
 * Add new providers here as they are implemented
 */
const providers = {
  lmstudio: LMStudioProvider,
  claude: ClaudeProvider,
  ollama: OllamaProvider,
  openai: OpenAIProvider,
  gemini: GeminiProvider
};

/**
 * Create a provider instance by name
 * @param {string} name - Provider name (e.g., 'lmstudio', 'ollama')
 * @param {Object} config - Provider configuration
 * @returns {BaseProvider} Provider instance
 * @throws {Error} If provider name is unknown
 */
function createProvider(name, config = {}) {
  const Provider = providers[name];

  if (!Provider) {
    const available = Object.keys(providers).join(', ');
    throw new Error(`Unknown provider: ${name}. Available providers: ${available}`);
  }

  return new Provider(config);
}

/**
 * Get list of available provider names
 * @returns {string[]}
 */
function getAvailableProviders() {
  return Object.keys(providers);
}

module.exports = {
  createProvider,
  getAvailableProviders,
  providers
};
