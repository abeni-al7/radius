# 0003: Finding renames

## Context

Renaming a resource, or moving it into a module, produces a destroy and a create unless a `moved` block says otherwise. For a queue or a bucket that means deleting the real thing. The plan shows two ordinary-looking lines far apart.

## Decision

Pair every destroyed resource with created resources of the same type and provider. Score each pair by the share of the created object's known attributes that equal the destroyed object's, ignoring IDs, ARNs and values known only after apply. Pairs at 0.75 or above are candidates; take them best first, each resource in at most one pair. A pair becomes a finding with the `moved` block to paste. A stateful pair holds; others ask for review.

## Consequences

- A rename with a small change still matches (three of four settings the same), which is the common case: the refactor and a tweak in one pull request.
- Two unrelated resources of the same type with near-identical settings can be paired by mistake. The finding says "if this is a rename", and the block is a suggestion to check, not to apply blindly.
- A stateful destroy that does pair is reported as a rename, not also as a destroy, so the reviewer sees one finding with the fix.
