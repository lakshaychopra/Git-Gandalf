/**
 * Git Gandalf Review Module
 *
 * Core review logic extracted from gitgandalf.js.
 * Reads diff from STDIN, calls LLM, outputs judgment.
 *
 * Failure Modes:
 * - LLM not running → WARN (exit 0)
 * - LLM timeout → WARN (exit 0)
 * - Malformed LLM output → BLOCK (exit 1)
 * - Internal exception → BLOCK (exit 1)
 * - Empty diff → skip (exit 0)
 */

const { readDiff } = require('./diff-intake');
const { extractDetailedMetadata } = require('./diff-metadata');
const { getStagedFileContents } = require('./file-content');
const { callLLM } = require('./llm-runner');
const { buildPrompt, getSystemPrompt } = require('./prompt');
const { parseJudgment } = require('./judgment');
const { decide, getExitCode } = require('./policy');
const { render, renderMessage, renderWarning, renderError } = require('./renderer');

async function review() {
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

  // 3. Extract metadata (with file status info)
  const metadata = extractDetailedMetadata(diff);

  // 4. Retrieve staged file contents for context
  const filePaths = metadata.files.map(f => f.path);
  const fileResult = await getStagedFileContents(filePaths, diff);

  if (!fileResult.ok) {
    // File retrieval failed - warn but continue with diff-only analysis
    console.log(renderWarning(`Could not retrieve file contents: ${fileResult.error}. Proceeding with diff-only analysis.`));
  }

  // 5. Build prompt with file contents
  const systemPrompt = getSystemPrompt();
  const fileContents = fileResult.ok ? fileResult.files : [];
  const userPrompt = buildPrompt(metadata, diff, fileContents);

  // 6. Call LLM
  const llmResult = await callLLM(systemPrompt, userPrompt);

  if (!llmResult.ok) {
    // LLM failure → WARN, don't block
    console.log(renderWarning(llmResult.error));
    process.exit(0);
  }

  // 7. Parse and validate judgment
  const parseResult = parseJudgment(llmResult.response);

  if (!parseResult.ok) {
    // Malformed response → BLOCK (fail closed)
    console.log(renderError(`Malformed LLM response: ${parseResult.error}`));
    process.exit(1);
  }

  // 8. Apply policy
  const decision = decide(parseResult.judgment.risk);

  // 9. Render output
  console.log(render(parseResult.judgment, decision));

  // 10. Exit with appropriate code
  process.exit(getExitCode(decision));
}

/**
 * Run the review process with top-level error handling
 */
function run() {
  review().catch((err) => {
    console.log(renderError(`Internal error: ${err.message}`));
    process.exit(1);
  });
}

module.exports = { run, review };
