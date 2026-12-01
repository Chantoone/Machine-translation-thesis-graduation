import { userStorage } from './userStorage.js'
import React, { useEffect, useState } from 'react'
import { readStore } from './AdditionalPages.jsx'
import { translate, useLanguage } from './i18n.js'
import './import-flow.css'

const fallbackSubjects = [{ id: 'neural-networks', name: 'Neural Networks & Deep Learning' }]
const active = status => status === 'queued' || status === 'processing'
const englishStages = { 'Đang chờ': 'Queued', 'Đang OCR và tóm tắt': 'Extracting and summarizing', 'Đang dịch và dàn trang PDF': 'Translating and laying out PDF', 'Hoàn tất': 'Complete', 'Lỗi': 'Failed' }

export default function ImportFlow({ open, onClose }) {
  const [language] = useLanguage()
  const t = value => translate(value, language)
  const [jobs, setJobs] = useState(() => readStore('ss-documents', []))
  const [file, setFile] = useState(null)
  const [subjectId, setSubjectId] = useState(() => userStorage.getItem('ss-selected-subject') || 'neural-networks')
  const [source, setSource] = useState('English')
  const [target, setTarget] = useState('Tiếng Việt')
  const [config, setConfig] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [expanded, setExpanded] = useState(false)
  const subjects = readStore('ss-subjects', fallbackSubjects).filter(s => !s.archived)
  const currentSubject = open && location.pathname === '/subject'
    ? subjects.find(subject => subject.id === (new URLSearchParams(location.search).get('id') || userStorage.getItem('ss-selected-subject') || subjects[0]?.id))
    : null
  const uploadSubjectId = currentSubject?.id || subjectId

  useEffect(() => { fetch('/api/config').then(r => r.ok ? r.json() : Promise.reject()).then(setConfig).catch(() => {}) }, [])
  useEffect(() => {
    const sync = event => { if (event.detail?.key === 'ss-documents') setJobs(readStore('ss-documents', [])) }
    window.addEventListener('studyspace-storage', sync)
    return () => window.removeEventListener('studyspace-storage', sync)
  }, [])
  useEffect(() => {
    if (!open) return
    const previous = document.activeElement
    const onKey = event => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); previous?.focus?.() }
  }, [open, onClose])
  useEffect(() => {
    const pending = jobs.filter(job => active(job.status))
    if (!pending.length) return
    const poll = async () => {
      const updates = await Promise.all(pending.map(async job => {
        try {
          const response = await fetch(`/api/jobs/${job.id}`)
          if (!response.ok) throw new Error('Không thể đọc trạng thái xử lý')
          return { ...job, ...await response.json() }
        } catch { return job }
      }))
      setJobs(current => {
        const next = current.map(job => updates.find(update => update.id === job.id) || job)
        if (JSON.stringify(next) !== JSON.stringify(current)) {
          userStorage.setItem('ss-documents', JSON.stringify(next))
          window.dispatchEvent(new CustomEvent('studyspace-storage', { detail: { key: 'ss-documents' } }))
          return next
        }
        return current
      })
    }
    poll()
    const timer = setInterval(poll, 1500)
    return () => clearInterval(timer)
  }, [jobs.filter(job => active(job.status)).map(job => job.id).join(',')])

  async function submit(event) {
    event.preventDefault()
    if (!file) return setError('Hãy chọn một tài liệu.')
    if (source === target) return setError('Ngôn ngữ nguồn và đích phải khác nhau.')
    const extension = `.${file.name.split('.').pop().toLowerCase()}`
    if (config && (!config.supported_extensions.includes(extension) || file.size > config.max_bytes)) return setError('Định dạng hoặc dung lượng tài liệu không được hỗ trợ.')
    const body = new FormData()
    body.append('file', file)
    body.append('source', source)
    body.append('target', target)
    setUploading(true)
    setError('')
    try {
      const response = await fetch('/api/jobs', { method: 'POST', body })
      const result = await response.json()
      if (!response.ok) throw new Error(typeof result.detail === 'string' ? result.detail : 'Không thể tải tài liệu lên.')
      const job = { ...result, subjectId: uploadSubjectId, source, target }
      const next = [job, ...jobs.filter(item => item.id !== job.id)].slice(0, 30)
      setJobs(next)
      userStorage.setItem('ss-documents', JSON.stringify(next))
      sessionStorage.setItem('studyspace-job', JSON.stringify(job))
      userStorage.setItem('ss-selected-subject', uploadSubjectId)
      window.dispatchEvent(new CustomEvent('studyspace-storage', { detail: { key: 'ss-documents' } }))
      setFile(null)
      setExpanded(false)
      onClose()
    } catch (cause) { setError(cause.message) } finally { setUploading(false) }
  }

  return <>
    {open && <div className="import-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
      <div className="import-dialog" role="dialog" aria-modal="true" aria-labelledby="import-title">
        <div className="import-heading"><div><h2 id="import-title">{t('Import & translate document')}</h2><p>{t('Upload a document to your subject. Translation continues in the background.')}</p></div><button type="button" aria-label={t("Close")} onClick={onClose}>×</button></div>
        <form onSubmit={submit}>
          <label>{t('Document')}<input type="file" accept=".pdf,.png,.jpg,.jpeg,.txt,.docx,.pptx" onChange={event => { setFile(event.target.files[0] || null); setError('') }} /></label>
          {currentSubject ? <p className="import-subject">{t('Subject')}: <strong>{currentSubject.name}</strong></p> : <label>{t('Subject')}<select value={subjectId} onChange={event => setSubjectId(event.target.value)}>{subjects.map(subject => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select></label>}
          <div className="import-languages"><label>{t('Source language')}<select value={source} onChange={event => setSource(event.target.value)}>{(config?.source_languages || ['English', 'Tiếng Việt']).map(language => <option key={language}>{language}</option>)}</select></label><label>{t('Target language')}<select value={target} onChange={event => setTarget(event.target.value)}>{(config?.target_languages || ['Tiếng Việt', 'English']).map(language => <option key={language}>{language}</option>)}</select></label></div>
          {error && <p className="import-error" role="alert">{error}</p>}
          <div className="import-actions"><button type="button" onClick={onClose}>{t('Close')}</button><button type="submit" disabled={uploading}>{t(uploading ? 'Uploading…' : 'Translate')}</button></div>
        </form>
        {jobs.some(job => active(job.status)) && <p className="import-hint">{t('You can close this popup. Progress remains visible in the lower right.')}</p>}
      </div>
    </div>}
    {jobs.length > 0 && <aside className={`translation-queue ${expanded ? 'expanded' : ''}`} aria-label={t("Translation queue")}><button className="queue-heading" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}><span>{t('Translation queue')} <strong>{jobs.filter(job => active(job.status)).length} {t('active')}</strong></span><span aria-hidden="true">{expanded ? '−' : '+'}</span></button>{expanded && <div className="queue-items">{jobs.slice(0, 5).map(job => <div className="queue-item" key={job.id}><strong title={job.filename}>{job.filename}</strong><span>{job.status === 'complete' ? t('Ready to read') : job.status === 'failed' ? t('Translation failed') : (language === 'EN' ? englishStages[job.stage] || job.stage : job.stage) || (job.status === 'queued' ? t('Queued') : t('Processing'))}</span>{job.status === 'complete' && <a href={`/reader?job=${job.id}`} onClick={() => sessionStorage.setItem('studyspace-job', JSON.stringify(job))}>{t('Open reader')}</a>}{job.status === 'failed' && <small role="alert">{job.error}</small>}</div>)}</div>}</aside>}
  </>
}
