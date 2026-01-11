# Git Gandalf

LLM-powered pre-commit code reviewer. You shall not pass (risky commits).

## Features

- **Multi-provider support** - Local (LM Studio, Ollama) or cloud (Claude, OpenAI, Gemini)
- **Interactive setup** - Guided configuration wizard
- **Secure credentials** - API keys stored safely in ~/.config/git-gandalf/secrets.json
- **Health checks** - Verify your setup with `git-gandalf doctor`

## Quick Start

```bash
# 1. Clone and link globally
git clone <repo-url> ~/git-gandalf
cd ~/git-gandalf
npm link

# 2. Configure (in any git repo)
cd /path/to/your/repo
git-gandalf config

# Done! Your commits will now be reviewed.
```

The config wizard will:
1. Let you select a provider
2. Set up authentication (API key or local server)
3. Choose a model
4. Install the pre-commit hook automatically

## Supported Providers

### Local Providers (Free, Private)

| Provider | Description | Setup |
|----------|-------------|-------|
| **LM Studio** | OpenAI-compatible local server | Run LM Studio, load a model |
| **Ollama** | Local LLM with model management | `ollama pull llama3.2` |

### Cloud Providers (API Key Required)

| Provider | Models | API Key |
|----------|--------|---------|
| **Claude** | Fetched from API | ANTHROPIC_API_KEY |
| **OpenAI** | Fetched from API | OPENAI_API_KEY |
| **Gemini** | Fetched from API | GEMINI_API_KEY |

Models are automatically fetched from each provider's API during configuration.

## CLI Commands

```bash
git-gandalf config    # Interactive setup wizard
git-gandalf doctor    # Verify configuration and connectivity
git-gandalf init      # Install pre-commit hook (manual)
git-gandalf remove    # Remove pre-commit hook
git-gandalf review    # Review diff from stdin
git-gandalf help      # Show help
```

## Configuration

### Global Config (all repositories)
```
~/.config/git-gandalf/config.json
```

### Local Config (per-repository, overrides global)
```
.git-gandalf.json
```

### API Keys

API keys are stored securely in:
```
~/.config/git-gandalf/secrets.json  (mode 600)
```

Or set via environment variables:
```bash
export ANTHROPIC_API_KEY=sk-ant-...
export OPENAI_API_KEY=sk-...
export GEMINI_API_KEY=...
```

### Example Config

```json
{
  "provider": "claude",
  "model": "claude-sonnet-4-20250514"
}
```

## Usage

Just commit as normal:
```bash
git add .
git commit -m "Your commit message"
```

Git Gandalf will:
1. Capture your staged changes
2. Send them to your configured LLM for review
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
| LLM timeout | WARN | Allowed |
| Malformed LLM response | BLOCK | Blocked |
| Internal error | BLOCK | Blocked |
| Diff too large (>100KB) | BLOCK | Blocked |

## Project Structure

```
Git-Gandalf/
├── package.json
├── bin/
│   ├── cli.js              # CLI entry point
│   └── commands/
│       ├── init.js         # Hook installation
│       ├── remove.js       # Hook removal
│       ├── config.js       # Config wizard command
│       └── doctor.js       # Health check command
├── lib/
│   ├── config.js           # Configuration loading
│   ├── config-wizard.js    # Interactive setup
│   ├── hook-installer.js   # Pre-commit hook logic
│   ├── review.js           # Core review logic
│   ├── diff-intake.js      # STDIN reading
│   ├── diff-metadata.js    # Diff parsing
│   ├── prompt.js           # LLM prompt
│   ├── judgment.js         # Response validation
│   ├── policy.js           # Decision engine
│   ├── renderer.js         # Terminal output
│   └── providers/
│       ├── base-provider.js  # Provider interface
│       ├── index.js          # Provider factory
│       ├── lmstudio.js       # LM Studio provider
│       ├── ollama.js         # Ollama provider
│       ├── claude.js         # Claude provider
│       ├── openai.js         # OpenAI provider
│       └── gemini.js         # Gemini provider
└── README.md
```

## License

MIT
