import { supabase } from '@/core/supabase'
import { idbGet, idbSet } from '@/core/idb'
import { isTransientFailure } from '@/services/offline/isTransientFailure'

// Storage key of one user's queued changes.
const keyFor = userId => `outbox:checklist:${userId}`
const listeners = new Set()
// Tells every listener the outbox changed.
const notify = () => listeners.forEach(listener => listener())

let storeChain = Promise.resolve()
/** @type {Promise<unknown>} */
let flushChain = Promise.resolve()

// Registers a listener for outbox changes; returns an unsubscribe function.
export function subscribeChecklistOutbox(listener) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

// Lists a user's queued checklist changes.
export async function listChecklistOps(userId) {
  return (await idbGet(keyFor(userId))) || []
}

// Applies a change to the stored outbox, one update at a time.
function update(userId, change) {
  const run = storeChain.then(async () => {
    const next = change(await listChecklistOps(userId))
    await idbSet(keyFor(userId), next)
    return next
  })
  storeChain = run.catch(() => {})
  return run
}

// Sends one queued change (add, toggle or delete) to the server.
function execute(userId, op) {
  const table = supabase.from('user_checklist')
  if (op.type === 'add') {
    const { id, module_id, text, done, deadline } = op.task
    return table.upsert(
      { id, user_id: userId, module_id, text, done, deadline },
      { onConflict: 'id', ignoreDuplicates: true }
    )
  }
  if (op.type === 'toggle') return table.update({ done: op.done }).eq('id', op.id)
  return table.delete().eq('id', op.id)
}

// Sends queued changes in order and removes the ones that finished.
// A retryable failure (offline, server error or expired session) stops the run and keeps the rest queued.
export function flushChecklistOutbox(userId) {
  const run = flushChain.then(async () => {
    const ops = await listChecklistOps(userId)
    if (ops.length === 0 || !navigator.onLine) return { synced: 0, rejected: [], pending: ops.length }

    const finished = new Set()
    const rejected = []
    let synced = 0

    for (const op of ops) {
      let response
      try {
        response = await execute(userId, op)
      } catch {
        // Status 0 counts as a transient failure, so the change stays queued.
        response = { error: { message: 'Network request failed' }, status: 0 }
      }
      if (!response.error) {
        synced++
        finished.add(op.opId)
      } else if (isTransientFailure(response)) {
        break
      } else {
        rejected.push({ op, message: response.error.message })
        finished.add(op.opId)
      }
    }

    const left = await update(userId, list => list.filter(op => !finished.has(op.opId)))
    if (synced > 0 || rejected.length > 0) notify()
    return { synced, rejected, pending: left.length }
  })
  flushChain = run.catch(() => {})
  return run
}

// Queues a checklist change and tries to send it right away.
export async function queueChecklistOp(userId, op) {
  await update(userId, list => [...list, { ...op, opId: crypto.randomUUID() }])
  return flushChecklistOutbox(userId)
}

// Overlays queued changes on a server task list for display.
export function applyChecklistOps(list, ops, moduleId) {
  let result = list
  for (const op of ops) {
    if (op.type === 'add') {
      if (op.task.module_id === moduleId && !result.some(t => t.id === op.task.id)) result = [...result, op.task]
    } else if (op.type === 'toggle') {
      result = result.map(t => (t.id === op.id ? { ...t, done: op.done } : t))
    } else {
      result = result.filter(t => t.id !== op.id)
    }
  }
  return result
}
