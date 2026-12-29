// True when a form message reports success (it carries a ✅).
export function isSuccessMessage(message) {
  return !!message && message.includes('✅')
}
