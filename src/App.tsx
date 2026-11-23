import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Home,
  List,
  MessageSquare,
  Plus,
  Search,
  User as UserIcon,
} from "lucide-react";
import { AdminDashboard } from "./components/AdminDashboard";
import { AuthScreen } from "./components/AuthScreen";
import { ChatsView } from "./components/ChatsView";
import { ItemDetailModal } from "./components/ItemDetailModal";
import { ItemGrid } from "./components/ItemGrid";
import { MyListingsView } from "./components/MyListingsView";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { ProfileView } from "./components/ProfileView";
import { ReportItemModal } from "./components/ReportItemModal";
import { dataService } from "./services/dataService";
import type { AppUser, ItemType, ReportItem } from "./types";

type TabKey = "explore" | "lost" | "found" | "listings" | "chats" | "profile";

const MOBILE_SCREEN_TITLES: Record<TabKey, string> = {
  explore: "Recover Me",
  lost: "Lost Items",
  found: "Found Items",
  listings: "My Listings",
  chats: "Messages",
  profile: "Profile",
};

export function App() {
  const [user, setUser] = useState<AppUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>("explore");
  const [exploreFilter, setExploreFilter] = useState<"all" | ItemType>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [items, setItems] = useState<ReportItem[]>([]);
  const [itemsError, setItemsError] = useState("");
  const [selectedItem, setSelectedItem] = useState<ReportItem | null>(null);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportModalType, setReportModalType] = useState<ItemType>("lost");
  const [activeChatThreadId, setActiveChatThreadId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = dataService.subscribeAuth((nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!user) {
      setItems([]);
      return;
    }
    setItemsError("");
    return dataService.subscribeActiveItems(
      (list) => setItems(list),
      (err) => setItemsError(err),
    );
  }, [user]);

  const openReportModal = (type: ItemType) => {
    setReportModalType(type);
    setReportModalOpen(true);
  };

  const handleStartChat = async (item: ReportItem, ownerName: string) => {
    if (!user) return;
    const thread = await dataService.ensureChatThread({
      currentUser: user,
      ownerId: item.userId,
      ownerName,
      itemId: item.id,
      itemTitle: item.title,
    });
    setSelectedItem(null);
    setActiveChatThreadId(thread.id);
    setActiveTab("chats");
  };

  if (!authReady) {
    return (
      <div className="min-h-[100dvh] bg-[#1A1D26] flex items-center justify-center text-sm text-[#7E8A99]">
        Loading Recover Me...
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onSignedIn={(u) => setUser(u)} />;
  }

  if (user.isAdmin) {
    return <AdminDashboard currentUser={user} items={items} />;
  }

  const navTab = (key: TabKey) => {
    setSelectedItem(null);
    if (key !== "chats") {
      setActiveChatThreadId(null);
    }
    setActiveTab(key);
  };

  const isMobileDetailOpen = Boolean(selectedItem);
  const isMobileChatThreadOpen =
    activeTab === "chats" && Boolean(activeChatThreadId);
  const showMobileBottomNav = !isMobileDetailOpen && !isMobileChatThreadOpen;
  const showMobileFab =
    showMobileBottomNav &&
    (activeTab === "explore" ||
      activeTab === "lost" ||
      activeTab === "found" ||
      activeTab === "listings");

  return (
    <div className="h-[100dvh] overflow-hidden md:h-auto md:min-h-screen md:overflow-visible bg-[#1A1D26] text-white flex flex-col">
      <OfflineIndicator />

      {/* Mobile Android App Top Bar (hidden when inside an active mobile chat thread, which uses its own chat header) */}
      {!isMobileChatThreadOpen && (
        <header className="md:hidden shrink-0 pt-safe bg-[#1A1D26]/95 backdrop-blur-md border-b border-white/10">
          <div className="h-12 px-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 min-w-0">
              {(isMobileDetailOpen || activeTab === "chats") && (
                <button
                  type="button"
                  onClick={() => {
                    if (isMobileDetailOpen) {
                      setSelectedItem(null);
                    } else {
                      navTab("explore");
                    }
                  }}
                  aria-label="Go back"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-white active:scale-95"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              )}
              <span
                className={`text-base font-bold tracking-tight text-white truncate ${
                  isMobileDetailOpen || activeTab === "chats" ? "" : "pl-1"
                }`}
              >
                {isMobileDetailOpen
                  ? selectedItem?.type === "lost"
                    ? "Lost Item"
                    : "Found Item"
                  : MOBILE_SCREEN_TITLES[activeTab]}
              </span>
            </div>

            {!isMobileDetailOpen && activeTab !== "chats" && (
              <button
                type="button"
                onClick={() => {
                  setActiveChatThreadId(null);
                  setActiveTab("chats");
                }}
                aria-label="Messages"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-200 hover:bg-white/5 active:scale-95"
              >
                <MessageSquare className="w-5 h-5" />
              </button>
            )}
          </div>
        </header>
      )}

      {/* Desktop Top Bar (Strict 3-zone contract) */}
      <header className="hidden md:block sticky top-0 z-30 bg-[#1A1D26]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => navTab("explore")}
            className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 text-left"
          >
            Recover Me
          </button>

          <nav className="flex items-center gap-6 text-sm font-medium text-[#9AA5B4]">
            {(
              [
                ["explore", "Explore"],
                ["listings", "Listings"],
                ["chats", "Chats"],
                ["profile", "Profile"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => navTab(key)}
                className={`py-1.5 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  activeTab === key && !selectedItem
                    ? "border-[#1E90FF] text-white"
                    : "border-transparent hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() =>
                openReportModal(activeTab === "found" ? "found" : "lost")
              }
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#1E90FF] hover:bg-[#187CE0] px-4 py-2 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Report Item</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Viewport */}
      <main
        className={`flex-1 min-h-0 w-full max-w-7xl mx-auto ${
          isMobileChatThreadOpen || isMobileDetailOpen
            ? "flex flex-col md:block px-4 sm:px-6 md:py-8 overflow-hidden md:overflow-visible"
            : activeTab === "chats"
              ? "flex flex-col md:block md:px-6 md:py-8 overflow-hidden md:overflow-visible"
              : "overflow-y-auto overscroll-contain md:overflow-visible px-4 sm:px-6 py-4 md:py-8"
        }`}
      >
        {itemsError && (
          <div className="mb-4 rounded-xl border border-[#FF4444]/60 bg-[#FF4444]/10 p-3.5 text-sm text-[#FFB4B4]">
            {itemsError}
          </div>
        )}

        {selectedItem ? (
          <ItemDetailModal
            item={selectedItem}
            currentUser={user}
            onClose={() => setSelectedItem(null)}
            onStartChat={handleStartChat}
          />
        ) : activeTab === "explore" ? (
          <ItemGrid
            title="All Active Reports"
            subtitle="Browse lost and found items reported by the community"
            items={items}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            typeFilter={exploreFilter}
            onTypeFilterChange={setExploreFilter}
            showTypeFilter
            onSelectItem={setSelectedItem}
          />
        ) : activeTab === "lost" ? (
          <ItemGrid
            title="Lost Items"
            subtitle="Help owners reunite with their missing belongings"
            items={items}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            typeFilter="lost"
            reportActionType="lost"
            onReportClick={openReportModal}
            onSelectItem={setSelectedItem}
          />
        ) : activeTab === "found" ? (
          <ItemGrid
            title="Found Items"
            subtitle="Items discovered and posted for safekeeping"
            items={items}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            typeFilter="found"
            reportActionType="found"
            onReportClick={openReportModal}
            onSelectItem={setSelectedItem}
          />
        ) : activeTab === "listings" ? (
          <MyListingsView
            items={items}
            currentUserId={user.uid}
            onSelectItem={setSelectedItem}
            onOpenReport={openReportModal}
          />
        ) : activeTab === "chats" ? (
          <ChatsView
            currentUser={user}
            activeThreadId={activeChatThreadId}
            onSelectThread={setActiveChatThreadId}
          />
        ) : (
          <ProfileView
            currentUser={user}
            onUserUpdated={setUser}
            onOpenChats={() => {
              setActiveChatThreadId(null);
              navTab("chats");
            }}
          />
        )}
      </main>

      {/* Mobile Android Material 3 Floating Action Button (FAB) */}
      {showMobileFab && (
        <button
          type="button"
          onClick={() =>
            openReportModal(activeTab === "found" ? "found" : "lost")
          }
          aria-label="Report Lost or Found Item"
          className="md:hidden fixed right-4 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 h-14 px-4 rounded-2xl bg-[#1E90FF] active:scale-95 shadow-lg shadow-[#1E90FF]/25 inline-flex items-center gap-2 text-sm font-semibold text-white transition-transform"
        >
          <Plus className="w-5 h-5" />
          <span>Report</span>
        </button>
      )}

      {/* Mobile Android Bottom Tab Bar */}
      {showMobileBottomNav && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden shrink-0 z-30 bg-[#1A1D26]/95 backdrop-blur-md border-t border-white/10 pb-safe"
        >
          <div className="grid grid-cols-5 h-14">
            {(
              [
                { key: "explore", label: "Home", Icon: Home },
                { key: "lost", label: "Lost", Icon: Search },
                { key: "found", label: "Found", Icon: CheckCircle2 },
                { key: "listings", label: "Listings", Icon: List },
                { key: "profile", label: "Profile", Icon: UserIcon },
              ] as const
            ).map(({ key, label, Icon }) => {
              const isActive = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => navTab(key)}
                  className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors active:scale-95 ${
                    isActive ? "text-[#1E90FF]" : "text-[#7E8A99]"
                  }`}
                >
                  <span
                    className={`px-3.5 py-0.5 rounded-full transition-colors ${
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
      )}

      <ReportItemModal
        open={reportModalOpen}
        initialType={reportModalType}
        currentUser={user}
        onClose={() => setReportModalOpen(false)}
        onCreated={() => {
          setSelectedItem(null);
          setActiveTab(reportModalType);
        }}
      />
    </div>
  );
}

export default App;
