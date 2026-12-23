import ErrorMessage from './ErrorMessage.js'
import { loadUserState, userStorage } from './userStorage.js'
import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import './reader.css'
import './page-cleanup.css'
import AdditionalPages, { readStore } from './AdditionalPages.jsx'
import LiveReader from './LiveReader.jsx'
import Icon from './Icon.jsx'
import SubjectPages from './SubjectPages.jsx'
import ImportFlow from './ImportFlow.jsx'
import { translate, useLanguage } from './i18n.js'
import { clearSession, saveSession } from './session.js'
import './design-refresh.css'

const defaults = {
  source_languages: ['English', 'Tiếng Việt', 'Tiếng Trung (giản thể)', 'Tiếng Hàn', 'Tiếng Nhật', 'Tiếng Pháp', 'Tiếng Đức'],
  target_languages: ['Tiếng Việt', 'English', 'Tiếng Trung (giản thể)', 'Tiếng Hàn', 'Tiếng Nhật', 'Tiếng Pháp', 'Tiếng Đức'],
  max_bytes: 10 * 1024 * 1024,
  supported_extensions: ['.pdf', '.png', '.jpg', '.jpeg', '.txt', '.docx', '.pptx'],
}

function App() {
  const [config, setConfig] = useState(defaults)
  const [file, setFile] = useState(null)
  const [source, setSource] = useState('English')
  const [target, setTarget] = useState('Tiếng Việt')
  const [job, setJob] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem('studyspace-job') || 'null') } catch { return null }
  })
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const [showOriginal, setShowOriginal] = useState(false)
  const [subjectId, setSubjectId] = useState(() => userStorage.getItem('ss-selected-subject') || 'neural-networks')
  const subjects = readStore('ss-subjects', [{ id: 'neural-networks', name: 'Neural Networks & Deep Learning' }])
  const inputRef = useRef(null)

  useEffect(() => {
    fetch('/api/config').then(r => r.ok ? r.json() : Promise.reject()).then(setConfig).catch(() => {})
  }, [])

  useEffect(() => {
    if (job) sessionStorage.setItem('studyspace-job', JSON.stringify(job))
    else sessionStorage.removeItem('studyspace-job')
    if (job?.id) {
      const documents = readStore('ss-documents', [])
      const record = { id: job.id, filename: job.filename, status: job.status, subjectId: job.subjectId || subjectId, source: job.source || source, target: job.target || target }
      const updated = [record, ...documents.filter(x => x.id !== job.id)].slice(0, 30)
      userStorage.setItem('ss-documents', JSON.stringify(updated))
    }
  }, [job])

  useEffect(() => {
    if (!job || !['queued', 'processing'].includes(job.status)) return
    const timer = setInterval(async () => {
      try {
        const response = await fetch(`/api/jobs/${job.id}`)
        if (!response.ok) throw new Error('Không đọc được trạng thái tác vụ.')
        setJob({ ...await response.json(), subjectId: job.subjectId, source: job.source, target: job.target })
      } catch (e) {
        setError(e.message)
        clearInterval(timer)
      }
    }, 1500)
    return () => clearInterval(timer)
  }, [job?.id, job?.status])

  function chooseFile(candidate) {
    if (!candidate) return
    const extension = '.' + candidate.name.split('.').pop().toLowerCase()
    if (!config.supported_extensions.includes(extension)) {
      setError('Chỉ hỗ trợ PDF, PNG, JPG, TXT, DOCX và PPTX.')
      return
    }
    if (candidate.size > config.max_bytes) {
      setError('File vượt quá giới hạn 10 MB.')
      return
    }
    setError('')
    setJob(null)
    setFile(candidate)
  }

  async function startTranslation() {
    if (!file) return setError('Hãy chọn một tài liệu trước khi dịch.')
    if (source === target) return setError('Ngôn ngữ nguồn và đích phải khác nhau.')
    setError('')
    const body = new FormData()
    body.append('file', file)
    body.append('source', source)
    body.append('target', target)
    try {
      const response = await fetch('/api/jobs', { method: 'POST', body })
      const result = await response.json()
      if (!response.ok) throw new Error(typeof result.detail === 'string' ? result.detail : 'Không thể tải tài liệu lên.')
      setJob({ ...result, subjectId, source, target })
    } catch (e) {
      setError(e.message)
    }
  }

  const busy = job && ['queued', 'processing'].includes(job.status)
  const originalUrl = job ? `/api/jobs/${job.id}/original` : null
  const translatedUrl = job?.status === 'complete' ? `/api/jobs/${job.id}/translated` : null

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark"><Icon name="auto_stories" size={22} /></span><span>StudySpace<span className="brand-dot">.</span></span></div>
      <div className="workspace-label">WORKSPACE</div>
      <nav aria-label="Điều hướng">
        <a href="/dashboard"><Icon name="dashboard" /> Tổng quan</a>
        <a href="/subjects"><Icon name="menu_book" /> Môn học</a>
        <a className="active" href="/import"><Icon name="upload_file" /> Dịch tài liệu</a>
        <a href="/reader"><Icon name="article" /> Trình đọc</a>
      </nav>
      <div className="sidebar-bottom"><div className="avatar">SS</div><div><strong>StudySpace Demo</strong><small>Không gian học tập AI</small></div></div>
    </aside>

    <main id="import" className="main-content">
      <header className="topbar"><span>Workspace <Icon name="chevron_right" size={16} /> Tài liệu <Icon name="chevron_right" size={16} /> <strong>Nhập & dịch</strong></span></header>
      <div className="page-content">
        <div className="heading"><div><div className="eyebrow">STUDYSPACE / DOCUMENTS</div><h1>Nhập & dịch tài liệu</h1><p>Đọc hiểu nội dung học thuật bằng ngôn ngữ của bạn, giữ bố cục bản gốc.</p></div><button className="primary desktop-action" onClick={startTranslation} disabled={busy}><Icon name="translate" /> {busy ? 'Đang xử lý...' : 'Bắt đầu dịch'}</button></div>

        <div className="content-grid">
          <section className="left-column">
            <div className={`dropzone ${dragging ? 'dragging' : ''}`} onDragOver={e => { e.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)} onDrop={e => { e.preventDefault(); setDragging(false); chooseFile(e.dataTransfer.files[0]) }} onClick={() => inputRef.current?.click()} role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click() }}>
              <input ref={inputRef} type="file" accept=".pdf,.png,.jpg,.jpeg,.txt,.docx,.pptx" hidden onChange={e => chooseFile(e.target.files[0])} />
              <div className="upload-icon"><Icon name={file ? 'description' : 'cloud_upload'} size={32} /></div>
              <h2>{file ? file.name : 'Kéo thả tài liệu vào đây'}</h2>
              <p>{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB · Nhấn để chọn tài liệu khác` : 'Tải lên bài báo, giáo trình hoặc bản scan để bắt đầu.'}</p>
              <div className="file-types"><span>PDF</span><span>Word</span><span>PowerPoint</span><span>TXT</span><span>Ảnh</span><span>Tối đa 10 MB</span></div>
              <span className="browse-button"><Icon name="folder_open" size={18} /> Chọn tài liệu</span>
            </div>

            <div className="card config-card"><div className="card-title"><div><Icon name="tune" /><h2>Cấu hình bản dịch</h2></div><span className="chip">OCR + AI</span></div>
              <label className="subject-picker">Môn học<select value={subjectId} onChange={e => { setSubjectId(e.target.value); userStorage.setItem('ss-selected-subject', e.target.value) }}>{subjects.filter(s => !s.archived).map(s => <option value={s.id} key={s.id}>{s.name}</option>)}</select></label>
              <div className="language-row"><label>Ngôn ngữ nguồn<select value={source} onChange={e => { setSource(e.target.value); setJob(null) }}>{config.source_languages.map(x => <option key={x}>{x}</option>)}</select></label><button className="swap" title="Đổi ngôn ngữ" onClick={() => { setSource(target); setTarget(source); setJob(null) }}><Icon name="swap_horiz" /></button><label>Ngôn ngữ đích<select value={target} onChange={e => { setTarget(e.target.value); setJob(null) }}>{config.target_languages.map(x => <option key={x}>{x}</option>)}</select></label></div>
              <div className="feature-note"><Icon name="verified" size={21} /><div><strong>Giữ bố cục tài liệu</strong><span>Bản dịch được ghép vào vị trí văn bản trên từng trang PDF.</span></div></div>
              <button className="primary mobile-action" onClick={startTranslation} disabled={busy}><Icon name="translate" /> {busy ? 'Đang xử lý...' : 'Bắt đầu dịch'}</button>
            </div>
          </section>

          <section className="right-column">
            <div className="card status-card"><div className="card-title"><div><Icon name="task_alt" /><h2>Trạng thái xử lý</h2></div><span className={`status ${job?.status || 'idle'}`}>{job?.status === 'complete' ? 'Hoàn tất' : job?.status === 'failed' ? 'Lỗi' : busy ? 'Đang xử lý' : 'Sẵn sàng'}</span></div>
              <div className="progress-track"><span style={{ width: job?.status === 'complete' ? '100%' : job?.summary ? '70%' : busy ? '30%' : '0%' }} /></div>
              <p>{job?.stage || 'Chọn tài liệu và ngôn ngữ để bắt đầu.'}</p>
              {error && <div className="error" role="alert"><ErrorMessage message={error} /></div>}
              {job?.error && <div className="error" role="alert"><ErrorMessage message={job.error} /></div>}
              {job?.status === 'complete' && <a className="download" href={translatedUrl} download={`${file?.name.replace(/\.[^.]+$/, '') || 'document'}-translated.pdf`}><Icon name="download" /> Tải PDF bản dịch</a>}
            </div>
            <div className="card summary-card"><div className="card-title"><div><Icon name="auto_awesome" /><h2>Tóm tắt nội dung</h2></div></div><p>{job?.summary || 'Bản tóm tắt sẽ xuất hiện ở đây sau khi OCR và phân tích tài liệu.'}</p></div>
          </section>
        </div>

        {job && <section id="reader" className="reader-section"><div className="reader-heading"><div><div className="eyebrow">DOCUMENT READER</div><h2>Xem tài liệu</h2><a className="original-download" href={`/api/jobs/${job.id}/original_file`} download={job.filename}>Tải file gốc</a></div><label className="toggle"><input type="checkbox" checked={showOriginal} onChange={e => setShowOriginal(e.target.checked)} /> Hiện bản gốc để đối chiếu</label></div><div className={`preview-grid ${showOriginal ? 'split' : ''}`}>{showOriginal && <div className="preview-pane"><h3>Bản gốc</h3><iframe title="Tài liệu gốc" src={originalUrl} /></div>}<div className="preview-pane"><h3>Bản dịch</h3>{translatedUrl ? <iframe title="Bản dịch" src={translatedUrl} /> : <div className="preview-placeholder"><Icon name="translate" size={36} /><p>Bản dịch sẽ xuất hiện khi xử lý hoàn tất.</p></div>}</div></div></section>}
      </div>
    </main>
  </div>
}

const pages = [
  { path: '/', title: 'Trang giới thiệu', file: '15-studyspace-public-landing-page.html' },
  { path: '/auth', title: 'Đăng nhập', component: AdditionalPages },
  { path: '/register', title: 'Đăng ký', component: AdditionalPages },
  { path: '/resources', title: 'Tài nguyên công khai', component: AdditionalPages },
  { path: '/resources/detail', title: 'Chi tiết tài nguyên', component: AdditionalPages },
  { path: '/resources/saved', title: 'Tài nguyên đã lưu', component: AdditionalPages },
  { path: '/dashboard', title: 'Bảng điều khiển', component: SubjectPages },
  { path: '/subjects', title: 'Môn học của tôi', component: SubjectPages },
  { path: '/subject', title: 'Không gian môn học', component: SubjectPages },
  { path: '/import', title: 'Nhập & dịch tài liệu', component: SubjectPages },
  { path: '/processing', title: 'Tiến trình dịch', component: AdditionalPages },
  { path: '/reader', title: 'Trình đọc tài liệu', component: LiveReader },
  { path: '/notes', title: 'Ghi chú & tô sáng', component: AdditionalPages },
  { path: '/assistant', title: 'Trợ lý AI môn học', component: SubjectPages },
  { path: '/practice', title: 'Thư viện luyện tập', component: AdditionalPages },
  { path: '/practice/generate', title: 'Tạo câu hỏi luyện tập', component: AdditionalPages },
  { path: '/practice/session', title: 'Làm bài luyện tập', component: AdditionalPages },
  { path: '/practice/results', title: 'Kết quả & ôn tập', component: AdditionalPages },
  { path: '/analytics', title: 'Phân tích học tập', component: AdditionalPages },
  { path: '/planner', title: 'Kế hoạch học tập AI', component: AdditionalPages },
  { path: '/planner/configure', title: 'Cấu hình kế hoạch', component: AdditionalPages },
  { path: '/settings', title: 'Cài đặt', component: AdditionalPages },
  { path: '/admin', title: 'Quản trị', component: AdditionalPages },
  { path: '/admin/manage', title: 'Người dùng & kiểm duyệt', component: AdditionalPages },
  { path: '/admin/users', title: 'Người dùng', component: AdditionalPages },
  { path: '/admin/moderation', title: 'Kiểm duyệt', component: AdditionalPages },
]

function destination(label, pathHint = '') {
  const s = `${pathHint} ${label}`.toLowerCase()
  if (/create account|register|sign up/.test(s)) return '/register'
  if (/sign in to workspace|initialize personal workspace/.test(s)) return '/dashboard'
  if (/sign in|log in|get started/.test(s)) return '/auth'
  if (/saved resources|bookmark library/.test(s)) return '/resources/saved'
  if (/share a resource|resource detail|preview resource|view resource/.test(s)) return '/resources/detail'
  if (/settings|profile|account/.test(s)) return '/settings'
  if (/public resource|explore resource|browse resource|learning resource/.test(s)) return '/resources'
  if (/processing|translation progress/.test(s)) return '/processing'
  if (/import|upload|translate|translation workspace|add course material/.test(s)) return '/import'
  if (/reader|read document|view document|open document|continue reading/.test(s)) return '/reader'
  if (/my subjects|all subjects|create new subject/.test(s)) return '/subjects'
  if (/subject workspace|neural networks|open subject/.test(s)) return '/subject'
  if (/notes|highlight/.test(s)) return '/notes'
  if (/assistant|ask ai|new conversation/.test(s)) return '/assistant'
  if (/start practice|resume practice|start session|take quiz|begin practice/.test(s)) return '/practice/session'
  if (/generate question|generate practice|question set/.test(s)) return '/practice/generate'
  if (/results|review answers|view results/.test(s)) return '/practice/results'
  if (/practice/.test(s)) return '/practice'
  if (/analytics|insights|performance/.test(s)) return '/analytics'
  if (/configure plan|create plan|new study plan|adjust plan/.test(s)) return '/planner/configure'
  if (/planner|schedule|calendar|plan/.test(s)) return '/planner'
  if (/dashboard|overview|workspace/.test(s)) return '/dashboard'
  return null
}

function ScreenFrame({ page, go }) {
  const ref = useRef(null)
  const [language, setLanguage] = useLanguage()
  function connectFrame() {
    const doc = ref.current?.contentDocument
    if (!doc) return
    doc.documentElement.lang = language === 'VI' ? 'vi' : 'en'
    doc.querySelectorAll('a,button').forEach(element => { element.dataset.originalLabel = (element.getAttribute('aria-label') || element.textContent || '').trim() })
    if (language === 'VI') {
      const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT)
      while (walker.nextNode()) {
        const node = walker.currentNode
        const original = node.textContent.trim()
        const localized = translate(original, language)
        if (localized !== original) node.textContent = node.textContent.replace(original, localized)
      }
    }
    doc.addEventListener('click', e => {
      const link = e.target.closest('a,button')
      if (!link) return
      const text = link.dataset.originalLabel || (link.getAttribute('aria-label') || link.textContent || '').trim()
      if (text === 'EN' || text === 'VI') { e.preventDefault(); setLanguage(text); return }
      const section = link.getAttribute('href')
      if (section?.startsWith('#') && section.length > 1) {
        const targetSection = doc.getElementById(section.slice(1))
        if (targetSection) {
          e.preventDefault()
          targetSection.scrollIntoView({ behavior: 'smooth' })
          return
        }
      }
      const target = destination(text, link.dataset.path || '')
      if (target && target !== page.path) {
        e.preventDefault()
        go(target)
      } else if (section === '#') {
        e.preventDefault()
      }
    })
  }
  return <iframe key={`${page.path}-${language}`} ref={ref} onLoad={connectFrame} className="screen-frame" title={page.title} src={`/screens/${page.file}`} />
}

function DemoRouter({ initialImportOpen = false }) {
  const [path, setPath] = useState(window.location.pathname)
  const [importOpen, setImportOpen] = useState(initialImportOpen)
  const [user, setUser] = useState(null)
  const [checking, setChecking] = useState(true)
  const [, refresh] = useState(0)
  useEffect(() => {
    fetch('/api/auth/me').then(response => response.ok ? response.json() : null).then(async account => {
      if (account) { saveSession(account); await loadUserState(); setUser(account) }
      else clearSession()
    }).catch(clearSession).finally(() => setChecking(false))
    const update = () => setPath(window.location.pathname)
    window.addEventListener('popstate', update)
    const openImport = event => {
      const link = event.target.closest?.('a[href="/import"]')
      if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      const selected = new URLSearchParams(location.search).get('id')
      if (location.pathname === '/subject' && selected) userStorage.setItem('ss-selected-subject', selected)
      setImportOpen(true)
    }
    document.addEventListener('click', openImport)
    const syncDocuments = event => { if (event.detail?.key === 'ss-documents') refresh(value => value + 1) }
    window.addEventListener('studyspace-storage', syncDocuments)
    return () => { window.removeEventListener('popstate', update); document.removeEventListener('click', openImport); window.removeEventListener('studyspace-storage', syncDocuments) }
  }, [])
  function go(next) {
    if (next === '/import') {
      if (user) setImportOpen(true)
      else go('/auth')
      return
    }
    if (next !== window.location.pathname) history.pushState({}, '', next)
    setPath(next)
    window.scrollTo(0, 0)
  }
  const page = pages.find(p => p.path === path) || pages[0]
  const Component = page.component
  const publicPage = ['/', '/auth', '/register', '/resources', '/resources/detail'].includes(path)
  if (checking && !publicPage) return <div className="route-content" role="status">Loading…</div>
  if (!checking && !user && !publicPage) { location.replace('/auth'); return null }
  if (!checking && user?.role !== 'admin' && path.startsWith('/admin')) { location.replace('/dashboard'); return null }
  return <div className="demo-router">
    <div className="route-content">{Component ? <Component /> : <ScreenFrame key={page.path} page={page} go={go} />}</div>
    {user && <ImportFlow open={importOpen} onClose={() => setImportOpen(false)} />}
  </div>
}

const importDeepLink = window.location.pathname === '/import'
if (importDeepLink) history.replaceState({}, '', '/dashboard')
if (window.location.pathname === '/reader/focus') history.replaceState({}, '', '/reader')
createRoot(document.getElementById('root')).render(<DemoRouter initialImportOpen={importDeepLink} />)
