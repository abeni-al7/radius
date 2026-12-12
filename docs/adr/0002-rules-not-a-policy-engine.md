# 0002: Rules, not a policy engine

## Context

OPA, Sentinel and Checkov answer "does this configuration follow our policy?" They need a policy written first, and they judge the end state. A reviewer's question is different: what does this change do that I would regret? That is about the transition (what was true before, what is true after) and it needs no setup.

## Decision

A fixed set of rules in `core/src/rules.ts`, each judged on before and after:

- **Data destroyed or replaced** for types that hold data, identity or history (databases, buckets, volumes, queues, keys, DNS zones and others, listed in `STATEFUL`). Replacements name the attributes in `replace_paths` that force them.
- **Renames without a moved block** (see 0003).
- **Network exposure widened**: new ingress from `0.0.0.0/0` or `::/0`, public database access, public bucket settings. Admin, database and cache ports hold; other ports ask for review.
- **Permissions widened**: grants that appear after the change and were not there before (wildcard actions or resources, `NotAction`, `iam:PassRole`, administrator managed policies and roles). Deny statements are ignored. A policy that was already broad and stays broad is not flagged again.
- **Protection removed**: deletion protection, backups, final snapshots, versioning, encryption and similar flags going from on to off.
- **Secret value changes**, as a note.

Severity is fixed per rule: hold when the change loses data or opens access with no undo, review when it needs a second look, note otherwise. The verdict is the worst severity.

## Consequences

- Nothing to configure, and the same plan always gives the same findings.
- A team that wants its own rules still needs a policy engine. Radius sits before that, in review.
- The stateful list and attribute names will lag new provider resources. Unknown types still get the generic rules.
