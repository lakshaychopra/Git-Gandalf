#!/usr/bin/env node

/**
 * Git Gandalf - Local LLM-Powered Pre-Commit Code Reviewer
 *
 * Entry point. Reads diff from STDIN, outputs review, exits with code.
 * This file orchestrates all modules but contains no business logic itself.
 *
 * Failure Modes:
 * - LLM not running → WARN (exit 0)
 * - LLM timeout → WARN (exit 0)
 * - Malformed LLM output → BLOCK (exit 1)
 * - Internal exception → BLOCK (exit 1)
 * - Empty diff → skip (exit 0)
 */

const { readDiff } = require('./lib/diff-intake');
const { extractMetadata } = require('./lib/diff-metadata');
const { callLLM } = require('./lib/llm-runner');
const { buildPrompt, getSystemPrompt } = require('./lib/prompt');
const { parseJudgment } = require('./lib/judgment');
const { decide, getExitCode } = require('./lib/policy');
const { render, renderMessage, renderWarning, renderError } = require('./lib/renderer');

async function main() {
  // 1. Read diff from STDIN
  const { ok: readOk, diff, error: readError } = await readDiff();

  if (!readOk) {
    console.log(renderError(readError));
    process.exit(1);
  }

  // 2. Handle empty diff
  if (!diff) {
    console.log(renderMessage('No staged changes detected. Skipping analysis.'));
    process.exit(0);
  }

  // 3. Extract metadata
  const metadata = extractMetadata(diff);

  // 4. Build prompt
  const systemPrompt = getSystemPrompt();
  const userPrompt = buildPrompt(metadata, diff);

  // 5. Call LLM
  const llmResult = await callLLM(systemPrompt, userPrompt);

  if (!llmResult.ok) {
    // LLM failure → WARN, don't block
    console.log(renderWarning(llmResult.error));
    process.exit(0);
  }

  // 6. Parse and validate judgment
  const parseResult = parseJudgment(llmResult.response);

  if (!parseResult.ok) {
    // Malformed response → BLOCK (fail closed)
    console.log(renderError(`Malformed LLM response: ${parseResult.error}`));
    process.exit(1);
  }

  // 7. Apply policy
  const decision = decide(parseResult.judgment.risk);

  // 8. Render output
  console.log(render(parseResult.judgment, decision));

  // 9. Exit with appropriate code
  process.exit(getExitCode(decision));
}

// Top-level error handler - fail closed
main().catch((err) => {
  console.log(renderError(`Internal error: ${err.message}`));
  process.exit(1);
});
