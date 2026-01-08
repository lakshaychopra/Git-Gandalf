/**
 * Policy Decision Engine
 *
 * The only policy Git Gandalf P0 will ever have.
 * Intentionally boring - no configuration, no overrides.
 */

/**
 * Map risk level to decision
 * @param {'LOW' | 'MEDIUM' | 'HIGH'} risk
 * @returns {'ALLOW' | 'WARN' | 'BLOCK'}
 */
function decide(risk) {
  switch (risk) {
    case 'LOW':
      return 'ALLOW';
    case 'MEDIUM':
      return 'WARN';
    case 'HIGH':
      return 'BLOCK';
    default:
      // Fail closed on unknown risk
      return 'BLOCK';
  }
}

/**
 * Get exit code for a decision
 * @param {'ALLOW' | 'WARN' | 'BLOCK'} decision
 * @returns {number}
 */
function getExitCode(decision) {
  return decision === 'BLOCK' ? 1 : 0;
}

module.exports = { decide, getExitCode };
