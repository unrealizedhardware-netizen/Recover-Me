import React, { useState } from "react";
import { Eye, Image as ImageIcon, MapPin, Plus, Search, Trash2 } from "lucide-react";
import { dataService } from "../services/dataService";
import type { ItemType, ReportItem } from "../types";
import { ConfirmModal } from "./ConfirmModal";

interface MyListingsViewProps {
  items: ReportItem[];
  currentUserId: string;
  onSelectItem: (item: ReportItem) => void;
  onOpenReport: (type: ItemType) => void;
}

export const MyListingsView: React.FC<MyListingsViewProps> = ({
  items,
  currentUserId,
  onSelectItem,
  onOpenReport,
}) => {
  const [activeTab, setActiveTab] = useState<ItemType>("lost");
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ReportItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const userItems = items.filter((item) => item.userId === currentUserId);
  const lostItems = userItems.filter((item) => item.type === "lost");
  const foundItems = userItems.filter((item) => item.type === "found");
  const currentTabItems = activeTab === "lost" ? lostItems : foundItems;

  const filtered = currentTabItems.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.location.toLowerCase().includes(q)
    );
  });

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await dataService.deleteItem(deleteTarget);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4 md:space-y-6 pb-20 md:pb-0">
      <div className="hidden md:flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            My Listings
          </h1>
          <p className="mt-1 text-sm text-[#7E8A99]">
            Manage your reported items <span aria-hidden="true">·</span>{" "}
            <span className="tabular-nums text-slate-300 font-medium">
              {userItems.length} total
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenReport(activeTab)}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#1E90FF] hover:bg-[#187CE0] px-4 py-2.5 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Report {activeTab === "lost" ? "Lost" : "Found"} Item</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#242936] border border-white/10 sm:w-80">
          <button
            type="button"
            onClick={() => setActiveTab("lost")}
            className={`min-h-[40px] rounded-lg px-3 py-2 text-xs font-semibold transition-colors tabular-nums ${
              activeTab === "lost"
                ? "bg-[#1E90FF] text-white"
                : "text-[#7E8A99] hover:text-white"
            }`}
          >
            Lost ({lostItems.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("found")}
            className={`min-h-[40px] rounded-lg px-3 py-2 text-xs font-semibold transition-colors tabular-nums ${
              activeTab === "found"
                ? "bg-[#1E90FF] text-white"
                : "text-[#7E8A99] hover:text-white"
            }`}
          >
            Found ({foundItems.length})
          </button>
        </div>

        <div className="relative flex items-center flex-1 sm:max-w-sm">
          <Search className="w-4 h-4 text-[#7E8A99] absolute left-3.5 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search ${activeTab} items...`}
            className="w-full min-h-[44px] md:min-h-[46px] rounded-xl bg-[#242936] border border-white/10 pl-10 pr-4 py-2.5 text-sm text-white placeholder-[#7E8A99] focus:outline-none focus:border-[#1E90FF]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#242936] border border-white/10 py-14 px-6 text-center">
          <p className="text-base font-semibold text-white">
            No {activeTab} listings yet
          </p>
          <p className="mt-1 text-sm text-[#7E8A99]">
            Submit a report whenever you lose or find an item.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
          {filtered.map((item) => (
            <div
              key={`${item.type}-${item.id}`}
              className="rounded-2xl bg-[#242936] border border-white/10 overflow-hidden flex flex-col"
            >
              <div className="aspect-[16/10] bg-[#2D3340] overflow-hidden">
                {item.imageUrls[0] ? (
                  <img
                    src={item.imageUrls[0]}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[#7E8A99]">
                    <ImageIcon className="w-8 h-8" />
                  </div>
                )}
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium">
                    <span
                      className={
                        item.type === "lost" ? "text-[#FF6B35]" : "text-[#22C55E]"
                      }
                    >
                      {item.type === "lost" ? "Lost" : "Found"}
                    </span>
                    <span aria-hidden="true" className="text-[#7E8A99]">
                      ·
                    </span>
                    <span className="text-[#7E8A99] tabular-nums">
                      {item.date}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-base font-semibold text-white line-clamp-1">
                    {item.title}
                  </h3>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-[#9AA5B4]">
                    <MapPin className="w-3.5 h-3.5 shrink-0 text-[#7E8A99]" />
                    <span className="truncate">{item.location}</span>
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => onSelectItem(item)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2D3340] hover:bg-[#353C4B] active:scale-[0.98] text-xs font-semibold text-[#1E90FF] transition-all"
                  >
                    <Eye className="w-4 h-4" />
                    <span>View</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2D3340] hover:bg-[#FF4444]/15 active:scale-[0.98] text-xs font-semibold text-[#FF6B6B] transition-all"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Listing"
        message={`Are you sure you want to permanently delete "${deleteTarget?.title || ""}"?`}
        confirmLabel="Delete"
        destructive
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  );
};
