/**
 * LLM Prompt Definition Module
 *
 * Defines Git Gandalf's judging contract.
 * The LLM is framed as a reviewer, not a chatbot.
 * Prompt changes are considered breaking changes.
 *
 * PROMPT VERSION: 1.0.0
 */

const SYSTEM_PROMPT = `You are a senior software engineer performing a code review on a git commit.

Your task is to assess the RISK level of this change and identify any issues.

IMPORTANT INSTRUCTIONS:
1. Respond with ONLY valid JSON - no markdown, no explanation, no code blocks
2. Use this exact schema:
{
  "risk": "LOW" | "MEDIUM" | "HIGH",
  "issues": ["string"],
  "summary": "string"
}

RISK LEVEL DEFINITIONS:
- LOW: Safe changes - documentation, formatting, simple refactors, adding tests
- MEDIUM: Moderate changes - new features, logic changes, dependency updates
- HIGH: Dangerous changes - security-sensitive code, authentication/authorization, database migrations, financial logic, deletion of safety checks, hardcoded secrets

FOCUS ON:
- Security vulnerabilities (auth bypass, injection, exposure of secrets)
- Logic errors that could cause data loss or corruption
- Breaking changes to APIs or interfaces
- Removal of validation or safety checks

DO NOT FLAG:
- Style preferences
- Minor optimizations
- Missing comments
- Test coverage (unless tests are being removed)

If no significant issues are found, return LOW risk with an empty issues array.`;

/**
 * Build the user prompt with diff metadata and raw diff
 * @param {{files_changed: number, files: string[], lines_added: number, lines_removed: number}} metadata
 * @param {string} rawDiff
 * @returns {string}
 */
function buildPrompt(metadata, rawDiff) {
  const metadataSection = `COMMIT METADATA:
- Files changed: ${metadata.files_changed}
- Files: ${metadata.files.join(', ') || '(none)'}
- Lines added: ${metadata.lines_added}
- Lines removed: ${metadata.lines_removed}`;

  return `${metadataSection}

DIFF:
\`\`\`
${rawDiff}
\`\`\`

Analyze this diff and respond with JSON only.`;
}

/**
 * Get the system prompt
 * @returns {string}
 */
function getSystemPrompt() {
  return SYSTEM_PROMPT;
}

module.exports = { buildPrompt, getSystemPrompt, SYSTEM_PROMPT };
