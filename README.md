# Git Gandalf

Local LLM-powered pre-commit code reviewer. You shall not pass (risky commits).

## Prerequisites

- **Node.js 18+** (for native fetch support)
- **LM Studio** running with a loaded model (e.g., `qwen/qwen3-4b-2507`)
  - Default endpoint: `http://localhost:1234/v1/chat/completions`

## Installation

### One-Time Setup

Clone and link Git Gandalf globally:

```bash
# Clone the repository
git clone <repo-url> ~/git-gandalf
cd ~/git-gandalf

# Link globally (makes 'git-gandalf' command available everywhere)
npm link
```

### Per-Repository Setup

In any git repository you want to protect:

```bash
cd /path/to/your/repo
git-gandalf init
```

That's it! Your commits will now be reviewed.

### Uninstall from a Repository

```bash
git-gandalf remove
```

## CLI Commands

```bash
git-gandalf init      # Install pre-commit hook in current repo
git-gandalf remove    # Remove pre-commit hook from current repo
git-gandalf help      # Show help message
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
├── package.json        # npm package config
├── bin/
│   ├── cli.js          # CLI entry point
│   └── commands/
│       ├── init.js     # Hook installation
│       └── remove.js   # Hook removal
├── lib/
│   ├── review.js       # Core review logic
│   ├── diff-intake.js  # STDIN reading
│   ├── diff-metadata.js # Diff parsing
│   ├── llm-runner.js   # LM Studio client
│   ├── prompt.js       # LLM prompt
│   ├── judgment.js     # Response validation
│   ├── policy.js       # Decision engine
│   └── renderer.js     # Terminal output
├── gitgandalf.js       # Legacy entry point
└── README.md
```

## License

MIT
