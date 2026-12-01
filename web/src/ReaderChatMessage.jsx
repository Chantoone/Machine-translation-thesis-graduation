import React from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { translate } from './i18n.js'
import './reader-chat.css'

export default function ReaderChatMessage({ message, language, onPage, pageCount }) {
  const citedPages = new Set((message.citations || []).map(citation => citation.page))
  if (!citedPages.size) {
    for (const match of (message.answer || '').matchAll(/(?:pages?|trang|p\.)\s*(\d+)(?:\s*[-–]\s*(\d+))?/gi)) {
      const start = Number(match[1])
      const end = Math.min(Number(match[2] || match[1]), start + 7)
      for (let page = start; page <= end; page++) if (page >= 1 && page <= pageCount) citedPages.add(page)
    }
  }
  const citations = [...citedPages].sort((a, b) => a - b)
  return <div className="reader-chat-turn">
    <div className="reader-chat-message reader-chat-user">
      <div className="reader-chat-bubble"><span className="reader-chat-label">{translate('You', language)}</span><p>{message.question}</p></div>
    </div>
    <div className="reader-chat-message reader-chat-ai">
      <span className="reader-chat-avatar" aria-hidden="true">AI</span>
      <div className="reader-chat-bubble"><span className="reader-chat-label">{translate('Document AI Assistant', language)}</span><div className="reader-chat-markdown"><Markdown remarkPlugins={[remarkGfm]}>{message.answer || ''}</Markdown></div>
        {citations.length > 0 && <div className="reader-chat-citations">{citations.map(page => <button key={page} onClick={() => onPage(page)}>{translate('Page', language)} {page}</button>)}</div>}
      </div>
    </div>
  </div>
}
