// Parses and reviews the plan off the main thread, so a large plan never
// freezes the page.

import { analyse, parsePlan, PlanError } from '@radius/core'

self.onmessage = (e: MessageEvent<{ token: number; text: string }>) => {
  const { token, text } = e.data
  try {
    const report = analyse(parsePlan(text))
    self.postMessage({ token, report })
  } catch (err) {
    self.postMessage({ token, error: err instanceof PlanError ? err.message : 'Radius could not read this plan.' })
    if (!(err instanceof PlanError)) console.error(err)
  }
}
