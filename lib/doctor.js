/**
 * Doctor Module
 *
 * Diagnostic tool to check configuration, provider health,
 * and git repository status. Similar to `flutter doctor`.
 */

const fs = require('fs');
const path = require('path');
const { loadConfig, getApiKey, findRepoRoot, GLOBAL_CONFIG_PATH } = require('./config');
const { createProvider } = require('./providers');

const COLORS = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  cyan: '\x1b[36m'
};

const CHECK = `${COLORS.green}✓${COLORS.reset}`;
const WARN = `${COLORS.yellow}!${COLORS.reset}`;
const FAIL = `${COLORS.red}✗${COLORS.reset}`;

// Must match the marker in bin/commands/init.js
const HOOK_MARKER = '# Git Gandalf Pre-Commit Hook';

/**
 * Check if Git Gandalf hook is installed in a repository
 * @param {string} gitRoot - Path to git repository root
 * @returns {{installed: boolean, path: string}}
 */
function isHookInstalled(gitRoot) {
  const hookPath = path.join(gitRoot, '.git', 'hooks', 'pre-commit');

  if (!fs.existsSync(hookPath)) {
    return { installed: false, path: hookPath };
  }

  try {
    const content = fs.readFileSync(hookPath, 'utf8');
    return {
      installed: content.includes(HOOK_MARKER),
      path: hookPath
    };
  } catch {
    return { installed: false, path: hookPath };
  }
}

class Doctor {
  constructor() {
    this.issues = [];
    this.warnings = [];
  }

  /**
   * Run all diagnostic checks
   * @returns {Promise<{ok: boolean, issues: string[], warnings: string[]}>}
   */
  async run() {
    console.log(`\n${COLORS.bold}Git Gandalf Doctor${COLORS.reset}`);
    console.log('==================\n');

    await this.checkConfiguration();
    await this.checkProvider();
    await this.checkGitRepository();

    // Summary
    console.log('');
    if (this.issues.length === 0 && this.warnings.length === 0) {
      console.log(`${COLORS.green}No issues found!${COLORS.reset}\n`);
    } else {
      if (this.warnings.length > 0) {
        console.log(`${COLORS.yellow}${this.warnings.length} warning(s)${COLORS.reset}`);
      }
      if (this.issues.length > 0) {
        console.log(`${COLORS.red}${this.issues.length} issue(s) found${COLORS.reset}`);
        console.log(`\nRun ${COLORS.cyan}git-gandalf config${COLORS.reset} to fix configuration issues.\n`);
      }
    }

    return {
      ok: this.issues.length === 0,
      issues: this.issues,
      warnings: this.warnings
    };
  }

  /**
   * Check configuration files and settings
   */
  async checkConfiguration() {
    const result = loadConfig();

    console.log(`[${result.ok ? CHECK : FAIL}] ${COLORS.bold}Configuration${COLORS.reset}`);

    if (result.ok) {
      result.sources.forEach(src => {
        console.log(`    ${COLORS.dim}Source: ${src}${COLORS.reset}`);
      });
      console.log(`    Provider: ${result.config.provider}`);
    } else {
      console.log(`    ${COLORS.red}${result.error}${COLORS.reset}`);
      this.issues.push(result.error);
    }
    console.log('');

    return result;
  }

  /**
   * Check provider health and connectivity
   */
  async checkProvider() {
    const configResult = loadConfig();
    if (!configResult.ok) {
      console.log(`[${FAIL}] ${COLORS.bold}Provider${COLORS.reset}`);
      console.log(`    ${COLORS.dim}Skipped (no configuration)${COLORS.reset}\n`);
      return;
    }

    const { config } = configResult;

    try {
      const provider = createProvider(config.provider, config);
      const health = await provider.healthCheck();

      console.log(`[${health.ok ? CHECK : FAIL}] ${COLORS.bold}Provider: ${provider.getName()}${COLORS.reset}`);

      if (config.endpoint) {
        console.log(`    Endpoint: ${config.endpoint}`);
      }

      if (health.ok) {
        console.log(`    Status: ${COLORS.green}Available${COLORS.reset}`);
        if (health.details) {
          console.log(`    ${health.details}`);
        }
        if (config.model) {
          console.log(`    Model: ${config.model}`);
        }
      } else {
        console.log(`    Status: ${COLORS.red}Unavailable${COLORS.reset}`);
        console.log(`    ${COLORS.red}${health.error}${COLORS.reset}`);
        this.issues.push(`Provider ${config.provider}: ${health.error}`);
      }

      // Check API key for cloud providers in API mode
      if (['claude', 'openai', 'gemini'].includes(config.provider) && config.mode !== 'cli') {
        const apiKey = getApiKey(config.provider);
        if (!apiKey) {
          const envVar = {
            claude: 'ANTHROPIC_API_KEY',
            openai: 'OPENAI_API_KEY',
            gemini: 'GEMINI_API_KEY or GOOGLE_API_KEY'
          }[config.provider];
          console.log(`    ${COLORS.yellow}Warning: ${envVar} not set${COLORS.reset}`);
          this.warnings.push(`${envVar} environment variable not set`);
        }
      }

    } catch (err) {
      console.log(`[${FAIL}] ${COLORS.bold}Provider: ${config.provider}${COLORS.reset}`);
      console.log(`    ${COLORS.red}${err.message}${COLORS.reset}`);
      this.issues.push(err.message);
    }
    console.log('');
  }

  /**
   * Check git repository and hook installation
   */
  async checkGitRepository() {
    const gitRoot = findRepoRoot();

    if (!gitRoot) {
      console.log(`[${WARN}] ${COLORS.bold}Git Repository${COLORS.reset}`);
      console.log(`    ${COLORS.yellow}Not in a git repository${COLORS.reset}`);
      console.log(`    ${COLORS.dim}Hook checks skipped${COLORS.reset}\n`);
      this.warnings.push('Not in a git repository');
      return;
    }

    const hookStatus = isHookInstalled(gitRoot);

    console.log(`[${hookStatus.installed ? CHECK : WARN}] ${COLORS.bold}Git Repository${COLORS.reset}`);
    console.log(`    Root: ${gitRoot}`);

    if (hookStatus.installed) {
      console.log(`    Hook: ${COLORS.green}Installed${COLORS.reset}`);
    } else {
      console.log(`    Hook: ${COLORS.yellow}Not installed${COLORS.reset}`);
      console.log(`    ${COLORS.dim}Run: git-gandalf init${COLORS.reset}`);
      this.warnings.push('Pre-commit hook not installed');
    }
    console.log('');
  }
}

/**
 * Run the doctor command
 * @returns {Promise<number>} Exit code (0 = success, 1 = issues found)
 */
async function runDoctor() {
  const doctor = new Doctor();
  const result = await doctor.run();
  return result.ok ? 0 : 1;
}

module.exports = { Doctor, runDoctor, isHookInstalled };
