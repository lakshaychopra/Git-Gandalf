/**
 * Diff Intake Module
 *
 * Reads diff from STDIN with validation:
 * - Auto-detects when no STDIN is provided
 * - Normalizes line endings (CRLF → LF)
 * - Enforces size limit (100KB)
 * - Handles empty input gracefully
 */

const { execSync } = require('child_process');
const fs = require('fs');

const MAX_DIFF_SIZE = 100 * 1024; // 100KB

/**
 * Check if STDIN has data being piped to it
 * @returns {boolean}
 */
function hasStdinData() {
  try {
    // If STDIN is a TTY, no data is being piped
    if (process.stdin.isTTY) {
      return false;
    }

    // Check if fd 0 (stdin) is a pipe or regular file
    const stat = fs.fstatSync(0);
    return stat.isFIFO() || stat.isFile();
  } catch {
    return false;
  }
}

/**
 * Get staged diff directly from git
 * @returns {{ok: boolean, diff: string, error?: string}}
 */
function getGitDiff() {
  try {
    const diff = execSync('git diff --cached', {
      encoding: 'utf8',
      maxBuffer: MAX_DIFF_SIZE + 1024
    });
    return { ok: true, diff: diff.trim() };
  } catch (err) {
    return {
      ok: false,
      diff: '',
      error: 'Not in a git repository or git not available'
    };
  }
}

/**
 * Read and validate diff from STDIN or auto-fetch from git
 * @returns {Promise<{ok: boolean, diff: string, error?: string}>}
 */
async function readDiff() {
  // If no data is being piped, get staged diff automatically
  if (!hasStdinData()) {
    return getGitDiff();
  }

  // Otherwise, read from STDIN (for hook/pipe compatibility)
  return new Promise((resolve) => {
    let data = '';
    let size = 0;

    process.stdin.setEncoding('utf8');

    process.stdin.on('readable', () => {
      let chunk;
      while ((chunk = process.stdin.read()) !== null) {
        size += Buffer.byteLength(chunk, 'utf8');

        if (size > MAX_DIFF_SIZE) {
          // Stop reading but don't error yet - drain the stream first
          process.stdin.destroy();
          resolve({
            ok: false,
            diff: '',
            error: `Diff exceeds maximum size of ${MAX_DIFF_SIZE / 1024}KB. Stage fewer changes or use --no-verify.`
          });
          return;
        }

        data += chunk;
      }
    });

    process.stdin.on('end', () => {
      // Normalize line endings: CRLF → LF
      const normalized = data.replace(/\r\n/g, '\n');

      // Trim whitespace
      const trimmed = normalized.trim();

      resolve({
        ok: true,
        diff: trimmed
      });
    });

    process.stdin.on('error', (err) => {
      resolve({
        ok: false,
        diff: '',
        error: `Failed to read input: ${err.message}`
      });
    });
  });
}

module.exports = { readDiff, MAX_DIFF_SIZE };
