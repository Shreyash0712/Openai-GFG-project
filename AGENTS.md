# Repository Guidelines

## Project Structure

The workspace is currently empty apart from this guide. When adding the first project files, document the entry point, supporting modules, tests, and any assets in the README. Group files by purpose and use names that make them easy to find. Keep generated output and local dependency directories out of version control once Git is initialized.

## Build, Test, and Development

The workspace has no build, test, or run commands yet. When adding a toolchain, document the required runtime version, dependency installation, local startup, and verification commands in the README. Show which directory to run each command from and list any required environment variables with example values. Place shared commands in the project's build or package configuration so contributors can run the same checks locally.

## Coding Style and Naming

Use descriptive names for files, modules, and public functions. Follow the indentation and naming conventions established by the first implementation. When introducing a formatter or linter, check in its configuration and document how to run it. Keep formatting-only edits separate from behavior changes so reviewers can see what changed.

## Testing

When adding the first tests, document the framework, test location, naming pattern, and command for running a single test and the full suite. Cover the expected behavior and important failure cases. For bug fixes, add a regression test when the project has a test harness. No coverage threshold is defined yet.

## Commits and Pull Requests

There is no Git history to establish a commit convention. Once Git is initialized, use short, imperative commit summaries such as `Add local setup instructions`. In pull requests, describe the change, record the checks you ran, and link related issues when available. Include screenshots for visible changes.


## Codex competition evidence

Credit substantive Codex assistance in the commit message. Keep the entrant's Git identity and use the trailer `Co-authored-by: Codex <noreply@openai.com>` for work co-authored with Codex. Preserve published history.

For substantial changes, maintain the evidence index under `docs/evidence/`. Record the entrant's decision, a sanitized task summary, the Codex capability used and why, the observed failure or constraint, the change, and the checks actually run. Link the relevant commit or test and distinguish device reports from simulations. Record the displayed model and reasoning effort only when verified. Leave unknown settings explicit. Keep private chats, credentials, pairing codes and personal recordings out of Git.
