import React from "react";
import { Image as ImageIcon, MapPin, Plus, Search } from "lucide-react";
import type { ItemType, ReportItem } from "../types";

interface ItemGridProps {
  title: string;
  subtitle: string;
  items: ReportItem[];
  searchQuery: string;
  onSearchChange: (value: string) => void;
  typeFilter: "all" | ItemType;
  onTypeFilterChange?: (next: "all" | ItemType) => void;
  showTypeFilter?: boolean;
  reportActionType?: ItemType;
  onReportClick?: (type: ItemType) => void;
  onSelectItem: (item: ReportItem) => void;
}

export const ItemGrid: React.FC<ItemGridProps> = ({
  title,
  subtitle,
  items,
  searchQuery,
  onSearchChange,
  typeFilter,
  onTypeFilterChange,
  showTypeFilter = false,
  reportActionType,
  onReportClick,
  onSelectItem,
}) => {
  const filtered = items.filter((item) => {
    const matchesType = typeFilter === "all" || item.type === typeFilter;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return matchesType;
    return (
      matchesType &&
      (item.title.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        (item.description || "").toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-4 md:space-y-6 pb-20 md:pb-0">
      {/* Desktop Header + Controls */}
      <div className="hidden md:flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            {title}
          </h1>
          <p className="mt-1 text-sm text-[#7E8A99]">
            {subtitle} <span aria-hidden="true">·</span>{" "}
            <span className="tabular-nums text-slate-300 font-medium">
              {filtered.length} {filtered.length === 1 ? "report" : "reports"}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-3">
          {showTypeFilter && onTypeFilterChange && (
            <div
              className="flex items-center gap-1 p-1 rounded-xl bg-[#242936] border border-white/10"
              role="group"
              aria-label="Filter reports by type"
            >
              {(["all", "lost", "found"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => onTypeFilterChange(option)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors whitespace-nowrap shrink-0 ${
                    typeFilter === option
                      ? "bg-[#1E90FF] text-white"
                      : "text-[#7E8A99] hover:text-white"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          )}

          {reportActionType && onReportClick && (
            <button
              type="button"
              onClick={() => onReportClick(reportActionType)}
              className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 ${
                reportActionType === "lost"
                  ? "bg-[#FF6B35] hover:bg-[#EA5B28]"
                  : "bg-[#22C55E] hover:bg-[#19AF50]"
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>Report {reportActionType === "lost" ? "Lost" : "Found"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Search + Mobile Filter Strip */}
      <div className="space-y-3">
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-[#7E8A99] absolute left-3.5 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search items, brands, or locations..."
            className="w-full min-h-[44px] md:min-h-[48px] rounded-xl bg-[#242936] border border-white/10 pl-10 pr-4 py-2.5 text-sm text-white placeholder-[#7E8A99] focus:outline-none focus:border-[#1E90FF]"
          />
        </div>

        <div className="flex md:hidden items-center justify-between gap-3">
          {showTypeFilter && onTypeFilterChange ? (
            <div
              className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#242936] border border-white/10 flex-1"
              role="group"
              aria-label="Filter reports by type"
            >
              {(["all", "lost", "found"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => onTypeFilterChange(option)}
                  className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold capitalize transition-colors whitespace-nowrap ${
                    typeFilter === option
                      ? "bg-[#1E90FF] text-white"
                      : "text-[#7E8A99]"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          ) : (
            <span className="text-xs text-[#7E8A99]">{subtitle}</span>
          )}
          <span className="text-xs text-[#9AA5B4] tabular-nums shrink-0 font-medium">
            {filtered.length} {filtered.length === 1 ? "item" : "items"}
          </span>
        </div>
      </div>

      {/* Feed Grid: Compact 2-col native app cards on mobile, 3-4 col gallery on desktop */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#242936] border border-white/10 py-14 px-6 text-center">
          <p className="text-base font-semibold text-white">
            {searchQuery ? "No matching reports found" : "No active reports yet"}
          </p>
          <p className="mt-1 text-sm text-[#7E8A99]">
            {searchQuery
              ? "Try a different keyword or clear your search filter."
              : "Be the first to post a lost or found report in the community."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5">
          {filtered.map((item) => (
            <button
              key={`${item.type}-${item.id}`}
              type="button"
              onClick={() => onSelectItem(item)}
              className="group text-left rounded-2xl bg-[#242936] border border-white/10 hover:border-[#1E90FF]/60 active:scale-[0.98] overflow-hidden transition-all duration-150 flex flex-col focus-visible:outline-2 focus-visible:outline-[#1E90FF]"
            >
              <div className="relative aspect-square sm:aspect-[4/3] w-full bg-[#2D3340] overflow-hidden">
                {item.imageUrls[0] ? (
                  <img
                    src={item.imageUrls[0]}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-[#7E8A99]">
                    <ImageIcon className="w-7 h-7" />
                    <span className="text-[11px]">No photo</span>
                  </div>
                )}
              </div>

              <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-medium">
                    <span
                      className={
                        item.type === "lost" ? "text-[#FF6B35]" : "text-[#22C55E]"
                      }
                    >
                      {item.type === "lost" ? "Lost" : "Found"}
                    </span>
                    {item.date && (
                      <>
                        <span aria-hidden="true" className="text-[#7E8A99]">
                          ·
                        </span>
                        <span className="text-[#7E8A99] tabular-nums truncate">
                          {item.date}
                        </span>
                      </>
                    )}
                  </div>
                  <h2 className="mt-1 text-sm sm:text-base font-semibold text-white line-clamp-1">
                    {item.title}
                  </h2>
                </div>

                <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-[#9AA5B4]">
                  <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 text-[#7E8A99]" />
                  <span className="truncate">{item.location}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
