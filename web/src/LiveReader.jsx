import { userStorage } from './userStorage.js'
import React, { useEffect, useState } from 'react'
import './live-reader.css'
import './reader-extras.css'
import { localizeTree, useLanguage } from './i18n.js'

function storedJob() { try { return JSON.parse(sessionStorage.getItem('studyspace-job') || 'null') } catch { return null } }
function storedNotes(id) { try { return JSON.parse(userStorage.getItem(`ss-notes-${id}`) || '[]') } catch { return [] } }

export default function LiveReader() {
  const [language] = useLanguage()
  const [job, setJob] = useState(storedJob)
  const [passages, setPassages] = useState([])
  const [messages, setMessages] = useState([])
  const [notes, setNotes] = useState(() => storedNotes(storedJob()?.id))
  const [selection, setSelection] = useState(null)
  const [noteDraft, setNoteDraft] = useState('')
  const [noteEditorOpen, setNoteEditorOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [view, setView] = useState('side-by-side')
  const [assistantOpen, setAssistantOpen] = useState(true)
  const [page, setPage] = useState(() => Math.max(1, Number(new URLSearchParams(location.search).get('page')) || 1))
  const [zoom, setZoom] = useState(100)
  const focused = location.pathname.endsWith('/focus')

  useEffect(() => {
    if (!job?.id) return
    const id = job.id
    Promise.all([
      fetch(`/api/jobs/${id}`).then(r => r.json()),
      fetch(`/api/jobs/${id}/passages`).then(r => r.json()),
      fetch(`/api/jobs/${id}/conversation`).then(r => r.json()),
    ]).then(([j, p, c]) => { setJob(j); setPassages(p.passages || []); setMessages(c.messages || []) }).catch(() => {})
  }, [job?.id])

  function saveNote(kind) {
    if (!selection) return
    const item = { ...selection, kind, note: kind === 'note' ? noteDraft : '', created: new Date().toISOString() }
    const updated = [item, ...notes]
    setNotes(updated)
    userStorage.setItem(`ss-notes-${job.id}`, JSON.stringify(updated))
    setSelection(null)
    setNoteDraft('')
    setNoteEditorOpen(false)
  }

  async function ask(value = question) {
    if (!value.trim() || busy) return
    setBusy(true)
    setError('')
    try {
      const response = await fetch(`/api/jobs/${job.id}/ask`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: value }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Assistant unavailable')
      setMessages(current => [...current, data])
      setQuestion('')
      setAssistantOpen(true)
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }

  if (!job?.id) return localizeTree(<div className="reader-empty"><h1>No active document</h1><p>Import and translate a document to open it in the interactive reader.</p><a href="/import">Import document</a></div>, language)
  const original = `/api/jobs/${job.id}/original#page=${page}&zoom=${zoom}`
  const translated = job.status === 'complete' ? `/api/jobs/${job.id}/translated#page=${page}&zoom=${zoom}` : null
  return localizeTree(<div className={`reader-workspace ${focused ? 'focused' : ''}`}>
    <header className="reader-toolbar"><div className="reader-file"><a href="/import" title="Back to import">‹</a><strong>{job.filename}</strong><span>Page {page} / {job.page_count || 1}</span></div><div className="reader-controls"><div className="reader-segment">{[['original', 'Original'], ['side-by-side', 'Side by side'], ['translated', 'Translated']].map(([key, label]) => <button key={key} className={view === key ? 'active' : ''} onClick={() => setView(key)}>{label}</button>)}</div><button onClick={() => setPage(Math.max(1, page - 1))} title="Previous page">‹</button><button onClick={() => setPage(Math.min(job.page_count || 1, page + 1))} title="Next page">›</button><button onClick={() => setZoom(Math.max(50, zoom - 25))} title="Zoom out">−</button><span className="reader-zoom">{zoom}%</span><button onClick={() => setZoom(Math.min(200, zoom + 25))} title="Zoom in">+</button><button onClick={() => setAssistantOpen(!assistantOpen)}>{assistantOpen ? 'Hide AI' : 'Show AI'}</button><a href={focused ? '/reader' : '/reader/focus'}>{focused ? 'Exit focus' : 'Focus'}</a>{translated && <a href={translated.split('#')[0]} download="translated.pdf">Download PDF</a>}</div></header>
    <div className={`reader-body ${assistantOpen ? 'with-assistant' : ''}`}><div className="reader-main"><div className="reader-thumbnails">{Array.from({ length: job.page_count || 1 }, (_, i) => <button key={i} className={page === i + 1 ? 'active' : ''} onClick={() => setPage(i + 1)}><img src={`/api/jobs/${job.id}/thumbnail/${i + 1}`} alt={`Page ${i + 1} thumbnail`} /><span>{i + 1}</span></button>)}</div><div className={`reader-documents ${view === 'side-by-side' ? 'split' : ''}`}>{view !== 'translated' && <div className="reader-document"><div>Original · Page {page}</div><iframe title="Original document" src={original} /></div>}{view !== 'original' && <div className="reader-document"><div>Translation · Page {page}</div>{translated ? <iframe title="Translated document" src={translated} /> : <p>Translation is still in progress.</p>}</div>}</div><section className="reader-excerpts"><div className="reader-excerpts-head"><h2>Source passages</h2><span>Select text for study actions</span></div>{passages.length ? passages.slice(0, 40).map((p, i) => <div key={i} className="reader-passage" onMouseUp={() => { const selected = window.getSelection()?.toString().trim(); if (selected) { setSelection({ text: selected.slice(0, 1200), page: p.page }); setPage(p.page) } }}><button onClick={() => setPage(p.page)}>Page {p.page}</button><p>{p.text}</p></div>) : <p>Passages will appear after OCR completes.</p>}{selection && <div className="reader-selection"><strong>Selected · Page {selection.page}</strong><p>{selection.text}</p><div><button onClick={() => ask(`Translate this passage again into Vietnamese: ${selection.text}`)}>Retranslate</button><button onClick={() => saveNote('highlight')}>Highlight</button><button onClick={() => setNoteEditorOpen(true)}>Add note</button><button onClick={() => ask(`Explain this passage using the document: ${selection.text}`)}>Explain with AI</button><button onClick={() => { setQuestion(`Let's discuss this passage: ${selection.text}`); setAssistantOpen(true) }}>Discuss with AI</button><button onClick={() => navigator.clipboard.writeText(selection.text)}>Copy</button></div>{noteEditorOpen && <><textarea placeholder="Your note…" value={noteDraft} onChange={e => setNoteDraft(e.target.value)} /><button onClick={() => saveNote('note')}>Save note</button></>}</div>}</section></div>
      {assistantOpen && <aside className="reader-assistant"><div className="reader-assistant-head"><h2>Document AI Assistant</h2><span>Uses passages from {job.filename}; no external search</span></div><div className="reader-conversation">{!messages.length && <div className="reader-empty-chat"><p>Ask about concepts in the active document. Answers cite pages when supported by the source.</p><button onClick={() => ask('Summarize the main ideas of this document.')}>Summarize document</button></div>}{messages.map((m, i) => <div className="reader-message" key={i}><strong>You</strong><p>{m.question}</p><strong>AI answer · check source passages</strong><p>{m.answer}</p>{m.citations?.length ? m.citations.map((c, n) => <button key={n} onClick={() => setPage(c.page)}>{c.document} · page {c.page}</button>) : <small>No document page cited</small>}</div>)}{busy && <p>Generating response…</p>}{error && <p className="reader-error" role="alert">{error}</p>}</div><form onSubmit={e => { e.preventDefault(); ask() }}><textarea value={question} onChange={e => setQuestion(e.target.value)} placeholder="Ask about this document…" rows={3} /><button disabled={busy || !question.trim()}>Ask</button></form><div className="reader-saved"><h3>Notes & highlights ({notes.length})</h3>{notes.slice(0, 4).map((n, i) => <button key={i} onClick={() => setPage(n.page)}><strong>Page {n.page} · {n.kind}</strong><span>{n.note || n.text}</span></button>)}<a href="/notes">Open notes workspace →</a></div></aside>}
    </div>
  </div>, language)
}
