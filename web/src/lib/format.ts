// Words and symbols the page uses for actions, severities and verdicts, in one
// place so the tags, the table and the comment never disagree.

import type { Kind, RuleId, Severity, Verdict } from '@radius/core'

/** Terraform's own plan symbols, with a word beside them wherever they appear. */
export const ACTION: Record<Kind, { symbol: string; word: string }> = {
  create: { symbol: '+', word: 'Create' },
  update: { symbol: '~', word: 'Update' },
  replace: { symbol: '-/+', word: 'Replace' },
  delete: { symbol: '-', word: 'Destroy' },
  move: { symbol: '→', word: 'Moved' },
  read: { symbol: '<=', word: 'Read' },
  noop: { symbol: '', word: 'No change' },
}

export const SEVERITY: Record<Severity, { word: string; plural: string }> = {
  hold: { word: 'Hold', plural: 'holds' },
  review: { word: 'Review', plural: 'to review' },
  note: { word: 'Note', plural: 'notes' },
}

export const VERDICT: Record<Verdict, { word: string; line: string }> = {
  hold: { word: 'Hold', line: 'This plan destroys data, opens access or removes a safeguard. Clear every lock before you approve it.' },
  review: { word: 'Review', line: 'Nothing is lost outright, but some changes need a second look before you approve.' },
  routine: { word: 'Routine', line: 'No findings. The changes are updates and additions Radius has no rule against.' },
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`

export function bytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

export function expiry(iso: string): string {
  return new Date(iso).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' })
}

/** What to do about each kind of finding, shown in the tag's last field. */
export const FIX: Record<RuleId, string> = {
  'stateful-destroy': 'Confirm the data is backed up or no longer needed, or put the resource back in the configuration.',
  'stateful-replace': 'Change the attribute in a way the provider can apply in place, or plan the data migration first. lifecycle { prevent_destroy = true } stops this happening by accident.',
  replace: 'Check what refers to this resource by ID. create_before_destroy avoids a gap if the name allows two at once.',
  refactor: 'If this is a rename or a move, add this block and plan again:',
  exposure: 'Limit the source to known networks, or put the service behind a load balancer or VPN.',
  iam: 'Narrow the actions and resources to what the workload calls.',
  protection: 'Keep the safeguard on unless removing it is the point of this change.',
  secret: 'Roll the new value out to every service that reads it, in the same change window.',
}
