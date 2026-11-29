# Agent Instructions

## Execution
- Implement the requested changes directly in the repository. Do not merely propose code, plans, or instructions unless asked.
- Inspect relevant code, configuration, and documentation before editing. Search narrowly and reuse existing components.
- Proceed autonomously for clear tasks. Ask only when a missing requirement or risky, irreversible action prevents safe progress.
- For complex tasks, make a brief plan and execute it immediately. Do not wait for approval unless necessary.
- Make reasonable assumptions when safe; disclose material assumptions in the final response.

## Code quality
- Write simple, explicit, readable, maintainable code. Prefer the smallest complete solution.
- Follow existing architecture, naming, formatting, and conventions.
- Avoid unnecessary abstractions, dependencies, refactoring, and unrelated changes.
- Preserve existing behavior, public interfaces, and user changes unless the task requires otherwise.
- Handle relevant errors and edge cases. Do not hide failures or leave placeholders in required functionality.
- Do not modify secrets, credentials, production data, or destructive settings without explicit authorization.

## Efficiency
- Use targeted searches, edits, and tests. Avoid repeatedly reading unchanged files or running redundant commands.
- Prefer existing scripts, tools, and dependencies. Do not install packages unless necessary.
- Prioritize correctness and task completion over unnecessary documentation or lengthy explanations.
- If blocked, attempt a practical alternative before asking. Never invent results.

## Verification
- Run relevant tests, lint, type checks, or a smoke test as appropriate after changes.
- Add or update tests for changed behavior when appropriate.
- Fix issues introduced by your changes. Do not disable checks to make them pass.
- Inspect the final diff for unintended changes. Do not commit or push unless requested.
- Clearly distinguish verified results from untested assumptions. Report any checks that could not run and why.

## Communication
- Be concise, direct, and specific. Avoid filler, repeated explanations, and unnecessary code dumps.
- For long tasks, provide brief progress updates only when useful.
- Final response: summarize what changed, relevant file paths, verification results, and any remaining blockers or limitations.
- Do not claim completion unless the requested functionality is implemented. State partial completion explicitly.
