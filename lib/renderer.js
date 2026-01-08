/**
 * Terminal Renderer Module
 *
 * Renders clear, opinionated terminal output with ANSI colors.
 * No file writes, no state changes - rendering only.
 */

// ANSI color codes
const COLORS = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',

  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',

  bgRed: '\x1b[41m',
  bgGreen: '\x1b[42m',
  bgYellow: '\x1b[43m'
};

/**
 * Get color for risk/decision
 * @param {'LOW' | 'MEDIUM' | 'HIGH' | 'ALLOW' | 'WARN' | 'BLOCK'} level
 * @returns {string}
 */
function getColor(level) {
  switch (level) {
    case 'LOW':
    case 'ALLOW':
      return COLORS.green;
    case 'MEDIUM':
    case 'WARN':
      return COLORS.yellow;
    case 'HIGH':
    case 'BLOCK':
      return COLORS.red;
    default:
      return COLORS.white;
  }
}

/**
 * Render a full review output
 * @param {{risk: string, issues: string[], summary: string}} judgment
 * @param {'ALLOW' | 'WARN' | 'BLOCK'} decision
 * @returns {string}
 */
function render(judgment, decision) {
  const riskColor = getColor(judgment.risk);
  const decisionColor = getColor(decision);

  let output = '';

  // Header
  output += `\n${COLORS.bold}${COLORS.cyan}Git Gandalf Review${COLORS.reset}\n`;
  output += `${COLORS.dim}${'─'.repeat(40)}${COLORS.reset}\n\n`;

  // Risk level
  output += `${COLORS.bold}Risk:${COLORS.reset} ${riskColor}${judgment.risk}${COLORS.reset}\n\n`;

  // Issues (if any)
  if (judgment.issues.length > 0) {
    output += `${COLORS.bold}Issues:${COLORS.reset}\n`;
    for (const issue of judgment.issues) {
      output += `  ${COLORS.yellow}•${COLORS.reset} ${issue}\n`;
    }
    output += '\n';
  }

  // Summary
  if (judgment.summary) {
    output += `${COLORS.bold}Summary:${COLORS.reset} ${judgment.summary}\n\n`;
  }

  // Decision
  output += `${COLORS.dim}${'─'.repeat(40)}${COLORS.reset}\n`;
  output += `${COLORS.bold}Decision:${COLORS.reset} ${decisionColor}${COLORS.bold}${decision}${COLORS.reset}\n`;

  if (decision === 'BLOCK') {
    output += `${COLORS.red}Commit blocked. Fix issues or use --no-verify to bypass.${COLORS.reset}\n`;
  } else if (decision === 'WARN') {
    output += `${COLORS.yellow}Commit allowed with warnings. Please review flagged issues.${COLORS.reset}\n`;
  }

  return output;
}

/**
 * Render a simple message (for empty diff, etc)
 * @param {string} message
 * @returns {string}
 */
function renderMessage(message) {
  return `\n${COLORS.bold}${COLORS.cyan}Git Gandalf Review${COLORS.reset}\n${COLORS.dim}${message}${COLORS.reset}\n`;
}

/**
 * Render a warning message (for LLM failures that don't block)
 * @param {string} message
 * @returns {string}
 */
function renderWarning(message) {
  let output = '';
  output += `\n${COLORS.bold}${COLORS.cyan}Git Gandalf Review${COLORS.reset}\n`;
  output += `${COLORS.dim}${'─'.repeat(40)}${COLORS.reset}\n\n`;
  output += `${COLORS.yellow}${COLORS.bold}WARNING:${COLORS.reset} ${message}\n\n`;
  output += `${COLORS.dim}${'─'.repeat(40)}${COLORS.reset}\n`;
  output += `${COLORS.bold}Decision:${COLORS.reset} ${COLORS.yellow}${COLORS.bold}WARN${COLORS.reset}\n`;
  output += `${COLORS.yellow}Commit allowed without full analysis.${COLORS.reset}\n`;
  return output;
}

/**
 * Render an error message (for failures that block)
 * @param {string} message
 * @returns {string}
 */
function renderError(message) {
  let output = '';
  output += `\n${COLORS.bold}${COLORS.cyan}Git Gandalf Review${COLORS.reset}\n`;
  output += `${COLORS.dim}${'─'.repeat(40)}${COLORS.reset}\n\n`;
  output += `${COLORS.red}${COLORS.bold}ERROR:${COLORS.reset} ${message}\n\n`;
  output += `${COLORS.dim}${'─'.repeat(40)}${COLORS.reset}\n`;
  output += `${COLORS.bold}Decision:${COLORS.reset} ${COLORS.red}${COLORS.bold}BLOCK${COLORS.reset}\n`;
  output += `${COLORS.red}Commit blocked due to error. Use --no-verify to bypass.${COLORS.reset}\n`;
  return output;
}

module.exports = { render, renderMessage, renderWarning, renderError, COLORS };
