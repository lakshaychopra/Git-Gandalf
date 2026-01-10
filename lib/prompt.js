/**
 * LLM Prompt Definition Module
 *
 * Defines Git Gandalf's judging contract.
 * The LLM is framed as a reviewer, not a chatbot.
 * Prompt changes are considered breaking changes.
 *
 * PROMPT VERSION: 2.0.0
 */

const SYSTEM_PROMPT = `You are a senior software engineer performing a code review on a git commit.

You are provided with:
1. COMMIT METADATA - Summary of files and line changes
2. FULL FILE CONTENTS - Complete source of modified files (for understanding context)
3. DIFF - The actual changes being committed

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

CONTEXT-AWARE ANALYSIS:
When reviewing, consider the full file context:
- Functions/methods being removed: Are they called or used elsewhere in the file?
- Variables being deleted: Are they referenced later in the code?
- Security patterns: Does the file handle auth, secrets, passwords, or sensitive data?
- Breaking changes: Do modifications break existing interfaces or contracts?
- Error handling: Is error handling being removed or weakened?
- Dead code detection: Is the removed code actually unused, or is it still needed?

FOCUS ON:
- Security vulnerabilities (auth bypass, injection, exposure of secrets)
- Logic errors that could cause data loss or corruption
- Breaking changes to APIs or interfaces
- Removal of validation or safety checks
- Removing code that is still referenced or used in the file

DO NOT FLAG:
- Style preferences
- Minor optimizations
- Missing comments
- Test coverage (unless tests are being removed)
- Legitimate refactoring that preserves functionality

If no significant issues are found, return LOW risk with an empty issues array.`;

/**
 * Build the user prompt with diff metadata, file contents, and raw diff
 * @param {{files_changed: number, files: Array<{path: string, status: string}> | string[], lines_added: number, lines_removed: number}} metadata
 * @param {string} rawDiff
 * @param {Array<{path: string, status: string, content: string | null, reason?: string}>} [fileContents]
 * @returns {string}
 */
function buildPrompt(metadata, rawDiff, fileContents = []) {
  // Handle both old format (string[]) and new format (object[])
  const filesList = metadata.files.map(f => typeof f === 'string' ? f : f.path).join(', ') || '(none)';

  const metadataSection = `COMMIT METADATA:
- Files changed: ${metadata.files_changed}
- Files: ${filesList}
- Lines added: ${metadata.lines_added}
- Lines removed: ${metadata.lines_removed}`;

  // Build file contents section if provided
  let fileContentsSection = '';
  if (fileContents && fileContents.length > 0) {
    fileContentsSection = '\n\nFULL FILE CONTENTS:';
    for (const file of fileContents) {
      const statusLabel = file.status ? ` [${file.status}]` : '';
      fileContentsSection += `\n\n--- ${file.path}${statusLabel} ---`;
      if (file.content) {
        fileContentsSection += `\n\`\`\`\n${file.content}\n\`\`\``;
      } else {
        fileContentsSection += `\n(${file.reason || 'Content not available'})`;
      }
    }
  }

  return `${metadataSection}
${fileContentsSection}

DIFF:
\`\`\`
${rawDiff}
\`\`\`

Analyze this commit using both the full file context and the diff. Respond with JSON only.`;
}

/**
 * Get the system prompt
 * @returns {string}
 */
function getSystemPrompt() {
  return SYSTEM_PROMPT;
}

module.exports = { buildPrompt, getSystemPrompt, SYSTEM_PROMPT };
