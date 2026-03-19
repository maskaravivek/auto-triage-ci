# auto-triage-ci

Reusable GitHub Action that reacts to **failed** GitHub Actions workflow runs (via `workflow_run`) and routes **qualifying, code-fixable failures** to **GitHub Copilot coding agent** by creating a structured issue (and optionally auto-assigning it).

This action is **GitHub-native automation only**:
- No LLM layer
- No OpenAI/Anthropic/model API calls
- No generic agent router

```mermaid
flowchart LR
  A["Failed workflow run"] --> B["workflow_run trigger"]
  B --> C["auto-triage-ci action"]
  C --> D["Fetch run/jobs/logs"]
  D --> E{"Eligible for Copilot?"}
  E -- "Yes" --> F["Create structured issue"]
  F --> G["Auto-detect Copilot assignee"]
  G --> H["Assign issue (best effort)"]
  H --> I["Copilot opens PR"]
  E -- "No" --> J["No issue (default) / Optional triage issue"]
```

## When to use

- Your CI fails and you want **fast, low-friction handoff** to Copilot for predictable fixes.
- You already have (or plan to add) a small `workflow_run` “watcher” workflow that runs after CI completes.

## What it routes in v1 (eligible)

- Lint failures (ESLint/Stylelint/typical “lint failed” outputs)
- Formatting failures (Prettier/typical formatting checks)
- Typecheck/compile failures (TypeScript/compiler/syntax errors)
- Unit test failures (clear stack traces / test summaries)

## What it does NOT auto-route (ineligible)

- Flaky e2e failures (Cypress/Playwright/Selenium patterns)
- Infra/network failures (timeouts, ECONNRESET, DNS)
- Runner outages / disk exhaustion
- Permissions / secrets failures
- Service container boot failures / registry outages

For ineligible failures, the action either does nothing (default) or can create a plain triage issue (`create_issue_for_unqualified_failure: true`).

## Inputs

Required:
- `github_token`

Optional:
- `assign_agent` (default: `true`)
- `create_issue_for_unqualified_failure` (default: `false`)
- `max_log_lines` (default: `200`)

## Outputs

- `created_issue` — `true` if a new issue was created; `false` if reused or none created
- `issue_number` — issue number (empty if none)
- `eligible_for_copilot` — `true` if the failure matched eligible patterns
- `failure_type` — `lint` | `formatting` | `typecheck` | `compile` | `test` | `ineligible` | `unknown`
- `summary` — short summary of what happened (created/reused/skipped)

## Required permissions

In the workflow that runs this action, set:

```yaml
permissions:
  actions: read
  issues: write
```

## Example usage (`workflow_run`)

See `.github/workflows/example-workflow-run.yml`.

Typical consumer pattern:

```yaml
on:
  workflow_run:
    workflows: ["CI"]
    types: [completed]

permissions:
  actions: read
  issues: write

jobs:
  triage:
    if: ${{ github.event.workflow_run.conclusion == 'failure' }}
    runs-on: ubuntu-latest
    steps:
      - uses: your-org/auto-triage-ci@v1
        id: triage
        with:
          github_token: ${{ secrets.GITHUB_TOKEN }}
      - run: echo "${{ steps.triage.outputs.summary }}"
```

## Copilot auto-detection (assignee)

This action avoids requiring a `copilot_assignee` input.

Best-effort detection strategy:
1. Inspect recent issues in the repo and find the most common assignee whose login contains `copilot` (e.g. `github-copilot[bot]`).
2. If that fails, check repo collaborators for a `copilot`-like account.
3. If no Copilot account can be detected, the issue is created **unassigned** (and the `summary` output notes the result).

## Duplicate detection

To avoid creating duplicate issues for the same failure, the action:
- Builds a normalized failure signature from workflow/job/step/failure-type and the primary error line
- Hashes it together with the commit SHA
- Embeds the dedupe key in the issue body as an HTML comment
- Searches for an open issue containing that key before creating a new one

If a duplicate open issue exists, the action **reuses** it and returns outputs accordingly.

## How it decides eligibility

The classifier is **rules-based** (no AI). It scans job/step names and a trimmed log excerpt for known patterns:
- Eligible patterns: lint/format/typecheck/compile/unit-test
- Ineligible patterns: infra/network/runner/permissions/e2e/service-container

This is intentionally conservative in v1.

## Development

```bash
npm ci
npm test
npm run bundle
```

The action entrypoint is `dist/index.js` (generated via `@vercel/ncc`).

