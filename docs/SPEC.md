# Radius spec

## The problem

A Terraform pull request is reviewed from the text of `terraform plan`: hundreds of lines of attribute diffs where the line that matters ("forces replacement" on a database, a security group opened to the internet, an IAM policy that went from one bucket to `*`) looks like every other line. Reviewers skim, approve, and learn on apply. Two failure modes come up again and again:

1. **Replacement of something with state.** A changed attribute forces a destroy and create of a database, a bucket, a volume or a DNS zone. The plan says "must be replaced" once, far down.
2. **Refactors that are really deletions.** Renaming a resource or moving it into a module shows up as one destroy and one create. Without a `moved` block, apply deletes the real thing.

Tools exist for pieces: `tfautomv` writes `moved` blocks from a plan, policy engines (OPA, Sentinel, Checkov) check rules in CI, Atlantis posts the plan text as a comment. None gives a reviewer a page that says, in order, what this plan will destroy, why, and how risky that is.

## What Radius does

Paste or drop the output of `terraform show -json plan.out`. Everything happens in the browser.

1. **Summary line:** creates, updates, replacements, destroys, moves, no-ops; and the verdict: hold, review, or routine.
2. **Findings, worst first.** Each names the resource, the rule, the evidence (the attribute path and the before and after values) and what to do:
   - stateful resource destroyed or replaced (databases, buckets, volumes, file systems, DNS zones, KMS keys, queues with messages, and more), with the attributes that force the replacement from `replace_paths`
   - destroy and create of the same type with near-identical attributes: a refactor without a `moved` block, with the block to paste
   - network exposure widened: ingress from `0.0.0.0/0` or `::/0`, public buckets, public database access
   - IAM widened: actions or resources becoming `*`, new `iam:PassRole`, administrator policies attached
   - protection removed: `deletion_protection`, `prevent_destroy`-style flags, versioning, backups, encryption turned off
   - sensitive values or unknowns where a reviewer should look (for example a password that changes)
3. **Resource map.** Every changed resource grouped by module, coloured by action, sized by attribute count, so the blast radius is visible at a glance; select one to see its attribute diff with sensitive values masked.
4. **Review comment.** A Markdown summary of the findings for the pull request, with the `moved` blocks.
5. **Explain** (optional, the user's Gemini key): a short plain-language review of the findings. Only rule findings and resource addresses are sent, never attribute values.
6. **Share:** a link to the findings (not the plan) for 30 days.

## CLI

`radius check plan.json --fail-on hold` exits non-zero on hold findings, for CI. `--format markdown` prints the review comment.

## Done means

A reviewer drops a plan for a rename-plus-change pull request and in under a minute sees that the database will be replaced because turning on `storage_encrypted` forces a new instance, that the queue rename needs a `moved` block (and copies it), and that a security group now accepts SSH from anywhere.
