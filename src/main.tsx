import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import { App } from "./App";
import "./index.css";

interface RecoverMeGlobals {
  __recoverMeRoots?: WeakMap<HTMLElement, Root>;
  __recoverMeSwRegistered?: boolean;
}

const globals = globalThis as typeof globalThis & RecoverMeGlobals;

if (import.meta.env.PROD && !globals.__recoverMeSwRegistered) {
  globals.__recoverMeSwRegistered = true;
  registerSW({ immediate: true });
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "Something went wrong.",
    };
  }

  componentDidCatch(error: Error) {
    console.error("Recover Me UI error:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#1A1D26] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl border border-white/10 bg-[#252B37] p-6 text-center space-y-4">
            <h1 className="text-lg font-bold">Unable to load view</h1>
            <p className="text-sm text-[#9AA5B4]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-[#1E90FF] hover:bg-[#187CE0] px-5 py-2.5 text-sm font-semibold text-white transition-colors"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const rootEl = document.getElementById("root");
if (rootEl) {
  if (!globals.__recoverMeRoots) {
    globals.__recoverMeRoots = new WeakMap<HTMLElement, Root>();
  }

  let root = globals.__recoverMeRoots.get(rootEl);
  if (!root) {
    rootEl.replaceChildren();
    root = createRoot(rootEl);
    globals.__recoverMeRoots.set(rootEl, root);
  }

  root.render(
    <React.StrictMode>
      <div id="recover-me-shell" className="min-h-[100dvh] bg-[#1A1D26]">
        <AppErrorBoundary>
          <App />
        </AppErrorBoundary>
      </div>
    </React.StrictMode>,
  );
}

