// One worker, reused. A new request supersedes the one before it: the older
// promise rejects with Superseded and its late answer is dropped.

import type { Report } from '@radius/core'

type Answer = { token: number; report?: Report; error?: string }

export class Superseded extends Error {
  override name = 'Superseded'
}

let worker: Worker | null = null
let token = 0
let pending: { token: number; resolve: (r: Report) => void; reject: (e: Error) => void } | null = null

function start(): Worker {
  const w = new Worker(new URL('./review.worker.ts', import.meta.url), { type: 'module' })
  w.onmessage = (e: MessageEvent<Answer>) => {
    if (!pending || e.data.token !== pending.token) return
    const p = pending
    pending = null
    if (e.data.report) p.resolve(e.data.report)
    else p.reject(new Error(e.data.error ?? 'Radius could not read this plan.'))
  }
  w.onerror = () => {
    pending?.reject(new Error('The review stopped unexpectedly. Reload the page and try again.'))
    pending = null
  }
  return w
}

export function reviewPlan(text: string): Promise<Report> {
  worker ??= start()
  pending?.reject(new Superseded())
  const mine = ++token
  return new Promise((resolve, reject) => {
    pending = { token: mine, resolve, reject }
    worker!.postMessage({ token: mine, text })
  })
}
