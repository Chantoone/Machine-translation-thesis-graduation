import ErrorMessage from './ErrorMessage.js'
import React, { useState } from 'react'
import { translate, useLanguage } from './i18n.js'
import { userStorage } from './userStorage.js'

export default function RetranslateButton({ job, onStarted }) {
  const [language] = useLanguage()
  const t = text => translate(text, language)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const busy = sending || ['queued', 'processing'].includes(job.status)

  async function start() {
    setSending(true)
    setError('')
    try {
      const response = await fetch(`/api/jobs/${job.id}/retranslate`, { method: 'POST' })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Could not restart translation.')
      const updated = { ...job, ...data }
      const documents = JSON.parse(userStorage.getItem('ss-documents') || '[]')
      const next = documents.map(item => item.id === job.id ? { ...item, ...data } : item)
      userStorage.setItem('ss-documents', JSON.stringify(next))
      window.dispatchEvent(new CustomEvent('studyspace-storage', { detail: { key: 'ss-documents' } }))
      onStarted?.(updated)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setSending(false)
    }
  }

  return <>
    <button className="retranslate-button" type="button" disabled={busy} onClick={start}
      aria-label={`${t('Translate again')}: ${job.filename}`}>
      {t(busy ? 'Translating…' : 'Translate again')}
    </button>
    {error && <span role="alert" className="product-error"><ErrorMessage message={error} /></span>}
  </>
}
