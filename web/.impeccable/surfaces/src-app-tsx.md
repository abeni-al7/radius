---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: []
---

# Radius web app

Scope: the single page at web/src/App.tsx. Mode: Operate. Audience: engineers reviewing a Terraform pull request; leads approving it. Job: know in under a minute whether the plan can lose data or open access, and what to ask for. Content: the reviewed plan (verdict, findings with evidence, every changed resource with its attribute diff), the pull request comment, share and explain. Constraints: the plan never leaves the tab; sensitive values masked; examples labelled as examples.

Owner away ("continue without stopping"); direction taken from the roll unattended, no decision page served.

## Direction contract

THESIS: A plan review is a lockout. Each finding is hung on its resource as a signal-word tag and the plan carries one padlock per hold until someone deals with it. Refuses the category default: a raw plan diff, or a policy dashboard of pass/fail rows.

OWN-WORLD: ANSI Z535 safety tags on a graphite shell. Steel-grey ground, white card-stock tags with a punched grommet and a full-width signal band: danger red with white type for hold, warning orange with black type for review, notice blue for note, safe green for a routine verdict. Barlow throughout (Semi Condensed for bands and table heads, regular for prose); a system monospace only for HCL and addresses inside code. Square corners on tags, 2px elsewhere, hairline steel rules, no shadows but the tag's one-pixel hang.

STORY: The reviewer drops or pastes plan JSON (or opens an example), reads the verdict and the locks, works down the tags worst first reading before and after, copies the moved block or the comment, and shares or explains if needed.

FIRST VIEWPORT: Graphite top bar: wordmark, plan source, Open plan, Paste, Examples; Copy comment, Share, Explain on the right. Full-width verdict band in the verdict's signal colour: alert symbol, verdict word at display size, one-sentence meaning, a hasp holding one numbered padlock per hold (each jumps to its tag), action counts. Below, left 7 of 12 columns: the tags, worst first. Right 5: Resources, a dense placard table of every changed resource grouped by module with action symbols; selecting one opens its attribute diff in place. Primary action before a plan: Open plan, with the drop zone filling the work area.

FORM: Lockout/tagout safety tags, candidate 3 of 7, seed:55d9c6f49a8ec95d. Raises: fixed tag anatomy and field positions so tags compare at a glance (from the botanical folio); flat unmodulated colour, no gradients or grain (from the guide map); the placard table runs dense with hairline rules and small type (from the high-density web); severity carried by one fixed ramp of band colour and lock count (from the star atlas).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
