# Product

<!-- impeccable:product-schema 1 -->

> Inferred from the owner's brief ("use the default choices"; the owner is away and asked for the work to continue without them); no interview was run. Facts marked (inferred) are open to correction.

## Platform

web

## Stack

delegated: a TypeScript core package (reads `terraform show -json`, builds a masked attribute diff, runs review rules, writes a Markdown comment) that runs in the browser, in a Node CLI and in tests. React + Vite frontend, static. A small Go API stores shared reviews (findings, never plans) for 30 days in Neon Postgres. Gemini is called from the browser with the user's own key.

## Users

Engineers reviewing an infrastructure pull request: platform and DevOps engineers, and application engineers who own a service's Terraform but do not read plans every day. Leads who approve infrastructure changes and want to know what could be lost before they click approve. (inferred)

## Product Purpose

Radius turns a Terraform plan into a review: what it destroys or replaces that holds data, which destroy-and-create pairs are renames missing a `moved` block, where network access or permissions widen, which safeguards turn off. It gives a verdict (hold, review, routine), each finding with its evidence and fix, a map of every changed resource, and a comment to paste into the pull request. Success: in under a minute a reviewer knows whether the plan can lose data or open access, and what to ask the author to change.

## Positioning

Plan reviews today are the raw `terraform plan` text, Atlantis comments of that text, or policy engines that need rules written first and judge the end state. `tfautomv` writes `moved` blocks but reviews nothing else. Radius needs no setup, judges the transition, and never sends the plan anywhere.

## Operating Context

A browser tab beside the pull request on a laptop, plan JSON from CI or a local `terraform show -json`. The comment or a shared link goes back into the pull request. In CI the same review runs as `radius check --fail-on hold`.

## Capabilities and Constraints

- Plans up to 50 MB and 20,000 resource changes, reviewed in the page in well under a second for typical plans.
- The plan never leaves the tab. Sensitive values are masked before anything is shown, shared or explained.
- Built-in examples are hand-written plans and must be labelled as examples.
- Shared reviews expire after 30 days and can be deleted by their creator; attribute values can be left out.
- AI is optional and uses the user's own Gemini key; it sees findings and addresses, never values.

## Evidence on Hand

No users or testimonials. The rules are fixed by tests (for example: the orders example holds on a replaced database, SSH open to the world and a queue rename without a moved block; a tags-only plan is routine).

## Product Principles

1. The verdict and the worst finding lead; routine changes stay quiet.
2. Every finding shows its evidence: the attribute, before and after.
3. Say what to do, with the exact block or setting to change.
4. The plan stays on the machine; nothing secret is ever shown.

## Accessibility & Inclusion

WCAG 2.2 AA. Severities and actions (create, update, replace, destroy) are never colour-only: each has a word or a symbol. Keyboard reachable map and findings list; reduced motion respected.
