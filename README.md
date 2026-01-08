# Git Gandalf

Local LLM-powered pre-commit code reviewer. You shall not pass (risky commits).

## Prerequisites

- **Node.js 18+** (for native fetch support)
- **LM Studio** running with a loaded model (e.g., `qwen/qwen3-4b-2507`)
  - Default endpoint: `http://localhost:1234/v1/chat/completions`

## Installation

1. Clone or copy Git Gandalf to your machine:
   ```bash
   git clone <repo-url> ~/git-gandalf
   ```

2. Copy the pre-commit hook to your repository:
   ```bash
   cp ~/git-gandalf/hooks/pre-commit .git/hooks/pre-commit
   chmod +x .git/hooks/pre-commit
   ```

3. Edit the hook to point to gitgandalf.js:
   ```bash
   # In .git/hooks/pre-commit, set:
   GANDALF_PATH="/path/to/gitgandalf.js"
   ```

## Usage

Just commit as normal:
```bash
git add .
git commit -m "Your commit message"
```

Git Gandalf will:
1. Capture your staged changes
2. Send them to your local LLM for review
3. Display a risk assessment
4. Block HIGH-risk commits (exit code 1)

### Bypass

To skip the review (emergencies only):
```bash
git commit --no-verify -m "Your commit message"
```

## Risk Levels

| Risk | Decision | Exit Code | Meaning |
|------|----------|-----------|---------|
| LOW | ALLOW | 0 | Safe changes (docs, formatting, tests) |
| MEDIUM | WARN | 0 | Notable changes (features, logic) |
| HIGH | BLOCK | 1 | Dangerous changes (security, auth, data) |

## Failure Behavior

Git Gandalf fails gracefully:

| Situation | Decision | Commits |
|-----------|----------|---------|
| LLM not running | WARN | Allowed |
| LLM timeout (30s) | WARN | Allowed |
| Malformed LLM response | BLOCK | Blocked |
| Internal error | BLOCK | Blocked |
| Diff too large (>100KB) | BLOCK | Blocked |

## Limitations

- Requires LM Studio running locally
- No cloud fallback
- No configuration options (by design)
- Single prompt, single model
- No caching or history

## Project Structure

```
Git-Gandalf/
├── gitgandalf.js       # Entry point
├── lib/
│   ├── diff-intake.js  # STDIN reading
│   ├── diff-metadata.js # Diff parsing
│   ├── llm-runner.js   # LM Studio client
│   ├── prompt.js       # LLM prompt
│   ├── judgment.js     # Response validation
│   ├── policy.js       # Decision engine
│   └── renderer.js     # Terminal output
├── hooks/
│   └── pre-commit      # Shell hook template
└── README.md
```

## License

MIT
