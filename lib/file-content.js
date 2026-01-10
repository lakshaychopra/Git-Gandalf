/**
 * File Content Retrieval Module
 *
 * Retrieves staged file contents for enhanced LLM analysis.
 * Uses `git show :path` to get the staged version of files.
 *
 * Limits:
 * - MAX_FILE_SIZE: 50KB per file
 * - MAX_TOTAL_SIZE: 200KB total context
 */

const { execSync } = require('child_process');
const path = require('path');

const MAX_FILE_SIZE = 50 * 1024;      // 50KB per file
const MAX_TOTAL_SIZE = 200 * 1024;    // 200KB total context

// Binary file extensions to skip
const BINARY_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.ico', '.webp', '.bmp', '.svg',
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
  '.zip', '.tar', '.gz', '.rar', '.7z',
  '.exe', '.dll', '.so', '.dylib',
  '.woff', '.woff2', '.ttf', '.eot', '.otf',
  '.mp3', '.mp4', '.wav', '.avi', '.mov', '.mkv',
  '.pyc', '.class', '.o', '.a',
  '.lock', '.sqlite', '.db'
]);

/**
 * Check if a file is binary based on extension
 * @param {string} filePath
 * @returns {boolean}
 */
function isBinaryFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return BINARY_EXTENSIONS.has(ext);
}

/**
 * Detect file status from diff content
 * @param {string} filePath
 * @param {string} diff
 * @returns {'new' | 'modified' | 'deleted' | 'renamed'}
 */
function getFileStatus(filePath, diff) {
  const lines = diff.split('\n');
  let inFileSection = false;

  for (const line of lines) {
    // Match file header
    const diffMatch = line.match(/^diff --git a\/(.+) b\/(.+)$/);
    if (diffMatch) {
      // Check if this is our file (either source or destination)
      if (diffMatch[2] === filePath || diffMatch[1] === filePath) {
        inFileSection = true;
        continue;
      } else if (inFileSection) {
        // We've moved past our file's section
        break;
      }
    }

    if (inFileSection) {
      if (line.startsWith('new file mode')) {
        return 'new';
      }
      if (line.startsWith('deleted file mode')) {
        return 'deleted';
      }
      if (line.startsWith('rename from ') || line.startsWith('rename to ')) {
        return 'renamed';
      }
    }
  }

  return 'modified';
}

/**
 * Get the old path for a renamed file
 * @param {string} filePath - The new path
 * @param {string} diff
 * @returns {string | null}
 */
function getOldPath(filePath, diff) {
  const lines = diff.split('\n');
  let inFileSection = false;

  for (const line of lines) {
    const diffMatch = line.match(/^diff --git a\/(.+) b\/(.+)$/);
    if (diffMatch) {
      if (diffMatch[2] === filePath) {
        inFileSection = true;
        continue;
      } else if (inFileSection) {
        break;
      }
    }

    if (inFileSection) {
      const renameMatch = line.match(/^rename from (.+)$/);
      if (renameMatch) {
        return renameMatch[1];
      }
    }
  }

  return null;
}

/**
 * Get staged content for a single file
 * @param {string} filePath
 * @returns {{content: string | null, size: number, reason?: string}}
 */
function getStagedContent(filePath) {
  try {
    const content = execSync(`git show ":${filePath}"`, {
      encoding: 'utf8',
      maxBuffer: MAX_FILE_SIZE + 1024,
      stdio: ['pipe', 'pipe', 'pipe']
    });

    const size = Buffer.byteLength(content, 'utf8');

    if (size > MAX_FILE_SIZE) {
      return {
        content: null,
        size: size,
        reason: `File too large (${Math.round(size / 1024)}KB > ${Math.round(MAX_FILE_SIZE / 1024)}KB limit)`
      };
    }

    return { content, size };
  } catch (err) {
    // File might be deleted, binary, or other issue
    return {
      content: null,
      size: 0,
      reason: 'Could not retrieve staged content'
    };
  }
}

/**
 * Select files within budget, prioritizing smaller files
 * @param {Array<{path: string, content: string | null, size: number, status: string, reason?: string, oldPath?: string}>} files
 * @param {number} budget
 * @returns {{files: Array, truncated: boolean}}
 */
function selectFilesWithinBudget(files, budget = MAX_TOTAL_SIZE) {
  // Separate files with content from those without
  const filesWithContent = files.filter(f => f.content !== null);
  const filesWithoutContent = files.filter(f => f.content === null);

  // Sort by size (smallest first)
  const sorted = [...filesWithContent].sort((a, b) => a.size - b.size);

  const selected = [];
  let totalSize = 0;
  let truncated = false;

  for (const file of sorted) {
    if (totalSize + file.size <= budget) {
      selected.push(file);
      totalSize += file.size;
    } else {
      truncated = true;
      selected.push({
        ...file,
        content: null,
        reason: 'Skipped: context limit reached'
      });
    }
  }

  // Add files without content (deleted, binary, etc.)
  for (const file of filesWithoutContent) {
    selected.push(file);
  }

  // Sort back to original order (by path)
  selected.sort((a, b) => a.path.localeCompare(b.path));

  return { files: selected, truncated };
}

/**
 * Retrieve staged file contents for modified files
 * @param {string[]} filePaths - List of file paths from diff metadata
 * @param {string} diff - Raw diff to determine file status
 * @returns {Promise<{ok: boolean, files: Array<{path: string, status: string, content: string | null, reason?: string, size: number, oldPath?: string}>, truncated: boolean, error?: string}>}
 */
async function getStagedFileContents(filePaths, diff) {
  try {
    const fileResults = [];

    for (const filePath of filePaths) {
      const status = getFileStatus(filePath, diff);

      // Skip binary files
      if (isBinaryFile(filePath)) {
        fileResults.push({
          path: filePath,
          status,
          content: null,
          reason: 'Binary file',
          size: 0
        });
        continue;
      }

      // Skip deleted files (diff shows removed lines)
      if (status === 'deleted') {
        fileResults.push({
          path: filePath,
          status,
          content: null,
          reason: 'File deleted',
          size: 0
        });
        continue;
      }

      // Get staged content
      const { content, size, reason } = getStagedContent(filePath);

      const fileResult = {
        path: filePath,
        status,
        content,
        size,
        reason
      };

      // Add old path for renamed files
      if (status === 'renamed') {
        const oldPath = getOldPath(filePath, diff);
        if (oldPath) {
          fileResult.oldPath = oldPath;
        }
      }

      fileResults.push(fileResult);
    }

    // Apply budget limits
    const { files, truncated } = selectFilesWithinBudget(fileResults);

    return {
      ok: true,
      files,
      truncated
    };
  } catch (err) {
    return {
      ok: false,
      files: [],
      truncated: false,
      error: err.message
    };
  }
}

module.exports = {
  getStagedFileContents,
  getFileStatus,
  isBinaryFile,
  MAX_FILE_SIZE,
  MAX_TOTAL_SIZE
};
