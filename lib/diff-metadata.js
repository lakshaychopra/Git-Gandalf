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

/**
 * Extract detailed metadata from a unified diff, including file status
 * @param {string} diff - Raw diff text
 * @returns {{files_changed: number, files: Array<{path: string, status: 'new' | 'modified' | 'deleted' | 'renamed', oldPath?: string}>, lines_added: number, lines_removed: number}}
 */
function extractDetailedMetadata(diff) {
  if (!diff || typeof diff !== 'string') {
    return {
      files_changed: 0,
      files: [],
      lines_added: 0,
      lines_removed: 0
    };
  }

  const filesMap = new Map(); // path -> {status, oldPath?}
  let linesAdded = 0;
  let linesRemoved = 0;

  const lines = diff.split('\n');
  let currentFile = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Match file headers: diff --git a/path b/path
    const diffMatch = line.match(/^diff --git a\/(.+) b\/(.+)$/);
    if (diffMatch) {
      const srcPath = diffMatch[1];
      const destPath = diffMatch[2];
      currentFile = destPath;

      // Initialize with modified status (will be updated if we find specific markers)
      if (!filesMap.has(destPath)) {
        filesMap.set(destPath, { path: destPath, status: 'modified' });
      }
      continue;
    }

    // Check for status markers if we're in a file section
    if (currentFile) {
      if (line.startsWith('new file mode')) {
        filesMap.set(currentFile, { path: currentFile, status: 'new' });
        continue;
      }

      if (line.startsWith('deleted file mode')) {
        filesMap.set(currentFile, { path: currentFile, status: 'deleted' });
        continue;
      }

      if (line.startsWith('rename from ')) {
        const oldPath = line.replace('rename from ', '');
        const existing = filesMap.get(currentFile) || { path: currentFile };
        filesMap.set(currentFile, { ...existing, status: 'renamed', oldPath });
        continue;
      }

      if (line.startsWith('rename to ')) {
        // Already handled by rename from
        continue;
      }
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

  const files = Array.from(filesMap.values()).sort((a, b) => a.path.localeCompare(b.path));

  return {
    files_changed: files.length,
    files,
    lines_added: linesAdded,
    lines_removed: linesRemoved
  };
}

module.exports = { extractMetadata, extractDetailedMetadata };
