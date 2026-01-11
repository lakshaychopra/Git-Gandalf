/**
 * Hook Installer Module
 *
 * Reusable logic for installing the Git Gandalf pre-commit hook.
 * Used by both the `init` command and the config wizard.
 */

const fs = require('fs');
const path = require('path');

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

/**
 * Install the Git Gandalf pre-commit hook
 * @param {string} gitRoot - Path to the git repository root
 * @returns {{ok: boolean, alreadyInstalled?: boolean, message?: string, error?: string}}
 */
function installHook(gitRoot) {
  const hooksDir = path.join(gitRoot, '.git', 'hooks');
  const hookPath = path.join(hooksDir, 'pre-commit');

  try {
    // Ensure hooks directory exists
    if (!fs.existsSync(hooksDir)) {
      fs.mkdirSync(hooksDir, { recursive: true });
    }

    // Check if hook already exists
    if (fs.existsSync(hookPath)) {
      const existingContent = fs.readFileSync(hookPath, 'utf8');

      if (existingContent.includes(HOOK_MARKER)) {
        return {
          ok: true,
          alreadyInstalled: true,
          message: 'Git Gandalf hook already installed'
        };
      }

      // Different hook exists
      return {
        ok: false,
        error: 'A different pre-commit hook already exists'
      };
    }

    // Write the hook
    fs.writeFileSync(hookPath, HOOK_CONTENT, { mode: 0o755 });

    return {
      ok: true,
      alreadyInstalled: false,
      message: 'Pre-commit hook installed successfully'
    };

  } catch (err) {
    return {
      ok: false,
      error: `Failed to install hook: ${err.message}`
    };
  }
}

module.exports = {
  installHook,
  HOOK_MARKER,
  HOOK_CONTENT
};
