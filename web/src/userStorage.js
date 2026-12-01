const sharedKeys = new Set(['ss-language', 'ss-theme', 'ss-sidebar-collapsed'])
const pendingPrefix = 'studyspace-pending:'
const pendingKeyFor = key => `${pendingPrefix}${sessionStorage.getItem('studyspace-user-id')}:${key}`

function keyFor(key) {
  if (sharedKeys.has(key)) return key
  const userId = sessionStorage.getItem('studyspace-user-id')
  return userId ? `studyspace-user-${userId}:${key}` : `studyspace-guest:${key}`
}

export const userStorage = {
  getItem: key => localStorage.getItem(keyFor(key)),
  setItem: (key, value) => {
    localStorage.setItem(keyFor(key), value)
    if (sessionStorage.getItem('studyspace-user-id')) {
      const pendingKey = pendingKeyFor(key)
      localStorage.setItem(pendingKey, 'put')
      fetch(`/api/state/${encodeURIComponent(key)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ value }) }).then(response => {
        if (response.ok && localStorage.getItem(keyFor(key)) === value) localStorage.removeItem(pendingKey)
      }).catch(() => {})
    }
  },
  removeItem: key => {
    localStorage.removeItem(keyFor(key))
    if (sessionStorage.getItem('studyspace-user-id')) {
      const pendingKey = pendingKeyFor(key)
      localStorage.setItem(pendingKey, 'delete')
      fetch(`/api/state/${encodeURIComponent(key)}`, { method: 'DELETE' }).then(response => {
        if (response.ok && localStorage.getItem(keyFor(key)) === null) localStorage.removeItem(pendingKey)
      }).catch(() => {})
    }
  },
}

export async function loadUserState() {
  const userId = sessionStorage.getItem('studyspace-user-id')
  if (!userId) return
  const response = await fetch('/api/state')
  if (!response.ok) throw new Error('Cannot load saved workspace.')
  const saved = await response.json()
  const prefix = `studyspace-user-${userId}:`
  for (const fullKey of Object.keys(localStorage)) {
    if (!fullKey.startsWith(`${pendingPrefix}${userId}:`)) continue
    const key = fullKey.slice(`${pendingPrefix}${userId}:`.length)
    const method = localStorage.getItem(fullKey)
    const value = localStorage.getItem(keyFor(key))
    const retry = await fetch(`/api/state/${encodeURIComponent(key)}`, method === 'delete' ? { method: 'DELETE' } : { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ value }) })
    if (!retry.ok) throw new Error('Cannot save workspace changes.')
    if (method === 'delete') delete saved[key]
    else saved[key] = value
    localStorage.removeItem(fullKey)
  }
  for (const [key, value] of Object.entries(saved)) localStorage.setItem(keyFor(key), value)
  for (const key of sharedKeys) {
    if (!(key in saved) && localStorage.getItem(key) !== null) userStorage.setItem(key, localStorage.getItem(key))
  }
  for (const fullKey of Object.keys(localStorage)) {
    if (!fullKey.startsWith(prefix)) continue
    const key = fullKey.slice(prefix.length)
    if (key.startsWith('ss-') && !(key in saved) && !sharedKeys.has(key)) userStorage.setItem(key, localStorage.getItem(fullKey))
  }
}
