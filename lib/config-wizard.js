/**
 * Configuration Wizard Module
 *
 * Interactive wizard for setting up Git Gandalf with any supported provider.
 * Guides users through provider selection, configuration, and validation.
 */

const { saveConfig, getApiKey, saveApiKey, findRepoRoot, PROVIDER_DEFAULTS } = require('./config');
const { installHook } = require('./hook-installer');

// Provider definitions with metadata for the wizard
const PROVIDERS = {
  lmstudio: {
    name: 'LM Studio',
    description: 'Local LLM server (OpenAI-compatible)',
    type: 'local',
    defaultEndpoint: 'http://localhost:1234/v1/chat/completions',
    models: [
      { name: 'local-model', description: 'Use currently loaded model' }
    ]
  },
  ollama: {
    name: 'Ollama',
    description: 'Local LLM with model management',
    type: 'local',
    defaultEndpoint: 'http://localhost:11434',
    autoDetectModels: true
  },
  claude: {
    name: 'Claude (Anthropic)',
    description: "Anthropic's Claude models",
    type: 'cloud',
    envVar: 'ANTHROPIC_API_KEY',
    keyUrl: 'https://console.anthropic.com/settings/keys',
    autoDetectModels: true
  },
  openai: {
    name: 'OpenAI',
    description: 'GPT-4o and reasoning models',
    type: 'cloud',
    envVar: 'OPENAI_API_KEY',
    keyUrl: 'https://platform.openai.com/api-keys',
    autoDetectModels: true
  },
  gemini: {
    name: 'Gemini (Google)',
    description: "Google's Gemini models",
    type: 'cloud',
    envVar: 'GEMINI_API_KEY',
    altEnvVar: 'GOOGLE_API_KEY',
    keyUrl: 'https://aistudio.google.com/apikey',
    autoDetectModels: true
  }
};

const COLORS = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  cyan: '\x1b[36m'
};

/**
 * Run the configuration wizard
 * @param {Object} options
 * @param {boolean} [options.global] - Force global scope
 * @param {boolean} [options.local] - Force local scope
 */
async function runConfigWizard(options = {}) {
  // Dynamic import for ESM-only inquirer
  const inquirer = (await import('inquirer')).default;

  console.log(`\n${COLORS.bold}Git Gandalf Configuration${COLORS.reset}\n`);

  // Step 1: Select provider
  const { providerId } = await inquirer.prompt([{
    type: 'list',
    name: 'providerId',
    message: 'Select AI provider:',
    choices: Object.entries(PROVIDERS).map(([id, p]) => ({
      name: `${p.name} - ${COLORS.dim}${p.description}${COLORS.reset}`,
      value: id
    }))
  }]);

  const provider = PROVIDERS[providerId];
  const config = { provider: providerId };

  // Step 2: Provider-specific setup
  if (provider.type === 'local') {
    await setupLocalProvider(inquirer, provider, config);
  } else if (provider.type === 'cloud') {
    await setupCloudProvider(inquirer, provider, providerId, config);
  }

  // Step 3: Select model
  let models = provider.models || [];

  // Auto-detect models
  if (provider.autoDetectModels) {
    console.log(`${COLORS.dim}Fetching available models...${COLORS.reset}`);

    if (providerId === 'ollama') {
      // Ollama: detect from local server
      const detected = await detectOllamaModels(config.endpoint || provider.defaultEndpoint);
      if (detected.length > 0) {
        models = detected.map(m => ({ name: m.name, description: m.size }));
        console.log(`${COLORS.green}Found ${models.length} model(s)${COLORS.reset}\n`);
      } else {
        console.log(`${COLORS.yellow}No models found. Pull a model with: ollama pull llama3.2${COLORS.reset}\n`);
        models = [{ name: 'llama3.2', description: 'Default suggestion' }];
      }
    } else {
      // Cloud providers: fetch from API
      const apiModels = await fetchCloudModels(providerId, provider);
      if (apiModels.length > 0) {
        models = apiModels;
        console.log(`${COLORS.green}Found ${models.length} model(s)${COLORS.reset}\n`);
      } else {
        console.log(`${COLORS.yellow}Could not fetch models (API key may not be set)${COLORS.reset}\n`);
        // Use fallback from provider
        const Provider = require(`./providers/${providerId}`);
        models = Provider.getAvailableModels().map(m => ({ name: m.id, description: m.name }));
      }
    }
  }

  if (models.length > 0) {
    const { model } = await inquirer.prompt([{
      type: 'list',
      name: 'model',
      message: 'Select model:',
      choices: models.map(m => ({
        name: `${m.name} ${COLORS.dim}(${m.description || ''})${COLORS.reset}`,
        value: m.name
      }))
    }]);
    config.model = model;
  }

  // Step 4: Select scope
  let scope;
  if (options.global) {
    scope = 'global';
  } else if (options.local) {
    scope = 'local';
  } else {
    const { selectedScope } = await inquirer.prompt([{
      type: 'list',
      name: 'selectedScope',
      message: 'Save configuration:',
      choices: [
        { name: 'Globally (all repositories)', value: 'global' },
        { name: 'This repository only', value: 'local' }
      ]
    }]);
    scope = selectedScope;
  }

  // Step 5: Save
  const saveResult = saveConfig(config, scope);

  if (saveResult.ok) {
    console.log(`\n${COLORS.green}Configuration saved!${COLORS.reset}`);
    console.log(`${COLORS.dim}${saveResult.path}${COLORS.reset}\n`);

    if (scope === 'local') {
      console.log(`${COLORS.yellow}Tip: Add .git-gandalf.json to .gitignore if it contains sensitive paths.${COLORS.reset}\n`);
    }

    // Offer to install pre-commit hook if in a git repo
    const repoRoot = findRepoRoot();
    if (repoRoot) {
      const { installNow } = await inquirer.prompt([{
        type: 'confirm',
        name: 'installNow',
        message: 'Install pre-commit hook now?',
        default: true
      }]);

      if (installNow) {
        const hookResult = installHook(repoRoot);
        if (hookResult.ok) {
          if (hookResult.alreadyInstalled) {
            console.log(`${COLORS.dim}Pre-commit hook already installed.${COLORS.reset}\n`);
          } else {
            console.log(`${COLORS.green}Pre-commit hook installed!${COLORS.reset}\n`);
          }
        } else {
          console.log(`${COLORS.yellow}Could not install hook: ${hookResult.error}${COLORS.reset}`);
          console.log(`${COLORS.dim}You can install it later with: git-gandalf init${COLORS.reset}\n`);
        }
      }
    }
  } else {
    console.log(`\n${COLORS.red}Failed to save: ${saveResult.error}${COLORS.reset}\n`);
    process.exit(1);
  }

  // Show next step
  console.log(`${COLORS.bold}Next step:${COLORS.reset}`);
  console.log(`  Run ${COLORS.cyan}git-gandalf doctor${COLORS.reset} to verify setup\n`);
}

/**
 * Setup local provider (LM Studio, Ollama)
 */
async function setupLocalProvider(inquirer, provider, config) {
  const { endpoint } = await inquirer.prompt([{
    type: 'input',
    name: 'endpoint',
    message: 'Server endpoint:',
    default: provider.defaultEndpoint
  }]);

  if (endpoint !== provider.defaultEndpoint) {
    config.endpoint = endpoint;
  }

  // Test connection
  console.log(`\n${COLORS.dim}Testing connection...${COLORS.reset}`);
  const testEndpoint = provider.name === 'Ollama'
    ? `${endpoint}/api/tags`
    : endpoint.replace('/chat/completions', '/models');

  const isReachable = await testConnection(testEndpoint);

  if (!isReachable) {
    console.log(`${COLORS.yellow}Warning: Could not connect to ${endpoint}${COLORS.reset}`);
    console.log(`${COLORS.dim}Make sure the server is running before using Git Gandalf.${COLORS.reset}\n`);
  } else {
    console.log(`${COLORS.green}Connected successfully!${COLORS.reset}\n`);
  }
}

/**
 * Setup cloud provider (Claude, OpenAI, Gemini)
 */
async function setupCloudProvider(inquirer, provider, providerId, config) {
  // Check for existing API key (env var or secrets file)
  let apiKey = getApiKey(providerId);

  if (!apiKey) {
    console.log(`\n${COLORS.yellow}API key not found.${COLORS.reset}`);

    if (provider.keyUrl) {
      console.log(`Get your key at: ${COLORS.cyan}${provider.keyUrl}${COLORS.reset}\n`);
    }

    // Prompt for API key
    const { enterKey } = await inquirer.prompt([{
      type: 'confirm',
      name: 'enterKey',
      message: 'Would you like to enter your API key now?',
      default: true
    }]);

    if (enterKey) {
      const { inputKey } = await inquirer.prompt([{
        type: 'password',
        name: 'inputKey',
        message: `Enter your ${provider.envVar}:`,
        mask: '*',
        validate: (input) => {
          if (!input || input.trim().length === 0) {
            return 'API key cannot be empty';
          }
          return true;
        }
      }]);

      // Save the key
      const saveResult = saveApiKey(providerId, inputKey.trim());
      if (saveResult.ok) {
        console.log(`${COLORS.green}API key saved securely!${COLORS.reset}`);
        console.log(`${COLORS.dim}Stored in: ~/.config/git-gandalf/secrets.json${COLORS.reset}\n`);
        apiKey = inputKey.trim();
      } else {
        console.log(`${COLORS.red}Failed to save API key: ${saveResult.error}${COLORS.reset}\n`);
      }
    } else {
      console.log(`\nYou can set it later with:`);
      console.log(`  ${COLORS.cyan}export ${provider.envVar}=your-api-key${COLORS.reset}\n`);
    }
  } else {
    console.log(`\n${COLORS.green}API key found!${COLORS.reset}\n`);
  }
}

/**
 * Test if an endpoint is reachable
 */
async function testConnection(url) {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);

    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Auto-detect models from Ollama
 */
async function detectOllamaModels(endpoint) {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const response = await fetch(`${endpoint}/api/tags`, {
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (!response.ok) return [];

    const data = await response.json();
    return (data.models || []).map(m => ({
      name: m.name,
      size: formatBytes(m.size)
    }));
  } catch {
    return [];
  }
}

/**
 * Fetch available models from cloud provider APIs
 */
async function fetchCloudModels(providerId, provider) {
  try {
    // Get API key from env vars or secrets file
    const apiKey = getApiKey(providerId);

    if (!apiKey) {
      return [];
    }

    // Import the provider and call listModels
    const providerMap = {
      claude: require('./providers/claude'),
      openai: require('./providers/openai'),
      gemini: require('./providers/gemini')
    };

    const Provider = providerMap[providerId];
    if (Provider && Provider.listModels) {
      const result = await Provider.listModels(apiKey);
      if (result.ok && result.models) {
        return result.models.map(m => ({
          name: m.id,
          description: m.name || m.id
        }));
      }
    }
  } catch {
    // Error fetching models
  }
  return [];
}

/**
 * Format bytes to human-readable string
 */
function formatBytes(bytes) {
  if (!bytes || bytes === 0) return 'unknown size';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

module.exports = { runConfigWizard, PROVIDERS };
