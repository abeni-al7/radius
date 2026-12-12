# 0005: Explain with the user's key

## Context

A plain-language summary helps a reviewer who does not know the provider. Running a model on our key would mean a server that receives review data and a bill that grows with use.

## Decision

Explain calls Gemini from the page with a key the person pastes. The key stays in the tab's session storage unless they choose to remember it on this device. The prompt holds rule names, severities, addresses, finding titles (which can name a port, a role or an ACL) and attribute paths, never the before and after values, and asks the model to cite findings by number. The page shows which numbers it cited and flags any number that does not exist.

## Consequences

- No server cost and no server that sees the review.
- The model can still be wrong about provider behaviour. The answer is shown next to the findings it cites, not instead of them.
