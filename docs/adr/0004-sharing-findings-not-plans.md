# 0004: Sharing findings, not plans

## Context

A link is the easiest way to put a review in a pull request. Storing plans on a server would undo 0001.

## Decision

A shared link stores the review: title, verdict, counts and findings with their evidence. It never stores the plan. Before sharing, the person can leave out attribute values, in which case evidence keeps only attribute paths. Sensitive values were already masked by the diff (see ARCHITECTURE.md).

The server checks the document against the same limits as `core/src/share.ts` (`server/internal/api/review.go`), rejects unknown fields and stores its own re-encoding. A fixture written by the core and read by the Go tests keeps the two checks in step.

Links last 30 days. The creator gets a delete key once; the server keeps only its SHA-256 hash.

## Consequences

- A leaked link shows resource addresses and the changed values in findings, not the plan. With values left out it shows addresses and attribute names only.
- A shared review cannot be re-run with different settings; it is a record of what the page said.
