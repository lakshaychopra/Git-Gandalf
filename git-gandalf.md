Git Gandalf (Local LLM–Powered Pre-Commit Code Reviewer) 
# P0 Engineering Ticket Plan

This plan intentionally stays boring and linear. Each ticket unlocks exactly one next capability. If a ticket is not done, nothing after it should start.

---

## TICKET 1: Node/Python Entry Point (Single Execution Boundary)

### Scope

Create a single Node.js entry point that represents **the entire public product surface of Git Gandalf**.

Everything flows through this file.

Invocation:

```bash
node gitgandalf.js
```

At this stage, the script does almost nothing, but it establishes the contract we will never break.

Responsibilities:

- Read whatever comes in via STDIN
- Print something human-readable to STDOUT
- Exit with a valid exit code

### Acceptance Criteria

- The following command works without errors:
    
    ```bash
    echo "test diff" | node gitgandalf.js
    ```
    
- Output looks like a review placeholder, for example:
    
    ```
    Git Gandalf Review
    (no analysis yet)
    ```
    
- Process exits with code `0`

### Architectural Boundaries

- This file has zero awareness of git
- No LLM calls
- No filesystem reads or writes
- No environment variables
- Stateless: same input → same output
- This file must never reach into `.git` directly

---

## TICKET 2: Raw Git Hook Wiring (Shell Only)

### Scope

Wire Git Gandalf into git using a **raw pre-commit hook**, not any framework.

File location:

```
.git/hooks/pre-commit
```

The shell script should do the bare minimum:

- Ask git for the staged diff
- Pipe it into the Node script
- Exit with whatever code Node returns

### Hook Implementation

```bash
#!/bin/sh

DIFF=$(git diff --cached)

if [ -z "$DIFF" ]; then
    exit 0
fi

echo "$DIFF" | node gitgandalf.js
exit $?
```

### Acceptance Criteria

- If Node exits with `1`, the commit is blocked
- If Node exits with `0`, the commit proceeds
- `git commit --no-verify` skips the hook entirely
- Hook works on a fresh repo without additional tooling

### Architectural Boundaries

- No business logic in shell
- No parsing or conditionals beyond “is diff empty?”
- No formatting
- Shell script stays tiny and dumb on purpose


## TICKET 3: Diff Intake + Basic Guardrails (Node)

### Scope

Teach the Node script how to safely ingest raw diff text from STDIN.

At this stage, the diff is still opaque text. We only care about handling it responsibly.

Responsibilities:

- Read the entire diff stream
- Normalize line endings
- Enforce a hard size limit (to avoid accidental hangs)

### Acceptance Criteria

- Handles diffs spanning multiple files
- If diff is empty, prints a friendly message and exits `0`
- If diff is unreadable or absurdly large, fails closed with a clear message

Example output:

```
Git Gandalf Review
No staged changes detected. Skipping analysis.
```

### Architectural Boundaries

- No parsing of diff structure
- No git commands here
- No heuristics or assumptions
- This layer only understands “raw text in, raw text out”

---

## TICKET 4: Diff Metadata Extraction

### Scope

Convert the raw diff into **cheap, structural metadata** that can be reasoned about later.

We are not “understanding” code yet. Just counting and labeling.

Expected output shape (internal):

```json
{
		"files_changed": 2,
		"files": ["auth/login.js", "db/user.sql"],
		"lines_added": 42,
		"lines_removed": 12
}
```

### Acceptance Criteria

- Correctly detects added, modified, deleted, and renamed files
- Ignores binary diffs
- Produces the same output every time for the same diff

### Architectural Boundaries

- No language awareness
- No semantic meaning
- No risk judgments
- Pure function, trivial to unit test

## TICKET 5: Local LLM Runner (Node → Local Model)

### Scope

Add a thin Node wrapper around a **locally running LLM**.

Example target:

- `qwen/qwen3-4b-2507` via LM Studio

This layer is strictly plumbing.

Responsibilities:

- Spawn the local LLM process
- Send a prompt via STDIN
- Capture STDOUT
- Enforce a hard timeout

### Acceptance Criteria

- Clear error message if the model is not running
- Timeout produces a controlled WARN outcome
- No retries or fallback models

### Architectural Boundaries

- No prompt construction here
- No output parsing
- No policy decisions
- Treat the LLM like an unreliable external binary

## TICKET 6: LLM-as-Judge Prompt Definition

### Scope

Define Git Gandalf’s **judging contract**.

This is where the LLM is framed as a reviewer, not a chatbot.

Prompt must:

- Explicitly state the role (senior engineer reviewing a commit)
- Include diff metadata + raw diff
- Demand strict JSON output only

Required schema:

```json
{
		"risk": "LOW | MEDIUM | HIGH",
		"issues": ["string"],
		"summary": "string"
}
```

### Acceptance Criteria

- Output must be valid JSON
- Missing or extra fields cause failure
- Prompt text is versioned inline and treated as API surface

### Architectural Boundaries

- No allow/block logic
- No git behavior
- Any prompt change is considered a breaking change

## TICKET 7: Judgment Normalization Layer

### Scope

Convert raw LLM output into a **trusted internal representation**.

This is where we stop trusting the model blindly.

Responsibilities:

- Parse JSON
- Validate enum values
- Reject ambiguity

Normalized internal model:

```json
{
		"risk": "LOW | MEDIUM | HIGH",
		"issues": [],
		"summary": ""
}
```

### Acceptance Criteria

- Any malformed output results in a hard failure
- Empty issues list is allowed
- Risk is mandatory

### Architectural Boundaries

- No heuristics
- No policy logic
- Pure validation and normalization only

## TICKET 8: Policy Decision Engine (Hardcoded)

### Scope

Introduce the only policy Git Gandalf P0 will ever have.

Rules:

- LOW → ALLOW
- MEDIUM → WARN
- HIGH → BLOCK

### Acceptance Criteria

- Exactly one decision is produced
- Decision does not depend on rendering or formatting
- Policy logic lives in its own file

### Architectural Boundaries

- No configuration
- No repo-specific behavior
- No overrides
- This is intentionally boring

## TICKET 9: Terminal Review Renderer

### Scope

Render a clear, opinionated terminal output that explains what happened.

Example:

```makefile
🧙 Git Gandalf Review

Risk: HIGH

Issues:
- Possible auth bypass in retry logic

Decision: BLOCK
```

### Acceptance Criteria

- WARN is visually distinct from ALLOW
- BLOCK explains why the commit failed
- No stack traces or internal errors leak to the user

### Architectural Boundaries

- No file writes
- No state changes
- Rendering only

## TICKET 10: Exit Code Contract

### Scope

Translate the policy decision into a process exit code.

Mapping:

- ALLOW → exit `0`
- WARN → exit `0`
- BLOCK → exit `1`

### Acceptance Criteria

- HIGH risk reliably blocks commits
- WARN allows commit but is visible
- Exit behavior is consistent across retries

### Architectural Boundaries

- No retries
- No interactivity
- No flags or environment toggles

## TICKET 11: Failure Modes & Trust Guarantees

### Scope

Define what Git Gandalf does when things go wrong.

Required behavior:

- LLM not running → WARN
- LLM times out → WARN
- Malformed LLM output → BLOCK
- Internal exception → BLOCK

### Acceptance Criteria

- User always sees *why* a decision happened
- No silent passes
- No partial execution

### Architectural Boundaries

- No telemetry
- No caching
- No fallback models
- Fail loudly, not magically

## TICKET 12: Minimal Install & Usage Documentation

### Scope

Write just enough documentation for someone to get running without help.

Must include:

- Creating `.git/hooks/pre-commit`
- Making it executable
- Required Node version
- How to bypass with `-no-verify`

### Acceptance Criteria

- Fresh repo setup in under 5 minutes
- No assumption of frameworks or tooling
- Limitations are stated clearly

### Architectural Boundaries

- No auto-installers
- No scaffolding scripts
- No roadmap promises


# P0 Definition of Done (Git Gandalf)

Git Gandalf P0 is complete/shipped when:

- A raw git hook calls a Node script
- The Node script reads the staged diff from STDIN
- A local LLM judges the change
- High-risk commits are blocked
- Nothing modifies the working tree
- No frameworks are involved
- Developer trust is preserved
