import React from 'react'
import {
  ArrowLeft, BookOpen, Bookmark, CalendarDays, CheckCircle2, ChevronDown,
  ChevronRight, CloudUpload, Download, FileText, FolderOpen, Globe, LayoutDashboard,
  Languages, Lock, Moon, PanelLeftClose, PanelLeftOpen, Search, Settings, ShieldCheck, SlidersHorizontal,
  Sparkles, Sun, Users, Workflow, Wrench, X,
} from 'lucide-react'

const icons = {
  auto_stories: BookOpen, dashboard: LayoutDashboard, menu_book: BookOpen,
  event_note: CalendarDays, public: Globe, bookmark: Bookmark, settings: Settings,
  dock_to_right: PanelLeftClose, dock_to_left: PanelLeftOpen, group: Users, verified_user: ShieldCheck,
  arrow_back: ArrowLeft, chevron_right: ChevronRight, expand_more: ChevronDown,
  dark_mode: Moon, light_mode: Sun, check_circle: CheckCircle2,
  article: FileText, lock: Lock, description: FileText, upload_file: CloudUpload,
  cloud_upload: CloudUpload, folder_open: FolderOpen, tune: SlidersHorizontal,
  verified: ShieldCheck, task_alt: CheckCircle2, auto_awesome: Sparkles,
  translate: Languages, download: Download, swap_horiz: Workflow,
  search: Search, close: X, build: Wrench,
}

export default function Icon({ name, size = 20 }) {
  const Component = icons[name] || FileText
  return <Component size={size} strokeWidth={1.8} aria-hidden="true" />
}
