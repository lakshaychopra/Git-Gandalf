/**
 * Configuration Module
 *
 * Handles layered configuration loading (global + per-repo).
 * Config files are JSON, API keys come from environment variables.
 *
 * Priority (highest to lowest):
 * 1. Local config (.git-gandalf.json in repo root)
 * 2. Global config (~/.config/git-gandalf/config.json)
 * 3. Provider defaults (hardcoded)
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

/**
 * Path to global configuration file
 */
const GLOBAL_CONFIG_PATH = path.join(os.homedir(), '.config', 'git-gandalf', 'config.json');

/**
 * Path to secrets file (API keys stored securely)
 */
const SECRETS_PATH = path.join(os.homedir(), '.config', 'git-gandalf', 'secrets.json');

/**
 * Default configuration values for each provider
 */
const PROVIDER_DEFAULTS = {
  lmstudio: {
    endpoint: 'http://localhost:1234/v1/chat/completions',
    model: 'local-model',
    timeout: 60000
  },
  ollama: {
    endpoint: 'http://localhost:11434',
    model: 'llama3.2',
    timeout: 120000
  },
  claude: {
    endpoint: 'https://api.anthropic.com/v1/messages',
    model: 'claude-sonnet-4-20250514',
    timeout: 60000
  },
  openai: {
    endpoint: 'https://api.openai.com/v1/chat/completions',
    model: 'gpt-4o',
    timeout: 60000
  },
  gemini: {
    endpoint: 'https://generativelanguage.googleapis.com/v1beta',
    model: 'gemini-2.0-flash',
    timeout: 60000
  }
};

/**
 * Find the root of the git repository by walking up directories
 * @returns {string|null} Path to repo root, or null if not in a git repo
 */
function findRepoRoot() {
  let dir = process.cwd();

  while (dir !== path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, '.git'))) {
      return dir;
    }
    dir = path.dirname(dir);
  }

  return null;
}

/**
 * Load configuration from a JSON file
 * @param {string} filePath - Path to config file
 * @returns {Object|null} Parsed config, or null if file doesn't exist or is invalid
 */
function loadConfigFile(filePath) {
  try {
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf8');
      return JSON.parse(content);
    }
  } catch (err) {
    // Invalid JSON or read error - silently ignore
    // The loadConfig function will handle missing required fields
  }
  return null;
}

/**
 * Load merged configuration from all sources
 * @returns {{ok: boolean, config?: Object, error?: string, sources?: string[]}}
 */
function loadConfig() {
  const sources = [];
  let config = {};

  // Layer 1: Global config
  const globalConfig = loadConfigFile(GLOBAL_CONFIG_PATH);
  if (globalConfig) {
    config = { ...config, ...globalConfig };
    sources.push(GLOBAL_CONFIG_PATH);
  }

  // Layer 2: Local config (repo-specific)
  const repoRoot = findRepoRoot();
  if (repoRoot) {
    const localConfigPath = path.join(repoRoot, '.git-gandalf.json');
    const localConfig = loadConfigFile(localConfigPath);
    if (localConfig) {
      config = { ...config, ...localConfig };
      sources.push(localConfigPath);
    }
  }

  // Validate: provider is required
  if (!config.provider) {
    return {
      ok: false,
      error: 'No configuration found. Run `git-gandalf config` to set up.',
      sources
    };
  }

  // Apply provider defaults (config values override defaults)
  const defaults = PROVIDER_DEFAULTS[config.provider];
  if (defaults) {
    config = { ...defaults, ...config };
  }

  return {
    ok: true,
    config,
    sources
  };
}

/**
 * Save configuration to file
 * @param {Object} config - Configuration object to save
 * @param {'global'|'local'} scope - Where to save the config
 * @returns {{ok: boolean, path?: string, error?: string}}
 */
function saveConfig(config, scope) {
  let targetPath;

  if (scope === 'global') {
    targetPath = GLOBAL_CONFIG_PATH;
    // Ensure directory exists
    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  } else {
    const repoRoot = findRepoRoot();
    if (!repoRoot) {
      return {
        ok: false,
        error: 'Not in a git repository. Cannot save local config.'
      };
    }
    targetPath = path.join(repoRoot, '.git-gandalf.json');
  }

  try {
    fs.writeFileSync(targetPath, JSON.stringify(config, null, 2) + '\n');
    return { ok: true, path: targetPath };
  } catch (err) {
    return { ok: false, error: `Failed to write config: ${err.message}` };
  }
}

/**
 * Load secrets from the secrets file
 * @returns {Object} Secrets object (empty if file doesn't exist)
 */
function loadSecrets() {
  try {
    if (fs.existsSync(SECRETS_PATH)) {
      const content = fs.readFileSync(SECRETS_PATH, 'utf8');
      return JSON.parse(content);
    }
  } catch {
    // Invalid JSON or read error - return empty object
  }
  return {};
}

/**
 * Save an API key to the secrets file
 * @param {string} provider - Provider name (claude, openai, gemini)
 * @param {string} apiKey - The API key to save
 * @returns {{ok: boolean, error?: string}}
 */
function saveApiKey(provider, apiKey) {
  try {
    // Ensure directory exists
    const dir = path.dirname(SECRETS_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // Load existing secrets
    const secrets = loadSecrets();

    // Save the new key
    secrets[provider] = apiKey;

    // Write with restricted permissions (owner read/write only)
    fs.writeFileSync(SECRETS_PATH, JSON.stringify(secrets, null, 2) + '\n', { mode: 0o600 });

    // Ensure file permissions are correct (in case file existed)
    fs.chmodSync(SECRETS_PATH, 0o600);

    return { ok: true };
  } catch (err) {
    return { ok: false, error: `Failed to save API key: ${err.message}` };
  }
}

/**
 * Get API key for a cloud provider
 * Checks: 1) Environment variables, 2) Secrets file
 * @param {string} provider - Provider name
 * @returns {string|null} API key, or null if not set
 */
function getApiKey(provider) {
  const envVars = {
    claude: 'ANTHROPIC_API_KEY',
    openai: 'OPENAI_API_KEY',
    gemini: ['GEMINI_API_KEY', 'GOOGLE_API_KEY']
  };

  const keys = envVars[provider];

  // First, check environment variables (they take priority)
  if (keys) {
    if (Array.isArray(keys)) {
      for (const key of keys) {
        if (process.env[key]) return process.env[key];
      }
    } else if (process.env[keys]) {
      return process.env[keys];
    }
  }

  // Second, check secrets file
  const secrets = loadSecrets();
  if (secrets[provider]) {
    return secrets[provider];
  }

  return null;
}

/**
 * Get the environment variable name(s) for a provider's API key
 * @param {string} provider - Provider name
 * @returns {string|string[]|null} Environment variable name(s)
 */
function getApiKeyEnvVar(provider) {
  const envVars = {
    claude: 'ANTHROPIC_API_KEY',
    openai: 'OPENAI_API_KEY',
    gemini: ['GEMINI_API_KEY', 'GOOGLE_API_KEY']
  };
  return envVars[provider] || null;
}

module.exports = {
  loadConfig,
  saveConfig,
  getApiKey,
  saveApiKey,
  getApiKeyEnvVar,
  findRepoRoot,
  loadConfigFile,
  GLOBAL_CONFIG_PATH,
  SECRETS_PATH,
  PROVIDER_DEFAULTS
};
