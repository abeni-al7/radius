# 0001: Review in the browser

## Context

A plan holds the whole planned state of the resources it touches: names, network ranges, account IDs, and sometimes values Terraform does not know are secret (a connection string in a tag, an environment variable on a function). People are told, rightly, not to paste plans into websites.

## Decision

The plan is parsed and reviewed in the page. No request carries it. The CLI runs the same core so CI gets the same answer without a browser.

## Consequences

- The page works with no server at all; only sharing needs one.
- The page's Content Security Policy limits `connect-src` to the share server and Gemini, so a mistake in the page cannot quietly send the plan elsewhere.
- Very large plans are bounded by the browser's memory. The 50 MB limit is well above the plans we have seen (a 2,000-resource plan is about 15 MB) and below what a tab handles comfortably.
