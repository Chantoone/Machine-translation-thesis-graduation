import ErrorMessage from './ErrorMessage.js'
import RetranslateButton from './RetranslateButton.jsx'
import { userStorage } from './userStorage.js'
import React, { useState } from 'react'
import { Shell, Card, Button, readStore, useStored } from './AdditionalPages.jsx'
import Icon from './Icon.jsx'
import { translate, useLanguage } from './i18n.js'
import './subjects.css'

const SubjectAssistant = React.lazy(() => import('./SubjectAssistant.jsx'))

const seed = [
  { id: 'neural-networks', name: 'Neural Networks & Deep Learning', description: 'Transformers, attention and modern neural architectures', archived: false },
  { id: 'macroeconomics', name: 'Macroeconomics II', description: 'Economic models and applied policy', archived: false },
  { id: 'constitutional-law', name: 'Constitutional Law', description: 'Judicial review and separation of powers', archived: false },
  { id: 'organic-chemistry', name: 'Organic Chemistry', description: 'Reactions, mechanisms and synthesis', archived: false },
]

function useSubjects() { return useStored('ss-subjects', seed) }

function DocumentRows({ documents, setDocuments, showStatus = false }) {
  const [language] = useLanguage()
  const t = value => translate(value, language)
  const [pending, setPending] = useState(null)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)

  async function remove() {
    if (!pending) return
    setDeleting(true)
    setError('')
    try {
      const response = await fetch(`/api/jobs/${pending.id}`, { method: 'DELETE' })
      if (!response.ok && response.status !== 404) throw new Error('Could not delete document.')
      setDocuments(current => current.filter(document => document.id !== pending.id))
      userStorage.removeItem(`ss-notes-${pending.id}`)
      let active = null
      try { active = JSON.parse(sessionStorage.getItem('studyspace-job') || 'null') } catch { /* Ignore stale session data. */ }
      if (active?.id === pending.id) sessionStorage.removeItem('studyspace-job')
      setPending(null)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setDeleting(false)
    }
  }

  return <>
    {documents.map(document => <div className="subject-document-entry" key={document.id}>
      <a className="subject-document-row" href={`/reader?job=${document.id}`} onClick={() => sessionStorage.setItem('studyspace-job', JSON.stringify(document))}><Icon name="description" /><span>{document.filename}<small>{showStatus && `${document.status} · `}{document.source} → {document.target}</small></span><Icon name="chevron_right" /></a>
      <RetranslateButton job={document} />
      <button className="subject-document-delete" type="button" onClick={() => setPending(document)} aria-label={`${t('Delete document')}: ${document.filename}`}>{t('Delete')}</button>
      {document.error && <span className="product-error" role="alert"><ErrorMessage message={document.error} /></span>}
    </div>)}
    {pending && <div className="product-modal-backdrop"><div className="product-modal" role="dialog" aria-modal="true"><h2>{t('Delete document?')}</h2><p>{pending.filename}</p><p>{t('The document and its notes will be removed.')}</p>{error && <p className="product-error" role="alert"><ErrorMessage message={error} /></p>}<div className="product-actions"><Button secondary onClick={() => setPending(null)}>{t('Cancel')}</Button><Button onClick={remove} disabled={deleting}>{t('Delete')}</Button></div></div></div>}
  </>
}

function DashboardPage() {
  const [language] = useLanguage()
  const t = value => translate(value, language)
  const [subjects] = useSubjects()
  const [documents, setDocuments] = useStored('ss-documents', [])
  const result = readStore('ss-practice-result', null)
  const plan = readStore('ss-study-plan', null)
  const latestDocument = documents.find(document => document.status === 'complete') || documents[0]
  const nextAction = latestDocument ? { href: `/reader?job=${encodeURIComponent(latestDocument.id)}`, label: 'Continue reading' } : { href: '/import', label: 'Import your first document' }
  return <Shell title="Student Dashboard" eyebrow="WELCOME BACK"><div className="subject-welcome"><div><span className="subject-kicker">YOUR STUDY WORKSPACE</span><h2>{t('Ready to continue learning?')}</h2><p>{latestDocument ? latestDocument.filename : t('Translate a document, review a concept or start a short practice session.')}</p><div className="subject-hero-actions"><Button href={nextAction.href}>{nextAction.label}</Button><Button href="/import" secondary>Import & translate document</Button></div></div><div className="subject-hero-art" aria-hidden="true"><Icon name="auto_stories" size={88} /><span>READ · UNDERSTAND · PRACTICE</span></div></div><div className="product-stats"><Card title="My subjects"><strong>{subjects.filter(s => !s.archived).length}</strong><span>{t('Active workspaces')}</span></Card><Card title="Translated documents"><strong>{documents.length}</strong><span>{t('Recent imports')}</span></Card><Card title="Recent practice"><strong>{result?.total ? `${Math.round(result.score / result.total * 100)}%` : '—'}</strong><span>{t('Question accuracy')}</span></Card></div><div className="product-two"><Card title="My Subjects"><div className="subject-list">{subjects.filter(s => !s.archived).slice(0, 4).map(s => <a href={`/subject?id=${s.id}`} key={s.id}><span className="subject-icon"><Icon name="menu_book" /></span><div><strong>{s.name}</strong><small>{documents.filter(d => d.subjectId === s.id).length} documents</small></div><Icon name="chevron_right" /></a>)}</div><div className="product-actions"><Button href="/subjects" secondary>View all subjects</Button></div></Card><Card title="Today's study"><p>{plan ? `${plan.minutes} minutes planned before ${new Date(plan.exam).toLocaleDateString()}.` : 'No study plan yet. Configure your exam date and available time.'}</p><div className="product-actions"><Button href={plan ? '/planner' : '/planner/configure'}>{plan ? 'Open calendar' : 'Create a plan'}</Button></div><h2 className="subject-section-title">{t('Recommended review')}</h2><p>{result && result.score < result.total ? 'Review the topics missed in your latest practice session.' : 'Practice the material you recently translated to check your understanding.'}</p><Button href={result ? '/practice/results' : '/practice/generate'} secondary>{result ? 'Review results' : 'Generate practice'}</Button></Card></div><Card title="Recent documents" className="product-history">{documents.length ? <DocumentRows documents={documents.slice(0, 5)} setDocuments={setDocuments} /> : <div className="subject-empty"><Icon name="description" size={28} /><p>{t('Import a document to start your translation workspace.')}</p><Button href="/import">Import document</Button></div>}</Card></Shell>
}

function SubjectLibraryPage() {
  const [language] = useLanguage()
  const t = value => translate(value, language)
  const [subjects, setSubjects] = useSubjects()
  const documents = readStore('ss-documents', [])
  const [search, setSearch] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  const [view, setView] = useState('grid')
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [confirm, setConfirm] = useState(null)
  const shown = subjects.filter(s => s.archived === showArchived && s.name.toLowerCase().includes(search.toLowerCase()))
  function create() {
    if (!name.trim()) return
    const id = `subject-${Date.now()}`
    userStorage.setItem('ss-subjects', JSON.stringify([{ id, name: name.trim(), description: description.trim(), archived: false }, ...subjects]))
    userStorage.setItem('ss-selected-subject', id)
    location.assign(`/subject?id=${encodeURIComponent(id)}`)
  }
  function archive() { setSubjects(subjects.map(s => s.id === confirm ? { ...s, archived: !s.archived } : s)); setConfirm(null) }
  return <Shell title="My Subjects" eyebrow="WORKSPACE / SUBJECT LIBRARY"><div className="subject-toolbar"><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search subjects…" aria-label={t("Search subjects?")} /><div><button onClick={() => setView(view === 'grid' ? 'list' : 'grid')}><Icon name={view === 'grid' ? 'menu_book' : 'dashboard'} /> {view === 'grid' ? t('Grid') : t('List')}</button><button onClick={() => setShowArchived(!showArchived)}>{showArchived ? t('Active') : t('Archived')}</button><Button onClick={() => setCreating(true)}>+ Create new subject</Button></div></div>{shown.length ? <div className={`subject-grid ${view === 'list' ? 'list' : ''}`}>{shown.map(s => <div className="subject-tile" key={s.id}><a href={`/subject?id=${s.id}`} onClick={() => userStorage.setItem('ss-selected-subject', s.id)}><span className="subject-icon"><Icon name="menu_book" /></span><h2>{s.name}</h2><p>{s.description || 'A private space for documents and learning resources.'}</p><small>{documents.filter(d => d.subjectId === s.id).length} documents · Private</small></a><button onClick={() => setConfirm(s.id)}>{s.archived ? t('Restore') : t('Archive')}</button></div>)}</div> : <Card title={showArchived ? t('No archived subjects') : t('No subjects found')}><p>{t('Create a subject or adjust the search filter.')}</p></Card>}{creating && <div className="product-modal-backdrop"><div className="product-modal subject-modal"><h2>{t('Create a subject')}</h2><label>{t('Subject name')}<input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Machine Translation" /></label><label>{t('Description')}<textarea value={description} onChange={e => setDescription(e.target.value)} rows={3} /></label><div className="product-actions"><Button secondary onClick={() => setCreating(false)}>{t('Cancel')}</Button><Button onClick={create}>{t('Create')}</Button></div></div></div>}{confirm !== null && <div className="product-modal-backdrop"><div className="product-modal"><h2>{showArchived ? t('Restore subject?') : t('Archive subject?')}</h2><p>{t('Documents remain private and available when the subject is restored.')}</p><div className="product-actions"><Button secondary onClick={() => setConfirm(null)}>{t('Cancel')}</Button><Button onClick={archive}>{t('Confirm')}</Button></div></div></div>}</Shell>
}

function SubjectDetailPage() {
  const [language] = useLanguage()
  const t = value => translate(value, language)
  const [subjects] = useSubjects()
  const queryId = new URLSearchParams(location.search).get('id')
  const selectedId = queryId || userStorage.getItem('ss-selected-subject') || subjects[0]?.id
  const subject = subjects.find(s => s.id === selectedId) || subjects[0]
  const [allDocuments, setDocuments] = useStored('ss-documents', [])
  const documents = allDocuments.filter(d => d.subjectId === subject?.id)
  const [tab, setTab] = useState(() => location.pathname === '/assistant' ? 'AI Assistant' : 'Overview')
  if (!subject) return <Shell title="Subject Workspace" eyebrow="WORKSPACE"><Card title="No subjects yet"><Button href="/subjects">{t('Create a subject')}</Button></Card></Shell>
  return <Shell title={subject.name} hideTitle><div className="subject-detail-head"><div><span className="subject-kicker">SUBJECT WORKSPACE</span><h1>{subject.name}</h1>{subject.description && <p>{subject.description}</p>}</div><Button href="/import">+ Import document</Button></div><div className="subject-tabs">{['Overview', 'Documents', 'AI Assistant', 'Notes & Highlights', 'Practice', 'Learning Analytics', 'Study Planner'].map(item => <button key={item} className={tab === item ? 'active' : ''} onClick={() => setTab(item)}>{t(item)}</button>)}</div>{tab === 'Overview' && <><div className="product-stats"><Card title="Documents"><strong>{documents.length}</strong><span>{t('Imported materials')}</span><div className="product-actions"><Button href="/import">+ Import document</Button></div></Card><Card title="Notes"><strong>{documents.reduce((sum, d) => sum + readStore(`ss-notes-${d.id}`, []).length, 0)}</strong><span>{t('Saved annotations')}</span></Card><Card title="Practice"><Button href={`/practice/generate?subject=${encodeURIComponent(subject.id)}`}>Generate questions</Button></Card></div><Card title="Recent documents">{documents.length ? <DocumentRows documents={documents} setDocuments={setDocuments} showStatus /> : <p>{t('No documents yet. Import a document to translate and study it.')}</p>}</Card></>}{tab === 'Documents' && <Card title="Documents & translations">{documents.length ? <DocumentRows documents={documents} setDocuments={setDocuments} showStatus /> : <p>{t('No documents in this subject.')}</p>}<div className="product-actions"><Button href="/import">Import document</Button></div></Card>}{tab === 'AI Assistant' && <React.Suspense fallback={<p>{t('Đang mở trợ lý…')}</p>}><SubjectAssistant subject={subject} documents={documents} /></React.Suspense>}{tab === 'Notes & Highlights' && <Card title="Annotations"><p>Save highlights and notes linked to document passages.</p><Button href="/notes">Open notes</Button></Card>}{tab === 'Practice' && <Card title="Practice workspace"><p>Generate multiple-choice, true or false and open-ended questions.</p><Button href={`/practice/generate?subject=${encodeURIComponent(subject.id)}`}>Generate practice</Button></Card>}{tab === 'Learning Analytics' && <Card title="Knowledge gaps"><p>View question accuracy, missed concepts and recommended review passages.</p><Button href="/analytics">Open analytics</Button></Card>}{tab === 'Study Planner' && <Card title="Study plan"><p>Configure an exam date and study availability, then review your calendar.</p><Button href="/planner/configure">Configure plan</Button></Card>}</Shell>
}

export default function SubjectPages() {
  if (location.pathname === '/dashboard') return <DashboardPage />
  if (location.pathname === '/subjects') return <SubjectLibraryPage />
  return <SubjectDetailPage />
}
