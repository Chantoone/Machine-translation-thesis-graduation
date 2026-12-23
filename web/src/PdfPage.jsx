import ErrorMessage from './ErrorMessage.js'
import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { getDocument, GlobalWorkerOptions, TextLayer } from 'pdfjs-dist/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import './pdf-page.css'

GlobalWorkerOptions.workerSrc = workerUrl

function CanvasPage({ document, number, visible, label, selectable, onTextSelect, notes, citationHighlight }) {
  const wrapperRef = useRef(null)
  const canvasRef = useRef(null)
  const textLayerRef = useRef(null)
  const [width, setWidth] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    const wrapper = wrapperRef.current
    if (!wrapper) return
    const observer = new ResizeObserver(entries => setWidth(Math.round(entries[0].contentRect.width)))
    observer.observe(wrapper)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!visible || !width || !canvasRef.current) return
    let cancelled = false
    let renderTask
    let textTask
    setError('')
    document.getPage(number).then(page => {
      if (cancelled) return
      const base = page.getViewport({ scale: 1 })
      const viewport = page.getViewport({ scale: width / base.width })
      wrapperRef.current?.style.setProperty('--scale-factor', String(viewport.scale))
      const canvas = canvasRef.current
      if (!canvas) return
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(viewport.width * pixelRatio)
      canvas.height = Math.floor(viewport.height * pixelRatio)
      canvas.style.width = `${viewport.width}px`
      canvas.style.height = `${viewport.height}px`
      renderTask = page.render({ canvasContext: canvas.getContext('2d'), viewport, transform: [pixelRatio, 0, 0, pixelRatio, 0, 0] })
      if (selectable && textLayerRef.current) {
        textLayerRef.current.replaceChildren()
        textTask = new TextLayer({ textContentSource: page.streamTextContent(), container: textLayerRef.current, viewport })
        textTask.render().catch(cause => {
          if (!cancelled && cause?.name !== 'AbortException') setError('Không hiển thị được lớp văn bản.')
        })
      }
      return renderTask.promise
    }).catch(cause => {
      if (!cancelled && cause?.name !== 'RenderingCancelledException') setError('Không hiển thị được trang PDF.')
    })
    return () => { cancelled = true; renderTask?.cancel(); textTask?.cancel() }
  }, [document, number, visible, width, selectable])

  function selectText() {
    const selection = window.getSelection()
    const layer = textLayerRef.current
    const wrapper = wrapperRef.current
    if (!selection || selection.isCollapsed || !layer || !wrapper ||
        !layer.contains(selection.anchorNode) || !layer.contains(selection.focusNode)) return
    const text = selection.toString().trim().slice(0, 1200)
    if (!text) return
    const bounds = wrapper.getBoundingClientRect()
    const rectangles = [...selection.getRangeAt(0).getClientRects()]
      .filter(rect => rect.width > 0 && rect.height > 0)
      .map(rect => ({
        x: Math.max(0, (rect.left - bounds.left) / bounds.width),
        y: Math.max(0, (rect.top - bounds.top) / bounds.height),
        width: Math.min(1, rect.width / bounds.width),
        height: Math.min(1, rect.height / bounds.height),
      })).filter(rect => rect.x + rect.width <= 1.01 && rect.y + rect.height <= 1.01).slice(0, 50)
    if (!rectangles.length) return
    const last = rectangles[rectangles.length - 1]
    onTextSelect?.({ text, page: number, rects: rectangles,
      popup: { left: Math.min(window.innerWidth - 320, Math.max(12, bounds.left + (last.x + last.width) * bounds.width)),
               top: Math.min(window.innerHeight - 76, Math.max(12, bounds.top + (last.y + last.height) * bounds.height + 8)) } })
  }

  return <div className="pdf-page-canvas" ref={wrapperRef}>
    {visible && <canvas key={width} ref={canvasRef} role="img" aria-label={`${label}, trang ${number}`} />}
    {selectable && visible && <div className="textLayer pdf-page-text-layer" ref={textLayerRef} onMouseUp={selectText} />}
    {notes?.flatMap(note => (note.rects || []).map((rect, index) => <span key={`${note.id}-${index}`} className="pdf-page-note-highlight" title={note.note || note.text} style={{ left: `${rect.x * 100}%`, top: `${rect.y * 100}%`, width: `${rect.width * 100}%`, height: `${rect.height * 100}%` }} />))}
    {citationHighlight?.page === number && citationHighlight.rects.map((rect, index) => <span key={index} className="pdf-page-citation-highlight" style={{ left: `${rect.x * 100}%`, top: `${rect.y * 100}%`, width: `${rect.width * 100}%`, height: `${rect.height * 100}%` }} />)}
    {error && <p className="pdf-page-error" role="alert"><ErrorMessage message={error} /></p>}
  </div>
}

const PdfPage = forwardRef(function PdfPage({ url, pageNumber, zoom, label, image = false, onPositionChange, selectable = false, onTextSelect, notes = [], citationHighlight = null }, ref) {
  const scrollerRef = useRef(null)
  const pageRefs = useRef([])
  const pendingPosition = useRef(null)
  const silentUntil = useRef(0)
  const frame = useRef(null)
  const initialPage = useRef(pageNumber)
  const [document, setDocument] = useState(null)
  const [sizes, setSizes] = useState(image ? [{ width: 1, height: 1 }] : [])
  const [visiblePages, setVisiblePages] = useState(() => new Set([1]))
  const [error, setError] = useState('')

  useEffect(() => {
    if (image) return
    let cancelled = false
    const task = getDocument({ url, withCredentials: true })
    setDocument(null)
    setSizes([])
    setVisiblePages(new Set([1]))
    setError('')
    task.promise.then(async pdf => {
      const pages = await Promise.all(Array.from({ length: pdf.numPages }, async (_, index) => {
        const page = await pdf.getPage(index + 1)
        const viewport = page.getViewport({ scale: 1 })
        return { width: viewport.width, height: viewport.height }
      }))
      if (!cancelled) { setDocument(pdf); setSizes(pages) }
    }).catch(() => { if (!cancelled) setError('Không tải được tài liệu PDF.') })
    return () => { cancelled = true; task.destroy() }
  }, [url, image])

  function scrollToPosition(page, progress = 0) {
    const scroller = scrollerRef.current
    const element = pageRefs.current[page - 1]
    if (!scroller || !element) { pendingPosition.current = { page, progress }; return }
    silentUntil.current = performance.now() + 120
    scroller.scrollTop = element.offsetTop + progress * element.offsetHeight
  }

  useImperativeHandle(ref, () => ({ scrollToPosition }), [])

  useEffect(() => {
    if (!sizes.length) return
    const position = pendingPosition.current || { page: initialPage.current, progress: 0 }
    pendingPosition.current = null
    requestAnimationFrame(() => scrollToPosition(Math.min(position.page, sizes.length), position.progress))
  }, [sizes])

  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller || !sizes.length || image) return
    const observer = new IntersectionObserver(entries => {
      setVisiblePages(current => {
        const next = new Set(current)
        entries.forEach(entry => { if (entry.isIntersecting) next.add(Number(entry.target.dataset.page)) })
        return next.size === current.size ? current : next
      })
    }, { root: scroller, rootMargin: '400px 0px' })
    pageRefs.current.slice(0, sizes.length).forEach(element => { if (element) observer.observe(element) })
    return () => observer.disconnect()
  }, [sizes, image])

  function reportScroll() {
    if (performance.now() < silentUntil.current || frame.current) return
    frame.current = requestAnimationFrame(() => {
      frame.current = null
      const scroller = scrollerRef.current
      if (!scroller) return
      let currentPage = 1
      for (let index = 0; index < pageRefs.current.length; index++) {
        if (pageRefs.current[index]?.offsetTop <= scroller.scrollTop + 24) currentPage = index + 1
      }
      const element = pageRefs.current[currentPage - 1]
      const progress = element ? Math.max(0, Math.min(1, (scroller.scrollTop - element.offsetTop) / element.offsetHeight)) : 0
      onPositionChange?.(currentPage, progress)
    })
  }

  useEffect(() => () => { if (frame.current) cancelAnimationFrame(frame.current) }, [])

  return <div className="pdf-page" ref={scrollerRef} onScroll={reportScroll} aria-label={label}>
    {error && <p className="pdf-page-error" role="alert"><ErrorMessage message={error} /></p>}
    {!sizes.length && !error && <p className="pdf-page-status" role="status">Đang tải tài liệu…</p>}
    <div className="pdf-page-list">
    {image ? <div className="pdf-page-sheet" ref={element => { pageRefs.current[0] = element }} style={{ width: `${zoom}%` }}><img src={url} alt={label} onError={() => setError('Không tải được ảnh.')} />{citationHighlight?.page === 1 && citationHighlight.rects.map((rect, index) => <span key={index} className="pdf-page-citation-highlight" style={{ left: `${rect.x * 100}%`, top: `${rect.y * 100}%`, width: `${rect.width * 100}%`, height: `${rect.height * 100}%` }} />)}</div> : sizes.map((size, index) => <div className="pdf-page-sheet" key={index} data-page={index + 1} ref={element => { pageRefs.current[index] = element }} style={{ width: `${zoom}%`, aspectRatio: `${size.width} / ${size.height}` }}><CanvasPage document={document} number={index + 1} visible={visiblePages.has(index + 1)} label={label} selectable={selectable} onTextSelect={onTextSelect} notes={notes.filter(note => note.page === index + 1)} citationHighlight={citationHighlight} /></div>)}
    </div>
  </div>
})

export default PdfPage
