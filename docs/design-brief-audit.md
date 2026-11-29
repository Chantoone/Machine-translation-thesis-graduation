# StudySpace design brief audit

This audit tracks the supplied Product Design Brief against the local FastAPI + React web demo.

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
| Administrator dashboard | `/admin` | Separate React workspace |
| User management and moderation | `/admin/manage` | React suspend/restore and report review |

## Functional coverage

- **Translation:** PDF, images, UTF-8 TXT, DOCX and PPTX upload; language pair selection; background processing; summary; translated PDF download. Office formats are converted to PDF first, so exact pagination may change.
- **Reader:** original, translated and side-by-side modes; page navigation, zoom, thumbnails; document passages; selection actions; local notes/highlights; collapsible assistant with document-page citations. Page changes are synchronized across both PDFs; continuous scroll positions inside the browser PDF viewer are not synchronized.
- **Practice:** question type, count, difficulty and source selection; curated sample or AI generation from the active uploaded document; answers, explanations, open-answer concept checklist, results and analytics.
- **Planner:** exam date, available weekdays, session length and goal; calendar, daily agenda and completion tracking. Workload estimate is a simple availability calculation.
- **Public resources:** search, categories, preview, bookmarks, opt-in sharing and reporting. Browser-local demo state is used for public sharing and moderation.

## Beyond the current demo

The brief describes a production-ready product direction. These items still need server-backed implementation before deployment to multiple users: secure authentication and administrator authorization; persistent subject, document, note, practice and plan storage; enforceable storage quotas; multi-document assistant retrieval; verified external citations; full bilingual UI coverage; consistent dark mode across the landing/import pages; and continuous synchronized PDF scrolling. The current app keeps translation jobs in memory for one hour and most other demo state in the browser.
