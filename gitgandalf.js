#!/usr/bin/env node

/**
 * Git Gandalf - Local LLM-Powered Pre-Commit Code Reviewer
 *
 * This file is kept for backwards compatibility.
 * The actual review logic is in lib/review.js.
 *
 * Recommended usage: Use the CLI instead
 *   git-gandalf init    # Install hook
 *   git-gandalf remove  # Remove hook
 */

require('./lib/review').run();
