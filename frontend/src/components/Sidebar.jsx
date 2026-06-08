import React, { useState } from "react";
import {
  Search,
  ChevronsLeft,
  ChevronsRight,
  ChevronDown,
  ChevronRight,
  Plus,
  Home as HomeIcon,
  Clock,
  FileText,
  Settings,
  Star,
  Lock,
  Folder,
  Sparkles,
  Inbox,
  PlayCircle,
} from "lucide-react";
import { SIDEBAR } from "@/constants/testIds";

const SidebarItem = ({ icon: Icon, label, onClick, active, testId, indent = 0, suffix }) => (
  <div
    data-testid={testId}
    onClick={onClick}
    className={`group flex items-center gap-2 px-2 py-1 mx-1.5 rounded-[6px] cursor-pointer text-[14px] transition-colors ${
      active ? "bg-[#E9E9E7] text-[#37352F] font-medium" : "text-[#37352F] hover:bg-[#EBEBEC]"
    }`}
    style={{ paddingLeft: 8 + indent * 16 }}
  >
    {Icon && <Icon size={16} strokeWidth={1.7} className="shrink-0 text-[#787774]" />}
    <span className="truncate flex-1">{label}</span>
    {suffix}
  </div>
);

const Section = ({ title, defaultOpen = true, children, testId }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="mt-4">
      <div
        data-testid={testId}
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1 px-3 py-1 text-[11px] uppercase tracking-wider text-[#9B9A97] hover:text-[#787774] cursor-pointer select-none"
      >
        {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
        <span>{title}</span>
      </div>
      {open && <div className="mt-0.5">{children}</div>}
    </div>
  );
};

export default function Sidebar({ activeView, setActiveView, onNewAnalysis, history = [] }) {
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState("");

  if (collapsed) {
    return (
      <aside className="fixed left-0 top-0 h-screen w-[52px] bg-[#F7F7F5] border-r border-[#E9E9E7] flex flex-col items-center py-3 z-30">
        <button
          data-testid={SIDEBAR.collapseButton}
          onClick={() => setCollapsed(false)}
          className="w-8 h-8 flex items-center justify-center rounded-[6px] hover:bg-[#EBEBEC] text-[#787774]"
        >
          <ChevronsRight size={16} />
        </button>
        <div className="mt-4 flex flex-col gap-1 items-center">
          <button onClick={() => setActiveView("home")} className="w-8 h-8 flex items-center justify-center rounded-[6px] hover:bg-[#EBEBEC] text-[#787774]"><HomeIcon size={16} /></button>
          <button onClick={onNewAnalysis} className="w-8 h-8 flex items-center justify-center rounded-[6px] hover:bg-[#EBEBEC] text-[#787774]"><Plus size={16} /></button>
          <button onClick={() => setActiveView("history")} className="w-8 h-8 flex items-center justify-center rounded-[6px] hover:bg-[#EBEBEC] text-[#787774]"><Clock size={16} /></button>
        </div>
      </aside>
    );
  }

  return (
    <aside className="fixed left-0 top-0 h-screen w-[240px] bg-[#F7F7F5] border-r border-[#E9E9E7] flex flex-col z-30">
      {/* Header / Workspace */}
      <div className="flex items-center justify-between px-3 pt-3 pb-2">
        <div
          data-testid={SIDEBAR.workspaceLogo}
          className="flex items-center gap-2 px-1.5 py-1 rounded-[6px] hover:bg-[#EBEBEC] cursor-pointer flex-1 min-w-0"
        >
          <div className="w-5 h-5 rounded-[4px] bg-[#37352F] flex items-center justify-center text-white text-[11px] font-bold">
            P
          </div>
          <span className="text-[14px] font-semibold text-[#37352F] truncate">PreViewers</span>
          <ChevronDown size={12} className="text-[#787774] shrink-0" />
        </div>
        <button
          data-testid={SIDEBAR.collapseButton}
          onClick={() => setCollapsed(true)}
          className="w-7 h-7 flex items-center justify-center rounded-[6px] hover:bg-[#EBEBEC] text-[#787774]"
          aria-label="Collapse sidebar"
        >
          <ChevronsLeft size={15} />
        </button>
      </div>

      {/* Search */}
      <div className="px-2 mt-1">
        <div className="flex items-center gap-2 px-2 py-1.5 rounded-[6px] hover:bg-[#EBEBEC] text-[#787774] cursor-pointer">
          <Search size={14} strokeWidth={1.7} />
          <input
            data-testid={SIDEBAR.searchInput}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            className="bg-transparent text-[14px] text-[#37352F] placeholder-[#9B9A97] outline-none flex-1 min-w-0"
          />
        </div>
      </div>

      {/* Primary nav */}
      <div className="mt-3 flex-1 overflow-y-auto thin-scroll">
        <SidebarItem
          testId={SIDEBAR.navHome}
          icon={HomeIcon}
          label="Home"
          active={activeView === "home"}
          onClick={() => setActiveView("home")}
        />
        <SidebarItem
          testId={SIDEBAR.navNewAnalysis}
          icon={Sparkles}
          label="New analysis"
          active={activeView === "analyze"}
          onClick={onNewAnalysis}
          suffix={
            <span className="opacity-0 group-hover:opacity-100 text-[#787774]"><Plus size={14} /></span>
          }
        />
        <SidebarItem
          testId={SIDEBAR.navHistory}
          icon={Clock}
          label="History"
          active={activeView === "history"}
          onClick={() => setActiveView("history")}
        />
        <SidebarItem
          icon={Inbox}
          label="Inbox"
          testId="sidebar-nav-inbox"
        />
        <SidebarItem
          testId={SIDEBAR.navDocs}
          icon={FileText}
          label="Documents"
        />

        {/* Favorites */}
        <Section title="Favorites" testId="sidebar-section-favorites">
          <SidebarItem
            testId={SIDEBAR.favoriteItem}
            icon={Star}
            label="Retention playbook"
          />
          <SidebarItem icon={PlayCircle} label="Hook templates" testId="sidebar-fav-hook" />
        </Section>

        {/* Private pages */}
        <Section title="Private" testId="sidebar-section-private">
          <SidebarItem
            testId={SIDEBAR.privateItem}
            icon={Folder}
            label="Channel notes"
          />
          {history.length === 0 ? (
            <SidebarItem icon={FileText} label="Untitled" testId="sidebar-private-empty" />
          ) : (
            history.slice(0, 8).map((h, i) => (
              <SidebarItem
                key={h.id}
                testId={`sidebar-history-item-${i}`}
                icon={FileText}
                label={h.title || "Untitled analysis"}
                onClick={() => h.onOpen?.()}
                indent={1}
              />
            ))
          )}
        </Section>

        <div className="h-8" />
      </div>

      {/* Footer */}
      <div className="border-t border-[#E9E9E7] px-2 py-2 flex items-center gap-2">
        <div className="w-6 h-6 rounded-full bg-[#E03E3E] flex items-center justify-center text-white text-[11px] font-semibold">
          YT
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[13px] text-[#37352F] truncate">Creator</div>
          <div className="text-[11px] text-[#9B9A97] truncate">Free plan</div>
        </div>
        <button className="w-7 h-7 flex items-center justify-center rounded-[6px] hover:bg-[#EBEBEC] text-[#787774]">
          <Settings size={14} />
        </button>
      </div>
    </aside>
  );
}
