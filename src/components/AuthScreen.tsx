import React, { useState } from "react";
import { Eye, EyeOff, Shield, UserCheck } from "lucide-react";
import { validateLoginForm, validateSignupForm } from "../../utils/validation";
import { dataService } from "../services/dataService";
import type { AppUser } from "../types";

interface AuthScreenProps {
  onSignedIn?: (user: AppUser) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onSignedIn }) => {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [needsVerification, setNeedsVerification] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setNeedsVerification(false);

    const validationError = validateLoginForm(email, password);
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    try {
      const user = await dataService.signIn(email, password);
      onSignedIn?.(user);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unable to log in.";
      if (msg === "EMAIL_NOT_VERIFIED") {
        setNeedsVerification(true);
        setError("Your email address is not verified yet. Check your inbox or resend the verification email.");
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");

    const validationError = validateSignupForm({
      firstName,
      lastName,
      email,
      password,
      confirmPassword,
    });
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    try {
      const result = await dataService.signUp(email, password, firstName, lastName);
      if (result.verificationSent) {
        setNotice(result.message);
        setMode("login");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to sign up.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setError("");
    setNotice("");
    if (!email.trim()) {
      setError("Please enter your email address first.");
      return;
    }
    setLoading(true);
    try {
      await dataService.resetPassword(email);
      setNotice(`Password reset instructions prepared for ${email.trim()}.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to reset password.");
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    setError("");
    setLoading(true);
    try {
      const msg = await dataService.resendVerification();
      setNotice(msg);
      setNeedsVerification(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not resend verification email.");
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = (asAdmin: boolean) => {
    setError("");
    const user = dataService.quickDemoSignIn(asAdmin);
    onSignedIn?.(user);
  };

  const handleGoogleSignIn = async () => {
    setError("");
    setNotice("");
    setNeedsVerification(false);
    setLoading(true);
    try {
      const user = await dataService.signInWithGoogle();
      onSignedIn?.(user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to sign in with Google.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-[100dvh] w-full overflow-hidden bg-[#1A1D26] text-white flex flex-col items-center justify-center px-4 py-3 sm:p-6 pt-safe pb-safe">
      <div className="w-full max-w-4xl max-h-full grid grid-cols-1 lg:grid-cols-12 lg:rounded-2xl lg:bg-[#242936] lg:border lg:border-white/10 lg:overflow-hidden lg:shadow-2xl items-stretch">
        {/* Desktop Left Brand Column */}
        <div className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-[#1F2430] border-r border-white/10 p-7">
          <div>
            <p className="text-sm font-semibold tracking-tight text-[#1E90FF]">
              Recover Me
            </p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
              Community Lost &amp; Found
            </h1>
            <p className="mt-3 text-sm text-[#9AA5B4] leading-relaxed">
              Report misplaced belongings, browse verified found items nearby, and coordinate safe returns in real time.
            </p>
          </div>

          <div className="space-y-4 pt-6 border-t border-white/10">
            <p className="text-xs text-[#7E8A99] leading-relaxed">
              2–3 photo verification · Direct owner messaging · Installable across mobile and desktop
            </p>
            {!dataService.isRemoteMode && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-300">
                  Instant Preview Access
                </p>
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => handleDemoLogin(false)}
                    className="min-h-[42px] w-full flex items-center justify-center gap-2 rounded-xl bg-[#2D3340] hover:bg-[#363E4E] border border-white/10 px-4 py-2 text-sm font-medium text-white transition-colors whitespace-nowrap"
                  >
                    <UserCheck className="w-4 h-4 text-[#1E90FF]" />
                    <span>Continue as Member</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDemoLogin(true)}
                    className="min-h-[42px] w-full flex items-center justify-center gap-2 rounded-xl bg-[#2D3340] hover:bg-[#363E4E] border border-white/10 px-4 py-2 text-sm font-medium text-slate-200 transition-colors whitespace-nowrap"
                  >
                    <Shield className="w-4 h-4 text-[#22C55E]" />
                    <span>Continue as Admin</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Auth Card / Form Column */}
        <div className="lg:col-span-7 w-full max-w-md mx-auto lg:max-w-none rounded-2xl lg:rounded-none bg-[#242936] border border-white/10 lg:border-0 p-4 sm:p-7 flex flex-col justify-center max-h-[calc(100dvh-1.5rem)] lg:max-h-[calc(100dvh-3rem)] overflow-y-auto no-scrollbar">
          {/* Mobile Compact Header */}
          <div className="lg:hidden flex items-baseline justify-between gap-2 mb-3">
            <span className="text-sm font-bold tracking-tight text-[#1E90FF]">
              Recover Me
            </span>
            <span className="text-xs text-[#7E8A99]">
              Community Lost &amp; Found
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="min-w-0">
              <h2 className="text-xl sm:text-2xl font-bold text-white truncate">
                {mode === "login" ? "Welcome Back" : "Create Account"}
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm text-[#7E8A99] truncate">
                {mode === "login"
                  ? "Sign in to your account"
                  : "Join with your email address"}
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#1A1D26] border border-white/10 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError("");
                }}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  mode === "login"
                    ? "bg-[#1E90FF] text-white"
                    : "text-[#7E8A99] hover:text-white"
                }`}
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setError("");
                }}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  mode === "signup"
                    ? "bg-[#1E90FF] text-white"
                    : "text-[#7E8A99] hover:text-white"
                }`}
              >
                Sign Up
              </button>
            </div>
          </div>

          {error && (
            <div className="mb-3 rounded-xl border border-[#FF4444]/60 bg-[#FF4444]/10 p-3 text-xs sm:text-sm text-[#FFB4B4]">
              <p>{error}</p>
              {needsVerification && (
                <button
                  type="button"
                  onClick={handleResendVerification}
                  className="mt-1.5 text-xs font-semibold text-[#1E90FF] hover:underline"
                >
                  Resend verification email
                </button>
              )}
            </div>
          )}

          {notice && (
            <div className="mb-3 rounded-xl border border-[#22C55E]/50 bg-[#22C55E]/10 p-3 text-xs sm:text-sm text-emerald-200">
              {notice}
            </div>
          )}

          {mode === "login" ? (
            <form onSubmit={handleLogin} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#9AA5B4] mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  className="w-full min-h-[44px] rounded-xl bg-[#2D3340] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder-[#7E8A99] focus:outline-none focus:border-[#1E90FF]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#9AA5B4] mb-1">
                  Password
                </label>
                <div className="relative flex items-center">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    className="w-full min-h-[44px] rounded-xl bg-[#2D3340] border border-white/10 pl-3.5 pr-11 py-2.5 text-sm text-white placeholder-[#7E8A99] focus:outline-none focus:border-[#1E90FF]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-1 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#7E8A99] hover:text-white"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-xs font-medium text-[#1E90FF] hover:underline py-0.5"
                >
                  Forgot Password?
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[46px] rounded-xl bg-[#1E90FF] hover:bg-[#187CE0] active:scale-[0.99] text-sm font-semibold text-white transition-all disabled:opacity-60"
              >
                {loading ? "Signing in..." : "Log In"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleSignUp} className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-[#9AA5B4] mb-1">
                    First Name
                  </label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="First name"
                    className="w-full min-h-[42px] rounded-xl bg-[#2D3340] border border-white/10 px-3 py-2 text-sm text-white placeholder-[#7E8A99] focus:outline-none focus:border-[#1E90FF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#9AA5B4] mb-1">
                    Last Name
                  </label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Last name"
                    className="w-full min-h-[42px] rounded-xl bg-[#2D3340] border border-white/10 px-3 py-2 text-sm text-white placeholder-[#7E8A99] focus:outline-none focus:border-[#1E90FF]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#9AA5B4] mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full min-h-[42px] rounded-xl bg-[#2D3340] border border-white/10 px-3.5 py-2 text-sm text-white placeholder-[#7E8A99] focus:outline-none focus:border-[#1E90FF]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#9AA5B4] mb-1">
                  Password (min 6 characters)
                </label>
                <div className="relative flex items-center">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a password"
                    className="w-full min-h-[42px] rounded-xl bg-[#2D3340] border border-white/10 pl-3.5 pr-11 py-2 text-sm text-white placeholder-[#7E8A99] focus:outline-none focus:border-[#1E90FF]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-1 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#7E8A99] hover:text-white"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#9AA5B4] mb-1">
                  Confirm Password
                </label>
                <div className="relative flex items-center">
                  <input
                    type={showConfirm ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className="w-full min-h-[42px] rounded-xl bg-[#2D3340] border border-white/10 pl-3.5 pr-11 py-2 text-sm text-white placeholder-[#7E8A99] focus:outline-none focus:border-[#1E90FF]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                    className="absolute right-1 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#7E8A99] hover:text-white"
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[46px] mt-1 rounded-xl bg-[#1E90FF] hover:bg-[#187CE0] active:scale-[0.99] text-sm font-semibold text-white transition-all disabled:opacity-60"
              >
                {loading ? "Creating account..." : "Create Account"}
              </button>
            </form>
          )}

          {dataService.isRemoteMode && (
            <div className="mt-3.5">
              <div className="relative flex items-center justify-center mb-3">
                <div className="border-t border-white/10 w-full" />
                <span className="px-2.5 text-[11px] text-[#7E8A99] bg-[#242936] shrink-0">
                  or
                </span>
                <div className="border-t border-white/10 w-full" />
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleSignIn}
                className="w-full min-h-[44px] flex items-center justify-center gap-2.5 rounded-xl bg-[#2D3340] hover:bg-[#353D4D] active:scale-[0.99] border border-white/10 px-4 py-2 text-sm font-medium text-white transition-all disabled:opacity-60"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>
            </div>
          )}

          {/* Mobile Compact Quick Access (when Firebase isn't configured) */}
          {!dataService.isRemoteMode && (
            <div className="lg:hidden mt-4 pt-3.5 border-t border-white/10">
              <p className="text-[11px] font-medium text-[#7E8A99] mb-2 text-center">
                Quick Preview Access
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleDemoLogin(false)}
                  className="min-h-[40px] flex items-center justify-center gap-1.5 rounded-xl bg-[#2D3340] active:scale-[0.98] border border-white/10 px-3 py-2 text-xs font-medium text-white transition-transform whitespace-nowrap"
                >
                  <UserCheck className="w-3.5 h-3.5 text-[#1E90FF] shrink-0" />
                  <span>Member</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDemoLogin(true)}
                  className="min-h-[40px] flex items-center justify-center gap-1.5 rounded-xl bg-[#2D3340] active:scale-[0.98] border border-white/10 px-3 py-2 text-xs font-medium text-slate-200 transition-transform whitespace-nowrap"
                >
                  <Shield className="w-3.5 h-3.5 text-[#22C55E] shrink-0" />
                  <span>Admin</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

