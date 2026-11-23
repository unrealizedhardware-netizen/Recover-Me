import React, { useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { validateReportForm } from "../../utils/validation";
import { dataService } from "../services/dataService";
import type { AppUser, ItemType } from "../types";

interface ReportItemModalProps {
  open: boolean;
  initialType: ItemType;
  currentUser: AppUser;
  onClose: () => void;
  onCreated: () => void;
}

function formatDateInput(text: string): string {
  const cleaned = text.replace(/\D/g, "");
  if (cleaned.length <= 2) return cleaned;
  if (cleaned.length <= 4) return `${cleaned.slice(0, 2)}-${cleaned.slice(2)}`;
  return `${cleaned.slice(0, 2)}-${cleaned.slice(2, 4)}-${cleaned.slice(4, 8)}`;
}

function formatPhoneInput(text: string): string {
  const cleaned = text.replace(/\D/g, "");
  if (!cleaned) return "";
  let digits = cleaned;
  if (digits.startsWith("92")) {
    digits = "0" + digits.slice(2);
  } else if (!digits.startsWith("0")) {
    digits = "0" + digits;
  }
  const rest = digits.slice(1);
  if (rest.length >= 3) {
    return `0${rest.slice(0, 3)}-${rest.slice(3, 10)}`;
  }
  return `0${rest}`;
}

export const ReportItemModal: React.FC<ReportItemModalProps> = ({
  open,
  initialType,
  currentUser,
  onClose,
  onCreated,
}) => {
  const [type, setType] = useState<ItemType>(initialType);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [date, setDate] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  React.useEffect(() => {
    if (open) {
      setType(initialType);
      setError("");
    }
  }, [open, initialType]);

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (!selected.length) return;
    const remaining = 3 - files.length;
    const nextFiles = [...files, ...selected.slice(0, remaining)].slice(0, 3);
    setFiles(nextFiles);
    setPreviews(nextFiles.map((file) => URL.createObjectURL(file)));
    e.target.value = "";
  };

  const removePhoto = (index: number) => {
    const nextFiles = files.filter((_, i) => i !== index);
    setFiles(nextFiles);
    setPreviews(nextFiles.map((file) => URL.createObjectURL(file)));
  };

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setLocation("");
    setDate("");
    setContactPhone("");
    setFiles([]);
    setPreviews([]);
    setError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const requiredFields =
      type === "lost"
        ? [title, description, location, contactPhone]
        : [title, location, contactPhone];

    const validationError = validateReportForm({
      requiredFields,
      imageCount: files.length,
      contactPhone,
      date: date || undefined,
    });

    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      await dataService.createReport({
        type,
        user: currentUser,
        title,
        description,
        location,
        date,
        contactPhone,
        files,
      });
      resetForm();
      onCreated();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to submit report.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/75 backdrop-blur-sm p-0 md:p-4"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full md:max-w-xl h-[92dvh] md:h-auto md:max-h-[90vh] rounded-t-3xl md:rounded-2xl bg-[#242936] border-t md:border border-white/10 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Mobile Grab Handle + Sheet Header */}
        <div className="shrink-0 px-5 sm:px-6 pt-3 pb-4 border-b border-white/10">
          <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-3 md:hidden" />
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-white">
                Report {type === "lost" ? "Lost" : "Found"} Item
              </h2>
              <p className="text-xs text-[#7E8A99] mt-0.5">
                Include 2–3 clear photos to help the community verify ownership.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#7E8A99] hover:text-white hover:bg-white/5"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Independently Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 sm:px-6 py-5 space-y-4">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#1A1D26] border border-white/10">
            <button
              type="button"
              onClick={() => setType("lost")}
              className={`min-h-[42px] rounded-lg text-xs font-semibold transition-colors ${
                type === "lost"
                  ? "bg-[#FF6B35] text-white"
                  : "text-[#7E8A99] hover:text-white"
              }`}
            >
              Lost Item
            </button>
            <button
              type="button"
              onClick={() => setType("found")}
              className={`min-h-[42px] rounded-lg text-xs font-semibold transition-colors ${
                type === "found"
                  ? "bg-[#22C55E] text-white"
                  : "text-[#7E8A99] hover:text-white"
              }`}
            >
              Found Item
            </button>
          </div>

          {error && (
            <div className="rounded-xl border border-[#FF4444]/60 bg-[#FF4444]/10 p-3 text-sm text-[#FFB4B4]">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#9AA5B4] mb-1.5">
              {type === "lost" ? "Item Name *" : "Item Summary *"}
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                type === "lost"
                  ? "e.g., iPhone 14 Pro"
                  : "e.g., Brown Leather Wallet & Student ID"
              }
              className="w-full min-h-[46px] rounded-xl bg-[#2D3340] border border-white/10 px-4 py-2.5 text-sm text-white placeholder-[#7E8A99] focus:outline-none focus:border-[#1E90FF]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#9AA5B4] mb-1.5">
              {type === "lost" ? "Description *" : "Additional Details (Optional)"}
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Color, brand, distinguishing marks..."
              className="w-full rounded-xl bg-[#2D3340] border border-white/10 px-4 py-2.5 text-sm text-white placeholder-[#7E8A99] focus:outline-none focus:border-[#1E90FF]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#9AA5B4] mb-1.5">
                {type === "lost" ? "Location Lost *" : "Location Found *"}
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Main Library 2nd Floor"
                className="w-full min-h-[46px] rounded-xl bg-[#2D3340] border border-white/10 px-4 py-2.5 text-sm text-white placeholder-[#7E8A99] focus:outline-none focus:border-[#1E90FF]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#9AA5B4] mb-1.5">
                Date (DD-MM-YYYY)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={date}
                maxLength={10}
                onChange={(e) => setDate(formatDateInput(e.target.value))}
                placeholder="DD-MM-YYYY"
                className="w-full min-h-[46px] rounded-xl bg-[#2D3340] border border-white/10 px-4 py-2.5 text-sm text-white placeholder-[#7E8A99] tabular-nums focus:outline-none focus:border-[#1E90FF]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#9AA5B4] mb-1.5">
              Contact Phone * (03xx-xxxxxxx)
            </label>
            <input
              type="tel"
              inputMode="tel"
              value={contactPhone}
              maxLength={12}
              onChange={(e) => setContactPhone(formatPhoneInput(e.target.value))}
              placeholder="03xx-xxxxxxx"
              className="w-full min-h-[46px] rounded-xl bg-[#2D3340] border border-white/10 px-4 py-2.5 text-sm text-white placeholder-[#7E8A99] tabular-nums focus:outline-none focus:border-[#1E90FF]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#9AA5B4] mb-2">
              Photos * (Minimum 2, Maximum 3)
            </label>

            {previews.length > 0 && (
              <div className="flex flex-wrap gap-3 mb-3">
                {previews.map((src, idx) => (
                  <div key={idx} className="relative w-24 h-24 rounded-xl overflow-hidden bg-[#2D3340]">
                    <img
                      src={src}
                      alt={`Upload preview ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removePhoto(idx)}
                      aria-label="Remove photo"
                      className="absolute top-1 right-1 w-7 h-7 rounded-full bg-[#FF4444] text-white flex items-center justify-center"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {files.length < 3 && (
              <label className="min-h-[52px] flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#1E90FF]/60 bg-[#2D3340]/60 hover:bg-[#2D3340] px-4 py-3 text-sm font-medium text-[#1E90FF] cursor-pointer transition-colors">
                <ImagePlus className="w-4 h-4" />
                <span>
                  {files.length === 0
                    ? "Select Photos (Min 2)"
                    : `Add More Photos (${files.length}/3)`}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            )}
          </div>
        </div>

        {/* Sticky Bottom Sheet Footer */}
        <div className="shrink-0 px-5 sm:px-6 py-3.5 pb-safe border-t border-white/10 bg-[#242936] flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#2D3340] text-sm font-medium text-slate-200 hover:bg-[#363E4E]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="flex-1 min-h-[46px] px-6 py-2.5 rounded-xl bg-[#1E90FF] hover:bg-[#187CE0] text-sm font-semibold text-white disabled:opacity-60 active:scale-[0.98] transition-transform"
          >
            {submitting ? "Submitting..." : "Submit Report"}
          </button>
        </div>
      </form>
    </div>
  );
};
