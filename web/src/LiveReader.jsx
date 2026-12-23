import ErrorMessage from './ErrorMessage.js'
import RetranslateButton from './RetranslateButton.jsx'
import { loadNotes } from './notes.js'
import React, { useEffect, useRef, useState } from 'react'
import { Lightbulb, Sparkles } from 'lucide-react'
import { SELECTION_QUESTION_KEY, selectionQuestion } from './selectionQuestion.js'
import './live-reader.css'
import './reader-extras.css'
import { localizeTree, useLanguage } from './i18n.js'

const PdfPage = React.lazy(() => import('./PdfPage.jsx'))

function storedJob() { try { return JSON.parse(sessionStorage.getItem('studyspace-job') || 'null') } catch { return null } }

export default function LiveReader() {
  const [language] = useLanguage()
  const [job, setJob] = useState(storedJob)
  const [notes, setNotes] = useState([])
  const [selection, setSelection] = useState(null)
  const [noteOpen, setNoteOpen] = useState(false)
  const [noteDraft, setNoteDraft] = useState('')
  const [savingNote, setSavingNote] = useState(false)
  const [error, setError] = useState('')
  const [view, setView] = useState('side-by-side')
  const originalPdfRef = useRef(null)
  const translatedPdfRef = useRef(null)
  const notePopoverRef = useRef(null)
  const [page, setPage] = useState(() => Math.max(1, Number(new URLSearchParams(location.search).get('page')) || 1))
  const [zoom, setZoom] = useState(100)

  useEffect(() => {
    if (!job?.id) return
    const id = job.id
    let cancelled = false
    let timer
    async function refreshJob() {
      try {
        const response = await fetch(`/api/jobs/${id}`)
        if (!response.ok) throw new Error('Cannot read document status')
        const updated = await response.json()
        if (cancelled) return
        setJob(current => ({ ...current, ...updated, source: updated.source || current.source, target: updated.target || current.target }))
        if (updated.status === 'complete' || updated.status === 'failed') return
      } catch { if (cancelled) return }
      timer = window.setTimeout(refreshJob, 2000)
    }
    refreshJob()
    return () => { cancelled = true; window.clearTimeout(timer) }
  }, [job?.id, job?.status])

  useEffect(() => {
    if (!job?.id) return
    loadNotes(job.id).then(data => setNotes(data.notes || [])).catch(cause => setError(cause.message))
  }, [job?.id])

  useEffect(() => {
    if (!selection) return
    function closeOnOutside(event) {
      if (notePopoverRef.current?.contains(event.target)) return
      setSelection(null)
      setNoteOpen(false)
      setNoteDraft('')
    }
    document.addEventListener('pointerdown', closeOnOutside)
    return () => document.removeEventListener('pointerdown', closeOnOutside)
  }, [selection])

  if (!job?.id) return localizeTree(<div className="reader-empty"><h1>No active document</h1><p>Import and translate a document to open it in the interactive reader.</p><a href="/import">Import document</a></div>, language)
  const original = `/api/jobs/${job.id}/original`
  const originalIsImage = /\.(png|jpe?g)$/i.test(job.filename)
  const translated = job.status === 'complete' ? `/api/jobs/${job.id}/translated` : null
  const subjectHref = job.subjectId ? `/subject?id=${encodeURIComponent(job.subjectId)}` : '/subjects'
  const assistantHref = job.subjectId ? `/assistant?id=${encodeURIComponent(job.subjectId)}&document=${encodeURIComponent(job.id)}` : '/subjects'

  function goToPage(next) {
    const selected = Math.max(1, Math.min(job.page_count || 1, next))
    setPage(selected)
    originalPdfRef.current?.scrollToPosition(selected)
    translatedPdfRef.current?.scrollToPosition(selected)
  }
  function syncPdf(source, currentPage, progress) {
    setPage(currentPage)
    const other = source === 'original' ? translatedPdfRef.current : originalPdfRef.current
    other?.scrollToPosition(currentPage, progress)
  }

  async function saveSelectedNote(event) {
    event.preventDefault()
    if (!selection || !noteDraft.trim() || savingNote) return
    setSavingNote(true)
    setError('')
    try {
      const response = await fetch(`/api/jobs/${job.id}/notes`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: selection.text, note: noteDraft.trim(), kind: 'note', page: selection.page, rects: selection.rects }),
      })
      const item = await response.json()
      if (!response.ok) throw new Error(item.detail || 'Cannot save note.')
      setNotes(current => [item, ...current])
      setSelection(null)
      setNoteOpen(false)
      setNoteDraft('')
      window.getSelection()?.removeAllRanges()
    } catch (cause) { setError(cause.message) }
    finally { setSavingNote(false) }
  }

  function askAboutSelection() {
    if (!selection || !job.subjectId) return
    sessionStorage.setItem(SELECTION_QUESTION_KEY, JSON.stringify({
      subjectId: job.subjectId, jobId: job.id, page: selection.page,
      question: selectionQuestion(selection.text, selection.page, language),
    }))
    window.location.assign(assistantHref)
  }

  return localizeTree(<div className="reader-workspace">
    <header className="reader-toolbar">
      <div className="reader-file"><a href={subjectHref} title="Back to subject" aria-label="Back to subject">‹</a><strong>{job.filename}</strong><span>Page {page} / {job.page_count || 1}</span></div>
      <div className="reader-controls">
        <div className="reader-segment">{[['original', 'Original'], ['side-by-side', 'Side by side'], ['translated', 'Translated']].map(([key, label]) => <button key={key} className={view === key ? 'active' : ''} onClick={() => setView(key)}>{label}</button>)}</div>
        <button onClick={() => goToPage(Math.max(1, page - 1))} title="Previous page">‹</button>
        <button onClick={() => goToPage(Math.min(job.page_count || 1, page + 1))} title="Next page">›</button>
        <button onClick={() => setZoom(Math.max(50, zoom - 25))} title="Zoom out">−</button><span className="reader-zoom">{zoom}%</span><button onClick={() => setZoom(Math.min(200, zoom + 25))} title="Zoom in">+</button>
        <RetranslateButton job={job} onStarted={updated => {
          setJob(updated)
          sessionStorage.setItem('studyspace-job', JSON.stringify(updated))
          setSelection(null)
          setNoteOpen(false)
        }} />
        <a href={assistantHref}>Ask AI</a>
        {translated && <a href={translated} download="translated.pdf">Download PDF</a>}
      </div>
    </header>
    <div className="reader-body"><div className="reader-main">
      <div className="reader-document-area"><nav className="reader-thumbnails" aria-label="Document pages">{Array.from({ length: job.page_count || 1 }, (_, i) => <button key={i} type="button" aria-label={`Page ${i + 1}`} aria-current={page === i + 1 ? 'page' : undefined} className={page === i + 1 ? 'active' : ''} onClick={() => goToPage(i + 1)}><img src={`/api/jobs/${job.id}/thumbnail/${i + 1}`} alt={`Page ${i + 1} thumbnail`} /><span>{i + 1}</span></button>)}</nav>
        <div className={`reader-documents ${view === 'side-by-side' ? 'split' : ''}`}>
          {view !== 'translated' && <div className="reader-document"><div>Original · Page {page}</div><React.Suspense fallback={<p>Đang mở tài liệu…</p>}><PdfPage ref={originalPdfRef} url={original} pageNumber={page} zoom={zoom} label="Original document" image={originalIsImage} onPositionChange={(currentPage, progress) => syncPdf('original', currentPage, progress)} /></React.Suspense></div>}
          {view !== 'original' && <div className="reader-document"><div>Translation · Page {page}</div>{translated ? <React.Suspense fallback={<p>Đang mở tài liệu…</p>}><PdfPage ref={translatedPdfRef} url={translated} pageNumber={page} zoom={zoom} label="Translated document" onPositionChange={(currentPage, progress) => syncPdf('translated', currentPage, progress)} selectable onTextSelect={value => { setSelection(value); setNoteOpen(false); setNoteDraft('') }} notes={notes} /></React.Suspense> : <p role="status">{job.status === 'failed' ? <ErrorMessage message={job.error || 'Translation failed.'} /> : 'Translation is still in progress.'}</p>}</div>}
        </div>
      </div>
      <div className="reader-saved">{job.status === 'complete' && job.error && <p className="reader-error" role="alert"><ErrorMessage message={job.error} /></p>}<h3>Notes & highlights ({notes.length})</h3>{notes.slice(0, 4).map((note, index) => <button key={index} onClick={() => { goToPage(note.page); translatedPdfRef.current?.scrollToPosition(note.page, note.rects?.[0]?.y || 0) }}><strong>Page {note.page} · {note.kind}</strong><span>{note.note || note.text}</span></button>)}<a href="/notes">Open notes workspace →</a>{error && <p className="reader-error" role="alert"><ErrorMessage message={error} /></p>}</div>
    </div></div>
    {selection && <div ref={notePopoverRef} className="reader-note-anchor" style={{ left: selection.popup.left, top: selection.popup.top }}>
      {noteOpen ? <form className="reader-note-popover" onSubmit={saveSelectedNote}>
        <input autoFocus aria-label="Ghi chú cho đoạn đã chọn" value={noteDraft} onChange={event => setNoteDraft(event.target.value)} placeholder={savingNote ? 'Đang lưu…' : 'Nhập ghi chú rồi nhấn Enter'} maxLength={2000} disabled={savingNote} />
      </form> : <div className="reader-selection-actions"><button className="reader-note-trigger" type="button" title="Ghi chú đoạn đã chọn" aria-label="Ghi chú đoạn đã chọn" onClick={() => setNoteOpen(true)}><Lightbulb size={19} /></button>{job.subjectId && <button className="reader-ask-trigger" type="button" onClick={askAboutSelection}><Sparkles size={16} /> Hỏi AI</button>}</div>}
    </div>}
  </div>, language)
}
