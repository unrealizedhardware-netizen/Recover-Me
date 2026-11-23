import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  User as UserIcon,
  X,
} from "lucide-react";
import { dataService } from "../services/dataService";
import type { AppUser, ReportItem } from "../types";

interface ItemDetailModalProps {
  item: ReportItem | null;
  currentUser: AppUser;
  onClose: () => void;
  onStartChat: (item: ReportItem, ownerName: string) => void;
}

export const ItemDetailModal: React.FC<ItemDetailModalProps> = ({
  item,
  currentUser,
  onClose,
  onStartChat,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [posterName, setPosterName] = useState("");

  useEffect(() => {
    setActiveIndex(0);
    setLightboxOpen(false);
    if (!item) return;

    if (item.userName) {
      setPosterName(item.userName);
      return;
    }

    let cancelled = false;
    dataService.getPosterInfo(item.userId).then((info) => {
      if (!cancelled) setPosterName(info.name);
    });
    return () => {
      cancelled = true;
    };
  }, [item]);

  if (!item) return null;

  const images = item.imageUrls || [];
  const isLost = item.type === "lost";
  const isOwnPost = currentUser.uid === item.userId;

  return (
    <div className="flex flex-col h-full md:h-auto md:space-y-6">
      {/* Desktop Top Bar Back Action */}
      <div className="hidden md:flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#242936] border border-white/10 hover:bg-[#2D3340] px-4 py-2 text-sm font-medium text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Listings</span>
        </button>

        <span
          className={`text-xs font-semibold uppercase tracking-wider ${
            isLost ? "text-[#FF6B35]" : "text-[#22C55E]"
          }`}
        >
          {isLost ? "Lost Item" : "Found Item"}
        </span>
      </div>

      {/* Scrollable Content on Mobile, 2-Column Grid on Desktop */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain md:overflow-visible -mx-4 px-4 sm:-mx-6 sm:px-6 md:mx-0 md:px-0">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-6 items-stretch pb-6 md:pb-0">
          {/* Image Gallery */}
          <div className="lg:col-span-7 -mx-4 sm:mx-0 md:rounded-2xl bg-[#242936] border-b md:border border-white/10 overflow-hidden flex flex-col">
            <div className="relative aspect-[4/3] bg-[#1A1D26]">
              {images.length > 0 ? (
                <>
                  {/* Mobile Horizontal Snap Carousel */}
                  <div
                    className="flex md:hidden w-full h-full overflow-x-auto snap-x snap-mandatory no-scrollbar"
                    onScroll={(e) => {
                      const el = e.currentTarget;
                      if (el.clientWidth > 0) {
                        const idx = Math.round(el.scrollLeft / el.clientWidth);
                        setActiveIndex(idx);
                      }
                    }}
                  >
                    {images.map((url, idx) => (
                      <div
                        key={idx}
                        className="w-full h-full shrink-0 snap-center"
                        onClick={() => {
                          setActiveIndex(idx);
                          setLightboxOpen(true);
                        }}
                      >
                        <img
                          src={url}
                          alt={`${item.title} photo ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ))}
                  </div>

                  {/* Desktop Interactive Photo */}
                  <img
                    src={images[activeIndex]}
                    alt={`${item.title} photo ${activeIndex + 1}`}
                    referrerPolicy="no-referrer"
                    onClick={() => setLightboxOpen(true)}
                    className="hidden md:block w-full h-full object-cover cursor-zoom-in"
                  />

                  {images.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveIndex((prev) =>
                            prev === 0 ? images.length - 1 : prev - 1,
                          )
                        }
                        aria-label="Previous photo"
                        className="hidden md:flex absolute left-3 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveIndex((prev) => (prev + 1) % images.length)
                        }
                        aria-label="Next photo"
                        className="hidden md:flex absolute right-3 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                      <div className="absolute bottom-3 right-3 rounded-lg bg-black/70 px-3 py-1 text-xs font-medium text-white tabular-nums">
                        {activeIndex + 1} / {images.length}
                      </div>
                    </>
                  )}
                </>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#7E8A99]">
                  <ImageIcon className="w-12 h-12" />
                  <span className="text-sm">No photos provided</span>
                </div>
              )}
            </div>

            {images.length > 1 && (
              <div className="hidden md:flex items-center gap-3 p-4 border-t border-white/10 overflow-x-auto">
                {images.map((url, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`w-20 h-16 rounded-lg overflow-hidden border-2 shrink-0 transition-colors ${
                      idx === activeIndex
                        ? "border-[#1E90FF]"
                        : "border-transparent opacity-60 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={url}
                      alt={`Thumbnail ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Details & Contact */}
          <div className="lg:col-span-5 rounded-2xl bg-[#242936] border border-white/10 p-5 sm:p-6 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div>
                <div className="flex items-center gap-2 text-xs font-medium mb-1.5">
                  <span className={isLost ? "text-[#FF6B35]" : "text-[#22C55E]"}>
                    {isLost ? "Lost Item" : "Found Item"}
                  </span>
                  <span aria-hidden="true" className="text-[#7E8A99]">
                    ·
                  </span>
                  <span className="text-[#7E8A99] tabular-nums">
                    {item.date || "Recently"}
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-bold text-white leading-snug">
                  {item.title}
                </h1>
                {item.description && (
                  <p className="mt-3 text-sm text-[#CBD5E1] leading-relaxed">
                    {item.description}
                  </p>
                )}
              </div>

              <div className="space-y-3 pt-4 border-t border-white/10 text-sm">
                <div className="flex items-center justify-between gap-4">
                  <span className="inline-flex items-center gap-2 text-[#7E8A99]">
                    <Calendar className="w-4 h-4" />
                    <span>{isLost ? "Date Lost" : "Date Found"}</span>
                  </span>
                  <span className="font-medium text-white tabular-nums">
                    {item.date || "Recently"}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="inline-flex items-center gap-2 text-[#7E8A99]">
                    <MapPin className="w-4 h-4" />
                    <span>Location</span>
                  </span>
                  <span className="font-medium text-white text-right">
                    {item.location}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="inline-flex items-center gap-2 text-[#7E8A99]">
                    <UserIcon className="w-4 h-4" />
                    <span>Posted By</span>
                  </span>
                  <span className="font-medium text-white">
                    {posterName || "Community Member"}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2.5 pt-4 border-t border-white/10">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#7E8A99]">
                Contact Information
              </p>

              {item.contactPhone && (
                <a
                  href={`tel:${item.contactPhone}`}
                  className="min-h-[48px] flex items-center gap-3 rounded-xl bg-[#2D3340] hover:bg-[#353C4B] px-4 py-3 text-sm text-white transition-colors"
                >
                  <Phone className="w-4 h-4 text-[#1E90FF] shrink-0" />
                  <span className="tabular-nums font-medium">{item.contactPhone}</span>
                </a>
              )}

              {item.userEmail && (
                <a
                  href={`mailto:${item.userEmail}`}
                  className="min-h-[48px] flex items-center gap-3 rounded-xl bg-[#2D3340] hover:bg-[#353C4B] px-4 py-3 text-sm text-white transition-colors"
                >
                  <Mail className="w-4 h-4 text-[#1E90FF] shrink-0" />
                  <span className="truncate font-medium">{item.userEmail}</span>
                </a>
              )}

              {!isOwnPost && (
                <button
                  type="button"
                  onClick={() =>
                    onStartChat(item, posterName || item.userEmail || "Owner")
                  }
                  className="hidden md:inline-flex w-full min-h-[48px] mt-2 items-center justify-center gap-2 rounded-xl bg-[#1E90FF] hover:bg-[#187CE0] px-5 py-3 text-sm font-semibold text-white transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Chat with Owner</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Sticky Bottom Thumb Action Bar */}
      {!isOwnPost && (
        <div className="md:hidden shrink-0 -mx-4 px-4 pt-3 pb-3 pb-safe bg-[#1A1D26]/95 backdrop-blur-md border-t border-white/10 flex items-center gap-2.5">
          {item.contactPhone && (
            <a
              href={`tel:${item.contactPhone}`}
              aria-label="Call owner"
              className="min-h-[48px] min-w-[48px] px-4 rounded-xl bg-[#242936] border border-white/10 flex items-center justify-center gap-2 text-sm font-semibold text-[#1E90FF] active:scale-95 transition-transform"
            >
              <Phone className="w-4 h-4" />
              <span>Call</span>
            </a>
          )}
          <button
            type="button"
            onClick={() =>
              onStartChat(item, posterName || item.userEmail || "Owner")
            }
            className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E90FF] active:scale-[0.98] px-5 py-3 text-sm font-semibold text-white transition-transform"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Chat with Owner</span>
          </button>
        </div>
      )}

      {/* Fullscreen Lightbox */}
      {lightboxOpen && images[activeIndex] && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close image preview"
            className="absolute top-4 right-4 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={images[activeIndex]}
            alt={item.title}
            referrerPolicy="no-referrer"
            className="max-h-[88vh] max-w-[92vw] object-contain rounded-xl"
          />
        </div>
      )}
    </div>
  );
};
