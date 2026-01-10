/**
 * Git Gandalf Remove Command
 *
 * Removes the pre-commit hook from the current repository.
 */

const fs = require('fs');
const path = require('path');

const COLORS = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m'
};

// Marker to identify Git Gandalf hooks
const HOOK_MARKER = '# Git Gandalf Pre-Commit Hook';

function findGitRoot(startDir) {
  let dir = startDir;
  while (dir !== path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, '.git'))) {
      return dir;
    }
    dir = path.dirname(dir);
  }
  return null;
}

function remove() {
  const cwd = process.cwd();

  // Find git root
  const gitRoot = findGitRoot(cwd);
  if (!gitRoot) {
    console.error(`${COLORS.red}Error: Not a git repository.${COLORS.reset}`);
    console.error(`Run this command from inside a git repository.`);
    process.exit(1);
  }

  const hookPath = path.join(gitRoot, '.git', 'hooks', 'pre-commit');

  // Check if hook exists
  if (!fs.existsSync(hookPath)) {
    console.log(`${COLORS.yellow}No pre-commit hook found.${COLORS.reset}`);
    console.log(`${COLORS.dim}Git Gandalf is not installed in this repository.${COLORS.reset}`);
    process.exit(0);
  }

  // Read hook content
  const content = fs.readFileSync(hookPath, 'utf8');

  // Verify it's a Git Gandalf hook
  if (!content.includes(HOOK_MARKER)) {
    console.error(`${COLORS.red}Error: The pre-commit hook was not installed by Git Gandalf.${COLORS.reset}`);
    console.error(`${COLORS.dim}Location: ${hookPath}${COLORS.reset}`);
    console.error(`\nTo remove it manually: rm "${hookPath}"`);
    process.exit(1);
  }

  // Remove the hook
  fs.unlinkSync(hookPath);

  console.log(`${COLORS.green}${COLORS.bold}Git Gandalf removed successfully!${COLORS.reset}`);
  console.log(`${COLORS.dim}Your commits will no longer be reviewed.${COLORS.reset}`);
  console.log(`\n${COLORS.dim}To reinstall: git-gandalf init${COLORS.reset}`);
}

module.exports = remove;
