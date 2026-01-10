/**
 * Git Gandalf Init Command
 *
 * Installs the pre-commit hook in the current repository.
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

const HOOK_CONTENT = `#!/bin/sh
${HOOK_MARKER}
# Installed by: git-gandalf init
# Remove with:  git-gandalf remove

# Get staged changes
DIFF=$(git diff --cached)

# If no changes staged, allow commit
if [ -z "$DIFF" ]; then
    exit 0
fi

# Pipe diff to Git Gandalf and use its exit code
echo "$DIFF" | git-gandalf review
exit $?
`;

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

function init() {
  const cwd = process.cwd();

  // Find git root
  const gitRoot = findGitRoot(cwd);
  if (!gitRoot) {
    console.error(`${COLORS.red}Error: Not a git repository.${COLORS.reset}`);
    console.error(`Run this command from inside a git repository.`);
    process.exit(1);
  }

  const hooksDir = path.join(gitRoot, '.git', 'hooks');
  const hookPath = path.join(hooksDir, 'pre-commit');

  // Ensure hooks directory exists
  if (!fs.existsSync(hooksDir)) {
    fs.mkdirSync(hooksDir, { recursive: true });
  }

  // Check if hook already exists
  if (fs.existsSync(hookPath)) {
    const existingContent = fs.readFileSync(hookPath, 'utf8');

    if (existingContent.includes(HOOK_MARKER)) {
      console.log(`${COLORS.yellow}Git Gandalf is already installed in this repository.${COLORS.reset}`);
      console.log(`${COLORS.dim}Hook location: ${hookPath}${COLORS.reset}`);
      process.exit(0);
    }

    // Different hook exists
    console.error(`${COLORS.red}Error: A pre-commit hook already exists.${COLORS.reset}`);
    console.error(`${COLORS.dim}Location: ${hookPath}${COLORS.reset}`);
    console.error(`\nTo install Git Gandalf, either:`);
    console.error(`  1. Remove the existing hook manually`);
    console.error(`  2. Integrate Git Gandalf into your existing hook`);
    process.exit(1);
  }

  // Write the hook
  fs.writeFileSync(hookPath, HOOK_CONTENT, { mode: 0o755 });

  console.log(`${COLORS.green}${COLORS.bold}Git Gandalf installed successfully!${COLORS.reset}`);
  console.log(`${COLORS.dim}Hook location: ${hookPath}${COLORS.reset}`);
  console.log(`\n${COLORS.cyan}Your commits will now be reviewed by Git Gandalf.${COLORS.reset}`);
  console.log(`${COLORS.dim}Make sure LM Studio is running with a loaded model.${COLORS.reset}`);
  console.log(`\n${COLORS.dim}To bypass: git commit --no-verify${COLORS.reset}`);
  console.log(`${COLORS.dim}To remove: git-gandalf remove${COLORS.reset}`);
}

module.exports = init;
