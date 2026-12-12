# Architecture

Radius reads the JSON form of a Terraform plan and lists what in it can hurt: data that is destroyed or replaced, renames that will delete the real object, access that widens, and safeguards that are turned off. The review runs in the browser or in the CLI. A small server stores shared reviews so a link can go in a pull request.

```
plan.json ─► core/plan.ts ─► core/diff.ts ─► core/rules.ts ─► core/report.ts ─► page / CLI / Markdown
 (terraform     parse and       attribute       findings,        counts, verdict,
  show -json)   check shape     leaves, masked  worst first      comment
                                                       │
                                     core/share.ts ────┴──► POST /api/reviews (Go, Neon)
                                     findings only, rebuilt from known fields
```

## Parts

**core** (TypeScript, no dependencies). The page and the CLI run the same code.

- `plan.ts` reads `terraform show -json` output (format 1.x). It keeps `resource_changes` and drops data sources. A no-op with a `previous_address` is a move. Errors tell the person which command to run, because the commonest mistake is pasting the text output of `terraform plan`.
- `diff.ts` flattens before and after into leaves. Terraform's `before_sensitive` and `after_sensitive` masks are applied here, once: every later step, the page, the comment, the share link and Explain, sees `(sensitive)` and never the value. Values compare before masking, so a changed secret still shows as a change.
- `rules.ts` holds the review rules. Each finding has a rule, a severity (hold, review, note), the resource, a title, the evidence and, for renames, a `moved` block.
- `report.ts` counts actions, sets the verdict (hold if any finding holds) and writes the Markdown comment.
- `share.ts` builds and checks the shared document.
- `cli.ts` is `radius check plan.json`, with `--fail-on` for CI.

**web** (React, Vite). The plan is read from a paste, a dropped file or a built-in example and never leaves the tab. Explain sends findings to Gemini with the user's own key.

**server** (Go, standard library plus pgx). Three routes: create, read and delete a shared review. Same design as the other projects in this repository: a delete key returned once and stored hashed, an origin allow-list, a body limit, per-address rate limits and a 30-day expiry.

## Decisions

The reasons behind the main choices are in `docs/adr/`:

1. [Review in the browser](adr/0001-review-in-the-browser.md)
2. [Rules, not a policy engine](adr/0002-rules-not-a-policy-engine.md)
3. [Finding renames](adr/0003-finding-renames.md)
4. [Sharing findings, not plans](adr/0004-sharing-findings-not-plans.md)
5. [Explain with the user's key](adr/0005-explain-with-the-users-key.md)
6. [Schema owner and app role](adr/0006-schema-owner-and-app-role.md)

## Limits

- Plans over 50 MB or with more than 20,000 resource changes are refused.
- A shared review holds at most 200 findings and 64 KB.
- The rules know AWS best, then Google Cloud and Azure. Other providers get the generic rules (replacement, renames, secrets) and none of the provider-specific ones.
