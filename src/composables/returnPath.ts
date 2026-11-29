// The page a signed-out visitor asked for, e.g. the invitations page from an invitation email. The router guard
// remembers it before sending them to /login, and the first sign-in opens it instead of the dashboard. It is kept in
// localStorage, not in the address, so it also survives signing up and confirming the email in a new tab.
const KEY = 'karo.returnPath'
// Older than this, it is a page the visitor gave up on: sign in to the dashboard as usual
const MAX_AGE_MS = 24 * 60 * 60 * 1000

interface StoredPath {
  path: string
  savedAt: number
}

// Only a path inside the app: never another site ("//evil.com") or a full address
const isAppPath = (path: string) => path.startsWith('/') && !path.startsWith('//')

export function rememberReturnPath(path: string) {
  if (!isAppPath(path)) return
  localStorage.setItem(KEY, JSON.stringify({ path, savedAt: Date.now() } satisfies StoredPath))
}

export function clearReturnPath() {
  localStorage.removeItem(KEY)
}

// Returns the remembered path once, then forgets it
export function takeReturnPath(): string | null {
  const raw = localStorage.getItem(KEY)
  if (!raw) return null
  localStorage.removeItem(KEY)

  try {
    const stored = JSON.parse(raw) as StoredPath
    if (typeof stored.path !== 'string' || !isAppPath(stored.path)) return null
    if (Date.now() - stored.savedAt > MAX_AGE_MS) return null
    return stored.path
  } catch {
    return null
  }
}
