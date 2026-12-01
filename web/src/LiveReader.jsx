import { loadNotes } from './notes.js'
import React, { useEffect, useRef, useState } from 'react'
import './live-reader.css'
import './reader-extras.css'
import { localizeTree, useLanguage } from './i18n.js'

const PdfPage = React.lazy(() => import('./PdfPage.jsx'))
const ReaderChatMessage = React.lazy(() => import('./ReaderChatMessage.jsx'))

function storedJob() { try { return JSON.parse(sessionStorage.getItem('studyspace-job') || 'null') } catch { return null } }

export default function LiveReader() {
  const [language] = useLanguage()
  const [job, setJob] = useState(storedJob)
  const [passages, setPassages] = useState([])
  const [messages, setMessages] = useState([])
  const [notes, setNotes] = useState([])
  const [selection, setSelection] = useState(null)
  const [noteDraft, setNoteDraft] = useState('')
  const [noteEditorOpen, setNoteEditorOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const [summarizing, setSummarizing] = useState(false)
  const [error, setError] = useState('')
  const [view, setView] = useState('side-by-side')
  const [assistantOpen, setAssistantOpen] = useState(true)
  const [assistantWidth, setAssistantWidth] = useState(340)
  const [resizing, setResizing] = useState(false)
  const readerBodyRef = useRef(null)
  const originalPdfRef = useRef(null)
  const translatedPdfRef = useRef(null)
  const [page, setPage] = useState(() => Math.max(1, Number(new URLSearchParams(location.search).get('page')) || 1))
  const [zoom, setZoom] = useState(100)

  useEffect(() => {
    if (!job?.id) return
    const id = job.id
    Promise.all([
      fetch(`/api/jobs/${id}`).then(r => r.json()),
      fetch(`/api/jobs/${id}/passages`).then(r => r.json()),
      fetch(`/api/jobs/${id}/conversation`).then(r => r.json()),
    ]).then(([j, p, c]) => { setJob(current => ({ ...current, ...j, source: j.source || current.source, target: j.target || current.target })); setPassages(p.passages || []); setMessages(c.messages || []) }).catch(() => {})
  }, [job?.id])

  useEffect(() => {
    if (!job?.id) return
    loadNotes(job.id).then(data => setNotes(data.notes || [])).catch(cause => setError(cause.message))
  }, [job?.id])

  async function saveNote(kind) {
    if (!selection) return
    try {
      const response = await fetch(`/api/jobs/${job.id}/notes`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...selection, kind, note: kind === 'note' ? noteDraft : '' }) })
      const item = await response.json()
      if (!response.ok) throw new Error(item.detail || 'Cannot save note.')
      setNotes(current => [item, ...current])
      setSelection(null)
      setNoteDraft('')
      setNoteEditorOpen(false)
    } catch (cause) { setError(cause.message) }
  }

  async function ask(value = question, { summary = false } = {}) {
    if (!value.trim() || busy) return
    setBusy(true)
    setSummarizing(summary)
    setError('')
    try {
      const response = await fetch(`/api/jobs/${job.id}/ask`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: value, target: job.target || (language === 'VI' ? 'Tiếng Việt' : 'English') }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Assistant unavailable')
      setMessages(current => [...current, data])
      setQuestion('')
      setAssistantOpen(true)
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }

  if (!job?.id) return localizeTree(<div className="reader-empty"><h1>No active document</h1><p>Import and translate a document to open it in the interactive reader.</p><a href="/import">Import document</a></div>, language)
  const original = `/api/jobs/${job.id}/original`
  const originalIsImage = /\.(png|jpe?g)$/i.test(job.filename)
  const translated = job.status === 'complete' ? `/api/jobs/${job.id}/translated` : null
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
  function resizeAssistant(clientX) {
    const bounds = readerBodyRef.current?.getBoundingClientRect()
    if (!bounds || bounds.width <= 800) return
    setAssistantWidth(Math.max(260, Math.min(bounds.right - clientX - 4, bounds.width - 520)))
  }
  function startResize(event) {
    event.currentTarget.setPointerCapture(event.pointerId)
    setResizing(true)
    resizeAssistant(event.clientX)
  }
  function stopResize(event) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    setResizing(false)
  }
  return localizeTree(<div className="reader-workspace">
    <header className="reader-toolbar"><div className="reader-file"><a href="/import" title="Back to import">‹</a><strong>{job.filename}</strong><span>Page {page} / {job.page_count || 1}</span></div><div className="reader-controls"><div className="reader-segment">{[['original', 'Original'], ['side-by-side', 'Side by side'], ['translated', 'Translated']].map(([key, label]) => <button key={key} className={view === key ? 'active' : ''} onClick={() => setView(key)}>{label}</button>)}</div><button onClick={() => goToPage(Math.max(1, page - 1))} title="Previous page">‹</button><button onClick={() => goToPage(Math.min(job.page_count || 1, page + 1))} title="Next page">›</button><button onClick={() => setZoom(Math.max(50, zoom - 25))} title="Zoom out">−</button><span className="reader-zoom">{zoom}%</span><button onClick={() => setZoom(Math.min(200, zoom + 25))} title="Zoom in">+</button><button onClick={() => setAssistantOpen(!assistantOpen)}>{assistantOpen ? 'Hide AI' : 'Show AI'}</button>{translated && <a href={translated.split('#')[0]} download="translated.pdf">Download PDF</a>}</div></header>
    <div ref={readerBodyRef} className={`reader-body ${assistantOpen ? 'with-assistant' : ''} ${resizing ? 'resizing' : ''}`} style={assistantOpen ? { '--assistant-width': `${assistantWidth}px` } : undefined}><div className="reader-main"><div className="reader-document-area"><nav className="reader-thumbnails" aria-label="Document pages">{Array.from({ length: job.page_count || 1 }, (_, i) => <button key={i} type="button" aria-label={`Page ${i + 1}`} aria-current={page === i + 1 ? 'page' : undefined} className={page === i + 1 ? 'active' : ''} onClick={() => goToPage(i + 1)}><img src={`/api/jobs/${job.id}/thumbnail/${i + 1}`} alt={`Page ${i + 1} thumbnail`} /><span>{i + 1}</span></button>)}</nav><div className={`reader-documents ${view === 'side-by-side' ? 'split' : ''}`}>{view !== 'translated' && <div className="reader-document"><div>Original · Page {page}</div><React.Suspense fallback={<p>Đang mở tài liệu…</p>}><PdfPage ref={originalPdfRef} url={original} pageNumber={page} zoom={zoom} label="Original document" image={originalIsImage} onPositionChange={(currentPage, progress) => syncPdf('original', currentPage, progress)} /></React.Suspense></div>}{view !== 'original' && <div className="reader-document"><div>Translation · Page {page}</div>{translated ? <React.Suspense fallback={<p>Đang mở tài liệu…</p>}><PdfPage ref={translatedPdfRef} url={translated} pageNumber={page} zoom={zoom} label="Translated document" onPositionChange={(currentPage, progress) => syncPdf('translated', currentPage, progress)} /></React.Suspense> : <p>Translation is still in progress.</p>}</div>}</div></div><section className="reader-excerpts"><div className="reader-excerpts-head"><h2>Source passages</h2><span>Select text for study actions</span></div>{passages.length ? passages.slice(0, 40).map((p, i) => <div key={i} className="reader-passage" onMouseUp={() => { const selected = window.getSelection()?.toString().trim(); if (selected) { setSelection({ text: selected.slice(0, 1200), page: p.page }); goToPage(p.page) } }}><button onClick={() => goToPage(p.page)}>Page {p.page}</button><p>{p.text}</p></div>) : <p>Passages will appear after OCR completes.</p>}{selection && <div className="reader-selection"><strong>Selected · Page {selection.page}</strong><p>{selection.text}</p><div><button onClick={() => ask(`Translate this passage again into ${job.target || "Tiếng Việt"}: ${selection.text}`)}>Retranslate</button><button onClick={() => saveNote('highlight')}>Highlight</button><button onClick={() => setNoteEditorOpen(true)}>Add note</button><button onClick={() => ask(`Explain this passage using the document: ${selection.text}`)}>Explain with AI</button><button onClick={() => { setQuestion(`Let's discuss this passage: ${selection.text}`); setAssistantOpen(true) }}>Discuss with AI</button><button onClick={() => navigator.clipboard.writeText(selection.text)}>Copy</button></div>{noteEditorOpen && <><textarea placeholder="Your note…" value={noteDraft} onChange={e => setNoteDraft(e.target.value)} /><button onClick={() => saveNote('note')}>Save note</button></>}</div>}</section></div>
      {assistantOpen && <div className="reader-resize-handle" role="separator" aria-label="Adjust PDF and AI chat width" aria-orientation="vertical" aria-valuemin={260} aria-valuemax={Math.max(260, (readerBodyRef.current?.clientWidth || 860) - 520)} aria-valuenow={assistantWidth} tabIndex={0} onPointerDown={startResize} onPointerMove={event => { if (resizing) resizeAssistant(event.clientX) }} onPointerUp={stopResize} onPointerCancel={stopResize} onKeyDown={event => { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); const width = readerBodyRef.current?.clientWidth || 860; setAssistantWidth(current => Math.max(260, Math.min(current + (event.key === 'ArrowLeft' ? 24 : -24), width - 520))) } }} />}
      {assistantOpen && <aside className="reader-assistant"><div className="reader-assistant-head"><h2>Document AI Assistant</h2><span>Uses passages from {job.filename}; no external search</span></div><div className="reader-conversation">{!messages.length && <div className="reader-empty-chat"><p>Ask about concepts in the active document. Answers cite pages when supported by the source.</p><button onClick={() => ask(language === 'VI' ? 'Hãy tóm tắt các ý chính của tài liệu này.' : 'Summarize the main ideas of this document.', { summary: true })}>Summarize document</button></div>}<React.Suspense fallback={<p>Đang mở hội thoại…</p>}>{messages.map((message, index) => <ReaderChatMessage key={index} message={message} language={language} onPage={goToPage} pageCount={job.page_count || 1} />)}</React.Suspense>{busy && <p role="status">{summarizing ? 'Summarizing document…' : 'Generating response…'}</p>}{error && <p className="reader-error" role="alert">{error}</p>}</div><form onSubmit={e => { e.preventDefault(); ask() }}><textarea value={question} onChange={e => setQuestion(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask() } }} placeholder="Ask about this document…" rows={3} /><button disabled={busy || !question.trim()}>Ask</button></form><div className="reader-saved"><h3>Notes & highlights ({notes.length})</h3>{notes.slice(0, 4).map((n, i) => <button key={i} onClick={() => goToPage(n.page)}><strong>Page {n.page} · {n.kind}</strong><span>{n.note || n.text}</span></button>)}<a href="/notes">Open notes workspace →</a></div></aside>}
    </div>
  </div>, language)
}
