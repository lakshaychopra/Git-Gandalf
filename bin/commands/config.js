/**
 * Git Gandalf Config Command
 *
 * Interactive configuration wizard for setting up providers.
 *
 * Usage:
 *   git-gandalf config          Interactive mode
 *   git-gandalf config --global Force global config
 *   git-gandalf config --local  Force local (repo) config
 */

const { runConfigWizard } = require('../../lib/config-wizard');

async function config() {
  const args = process.argv.slice(3);
  const options = {
    global: args.includes('--global') || args.includes('-g'),
    local: args.includes('--local') || args.includes('-l')
  };

  if (options.global && options.local) {
    console.error('Cannot use both --global and --local');
    process.exit(1);
  }

  await runConfigWizard(options);
}

module.exports = config;
