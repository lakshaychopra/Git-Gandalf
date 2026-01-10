#!/usr/bin/env node

/**
 * Git Gandalf CLI
 *
 * Commands:
 *   init    - Install pre-commit hook in current repository
 *   remove  - Remove pre-commit hook from current repository
 *   review  - Run code review (called by hook, reads diff from STDIN)
 *   help    - Show this help message
 */

const COLORS = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m'
};

function showHelp() {
  console.log(`
${COLORS.bold}${COLORS.cyan}Git Gandalf${COLORS.reset} - Local LLM-powered pre-commit code reviewer

${COLORS.bold}USAGE${COLORS.reset}
  git-gandalf <command>

${COLORS.bold}COMMANDS${COLORS.reset}
  ${COLORS.green}init${COLORS.reset}      Install pre-commit hook in current repository
  ${COLORS.green}remove${COLORS.reset}    Remove pre-commit hook from current repository
  ${COLORS.green}review${COLORS.reset}    Run code review (used internally by hook)
  ${COLORS.green}help${COLORS.reset}      Show this help message

${COLORS.bold}EXAMPLES${COLORS.reset}
  ${COLORS.dim}# Install Git Gandalf in your repo${COLORS.reset}
  cd /path/to/your/repo
  git-gandalf init

  ${COLORS.dim}# Remove Git Gandalf from your repo${COLORS.reset}
  git-gandalf remove

${COLORS.bold}PREREQUISITES${COLORS.reset}
  - Node.js 18+
  - LM Studio running with a loaded model (localhost:1234)
`);
}

const command = process.argv[2];

switch (command) {
  case 'init':
    require('./commands/init')();
    break;

  case 'remove':
    require('./commands/remove')();
    break;

  case 'review':
    require('../lib/review').run();
    break;

  case 'help':
  case '--help':
  case '-h':
    showHelp();
    break;

  case undefined:
    showHelp();
    break;

  default:
    console.error(`${COLORS.red}Unknown command: ${command}${COLORS.reset}`);
    console.error(`Run ${COLORS.cyan}git-gandalf help${COLORS.reset} for usage.`);
    process.exit(1);
}
