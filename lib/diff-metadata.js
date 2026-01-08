/**
 * Diff Metadata Extraction Module
 *
 * Parses unified diff format to extract structural metadata.
 * Pure function - no side effects, no language awareness.
 */

/**
 * Extract metadata from a unified diff
 * @param {string} diff - Raw diff text
 * @returns {{files_changed: number, files: string[], lines_added: number, lines_removed: number}}
 */
function extractMetadata(diff) {
  if (!diff || typeof diff !== 'string') {
    return {
      files_changed: 0,
      files: [],
      lines_added: 0,
      lines_removed: 0
    };
  }

  const files = new Set();
  let linesAdded = 0;
  let linesRemoved = 0;

  const lines = diff.split('\n');

  for (const line of lines) {
    // Match file headers: diff --git a/path b/path
    const diffMatch = line.match(/^diff --git a\/(.+) b\/(.+)$/);
    if (diffMatch) {
      // Use the destination path (b/...) as the canonical file name
      // This handles renames correctly
      files.add(diffMatch[2]);
      continue;
    }

    // Skip binary file diffs
    if (line.startsWith('Binary files ')) {
      continue;
    }

    // Count added lines (lines starting with + but not +++)
    if (line.startsWith('+') && !line.startsWith('+++')) {
      linesAdded++;
      continue;
    }

    // Count removed lines (lines starting with - but not ---)
    if (line.startsWith('-') && !line.startsWith('---')) {
      linesRemoved++;
      continue;
    }
  }

  return {
    files_changed: files.size,
    files: Array.from(files).sort(),
    lines_added: linesAdded,
    lines_removed: linesRemoved
  };
}

module.exports = { extractMetadata };
