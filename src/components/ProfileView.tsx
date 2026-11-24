import React, { useState } from "react";
import { Camera, LogOut, Mail, MessageSquare, Trash2, User as UserIcon } from "lucide-react";
import { dataService } from "../services/dataService";
import type { AppUser } from "../types";
import { ConfirmModal } from "./ConfirmModal";
import { PWAInstallButton } from "./PWAInstallButton";

interface ProfileViewProps {
  currentUser: AppUser;
  onUserUpdated: (next: AppUser) => void;
  onOpenChats: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  currentUser,
  onUserUpdated,
  onOpenChats,
}) => {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [needsReauthPassword, setNeedsReauthPassword] = useState(false);
  const [reauthPassword, setReauthPassword] = useState("");
  const [modalError, setModalError] = useState("");
  const [busy, setBusy] = useState(false);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setUploading(true);
    try {
      const photoURL = await dataService.updateProfilePhoto(currentUser, file);
      onUserUpdated({ ...currentUser, photoURL });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update photo.");
    } finally {
      setUploading(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    try {
      await dataService.signOut();
    } finally {
      setBusy(false);
      setConfirmLogout(false);
    }
  };

  const handleDeleteAccount = async () => {
    setBusy(true);
    setError("");
    setModalError("");
    try {
      await dataService.deleteAccount(
        currentUser,
        needsReauthPassword ? reauthPassword : undefined,
      );
      setConfirmDelete(false);
      setNeedsReauthPassword(false);
      setReauthPassword("");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "";
      if (msg === "REAUTH_REQUIRED") {
        setNeedsReauthPassword(true);
        setModalError("Please enter your password to confirm permanent deletion.");
      } else if (needsReauthPassword) {
        setModalError(msg || "Incorrect password. Please try again.");
      } else {
        setError(
          msg || "Could not delete account. Please sign in again and retry.",
        );
        setConfirmDelete(false);
      }
    } finally {
      setBusy(false);
    }
  };

  const closeDeleteModal = () => {
    if (busy) return;
    setConfirmDelete(false);
    setNeedsReauthPassword(false);
    setReauthPassword("");
    setModalError("");
  };

  const initial = (currentUser.firstName || currentUser.displayName || "U")
    .charAt(0)
    .toUpperCase();

  return (
    <div className="max-w-2xl mx-auto space-y-5 md:space-y-6 pb-8 md:pb-0">
      <div className="rounded-2xl bg-[#242936] border border-white/10 p-6 sm:p-8 flex flex-col items-center text-center">
        <label className="relative cursor-pointer group">
          {currentUser.photoURL ? (
            <img
              src={currentUser.photoURL}
              alt={currentUser.displayName}
              referrerPolicy="no-referrer"
              className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover border-2 border-[#1E90FF]"
            />
          ) : (
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#1E90FF] flex items-center justify-center text-3xl sm:text-4xl font-bold text-white">
              {initial}
            </div>
          )}
          <span className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-[#1E90FF] border-2 border-[#242936] flex items-center justify-center text-white group-hover:bg-[#187CE0] transition-colors">
            <Camera className="w-4 h-4" />
          </span>
          <input
            type="file"
            accept="image/*"
            disabled={uploading}
            onChange={handlePhotoUpload}
            className="hidden"
          />
        </label>

        <h1 className="mt-4 text-xl sm:text-2xl font-bold text-white">
          {currentUser.displayName}
        </h1>
        <p className="mt-1 text-sm text-[#7E8A99]">{currentUser.email}</p>
        {uploading && (
          <p className="mt-2 text-xs text-[#1E90FF]">Updating profile photo...</p>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-[#FF4444]/60 bg-[#FF4444]/10 p-3.5 text-sm text-[#FFB4B4]">
          {error}
        </div>
      )}

      <div className="rounded-2xl bg-[#242936] border border-white/10 divide-y divide-white/10 overflow-hidden">
        <div className="p-4 flex items-center gap-3.5">
          <UserIcon className="w-5 h-5 text-[#7E8A99] shrink-0" />
          <div className="min-w-0">
            <p className="text-xs text-[#7E8A99]">Full Name</p>
            <p className="text-sm font-medium text-white truncate">
              {currentUser.firstName} {currentUser.lastName}
            </p>
          </div>
        </div>

        <div className="p-4 flex items-center gap-3.5">
          <Mail className="w-5 h-5 text-[#7E8A99] shrink-0" />
          <div className="min-w-0">
            <p className="text-xs text-[#7E8A99]">Email</p>
            <p className="text-sm font-medium text-white truncate">
              {currentUser.email}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenChats}
          className="w-full min-h-[56px] p-4 flex items-center justify-between gap-3.5 hover:bg-white/5 active:bg-white/10 transition-colors text-left"
        >
          <span className="flex items-center gap-3.5">
            <MessageSquare className="w-5 h-5 text-[#1E90FF] shrink-0" />
            <span>
              <span className="block text-sm font-medium text-white">Messages</span>
              <span className="block text-xs text-[#7E8A99]">
                View all conversations
              </span>
            </span>
          </span>
        </button>

        <PWAInstallButton variant="card" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setConfirmLogout(true)}
          className="min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-[#242936] border border-[#1E90FF]/60 hover:bg-[#1E90FF]/10 active:scale-[0.98] text-sm font-semibold text-[#1E90FF] transition-all"
        >
          <LogOut className="w-4 h-4" />
          <span>Log Out</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setModalError("");
            setNeedsReauthPassword(false);
            setReauthPassword("");
            setConfirmDelete(true);
          }}
          className="min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-[#242936] border border-[#FF4444]/60 hover:bg-[#FF4444]/10 active:scale-[0.98] text-sm font-semibold text-[#FF6B6B] transition-all"
        >
          <Trash2 className="w-4 h-4" />
          <span>Delete Account</span>
        </button>
      </div>

      <ConfirmModal
        open={confirmLogout}
        title="Log Out"
        message="Are you sure you want to log out of your account?"
        confirmLabel="Log Out"
        busy={busy}
        onConfirm={handleSignOut}
        onCancel={() => !busy && setConfirmLogout(false)}
      />

      <ConfirmModal
        open={confirmDelete}
        title="Delete Account"
        message="This will permanently delete your account, your lost/found posts, and your chat messages. This action cannot be undone."
        confirmLabel={needsReauthPassword ? "Confirm & Delete" : "Delete Account"}
        destructive
        busy={busy}
        onConfirm={handleDeleteAccount}
        onCancel={closeDeleteModal}
      >
        {(needsReauthPassword || modalError) && (
          <div className="mt-4 space-y-2.5">
            {modalError && (
              <p className="rounded-xl border border-[#FF4444]/50 bg-[#FF4444]/10 px-3 py-2 text-xs text-[#FFB4B4]">
                {modalError}
              </p>
            )}
            {needsReauthPassword && (
              <div>
                <label className="block text-xs font-medium text-[#9AA5B4] mb-1">
                  Enter Current Password
                </label>
                <input
                  type="password"
                  value={reauthPassword}
                  onChange={(e) => setReauthPassword(e.target.value)}
                  placeholder="Password"
                  autoComplete="current-password"
                  className="w-full min-h-[44px] rounded-xl bg-[#2D3340] border border-white/10 px-3.5 py-2 text-sm text-white placeholder-[#7E8A99] focus:outline-none focus:border-[#FF4444]"
                />
              </div>
            )}
          </div>
        )}
      </ConfirmModal>
    </div>
  );
};
