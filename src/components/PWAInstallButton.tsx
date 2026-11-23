import React, { useState } from "react";
import { Download, Smartphone, X } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";

interface PWAInstallButtonProps {
  variant?: "card" | "compact";
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = "compact",
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    if (variant === "card") {
      return (
        <button
          type="button"
          onClick={install}
          className="w-full min-h-[56px] p-4 flex items-center justify-between gap-3.5 hover:bg-white/5 transition-colors text-left"
        >
          <span className="flex items-center gap-3.5">
            <Download className="w-5 h-5 text-[#22C55E] shrink-0" />
            <span>
              <span className="block text-sm font-medium text-white">
                Install Recover Me App
              </span>
              <span className="block text-xs text-[#7E8A99]">
                Add to home screen for full-screen Android &amp; desktop access
              </span>
            </span>
          </span>
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={install}
        className="min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-[#22C55E]/15 border border-[#22C55E]/40 hover:bg-[#22C55E]/25 px-3.5 py-2 text-xs font-semibold text-[#4ADE80] transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-4 h-4" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS || variant === "card") {
    return (
      <>
        {variant === "card" ? (
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="w-full min-h-[56px] p-4 flex items-center justify-between gap-3.5 hover:bg-white/5 transition-colors text-left"
          >
            <span className="flex items-center gap-3.5">
              <Smartphone className="w-5 h-5 text-[#1E90FF] shrink-0" />
              <span>
                <span className="block text-sm font-medium text-white">
                  Install on Home Screen
                </span>
                <span className="block text-xs text-[#7E8A99]">
                  {isIOS
                    ? "Add to iPhone / iPad home screen via Safari"
                    : "Run as a standalone app from your browser menu"}
                </span>
              </span>
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#242936] border border-white/10 hover:bg-[#2D3340] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            <Smartphone className="w-3.5 h-3.5 text-[#1E90FF]" />
            <span>Install App</span>
          </button>
        )}

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-[#242936] border border-white/10 p-6 shadow-2xl pb-safe">
              <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-4 sm:hidden" />
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-lg font-bold text-white">
                  Install Recover Me
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close install instructions"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#7E8A99] hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {isIOS ? (
                <ol className="mt-3 space-y-2 text-sm text-[#CBD5E1] list-decimal list-inside">
                  <li>
                    Tap the <strong className="text-white">Share</strong> button
                    in the Safari toolbar.
                  </li>
                  <li>
                    Scroll down and choose{" "}
                    <strong className="text-white">Add to Home Screen</strong>.
                  </li>
                </ol>
              ) : (
                <ol className="mt-3 space-y-2 text-sm text-[#CBD5E1] list-decimal list-inside">
                  <li>
                    Open your browser menu (<strong className="text-white">⋮</strong>).
                  </li>
                  <li>
                    Select{" "}
                    <strong className="text-white">
                      Install app / Add to Home screen
                    </strong>
                    .
                  </li>
                </ol>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#1E90FF] hover:bg-[#187CE0] text-sm font-semibold text-white transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
