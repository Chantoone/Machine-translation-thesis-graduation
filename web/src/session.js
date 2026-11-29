export function saveSession(user) {
  if (sessionStorage.getItem('studyspace-user-id') !== String(user.id)) sessionStorage.removeItem('studyspace-job')
  sessionStorage.setItem('studyspace-user-id', String(user.id))
  sessionStorage.setItem('studyspace-role', user.role)
  sessionStorage.setItem('studyspace-name', user.name)
  if (!localStorage.getItem('studyspace-legacy-migrated')) {
    const legacyKeys = Object.keys(localStorage).filter(key => key.startsWith('ss-') && !['ss-language', 'ss-theme', 'ss-sidebar-collapsed'].includes(key))
    for (const key of legacyKeys) {
      const target = `studyspace-user-${user.id}:${key}`
      if (localStorage.getItem(target) === null) localStorage.setItem(target, localStorage.getItem(key))
    }
    localStorage.setItem('studyspace-legacy-migrated', String(user.id))
  }
}

export function clearSession() {
  sessionStorage.removeItem('studyspace-user-id')
  sessionStorage.removeItem('studyspace-role')
  sessionStorage.removeItem('studyspace-name')
  sessionStorage.removeItem('studyspace-job')
  sessionStorage.removeItem('ss-demo-session')
}

export async function signOut() {
  try { await fetch('/api/auth/logout', { method: 'POST' }) } finally { clearSession(); location.href = '/auth' }
}
