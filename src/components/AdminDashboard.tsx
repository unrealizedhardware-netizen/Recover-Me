import React, { useEffect, useState } from "react";
import {
  FileText,
  LogOut,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  Users,
} from "lucide-react";
import { dataService } from "../services/dataService";
import type { AdminUserRecord, AppUser, ReportItem } from "../types";
import { ConfirmModal } from "./ConfirmModal";
import { OfflineIndicator } from "./OfflineIndicator";
import { PWAInstallButton } from "./PWAInstallButton";

interface AdminDashboardProps {
  currentUser: AppUser;
  items: ReportItem[];
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  currentUser,
  items,
}) => {
  const [section, setSection] = useState<"users" | "posts" | "profile">("users");
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [userSearch, setUserSearch] = useState("");
  const [postSearch, setPostSearch] = useState("");
  const [postTab, setPostTab] = useState<"lost" | "found">("lost");
  const [deleteUserTarget, setDeleteUserTarget] = useState<AdminUserRecord | null>(null);
  const [deletePostTarget, setDeletePostTarget] = useState<ReportItem | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadUsers = async () => {
    setLoadingUsers(true);
    try {
      const list = await dataService.getAdminUsers();
      setUsers(list);
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.email.toLowerCase().includes(q) ||
      `${u.firstName} ${u.lastName}`.toLowerCase().includes(q)
    );
  });

  const lostItems = items.filter((i) => i.type === "lost");
  const foundItems = items.filter((i) => i.type === "found");
  const activePostList = postTab === "lost" ? lostItems : foundItems;
  const filteredPosts = activePostList.filter((i) => {
    const q = postSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      i.title.toLowerCase().includes(q) ||
      i.userEmail.toLowerCase().includes(q)
    );
  });

  const handleDeleteUser = async () => {
    if (!deleteUserTarget) return;
    setBusy(true);
    try {
      await dataService.adminDeleteUser(deleteUserTarget.id);
      setUsers((prev) => prev.filter((u) => u.id !== deleteUserTarget.id));
      setDeleteUserTarget(null);
    } finally {
      setBusy(false);
    }
  };

  const handleDeletePost = async () => {
    if (!deletePostTarget) return;
    setBusy(true);
    try {
      await dataService.deleteItem(deletePostTarget);
      setDeletePostTarget(null);
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    setBusy(true);
    try {
      await dataService.signOut();
    } finally {
      setBusy(false);
      setConfirmLogout(false);
    }
  };

  const mobileTitle =
    section === "users"
      ? `Users (${users.length})`
      : section === "posts"
        ? "All Reports"
        : "Admin";

  return (
    <div className="h-[100dvh] overflow-hidden md:h-auto md:min-h-screen md:overflow-visible bg-[#1A1D26] text-white flex flex-col">
      <OfflineIndicator />

      {/* Mobile App Top Bar */}
      <header className="md:hidden shrink-0 pt-safe bg-[#1A1D26]/95 backdrop-blur-md border-b border-white/10">
        <div className="h-12 px-4 flex items-center justify-between gap-3">
          <span className="text-base font-bold tracking-tight text-white truncate">
            {mobileTitle}
          </span>
          {section === "users" ? (
            <button
              type="button"
              onClick={loadUsers}
              aria-label="Refresh users"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#1E90FF] active:scale-95"
            >
              <RefreshCw className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmLogout(true)}
              aria-label="Log Out"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#FF6B6B] active:scale-95"
            >
              <LogOut className="w-5 h-5" />
            </button>
          )}
        </div>
      </header>

      {/* Desktop 3-Zone Header */}
      <header className="hidden md:block sticky top-0 z-30 bg-[#1A1D26]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            Recover Me
          </span>

          <nav className="flex items-center gap-6 text-sm font-medium">
            {(
              [
                ["users", "Users"],
                ["posts", "Reports"],
                ["profile", "Admin"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSection(key)}
                className={`min-h-[40px] px-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  section === key
                    ? "border-[#1E90FF] text-white"
                    : "border-transparent text-[#7E8A99] hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => setConfirmLogout(true)}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#242936] border border-white/10 hover:border-[#FF4444]/60 text-xs font-semibold text-white whitespace-nowrap shrink-0"
          >
            Log Out
          </button>
        </div>
      </header>

      <main className="flex-1 min-h-0 overflow-y-auto overscroll-contain md:overflow-visible w-full max-w-6xl mx-auto px-4 sm:px-6 py-4 md:py-8">
        {section === "users" && (
          <div className="space-y-4 md:space-y-6">
            <div className="hidden md:flex items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-white">
                  Registered Users (<span className="tabular-nums">{users.length}</span>)
                </h1>
                <p className="mt-1 text-sm text-[#7E8A99]">
                  Moderate community accounts and remove spam or abuse.
                </p>
              </div>
              <button
                type="button"
                onClick={loadUsers}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#242936] border border-white/10 hover:bg-[#2D3340] px-4 py-2 text-sm font-medium text-[#1E90FF]"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Refresh</span>
              </button>
            </div>

            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-[#7E8A99] absolute left-3.5 pointer-events-none" />
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search users by name or email..."
                className="w-full min-h-[44px] md:min-h-[48px] rounded-xl bg-[#242936] border border-white/10 pl-10 pr-4 py-2.5 text-sm text-white placeholder-[#7E8A99] focus:outline-none focus:border-[#1E90FF]"
              />
            </div>

            {loadingUsers ? (
              <div className="rounded-2xl bg-[#242936] border border-white/10 p-12 text-center text-sm text-[#7E8A99]">
                Loading users...
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="rounded-2xl bg-[#242936] border border-white/10 p-12 text-center text-sm text-[#7E8A99]">
                No matching users found.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">
                {filteredUsers.map((u) => (
                  <div
                    key={u.id}
                    className="rounded-2xl bg-[#242936] border border-white/10 p-4 flex items-center gap-3.5"
                  >
                    <div className="w-11 h-11 rounded-full bg-[#1E90FF] flex items-center justify-center text-base font-bold text-white shrink-0">
                      {(u.firstName || "U").charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white truncate">
                        {u.firstName} {u.lastName}
                      </p>
                      <p className="text-xs text-[#7E8A99] truncate">{u.email}</p>
                      <p className="text-xs text-[#1E90FF] mt-0.5 tabular-nums">
                        {u.totalPosts} {u.totalPosts === 1 ? "post" : "posts"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteUserTarget(u)}
                      aria-label={`Delete ${u.firstName}`}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#2D3340] hover:bg-[#FF4444]/15 text-[#FF6B6B] transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {section === "posts" && (
          <div className="space-y-4 md:space-y-6">
            <div className="hidden md:block">
              <h1 className="text-2xl font-bold text-white">All Reports</h1>
              <p className="mt-1 text-sm text-[#7E8A99]">
                Review active lost and found listings across the community.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 md:gap-4">
              <div className="rounded-2xl bg-[#242936] border border-white/10 p-4 md:p-5">
                <p className="text-2xl md:text-3xl font-bold text-[#FF6B35] tabular-nums">
                  {lostItems.length}
                </p>
                <p className="mt-1 text-xs text-[#7E8A99]">Active Lost Reports</p>
              </div>
              <div className="rounded-2xl bg-[#242936] border border-white/10 p-4 md:p-5">
                <p className="text-2xl md:text-3xl font-bold text-[#22C55E] tabular-nums">
                  {foundItems.length}
                </p>
                <p className="mt-1 text-xs text-[#7E8A99]">Active Found Reports</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 justify-between">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#242936] border border-white/10 sm:w-72">
                <button
                  type="button"
                  onClick={() => setPostTab("lost")}
                  className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                    postTab === "lost"
                      ? "bg-[#1E90FF] text-white"
                      : "text-[#7E8A99] hover:text-white"
                  }`}
                >
                  Lost Reports
                </button>
                <button
                  type="button"
                  onClick={() => setPostTab("found")}
                  className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                    postTab === "found"
                      ? "bg-[#1E90FF] text-white"
                      : "text-[#7E8A99] hover:text-white"
                  }`}
                >
                  Found Reports
                </button>
              </div>

              <div className="relative flex items-center flex-1 sm:max-w-sm">
                <Search className="w-4 h-4 text-[#7E8A99] absolute left-3.5 pointer-events-none" />
                <input
                  type="search"
                  value={postSearch}
                  onChange={(e) => setPostSearch(e.target.value)}
                  placeholder="Search reports or user emails..."
                  className="w-full min-h-[44px] md:min-h-[46px] rounded-xl bg-[#242936] border border-white/10 pl-10 pr-4 py-2.5 text-sm text-white placeholder-[#7E8A99] focus:outline-none focus:border-[#1E90FF]"
                />
              </div>
            </div>

            {filteredPosts.length === 0 ? (
              <div className="rounded-2xl bg-[#242936] border border-white/10 p-12 text-center text-sm text-[#7E8A99]">
                No reports found.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredPosts.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-[#242936] border border-white/10 p-3.5 sm:p-4 flex items-center gap-3.5"
                  >
                    <img
                      src={item.imageUrls[0]}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl object-cover bg-[#2D3340] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-[#7E8A99] truncate mt-0.5">
                        By {item.userEmail} <span aria-hidden="true">·</span>{" "}
                        <span className="tabular-nums">{item.date}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeletePostTarget(item)}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FF4444] hover:bg-[#E03535] text-xs font-semibold text-white shrink-0"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {section === "profile" && (
          <div className="max-w-md mx-auto space-y-4">
            <div className="rounded-2xl bg-[#242936] border border-white/10 p-8 text-center">
              <div className="w-24 h-24 rounded-full bg-[#2D3340] mx-auto flex items-center justify-center text-[#1E90FF]">
                <Shield className="w-11 h-11" />
              </div>
              <h1 className="mt-4 text-2xl font-bold text-white">Administrator</h1>
              <p className="mt-1 text-sm text-[#7E8A99]">{currentUser.email}</p>

              <button
                type="button"
                onClick={() => setConfirmLogout(true)}
                className="mt-8 w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-[#2D3340] border border-[#FF4444]/60 hover:bg-[#FF4444]/10 text-sm font-semibold text-[#FF6B6B]"
              >
                <LogOut className="w-4 h-4" />
                <span>Log Out</span>
              </button>
            </div>

            <div className="rounded-2xl bg-[#242936] border border-white/10 overflow-hidden">
              <PWAInstallButton variant="card" />
            </div>
          </div>
        )}
      </main>

      {/* Mobile Android Bottom Tab Bar for Admin */}
      <nav
        aria-label="Admin mobile navigation"
        className="md:hidden shrink-0 bg-[#1A1D26]/95 backdrop-blur-md border-t border-white/10 pb-safe"
      >
        <div className="grid grid-cols-3 h-14">
          {(
            [
              { key: "users", label: "Users", Icon: Users },
              { key: "posts", label: "Reports", Icon: FileText },
              { key: "profile", label: "Admin", Icon: Shield },
            ] as const
          ).map(({ key, label, Icon }) => {
            const isActive = section === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSection(key)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors active:scale-95 ${
                  isActive ? "text-[#1E90FF]" : "text-[#7E8A99]"
                }`}
              >
                <span
                  className={`px-4 py-0.5 rounded-full transition-colors ${
                    isActive ? "bg-[#1E90FF]/15" : ""
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </span>
                <span className="text-[10px] font-medium tracking-tight">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <ConfirmModal
        open={Boolean(deleteUserTarget)}
        title="Delete User"
        message={`Permanently delete ${deleteUserTarget?.firstName || ""} ${deleteUserTarget?.lastName || ""} and all their posts?`}
        confirmLabel="Delete"
        destructive
        busy={busy}
        onConfirm={handleDeleteUser}
        onCancel={() => !busy && setDeleteUserTarget(null)}
      />

      <ConfirmModal
        open={Boolean(deletePostTarget)}
        title="Delete Report"
        message={`Are you sure you want to remove "${deletePostTarget?.title || ""}"?`}
        confirmLabel="Delete"
        destructive
        busy={busy}
        onConfirm={handleDeletePost}
        onCancel={() => !busy && setDeletePostTarget(null)}
      />

      <ConfirmModal
        open={confirmLogout}
        title="Log Out"
        message="Are you sure you want to log out of the admin console?"
        confirmLabel="Log Out"
        busy={busy}
        onConfirm={handleLogout}
        onCancel={() => !busy && setConfirmLogout(false)}
      />
    </div>
  );
};
