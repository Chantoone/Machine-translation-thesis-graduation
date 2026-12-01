# StudySpace design brief audit

This audit tracks the supplied Product Design Brief against the local FastAPI + React web demo.
The brief's combined administration screen is represented by separate user-management and moderation routes.

## Required screens

| Brief screen | Demo route | Status |
| --- | --- | --- |
| Public landing page | `/` | Stitch design, linked to app |
| Login | `/auth` | React form, demo session |
| Registration | `/register` | React form, local demo profile |
| Student dashboard | `/dashboard` | React, linked to subjects and documents |
| Subject library | `/subjects` | React search, create, archive, restore |
| Subject detail workspace | `/subject?id=...` | React contextual tabs and document list |
| Document upload and configuration | `/import` | React + FastAPI |
| Translation processing progress | `/processing` | React + job status |
| Interactive side-by-side reader | `/reader` | React + original and translated files |
| Notes and highlights | `/notes` | React, linked to active document |
| AI conversation workspace | `/assistant` | React document assistant |
| Practice question generation | `/practice/generate` | React sample or active document AI generation |
| Practice question answering | `/practice/session` | React answer flow |
| Practice results and knowledge gaps | `/practice/results` | React review and source links |
| Planner configuration | `/planner/configure` | React goals, date and availability |
| Study calendar and daily agenda | `/planner` | React sessions and completion tracking |
| Public resource library | `/resources` | React search, category, bookmark, share |
| Resource detail and sharing | `/resources/detail?id=...` | React preview, report, owner permission |
| User profile and settings | `/settings` | React profile and preferences |
| Administrator dashboard | `/admin` | Summary metrics only |
| User management | `/admin/users` | React list and suspend/restore actions |
| Moderation | `/admin/moderation` | React report review; browser-local demo reports |

## Functional coverage

- **Accounts and access:** SQLite accounts with `user` and `admin` roles, HttpOnly cookie sessions, server-side authorization for admin endpoints and document ownership. Admin overview, user management, and moderation have separate routes. Sessions are held in server memory and end on restart.
- **Subjects and documents:** subjects can be created, searched, archived, and restored; creation opens the new workspace. Document lists support deletion with confirmation. The delete API checks ownership and removes the stored job; the UI also removes local notes for that document.
- **Translation:** PDF, PNG, JPG, UTF-8 TXT, DOCX, and PPTX upload; source/target selection; background jobs with a compact queue; summary and layout-preserving translated PDF. TXT and Office files are converted to PDF first, so pagination may change. Limits are 10 MB per file and 10 pages per PDF.
- **Reader:** custom PDF.js canvas renderer with continuous vertical scrolling; one shared thumbnail list, synchronized page selection and scrolling for original and translated documents, zoom, and a draggable divider between PDF and AI chat on wide screens. PDF documents load once per open view; visible pages render as needed. The original image view remains supported for PNG/JPG uploads.
- **Document assistant:** document-grounded questions and summaries use the chosen target language. Chat uses message bubbles and renders Markdown; Enter sends and Shift+Enter inserts a line break. Recognized page citations link back to the reader. Notes and highlights are stored in the browser.
- **Practice and planning:** question generation from the active document or a curated sample; answers, explanations, results, analytics, study plan, calendar, and completion tracking.
- **Public resources:** search, categories, preview, bookmarks, opt-in sharing, and reports. Sharing and moderation state are browser-local demo data.

## Persistence and current limits

Accounts and document jobs are stored in separate SQLite files. Jobs, source files, translated PDFs, passages, and conversations are retained for one hour and survive a backend restart. An in-progress translation is marked failed after a restart and must be uploaded again. PDF endpoints support byte-range requests; static frontend assets are gzip-compressed when supported by the client.

Subjects, notes, practice results, plans, and public-resource reports remain per-account browser storage, so they do not synchronize across devices. The app has no enforced storage quotas, durable sessions, multi-document retrieval, or verified external citations. OCR accuracy and translated layout depend on source quality; long translations may need smaller text. MPP/MPRS are research designs described in the thesis and are not wired into this Claude-backed web demo.
