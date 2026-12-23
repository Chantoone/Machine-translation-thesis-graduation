import React, { useEffect, useRef, useState } from 'react'
import { Lightbulb, Sparkles } from 'lucide-react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { loadNotes } from './notes.js'
import { SELECTION_QUESTION_KEY, selectionQuestion } from './selectionQuestion.js'
import { useStored } from './AdditionalPages.jsx'
import { useLanguage } from './i18n.js'
import './subject-assistant.css'
import './live-reader.css'

const PdfPage = React.lazy(() => import('./PdfPage.jsx'))

export default function SubjectAssistant({ subject, documents }) {
  const [language] = useLanguage()
  const [messages, setMessages] = useStored(`ss-subject-chat-${subject.id}`, [])
  const [selectedIds, setSelectedIds] = useState(null)
  const [manualTarget, setManualTarget] = useState('')
  const [question, setQuestion] = useState('')
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(() => {
    const jobId = new URLSearchParams(location.search).get('document')
    return jobId ? { jobId, page: 1 } : null
  })
  const [version, setVersion] = useState('translated')
  const [notes, setNotes] = useState([])
  const [selection, setSelection] = useState(null)
  const [noteOpen, setNoteOpen] = useState(false)
  const [noteDraft, setNoteDraft] = useState('')
  const [savingNote, setSavingNote] = useState(false)
  const [noteError, setNoteError] = useState('')
  const [citationHighlight, setCitationHighlight] = useState(null)
  const pdfRef = useRef(null)
  const citationRequestRef = useRef(0)
  const notePopoverRef = useRef(null)
  const questionRef = useRef(null)
  const ready = documents.filter(document => document.status === 'complete')
  const waiting = documents.filter(document => document.status === 'queued' || document.status === 'processing')
  const selected = ready.filter(document => selectedIds === null || selectedIds.includes(document.id))
  const previewDocument = documents.find(document => document.id === preview?.jobId)
  const defaultTarget = selected.find(document => document.id === preview?.jobId)?.target
    || selected.find(document => document.target)?.target
    || (language === 'VI' ? 'Tiếng Việt' : 'English')
  const target = manualTarget || defaultTarget
  const languages = [...new Set(['Tiếng Việt', 'English', ...ready.map(document => document.target).filter(Boolean)])]
  const t = (vi, en) => language === 'VI' ? vi : en

  useEffect(() => {
    const raw = sessionStorage.getItem(SELECTION_QUESTION_KEY)
    if (!raw) return
    let request
    try { request = JSON.parse(raw) } catch { sessionStorage.removeItem(SELECTION_QUESTION_KEY); return }
    if (request.subjectId !== subject.id || !documents.some(item => item.id === request.jobId)) return
    sessionStorage.removeItem(SELECTION_QUESTION_KEY)
    setQuestion(request.question)
    setPreview({ jobId: request.jobId, page: request.page })
    setSelectedIds(current => current === null || current.includes(request.jobId) ? current : [...current, request.jobId])
    requestAnimationFrame(() => questionRef.current?.focus())
  }, [subject.id, documents])

  useEffect(() => {
    setSelection(null)
    setNoteOpen(false)
    setNoteDraft('')
    setNotes([])
    setNoteError('')
    if (!preview?.jobId) return
    let cancelled = false
    loadNotes(preview.jobId).then(data => {
      if (!cancelled) setNotes(data.notes || [])
    }).catch(cause => { if (!cancelled) setNoteError(cause.message) })
    return () => { cancelled = true }
  }, [preview?.jobId])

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

  async function saveNote(event) {
    event.preventDefault()
    if (!selection || !noteDraft.trim() || savingNote) return
    setSavingNote(true)
    setNoteError('')
    try {
      const response = await fetch(`/api/jobs/${selection.jobId}/notes`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: selection.text, note: noteDraft.trim(), kind: 'note', page: selection.page, rects: selection.rects }),
      })
      const item = await response.json()
      if (!response.ok) throw new Error(item.detail || t('Không thể lưu ghi chú.', 'Cannot save note.'))
      setNotes(current => [item, ...current])
      setSelection(null)
      setNoteOpen(false)
      setNoteDraft('')
      window.getSelection()?.removeAllRanges()
    } catch (cause) { setNoteError(cause.message) }
    finally { setSavingNote(false) }
  }

  function toggle(id) {
    const current = selectedIds === null ? ready.map(document => document.id) : selectedIds
    setSelectedIds(current.includes(id) ? current.filter(item => item !== id) : [...current, id])
  }

  async function ask(event) {
    event.preventDefault()
    const value = question.trim()
    if (!value || !selected.length || pending) return
    setQuestion('')
    setPending(value)
    setError('')
    try {
      const response = await fetch('/api/subjects/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: value, job_ids: selected.map(document => document.id), target }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || t('Không thể tạo câu trả lời.', 'Could not answer the question.'))
      setMessages(current => [...current, data])
    } catch (cause) {
      setQuestion(value)
      setError(cause.message)
    } finally {
      setPending('')
    }
  }

  function openPreview(jobId, page = 1, citation = null) {
    const document = documents.find(item => item.id === jobId)
    if (!document) return
    const requestId = ++citationRequestRef.current
    setCitationHighlight(null)
    if (preview?.jobId === jobId) pdfRef.current?.scrollToPosition(page)
    setPreview({ jobId, page })
    if (!citation?.text) return
    setVersion('original')
    fetch(`/api/jobs/${jobId}/locate-passage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ page, text: citation.text }),
    }).then(async response => {
      if (!response.ok) throw new Error(t('Không thể tìm vị trí đoạn trích.', 'Could not locate the cited passage.'))
      return response.json()
    }).then(data => {
      if (requestId !== citationRequestRef.current) return
      setCitationHighlight({ page, rects: data.rects })
      pdfRef.current?.scrollToPosition(page, Math.max(0, (data.rects[0]?.y || 0) - 0.12))
    }).catch(cause => { if (requestId === citationRequestRef.current) setNoteError(cause.message) })
  }

  function changePage(next) {
    if (!previewDocument) return
    const page = Math.max(1, Math.min(previewDocument.page_count || 1, next))
    openPreview(previewDocument.id, page)
  }

  function askAboutSelection() {
    if (!selection) return
    setQuestion(selectionQuestion(selection.text, selection.page, language))
    setSelectedIds(current => current === null || current.includes(selection.jobId) ? current : [...current, selection.jobId])
    setSelection(null)
    setNoteOpen(false)
    window.getSelection()?.removeAllRanges()
    requestAnimationFrame(() => questionRef.current?.focus())
  }

  return <div className="subject-assistant">
    <section className="subject-assistant-sources">
      <h2>{t('Nguồn tài liệu', 'Source documents')}</h2>
      <p>{t('Chọn tài liệu đã dịch xong để hỏi trên toàn môn hoặc một phần của môn.', 'Select completed documents to ask across the subject or a subset.')}</p>
      {ready.map(document => <div className="subject-assistant-source" key={document.id}><label><input type="checkbox" checked={selectedIds === null || selectedIds.includes(document.id)} onChange={() => toggle(document.id)} /><span>{document.filename}</span></label><button type="button" onClick={() => openPreview(document.id)}>{t('Đọc', 'Read')}</button></div>)}
      {!ready.length && <p>{t('Chưa có tài liệu dịch xong.', 'No completed documents yet.')}</p>}
      {!!waiting.length && <p role="status">{t(`${waiting.length} tài liệu đang xử lý; sẽ có thể chọn khi hoàn tất.`, `${waiting.length} document(s) processing; available when complete.`)}</p>}
      <label className="subject-assistant-language">{t('Ngôn ngữ trả lời', 'Answer language')}<select value={manualTarget} onChange={event => setManualTarget(event.target.value)}><option value="">{t('Tự động', 'Auto')} ({defaultTarget})</option>{languages.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
    </section>
    <section className="subject-assistant-preview" aria-label={t('Tài liệu', 'Document')}>
      {previewDocument ? <>
        <div className="subject-assistant-preview-head"><strong title={previewDocument.filename}>{previewDocument.filename}</strong><a href={`/reader?job=${encodeURIComponent(previewDocument.id)}&page=${preview.page}`} onClick={() => sessionStorage.setItem('studyspace-job', JSON.stringify(previewDocument))}>{t('Mở toàn màn hình', 'Open full reader')}</a></div>
        <div className="subject-assistant-preview-controls"><button onClick={() => changePage(preview.page - 1)} disabled={preview.page <= 1} aria-label={t('Trang trước', 'Previous page')}>‹</button><span>{t('Trang', 'Page')} {preview.page} / {previewDocument.page_count || 1}</span><button onClick={() => changePage(preview.page + 1)} disabled={preview.page >= (previewDocument.page_count || 1)} aria-label={t('Trang sau', 'Next page')}>›</button><select value={version} onChange={event => { setVersion(event.target.value); setSelection(null); setNoteOpen(false); setCitationHighlight(null); ++citationRequestRef.current }} aria-label={t('Phiên bản tài liệu', 'Document version')}><option value="translated">{t('Bản dịch', 'Translation')}</option><option value="original">{t('Bản gốc', 'Original')}</option></select></div>
        {version === 'translated' && previewDocument.status !== 'complete' ? <p>{t('Tài liệu vẫn đang được dịch.', 'Translation is still in progress.')}</p> : <React.Suspense fallback={<p>{t('Đang mở tài liệu…', 'Opening document…')}</p>}><PdfPage key={`${previewDocument.id}-${version}`} ref={pdfRef} url={`/api/jobs/${previewDocument.id}/${version}`} pageNumber={preview.page} zoom={100} label={previewDocument.filename} image={version === 'original' && /\.(png|jpe?g)$/i.test(previewDocument.filename)} selectable={version === 'translated'} onTextSelect={value => { setSelection({ ...value, jobId: previewDocument.id }); setNoteOpen(false); setNoteDraft('') }} notes={version === 'translated' ? notes : []} citationHighlight={version === 'original' ? citationHighlight : null} /></React.Suspense>}
        {noteError && <p className="reader-error" role="alert">{noteError}</p>}
      </> : <p className="subject-assistant-preview-empty">{t('Chọn tài liệu hoặc bấm vào nguồn trích dẫn để đọc tại đây.', 'Select a document or citation to read it here.')}</p>}
    </section>
    <section className="subject-assistant-chat" aria-label={t('Hội thoại môn học', 'Subject conversation')}>
      <div className="subject-assistant-messages">
        {messages.map((message, index) => <div className="subject-assistant-turn" key={index}>
          <div className="subject-assistant-user"><strong>{t('Bạn', 'You')}</strong><p>{message.question}</p></div>
          <div className="subject-assistant-answer"><strong>AI</strong><div><Markdown remarkPlugins={[remarkGfm]} components={{ a: ({ href, children }) => {
            const citation = message.citations?.find(item => href === `#source-${item.source}`)
            return citation ? <button type="button" className="subject-inline-citation" onClick={() => openPreview(citation.job_id, citation.page, citation)} title={`${citation.document} · ${t('trang', 'page')} ${citation.page}`}>{children}</button> : <a href={href}>{children}</a>
          } }}>{message.answer?.replace(/\[S(\d+)\]/g, (marker, number) => message.citations?.some(item => item.source === `S${number}`) ? `[${marker}](#source-S${number})` : marker)}</Markdown></div>{message.citations?.length > 0 && <div className="subject-assistant-citations">{message.citations.map(citation => <button type="button" key={`${citation.job_id}-${citation.page}-${citation.source}`} onClick={() => openPreview(citation.job_id, citation.page, citation)}>{citation.source} · {citation.document} · {t('trang', 'page')} {citation.page}</button>)}</div>}</div>
        </div>)}
        {pending && <div className="subject-assistant-turn"><div className="subject-assistant-user"><strong>{t('Bạn', 'You')}</strong><p>{pending}</p></div><div className="subject-assistant-thinking" role="status" aria-label={t('Đang suy nghĩ', 'Thinking')}><span /><span /><span /></div></div>}
      </div>
      {error && <p className="product-error" role="alert">{error}</p>}
      <form onSubmit={ask}><textarea ref={questionRef} value={question} onChange={event => setQuestion(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form.requestSubmit() } }} placeholder={t('Hỏi về các tài liệu trong môn học…', 'Ask about documents in this subject…')} rows={3} maxLength={2000} /><button disabled={!selected.length || !question.trim() || !!pending}>{t('Gửi', 'Ask')}</button></form>
    </section>
    {selection && <div ref={notePopoverRef} className="reader-note-anchor" style={{ left: selection.popup.left, top: selection.popup.top }}>
      {noteOpen ? <form className="reader-note-popover" onSubmit={saveNote}>
        <input autoFocus aria-label={t('Ghi chú cho đoạn đã chọn', 'Note for selected text')} value={noteDraft} onChange={event => setNoteDraft(event.target.value)} placeholder={savingNote ? t('Đang lưu…', 'Saving…') : t('Nhập ghi chú rồi nhấn Enter', 'Type a note and press Enter')} maxLength={2000} disabled={savingNote} />
      </form> : <div className="reader-selection-actions"><button className="reader-note-trigger" type="button" title={t('Ghi chú đoạn đã chọn', 'Note selected text')} aria-label={t('Ghi chú đoạn đã chọn', 'Note selected text')} onClick={() => setNoteOpen(true)}><Lightbulb size={19} /></button><button className="reader-ask-trigger" type="button" onClick={askAboutSelection}><Sparkles size={16} /> {t('Hỏi AI', 'Ask AI')}</button></div>}
    </div>}
  </div>
}
