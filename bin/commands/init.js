/**
 * Git Gandalf Init Command
 *
 * Installs the pre-commit hook in the current repository.
 */

const { findRepoRoot } = require('../../lib/config');
const { installHook } = require('../../lib/hook-installer');

const COLORS = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m'
};

function init() {
  // Find git root
  const gitRoot = findRepoRoot();
  if (!gitRoot) {
    console.error(`${COLORS.red}Error: Not a git repository.${COLORS.reset}`);
    console.error(`Run this command from inside a git repository.`);
    process.exit(1);
  }

  const result = installHook(gitRoot);

  if (result.ok) {
    if (result.alreadyInstalled) {
      console.log(`${COLORS.yellow}Git Gandalf is already installed in this repository.${COLORS.reset}`);
    } else {
      console.log(`${COLORS.green}${COLORS.bold}Git Gandalf installed successfully!${COLORS.reset}`);
      console.log(`\n${COLORS.cyan}Your commits will now be reviewed by Git Gandalf.${COLORS.reset}`);
      console.log(`\n${COLORS.dim}To bypass: git commit --no-verify${COLORS.reset}`);
      console.log(`${COLORS.dim}To remove: git-gandalf remove${COLORS.reset}`);
    }
  } else {
    console.error(`${COLORS.red}Error: ${result.error}${COLORS.reset}`);
    if (result.error.includes('different pre-commit hook')) {
      console.error(`\nTo install Git Gandalf, either:`);
      console.error(`  1. Remove the existing hook manually`);
      console.error(`  2. Integrate Git Gandalf into your existing hook`);
    }
    process.exit(1);
  }
}

module.exports = init;
