import { loadUserState, userStorage } from './userStorage.js'
import { loadNotes } from './notes.js'
import React, { useEffect, useMemo, useState } from 'react'
import './additional.css'
import './additional-extras.css'
import './resources.css'
import './sidebar-fix.css'
import Icon from './Icon.jsx'
import { localizeTree, translate, useLanguage } from './i18n.js'
import { saveSession, signOut } from './session.js'

const initialQuestions = [
  { type: 'multiple', topic: 'Scaled Dot-Product Attention', question: 'Vì sao điểm attention được chia cho √dₖ trước khi áp dụng softmax?', options: ['Để giảm chi phí bộ nhớ', 'Để tránh giá trị lớn làm softmax bão hòa', 'Để tăng số attention heads', 'Để chuẩn hóa độ dài chuỗi'], correct: 1, explanation: 'Khi dₖ lớn, tích vô hướng có độ lớn lớn hơn và đưa softmax vào vùng gradient rất nhỏ.', source: 'Attention Is All You Need · trang 4, mục 3.2.1' },
  { type: 'boolean', topic: 'Multi-Head Attention', question: 'Multi-head attention cho phép mô hình xem xét thông tin từ nhiều không gian biểu diễn song song.', options: ['Đúng', 'Sai'], correct: 0, explanation: 'Mỗi head học phép chiếu riêng của query, key và value.', source: 'Attention Is All You Need · trang 5, mục 3.2.2' },
  { type: 'open', topic: 'Positional Encoding', question: 'Giải thích vai trò của positional encoding trong Transformer.', keywords: ['vị trí', 'thứ tự'], explanation: 'Positional encoding bổ sung thông tin về vị trí và thứ tự token, vì self-attention tự thân không mã hóa thứ tự chuỗi.', source: 'Attention Is All You Need · trang 6, mục 3.5' },
]

function readStore(key, fallback) { try { return JSON.parse(userStorage.getItem(key)) ?? fallback } catch { return fallback } }
function useStored(key, initial) {
  const [value, setValue] = useState(() => readStore(key, initial))
  useEffect(() => {
    const sync = event => { const changed = event.detail?.key || event.key; if (changed === key || changed === `studyspace-user-${sessionStorage.getItem('studyspace-user-id')}:${key}`) setValue(readStore(key, initial)) }
    window.addEventListener('studyspace-storage', sync)
    window.addEventListener('storage', sync)
    return () => { window.removeEventListener('studyspace-storage', sync); window.removeEventListener('storage', sync) }
  }, [key])
  const update = next => setValue(previous => {
    const resolved = typeof next === 'function' ? next(previous) : next
    userStorage.setItem(key, JSON.stringify(resolved))
    queueMicrotask(() => window.dispatchEvent(new CustomEvent('studyspace-storage', { detail: { key } })))
    return resolved
  })
  return [value, update]
}
const nav = [
  ['dashboard', 'Home', '/dashboard'], ['menu_book', 'My Subjects', '/subjects'],
  ['event_note', 'Study Calendar', '/planner'], ['public', 'Public Resources', '/resources'],
  ['bookmark', 'Saved Resources', '/resources/saved'], ['settings', 'Settings', '/settings'],
]

function Shell({ title, eyebrow, children, admin = false }) {
  const [collapsed, setCollapsed] = useStored('ss-sidebar-collapsed', false)
  const [theme, setTheme] = useStored('ss-theme', 'light')
  const [language, setLanguage] = useLanguage()
  useEffect(() => { document.documentElement.lang = language === 'VI' ? 'vi' : 'en' }, [language])
  return <div className={`product-shell ${theme === 'dark' ? 'dark' : ''} ${collapsed ? 'collapsed' : ''}`}>
    <aside className="product-sidebar">
      <div className="product-brand"><a href="/dashboard"><Icon name="auto_stories" /><strong>StudySpace</strong></a><button onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'} title={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}><Icon name={collapsed ? 'dock_to_left' : 'dock_to_right'} /></button></div>
      <div className="product-nav-label">{admin ? 'ADMINISTRATION' : 'WORKSPACE'}</div>
      <nav>{(admin ? [['dashboard', 'Admin Overview', '/admin'], ['group', 'Users', '/admin/users'], ['verified_user', 'Moderation', '/admin/moderation'], ['arrow_back', 'Student Workspace', '/dashboard']] : nav).map(([icon, label, href]) => <a key={label} href={href} className={location.pathname === href || (href === '/admin/users' && location.pathname === '/admin/manage') ? 'current' : ''} title={translate(label, language)}><Icon name={icon} /><span>{translate(label, language)}</span></a>)}</nav>
      <div className="product-sidebar-bottom"><div className="product-avatar">SS</div><span>{sessionStorage.getItem('studyspace-name') || 'StudySpace'}</span>{sessionStorage.getItem('studyspace-user-id') && <button className="product-signout" onClick={signOut}>{translate('Sign out', language)}</button>}</div>
    </aside>
    <div className="product-main"><header className="product-top"><div className="product-crumb"><a href="/dashboard">{translate('Workspace', language)}</a><Icon name="chevron_right" /><span>{translate(title, language)}</span></div><div className="product-top-actions"><button onClick={() => setLanguage(language === 'EN' ? 'VI' : 'EN')} title={language === 'EN' ? 'Switch interface language' : 'Đổi ngôn ngữ giao diện'}>{language} <Icon name="expand_more" /></button><button onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} aria-label="Đổi giao diện sáng/tối"><Icon name={theme === 'light' ? 'dark_mode' : 'light_mode'} /></button><a href="/settings" className="product-avatar">SS</a></div></header><main className="product-page"><div className="product-page-head"><div><span className="product-eyebrow">{translate(eyebrow, language)}</span><h1>{translate(title, language)}</h1></div></div>{localizeTree(children, language)}</main></div>
  </div>
}

function Card({ title, children, className = '' }) { const [language] = useLanguage(); return <section className={`product-card ${className}`}><h2>{typeof title === 'string' ? translate(title, language) : title}</h2>{children}</section> }
function Button({ children, href, onClick, secondary = false, disabled = false }) { const [language] = useLanguage(); const label = typeof children === 'string' ? translate(children, language) : children; return href ? <a className={`product-button ${secondary ? 'secondary' : ''}`} href={href}>{label}</a> : <button className={`product-button ${secondary ? 'secondary' : ''}`} onClick={onClick} disabled={disabled}>{label}</button> }

function RegisterPage() {
  const [language, setLanguage] = useLanguage()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [created, setCreated] = useState(false)
  const [error, setError] = useState('')
  async function submit(e) {
    e.preventDefault()
    setError('')
    try {
      const response = await fetch('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, email, password }) })
      const user = await response.json()
      if (!response.ok) throw new Error(user.detail || 'Registration failed.')
      saveSession(user)
      await loadUserState()
      userStorage.setItem('ss-profile', JSON.stringify({ name, email, school: '' }))
      setCreated(true)
    } catch (cause) { setError(cause.message) }
  }
  return localizeTree(<div className="product-auth"><div className="product-auth-panel"><a className="product-auth-brand" href="/"><Icon name="auto_stories" /> StudySpace</a><div className="auth-language"><button type="button" onClick={() => setLanguage('EN')} aria-pressed={language === 'EN'}>EN</button><button type="button" onClick={() => setLanguage('VI')} aria-pressed={language === 'VI'}>VI</button></div><h1>Create your workspace</h1><p>Keep your learning materials private and organized by subject.</p>{created ? <div className="product-success"><Icon name="check_circle" /> Workspace created for this demo. <Button href="/dashboard">Open workspace</Button></div> : <form onSubmit={submit}><label>Full name<input value={name} onChange={e => setName(e.target.value)} required placeholder="Minh Nguyen" /></label><label>Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="minh@university.edu" /></label><label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={8} required placeholder="At least 8 characters" /></label><Button>Create account</Button>{error && <p className="product-error" role="alert">{error}</p>}</form>}<small>Already have an account? <a href="/auth">Sign in</a></small></div><div className="product-auth-aside"><span>PRIVATE BY DEFAULT</span><h2>Your academic work, in one focused space.</h2><p>Translate sources, ask grounded questions, practice concepts and plan your next study session.</p></div></div>, language)
}

function LoginPage() {
  const [language, setLanguage] = useLanguage()
  const profile = readStore('ss-profile', { email: 'minh@university.edu' })
  const [email, setEmail] = useState(profile.email || '')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  async function submit(e) {
    e.preventDefault()
    setError('')
    try {
      const response = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })
      const user = await response.json()
      if (!response.ok) throw new Error(user.detail || 'Sign in failed.')
      saveSession(user)
      await loadUserState()
      location.href = user.role === 'admin' ? '/admin' : '/dashboard'
    } catch (cause) { setError(cause.message) }
  }
  return localizeTree(<div className="product-auth"><div className="product-auth-panel"><a className="product-auth-brand" href="/"><Icon name="auto_stories" /> StudySpace</a><div className="auth-language"><button type="button" onClick={() => setLanguage('EN')} aria-pressed={language === 'EN'}>EN</button><button type="button" onClick={() => setLanguage('VI')} aria-pressed={language === 'VI'}>VI</button></div><h1>Welcome back</h1><p>Sign in to continue your learning workspace.</p><form onSubmit={submit}><label>Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="you@university.edu" /></label><label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} required placeholder="Your password" /></label>{error && <p role="alert" className="product-error">{error}</p>}<Button>Sign in to workspace</Button></form><small>New to StudySpace? <a href="/register">Create an account</a></small></div><div className="product-auth-aside"><span>ACADEMIC WORKSPACE</span><h2>Translate. Understand. Practice. Progress.</h2><p>A focused space for private learning materials and document-grounded study.</p></div></div>, language)
}

const publicResources = [
  { id: 'attention-guide', title: 'Attention Is All You Need — Bilingual Annotated Guide', category: 'Computer Science & AI', language: 'EN ↔ VI', pages: 15, description: 'A guided reading of attention, multi-head attention and Transformer architecture.' },
  { id: 'general-theory', title: 'The General Theory of Employment, Interest and Money', category: 'Economics & Finance', language: 'EN', pages: 42, description: 'Selected chapters on aggregate demand and employment.' },
  { id: 'cnn-guide', title: 'Convolutional Neural Networks for Visual Recognition', category: 'Computer Science & AI', language: 'EN', pages: 31, description: 'An overview of convolution, pooling and visual feature extraction.' },
  { id: 'judicial-review', title: 'Constitutional Law: Judicial Review', category: 'Constitutional Law', language: 'EN', pages: 24, description: 'Case-based study notes about separation of powers.' },
]

function ResourcesPage({ savedOnly = false }) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All fields')
  const [bookmarks, setBookmarks] = useStored('ss-bookmarks', [])
  const [sharing, setSharing] = useState(false)
  const [shareTitle, setShareTitle] = useState('')
  const [notice, setNotice] = useState('')
  const [shared, setShared] = useStored('ss-public-shares', [])
  const all = [...publicResources, ...shared.filter(r => r.public || savedOnly)]
  const shown = all.filter(r => (!savedOnly || bookmarks.includes(r.id) || r.id.startsWith('share-')) && (category === 'All fields' || r.category === category) && `${r.title} ${r.description}`.toLowerCase().includes(search.toLowerCase()))
  function publish() { if (!shareTitle.trim()) return; const item = { id: `share-${Date.now()}`, title: shareTitle.trim(), category: 'Computer Science & AI', language: 'EN ↔ VI', pages: 1, description: 'Shared explicitly by this demo user.', public: true }; setShared([item, ...shared]); setShareTitle(''); setSharing(false); setNotice('Resource published to the public demo library.') }
  return <Shell title={savedOnly ? 'Saved Resources' : 'Public Learning Resources'} eyebrow="DISCOVER / PUBLIC LIBRARY"><div className="subject-toolbar"><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search resources…" aria-label="Search resources" /><div><select value={category} onChange={e => setCategory(e.target.value)}><option>All fields</option><option>Computer Science & AI</option><option>Economics & Finance</option><option>Constitutional Law</option></select><Button onClick={() => setSharing(true)}>Share a resource</Button></div></div><p className="product-muted">Personal documents are private by default. Only resources explicitly shared by their owners appear here.</p>{notice && <p role="status" className="product-success">{notice}</p>}<div className="resource-grid">{shown.map(r => <article className="resource-tile" key={r.id}><span className="product-tag">{r.category}</span><h2>{r.title}</h2><p>{r.description}</p><div>{r.language} · {r.pages} pages</div><div className="product-actions"><Button href={`/resources/detail?id=${r.id}`} secondary>Preview</Button><Button secondary onClick={() => setBookmarks(bookmarks.includes(r.id) ? bookmarks.filter(x => x !== r.id) : [...bookmarks, r.id])}>{bookmarks.includes(r.id) ? 'Saved' : 'Bookmark'}</Button></div></article>)}</div>{!shown.length && <Card title="No matching resources"><p>Try another search or category.</p></Card>}{sharing && <div className="product-modal-backdrop"><div className="product-modal subject-modal"><h2>Share a resource</h2><p>Sharing is opt-in. Your private documents are not published automatically.</p><label>Public title<input value={shareTitle} onChange={e => setShareTitle(e.target.value)} placeholder="Resource title" /></label><div className="product-actions"><Button secondary onClick={() => setSharing(false)}>Cancel</Button><Button onClick={publish}>Publish publicly</Button></div></div></div>}</Shell>
}

function PracticeLibraryPage() {
  const history = readStore('ss-practice-history', [])
  const config = readStore('ss-practice-config', null)
  return <Shell title="Practice Library" eyebrow="NEURAL NETWORKS / PRACTICE"><div className="subject-welcome"><div><h2>Practice what you learned</h2><p>Short, source-linked questions help you find concepts to revisit.</p></div><Button href="/practice/generate">Generate question set</Button></div><div className="product-two"><Card title="Available practice">{['Attention Mechanisms', 'Backpropagation & Gradient Descent', 'Convolutional Layers & Pooling', 'Positional Encoding'].map((topic, i) => <div className="product-topic" key={topic}><span>{topic}</span><strong>{i === 0 ? '3 sample questions' : 'Generate from materials'}</strong><a href={i === 0 ? '/practice/session' : '/practice/generate'}>{i === 0 ? 'Start →' : 'Configure →'}</a></div>)}</Card><Card title="Your progress"><p>{history.length ? `${history.length} completed practice sessions.` : 'No completed practice sessions yet.'}</p>{config && <p>Latest set: {config.count} questions · {config.difficulty} · {config.scope}</p>}<div className="product-actions"><Button href="/practice/results" secondary>Review results</Button><Button href="/analytics" secondary>View analytics</Button></div></Card></div></Shell>
}

function ProgressPage() {
  const job = (() => { try { return JSON.parse(sessionStorage.getItem('studyspace-job') || 'null') } catch { return null } })()
  return <Shell title="Document Processing" eyebrow="DOCUMENTS / PROCESSING"><div className="product-two"><Card title={job ? job.filename : 'No document in progress'}><div className="product-steps">{['Uploaded', 'OCR and text extraction', 'Document summary', 'Translation and layout', 'Ready to read'].map((x, i) => <div key={x}><span className={job?.status === 'complete' || i < (job?.summary ? 3 : 1) ? 'done' : ''}>{i + 1}</span>{x}</div>)}</div><p>{job?.stage || 'Import a document to begin processing.'}</p><div className="product-actions"><Button href="/import" secondary>Import document</Button>{job?.status === 'complete' && <Button href="/reader">Open reader</Button>}</div></Card><Card title="What happens next"><p>StudySpace extracts text, translates it into the selected language and creates a PDF that retains the source page structure. You can then compare both versions in the reader.</p><p className="product-muted">TXT, Word and PowerPoint files are converted to a readable PDF before translation. Their exact Office pagination and font metrics may differ from the original.</p></Card></div></Shell>
}

function PracticeAnswerPage() {
  const questions = useMemo(() => readStore('ss-generated-questions', initialQuestions), [])
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState({})
  const [text, setText] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const q = questions[index]
  const answer = answers[index]
  function finish() { const score = questions.filter((item, i) => item.type === 'open' ? item.keywords.every(k => (answers[i] || '').toLowerCase().includes(k.toLowerCase())) : answers[i] === item.correct).length; const result = { date: new Date().toISOString(), score, total: questions.length, answers, questions }; userStorage.setItem('ss-practice-result', JSON.stringify(result)); userStorage.setItem('ss-practice-history', JSON.stringify([result, ...readStore('ss-practice-history', [])].slice(0, 20))); setSubmitted(true) }
  return <Shell title="Practice Session" eyebrow="NEURAL NETWORKS / PRACTICE"><div className="product-two practice-layout"><Card title={`Question ${index + 1} of ${questions.length}`}><div className="product-progress"><span style={{ width: `${(index + 1) / questions.length * 100}%` }} /></div><span className="product-tag">{q.topic} · {q.type === 'multiple' ? 'Multiple choice' : q.type === 'boolean' ? 'True / False' : 'Open-ended'}</span><h3>{q.question}</h3>{q.type === 'open' ? <textarea value={answers[index] ?? text} onChange={e => { setText(e.target.value); setAnswers({ ...answers, [index]: e.target.value }) }} placeholder="Write your answer here…" rows={6} /> : <div className="product-options">{q.options.map((option, i) => <button key={option} className={answer === i ? 'chosen' : ''} onClick={() => setAnswers({ ...answers, [index]: i })}><span>{String.fromCharCode(65 + i)}</span>{option}</button>)}</div>}<div className="product-actions"><Button secondary disabled={index === 0} onClick={() => setIndex(index - 1)}>Previous</Button>{index < questions.length - 1 ? <Button onClick={() => setIndex(index + 1)}>Next question</Button> : <Button onClick={finish}>Finish practice</Button>}</div>{submitted && <div className="product-success">Result saved. <Button href="/practice/results">View review</Button></div>}</Card><Card title="Source material"><p>Attention Is All You Need</p><p className="product-muted">Questions are linked to source passages for review. This sample set demonstrates the question flow.</p><a href="/reader">Open document reader →</a></Card></div></Shell>
}

function GeneratePracticePage() {
  const activeJob = (() => { try { return JSON.parse(sessionStorage.getItem('studyspace-job') || 'null') } catch { return null } })()
  const [types, setTypes] = useState(['multiple', 'boolean', 'open'])
  const [count, setCount] = useState(3)
  const [difficulty, setDifficulty] = useState('Intermediate')
  const [scope, setScope] = useState(activeJob?.id ? 'Current uploaded document' : 'Curated sample materials')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  function toggle(type) { setTypes(types.includes(type) ? types.filter(x => x !== type) : [...types, type]) }
  async function generate() {
    if (!types.length) return setMessage('Select at least one question type.')
    setMessage('')
    setBusy(true)
    try {
      let questions
      if (scope === 'Current uploaded document') {
        if (!activeJob?.id) throw new Error('Import a document first.')
        const response = await fetch(`/api/jobs/${activeJob.id}/practice`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ types, count, difficulty }) })
        const result = await response.json()
        if (!response.ok) throw new Error(result.detail || 'Question generation failed.')
        questions = result.questions
      } else {
        const pool = initialQuestions.filter(q => types.includes(q.type))
        if (count > pool.length) throw new Error(`The sample contains ${pool.length} distinct questions for these types. Import a document to generate more.`)
        questions = pool.slice(0, count)
      }
      userStorage.setItem('ss-generated-questions', JSON.stringify(questions))
      userStorage.setItem('ss-practice-config', JSON.stringify({ types, count, difficulty, scope }))
      location.href = '/practice/session'
    } catch (e) { setMessage(e.message); setBusy(false) }
  }
  return <Shell title="Generate Practice Questions" eyebrow="NEURAL NETWORKS / PRACTICE"><div className="product-two"><Card title="Configure a question set"><div className="product-form-grid"><label>Number of questions<select value={count} onChange={e => setCount(Number(e.target.value))}>{[1, 2, 3, 5, 10].map(n => <option key={n}>{n}</option>)}</select></label><label>Difficulty<select value={difficulty} onChange={e => setDifficulty(e.target.value)}><option>Foundational</option><option>Intermediate</option><option>Advanced</option></select></label><label className="full">Source documents<select value={scope} onChange={e => setScope(e.target.value)}><option>Curated sample materials</option>{activeJob?.id && <option>Current uploaded document</option>}</select></label></div><label>Question types</label><div className="product-checks">{[['multiple', 'Multiple choice'], ['boolean', 'True or false'], ['open', 'Open-ended']].map(([type, label]) => <label key={type}><input type="checkbox" checked={types.includes(type)} onChange={() => toggle(type)} /> {label}</label>)}</div><div className="product-actions"><Button onClick={generate} disabled={busy}>{busy ? 'Generating…' : 'Generate and start'}</Button><Button href="/practice" secondary>Back to library</Button></div>{message && <p role="alert" className="product-error">{message}</p>}</Card><Card title="Grounded in your materials"><p>Questions cite their source page so you can review a concept immediately after answering.</p><div className="product-permission"><Icon name="menu_book" /><div><strong>{scope}</strong><span>Selected learning material</span></div></div><p className="product-muted">Uploaded documents use the configured AI service. Sample materials use a small curated question set.</p></Card></div></Shell>
}

function ResultsPage() {
  const result = readStore('ss-practice-result', null)
  if (!result) return <Shell title="Practice Results" eyebrow="NEURAL NETWORKS / PRACTICE"><Card title="No completed session yet"><p>Complete a practice set to see question analysis, knowledge gaps and review links.</p><Button href="/practice/generate">Generate questions</Button></Card></Shell>
  const { questions, answers, score, total } = result
  const missed = questions.filter((q, i) => q.type === 'open' ? !q.keywords.every(k => (answers[i] || '').toLowerCase().includes(k)) : answers[i] !== q.correct)
  return <Shell title="Practice Results & Review" eyebrow="NEURAL NETWORKS / PRACTICE"><div className="product-stats"><Card title="Accuracy"><strong>{Math.round(score / total * 100)}%</strong><span>{score} of {total} correct</span></Card><Card title="Knowledge gaps"><strong>{missed.length}</strong><span>Topics to review</span></Card><Card title="Next action"><Button href="/planner/configure">Plan review</Button></Card></div><div className="product-two"><Card title="Question analysis">{questions.map((q, i) => { const correct = q.type === 'open' ? q.keywords.every(k => (answers[i] || '').toLowerCase().includes(k.toLowerCase())) : answers[i] === q.correct; const matched = q.type === 'open' ? q.keywords.filter(k => (answers[i] || '').toLowerCase().includes(k.toLowerCase())) : []; const missing = q.type === 'open' ? q.keywords.filter(k => !matched.includes(k)) : []; return <div className="product-review" key={i}><span className={`product-tag ${correct ? 'correct' : 'incorrect'}`}>{correct ? 'Correct' : 'Review'}</span><h3>{i + 1}. {q.question}</h3><p><strong>Your answer:</strong> {q.type === 'open' ? answers[i] || 'No answer' : q.options[answers[i]] || 'No answer'}</p>{q.type === 'open' && <><p><strong>Concepts covered:</strong> {matched.join(', ') || 'None identified'}</p><p><strong>Missing concepts:</strong> {missing.join(', ') || 'None'}</p><p><strong>Suggested answer:</strong> {q.suggested_answer || q.explanation}</p></>}<p><strong>Explanation:</strong> {q.explanation}</p><a href="/reader">{q.source} →</a></div> })}</Card><Card title="Actionable review">{missed.length ? missed.map((q, i) => <div className="product-report" key={i}><strong>{q.topic}</strong><span>Review the explanation and related document passage.</span><a href="/reader">Open source passage →</a></div>) : <p>Excellent work. Continue with another set to retain the concepts.</p>}<div className="product-actions"><Button href="/analytics" secondary>View analytics</Button><Button href="/practice/generate">Practice again</Button></div></Card></div></Shell>
}

function AnalyticsPage() {
  const history = readStore('ss-practice-history', [])
  const latest = history[0]
  const topicData = latest ? latest.questions.map((q, i) => ({ topic: q.topic, correct: q.type === 'open' ? q.keywords.every(k => (latest.answers[i] || '').toLowerCase().includes(k.toLowerCase())) : latest.answers[i] === q.correct, source: q.source })) : []
  return <Shell title="Learning Analytics" eyebrow="NEURAL NETWORKS / PERFORMANCE"><div className="product-stats"><Card title="Question accuracy"><strong>{latest ? Math.round(latest.score / latest.total * 100) + '%' : '—'}</strong><span>Most recent session</span></Card><Card title="Practice sessions"><strong>{history.length}</strong><span>Completed sessions</span></Card><Card title="Incorrect answers"><strong>{latest ? latest.total - latest.score : '—'}</strong><span>To revisit</span></Card></div><div className="product-two"><Card title="Topic-level performance">{topicData.length ? topicData.map((row, i) => <div className="product-topic" key={i}><span>{row.topic}</span><strong>{row.correct ? 'Understood' : 'Needs review'}</strong><a href="/reader">Source passage →</a></div>) : <p>Finish a practice session to see topic performance.</p>}</Card><Card title="Recommended review materials">{topicData.filter(x => !x.correct).length ? topicData.filter(x => !x.correct).map((row, i) => <div className="product-report" key={i}><strong>{row.topic}</strong><span>{row.source}</span><a href="/reader">Review now →</a></div>) : <p>Practice results will produce targeted review suggestions here.</p>}<Button href="/practice/generate" secondary>Start practice</Button></Card></div><Card title="Practice history" className="product-history">{history.length ? history.map((h, i) => <div className="product-topic" key={i}><span>{new Date(h.date).toLocaleDateString()}</span><strong>{h.score} / {h.total} correct</strong><a href="/practice/results">Review latest →</a></div>) : <p>No sessions recorded yet.</p>}</Card></Shell>
}

function PlannerCalendarPage() {
  const plan = readStore('ss-study-plan', null)
  const [completed, setCompleted] = useStored('ss-plan-completed', [])
  const today = new Date()
  const sessions = plan ? Array.from({ length: Math.max(0, Math.ceil((new Date(plan.exam) - today) / 86400000) + 1) }, (_, i) => { const date = new Date(today); date.setDate(date.getDate() + i); return { id: date.toISOString().slice(0, 10), date, topic: ['Attention mechanisms', 'Multi-head attention', 'Positional encoding', 'Practice and review'][i % 4] } }).filter(s => plan.days.includes(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][s.date.getDay()])).slice(0, 21) : []
  return <Shell title="AI Study Planner" eyebrow="STUDY CALENDAR"><div className="product-two"><Card title="Study calendar"><div className="product-actions"><Button href="/planner/configure" secondary>{plan ? 'Adjust plan' : 'Configure plan'}</Button></div>{plan ? <><p>Exam date: {new Date(plan.exam).toLocaleDateString()} · {plan.minutes} minutes per session</p><div className="product-calendar">{sessions.map(s => <button key={s.id} className={completed.includes(s.id) ? 'completed' : ''} onClick={() => setCompleted(completed.includes(s.id) ? completed.filter(x => x !== s.id) : [...completed, s.id])}><strong>{s.date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}</strong><span>{s.topic}</span><small>{completed.includes(s.id) ? 'Completed ✓' : `${plan.minutes} min · Mark complete`}</small></button>)}</div></> : <p>No plan yet. Enter your exam date and weekly availability to create one.</p>}</Card><Card title="Daily agenda">{sessions.length ? <><p><strong>{sessions[0].topic}</strong></p><p>{plan.minutes} minutes · Review the source passage, then answer practice questions.</p><Button href="/reader" secondary>Open material</Button><div className="product-actions"><Button href="/practice/generate">Start practice</Button></div></> : <p>Study sessions will appear after you configure a plan.</p>}</Card></div></Shell>
}

function PlannerConfigPage() {
  const [exam, setExam] = useState(() => { const date = new Date(); date.setDate(date.getDate() + 21); return date.toISOString().slice(0, 10) })
  const [minutes, setMinutes] = useState(90)
  const [days, setDays] = useState(['Mon', 'Tue', 'Wed', 'Thu', 'Fri'])
  const [goal, setGoal] = useState('Review core concepts and practice weak topics')
  const [message, setMessage] = useState('')
  function toggle(day) { setDays(days.includes(day) ? days.filter(x => x !== day) : [...days, day]) }
  function generate() { const remaining = Math.ceil((new Date(exam) - new Date()) / 86400000); if (remaining < 1 || days.length === 0 || minutes < 15) return setMessage('Not enough time or availability. Adjust the examination date and study schedule.'); const plan = { exam, minutes, days, goal, sessions: Math.max(1, Math.floor(remaining * days.length / 7)), generatedAt: new Date().toISOString() }; userStorage.setItem('ss-study-plan', JSON.stringify(plan)); setMessage(`Plan created: about ${plan.sessions} sessions, ${minutes} minutes each.`) }
  return <Shell title="Configure Study Plan" eyebrow="AI STUDY PLANNER / SETUP"><div className="product-two"><Card title="Your goal and availability"><div className="product-form-grid"><label>Target examination date<input type="date" value={exam} onChange={e => setExam(e.target.value)} /></label><label>Minutes per session<input type="number" min="15" max="360" value={minutes} onChange={e => setMinutes(Number(e.target.value))} /></label><label className="full">Learning goal<textarea rows={3} value={goal} onChange={e => setGoal(e.target.value)} /></label></div><label>Available weekdays</label><div className="product-day-row">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <button key={d} className={days.includes(d) ? 'selected' : ''} onClick={() => toggle(d)}>{d}</button>)}</div><div className="product-actions"><Button onClick={generate}>Estimate and create plan</Button><Button secondary href="/planner">View calendar</Button></div>{message && <p role="status" className={message.startsWith('Not') ? 'product-error' : 'product-success'}>{message}</p>}</Card><Card title="Knowledge and feasibility"><div className="product-stat"><strong>3</strong><span>Core topic groups</span></div><div className="product-stat"><strong>12</strong><span>Estimated study hours</span></div><p>Sessions are distributed across available days before the exam. Review the workload in the calendar and adjust this configuration at any time.</p><p className="product-muted">This demo estimates sessions from availability. AI knowledge estimation is not connected yet.</p></Card></div></Shell>
}

function ResourceDetailPage() {
  const [bookmarks, setBookmarks] = useStored('ss-bookmarks', [])
  const [reported, setReported] = useState(false)
  const [sharedResources, setSharedResources] = useStored('ss-public-shares', [])
  const id = new URLSearchParams(location.search).get('id') || 'attention-guide'
  const resource = [...publicResources, ...sharedResources].find(r => r.id === id) || publicResources[0]
  const owned = id.startsWith('share-')
  const shared = owned ? resource.public : true
  const marked = bookmarks.includes(id)
  function report() { const existing = readStore('ss-admin-reports', []); userStorage.setItem('ss-admin-reports', JSON.stringify([{ title: resource.title, reason: 'User report', status: 'Pending' }, ...existing])); setReported(true) }
  function toggleSharing() { if (owned) setSharedResources(sharedResources.map(r => r.id === id ? { ...r, public: !r.public } : r)) }
  return <Shell title="Resource Detail" eyebrow="PUBLIC LEARNING RESOURCES"><div className="product-two"><Card title={resource.title}><div className="product-meta"><span className="product-tag">{resource.category}</span><span>{resource.language}</span><span>{resource.pages} pages</span><span>{owned ? 'Shared by you' : 'Shared by StudySpace Community'}</span></div><p>{resource.description} Preview source material before adding it to a private workspace.</p><div className="product-preview"><Icon name="article" /><strong>Resource preview</strong><p>{resource.title}</p><p>{resource.description}</p></div><div className="product-actions"><Button href="/reader">Open preview</Button><Button secondary onClick={() => setBookmarks(marked ? bookmarks.filter(x => x !== id) : [...bookmarks, id])}>{marked ? 'Remove bookmark' : 'Bookmark'}</Button><Button secondary onClick={report}>Report</Button></div>{reported && <p role="status" className="product-success">Report recorded for moderation review.</p>}</Card><Card title="Sharing and permissions"><p>Your own documents remain private unless you explicitly share a resource.</p><div className="product-permission"><Icon name={shared ? 'public' : 'lock'} /><div><strong>{shared ? 'Public sharing enabled' : 'Private'}</strong><span>{shared ? 'Others can discover this resource.' : 'Only you can access this resource.'}</span></div></div>{owned ? <Button secondary onClick={toggleSharing}>{shared ? 'Make private' : 'Share publicly'}</Button> : <p className="product-muted">Sharing permissions can only be changed by the resource owner.</p>}</Card></div></Shell>
}

function SettingsPage() {
  const [profile, setProfile] = useStored('ss-profile', { name: 'Minh Nguyen', email: 'minh@university.edu', school: 'University of Technology' })
  const [saved, setSaved] = useState(false)
  const [theme, setTheme] = useStored('ss-theme', 'light')
  const [language, setLanguage] = useStored('ss-language', 'EN')
  return <Shell title="Profile & Settings" eyebrow="ACCOUNT"><div className="product-two"><Card title="Personal profile"><div className="product-form-grid"><label>Full name<input value={profile.name} onChange={e => setProfile({ ...profile, name: e.target.value })} /></label><label>Email<input type="email" value={profile.email} onChange={e => setProfile({ ...profile, email: e.target.value })} /></label><label className="full">Institution<input value={profile.school} onChange={e => setProfile({ ...profile, school: e.target.value })} /></label></div><Button onClick={() => setSaved(true)}>Save profile</Button>{saved && <p role="status" className="product-success">Profile saved in this browser.</p>}</Card><Card title="Application preferences"><label>Interface language<select value={language} onChange={e => setLanguage(e.target.value)}><option value="EN">English</option><option value="VI">Tiếng Việt</option></select></label><label>Appearance<select value={theme} onChange={e => setTheme(e.target.value)}><option value="light">Light</option><option value="dark">Dark</option></select></label><div className="product-permission"><Icon name="lock" /><div><strong>Private learning workspace</strong><span>Personal documents are never listed in public resources automatically.</span></div></div><a href="/admin">Administrator workspace →</a></Card></div></Shell>
}

function NotesPage() {
  const active = (() => { try { return JSON.parse(sessionStorage.getItem('studyspace-job') || 'null') } catch { return null } })()
  const [notes, setNotes] = useState([])
  const [answers, setAnswers] = useState([])
  const [draft, setDraft] = useState('')
  const [search, setSearch] = useState('')
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!active?.id) return
    loadNotes(active.id).then(data => {
      setNotes(data.notes)
      setAnswers(data.answers)
    }).catch(cause => setError(cause.message))
  }, [active?.id])
  async function add() {
    if (!draft.trim() || !active?.id) return
    setBusy(true); setError('')
    try {
      const response = await fetch(`/api/jobs/${active.id}/notes`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: '', note: draft.trim(), kind: 'note', page: 1 }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Cannot save note.')
      setNotes(current => [data, ...current]); setDraft('')
    } catch (cause) { setError(cause.message) } finally { setBusy(false) }
  }
  async function remove(id) {
    setError('')
    try {
      const response = await fetch(`/api/jobs/${active.id}/notes/${id}`, { method: 'DELETE' })
      if (!response.ok) throw new Error('Cannot delete note.')
      setNotes(current => current.filter(item => item.id !== id))
    } catch (cause) { setError(cause.message) }
  }
  async function askNotes(event) {
    event.preventDefault()
    if (!question.trim() || !notes.length || busy) return
    setBusy(true); setError('')
    try {
      const response = await fetch(`/api/jobs/${active.id}/ask-notes`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: question.trim() }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Cannot answer from notes.')
      setAnswers(current => [...current, data]); setQuestion('')
    } catch (cause) { setError(cause.message) } finally { setBusy(false) }
  }
  const shown = notes.filter(item => `${item.text} ${item.note}`.toLowerCase().includes(search.toLowerCase()))
  return <Shell title="Notes & Highlights" eyebrow="NEURAL NETWORKS / KNOWLEDGE"><div className="product-two"><Card title="Your notes"><label>Search notes<input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search passages and notes" /></label>{shown.length ? shown.map(item => <div className="product-review" key={item.id}><span className="product-tag">{item.kind} · Page {item.page}</span>{item.text && <p>{item.text}</p>}{item.note && <p>{item.note}</p>}<div className="product-actions"><Button href={`/reader?page=${item.page || 1}`} secondary>Open passage</Button><Button secondary onClick={() => remove(item.id)}>Delete</Button></div></div>) : <p>No notes yet. Select a passage in the reader or add your own note.</p>}</Card><Card title="Quick note"><label>Note text<textarea value={draft} onChange={event => setDraft(event.target.value)} rows={5} /></label><Button onClick={add} disabled={busy || !active?.id || !draft.trim()}>Save note</Button><Button href="/reader" secondary>Open document reader</Button></Card></div><Card title="Ask about your notes"><p className="product-muted">Answers use saved notes from the active document.</p>{answers.map((item, index) => <div className="product-review" key={index}><strong>{item.question}</strong><p style={{ whiteSpace: 'pre-wrap' }}>{item.answer}</p></div>)}<form onSubmit={askNotes}><label>Question about notes<textarea value={question} onChange={event => setQuestion(event.target.value)} rows={3} maxLength={2000} /></label><Button disabled={busy || !active?.id || !notes.length || !question.trim()}>{busy ? 'Answering…' : 'Ask notes'}</Button></form></Card>{error && <p className="product-error" role="alert">{error}</p>}</Shell>
}

function AdminPage({ section = "overview" }) {
  const [users, setUsers] = useState([])
  const [error, setError] = useState('')
  const [reports, setReports] = useStored('ss-admin-reports', [{ title: 'Attention Is All You Need — Bilingual Guide', reason: 'Citation quality review', status: 'Pending' }])
  const [confirm, setConfirm] = useState(null)
  useEffect(() => { fetch('/api/admin/users').then(response => response.ok ? response.json() : Promise.reject(new Error('Cannot load users.'))).then(setUsers).catch(cause => setError(cause.message)) }, [])
  async function suspend(i) {
    try {
      const response = await fetch(`/api/admin/users/${users[i].id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ active: !users[i].active }) })
      const updated = await response.json()
      if (!response.ok) throw new Error(updated.detail || 'Cannot update user.')
      setUsers(users.map((user, index) => index === i ? updated : user))
      setConfirm(null)
    } catch (cause) { setError(cause.message) }
  }
  const pending = reports.filter(report => report.status === 'Pending').length
  const title = section === 'users' ? 'Users' : section === 'moderation' ? 'Moderation' : 'Administrator Dashboard'
  return <Shell admin title={title} eyebrow="ADMIN WORKSPACE">
    {section === 'overview' && <>
      <div className="product-stats">
        <Card title="Users"><strong>{users.length}</strong><span>Accounts</span></Card>
        <Card title="Active users"><strong>{users.filter(user => user.active).length}</strong><span>Accounts enabled</span></Card>
        <Card title="Moderation"><strong>{pending}</strong><span>Pending review</span></Card>
      </div>
    </>}
    {section === 'users' && <Card title="User management"><div className="product-table-wrap"><table><thead><tr><th>User</th><th>Role</th><th>Status</th><th></th></tr></thead><tbody>{users.map((user, index) => <tr key={user.email}><td><strong>{user.name}</strong><small>{user.email}</small></td><td>{user.role}</td><td>{user.active ? 'Active' : 'Suspended'}</td><td>{user.role !== 'admin' && <button onClick={() => setConfirm(index)}>{user.active ? 'Suspend' : 'Restore'}</button>}</td></tr>)}</tbody></table></div></Card>}
    {section === 'moderation' && <Card title="Public resource moderation">{reports.length ? reports.map((report, index) => <div className="product-report" key={`${report.title}-${index}`}><strong>{report.title}</strong><span>{report.reason} · {report.status}</span>{report.status === 'Pending' && <div className="product-actions"><Button secondary onClick={() => setReports(reports.map((item, position) => position === index ? { ...item, status: 'Approved' } : item))}>Approve</Button><Button secondary onClick={() => setReports(reports.map((item, position) => position === index ? { ...item, status: 'Hidden' } : item))}>Hide resource</Button></div>}</div>) : <p>No reports to review.</p>}</Card>}
    {error && <p className="product-error" role="alert">{error}</p>}
    {section === 'users' && confirm !== null && <div className="product-modal-backdrop"><div className="product-modal"><h2>Confirm account change</h2><p>{users[confirm].active ? 'Suspend' : 'Restore'} {users[confirm].name}?</p><div className="product-actions"><Button secondary onClick={() => setConfirm(null)}>Cancel</Button><Button onClick={() => suspend(confirm)}>Confirm</Button></div></div></div>}
  </Shell>
}

export default function AdditionalPages() {
  const path = location.pathname
  if (path === '/auth') return <LoginPage />
  if (path === '/register') return <RegisterPage />
  if (path === '/resources' || path === '/resources/saved') return <ResourcesPage savedOnly={path.endsWith('saved')} />
  if (path === '/practice') return <PracticeLibraryPage />
  if (path === '/processing') return <ProgressPage />
  if (path === '/practice/generate') return <GeneratePracticePage />
  if (path === '/practice/session') return <PracticeAnswerPage />
  if (path === '/practice/results') return <ResultsPage />
  if (path === '/analytics') return <AnalyticsPage />
  if (path === '/planner/configure') return <PlannerConfigPage />
  if (path === '/planner') return <PlannerCalendarPage />
  if (path === '/resources/detail') return <ResourceDetailPage />
  if (path === '/settings') return <SettingsPage />
  if (path === '/notes') return <NotesPage />
  if (path === '/admin' || path === '/admin/manage' || path === '/admin/users' || path === '/admin/moderation') return <AdminPage section={path === '/admin/moderation' ? 'moderation' : path === '/admin' ? 'overview' : 'users'} />
  return null
}

export { Shell, Card, Button, readStore, useStored }
