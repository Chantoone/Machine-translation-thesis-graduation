const sharedKeys = new Set(['ss-language', 'ss-theme', 'ss-sidebar-collapsed'])

function keyFor(key) {
  if (sharedKeys.has(key)) return key
  const userId = sessionStorage.getItem('studyspace-user-id')
  return userId ? `studyspace-user-${userId}:${key}` : `studyspace-guest:${key}`
}

export const userStorage = {
  getItem: key => localStorage.getItem(keyFor(key)),
  setItem: (key, value) => localStorage.setItem(keyFor(key), value),
  removeItem: key => localStorage.removeItem(keyFor(key)),
}
