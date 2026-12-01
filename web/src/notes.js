import { userStorage } from './userStorage.js'

export async function loadNotes(jobId) {
  const url = `/api/jobs/${jobId}/notes`
  const legacyKey = `ss-notes-${jobId}`
  let legacy = []
  try { legacy = JSON.parse(userStorage.getItem(legacyKey) || '[]') } catch { /* Ignore invalid local data. */ }
  if (Array.isArray(legacy) && legacy.length) {
    while (legacy.length) {
      const item = legacy[0]
      const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: (item.text || '').slice(0, 1200), note: (item.note || '').slice(0, 2000), kind: item.kind === 'highlight' ? 'highlight' : 'note', page: Number.isInteger(item.page) && item.page > 0 ? item.page : 1 }) })
      if (!response.ok) throw new Error('Cannot migrate saved notes.')
      legacy.shift()
      userStorage.setItem(legacyKey, JSON.stringify(legacy))
    }
    userStorage.removeItem(legacyKey)
  }
  const response = await fetch(url)
  if (!response.ok) throw new Error('Cannot load notes.')
  return response.json()
}
