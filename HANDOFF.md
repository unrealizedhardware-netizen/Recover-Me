# Recover Me: handoff (what is done, what is next)

Written so you can continue in any AI tool or by yourself. Paste the "Starter prompt" at the bottom into the next AI together with this file and your project folder.

## 1. What the app is
- Android-first lost-and-found app. Users report lost or found items, browse them, and chat with the person who posted.
- Two kinds of login: normal user (5 tabs: Home, Lost, Found, Listings, Profile) and admin (3 tabs: Users, Posts, Profile).
- Stack: Expo 54 with Expo Router (folder `app/`), TypeScript, Firebase Auth + Firestore (modular web SDK), Cloudflare R2 for photos through a small signer service in `backend/` (Node/Express). A separate Vite web app lives in `src/` (not the main app).
- Repo: github.com/unrealizedhardware-netizen/Recover-Me
- Firestore database id is custom, so `EXPO_PUBLIC_FIREBASE_DATABASE_ID` must be set.

## 2. Files you were given
- `recover-me-full-update.patch` (older) and the newest patch file: apply with `git apply <patch>` on a clean copy of `main`. Use only the newest one.
- `recover-me.env.txt`: your Firebase settings. Copy to `.env` (never commit).
- Design canvas (proposal screens, light theme): https://claude.ai/artifact/4uhRXM3BhbLog1DQHXtEbt
- Stitch export you made (`stitch_recover_me_app_redesign.zip`, design system in `serene_recovery/DESIGN.md`).

## 3. Decisions you made
- Apply the Stitch "Serene Recovery" design to the whole Expo app. Code must keep working. Features that exist in the Stitch design but not in the app (categories, urgent tag, share, bookmark, map, draft, premium, 2FA, hamburger menu, avatar in the top bar) are dropped.
- The admin email is a dummy address. Admin must NOT need email verification.
- Only the sender (or admin) can delete a chat message. Deleting an account must not delete the other person's messages.
- Password minimum is 8 characters.
- Firebase API key must not be in GitHub.
- Tap targets at least 44px, screen-reader labels on icon-only buttons.
- Host the web version on Cloudflare Pages and give users a direct Android APK link (no Play Store).

## 4. DONE (all in the patch, tested with a type check and web build)
Security and logic
- `firestore.rules`: admin is recognised by email only (no verification); items readable only by verified users or admin; chats can only be created with the real item owner; message delete only by sender or admin.
- `backend/src/index.ts`: upload type and size allow-list per folder, per-user rate limit, correct error codes, paginated cleanup, new `/admin/delete-user` route (deletes the login account too). Cleanup route name mismatch fixed (`/delete-user-photos`).
- `contexts/AuthContext.tsx`: account deletion removes only the user's own messages and keeps the other person's thread.
- `utils/validation.ts`, sign-up hint, `AuthContext`: password minimum 8.
- Firebase settings now come from `.env` only (`constants/firebase.ts`, `src/services/firebase.ts`). `firebase-applet-config.json` removed from git and ignored.

Design (Stitch Serene Recovery)
- `constants/theme.ts`: all colours, fonts (Inter), radii, spacing, shadows.
- Every screen restyled by token (no hard-coded colours left). New full-width item card `components/ItemCard.tsx` used on Home, Lost and Found. Tab bars restyled with the sage pill on the active tab; tab names shortened to Home, Lost, Found, Listings, Profile.
- Inter loaded in `app/_layout.tsx` (status bar dark, header restyled).
- Sign-up first/last name row no longer overflows.
- Report Lost and Report Found: fields grouped into numbered cards (`components/FormSection.tsx`): 1 Item details, 2 Where and when, 3 Photos.
- Item Details: separate cards for details, posted by and contact.
- Admin Posts: icon instead of emoji, outlined delete button, text shortens with "...".
- Chat: bubbles, audio player and times readable on both white and navy bubbles.

Accessibility
- Every button has a role and a bigger tap area; icon-only buttons have labels; text inputs use their placeholder as label; sign-up/login "Show" toggles are 44px high.

Uploads
- `constants/cloudflare.ts`: real upload progress (shown as "Uploading 45%" plus a bar on the report forms), size limits that match the backend (photos 2 MB, profile photo 1 MB, video 15 MB, voice 5 MB) with a friendly "photo too large" message, and photo compression before upload on phones.

Features
- Mark as returned (My Listings): sets `status: "resolved"` (allowed by the existing rules), item disappears from public lists and shows a RETURNED badge.

Deployment
- `package.json`: `npm run build` = `expo export --platform web` + `scripts/post-web-build.js` (adds install tags). `app.json` web output "single". `public/recover-me.webmanifest`, `.nvmrc` = 22, `eas.json` preview profile builds an APK.
- `DEPLOY.md` has every command (see section 7).

## 5. NOT DONE YET (in order, with how to build each)

1. **Unread badges**
   - Add `utils/unread.ts` using AsyncStorage (already installed): `markChatRead(uid, chatId)` stores `lastRead:<uid>:<chatId>` = now; `getLastReadMap`; a tiny listener list so screens refresh when it changes.
   - Hook `useUnreadChats()`: listen to `chats` where `participants` array-contains uid; a chat is unread when `updatedAt` is more than 3 seconds newer than its lastRead.
   - Use it in `app/chat.tsx` (mark read when opened, when new messages arrive and after sending; chat id is `buildChatId(...)`), `app/chats-inbox.tsx` (dot and bold name), `app/(tabs)/profile.tsx` (count badge on the Messages row), `app/(tabs)/_layout.tsx` (`tabBarBadge` on Profile).
   - Limit: unread state is stored on the phone only. For cross-device state, add `lastSenderId` and `readBy` to chat documents and update the rules.
2. **Filters** (Lost and Found tabs): filter button next to the search box opening a bottom sheet with "Posted" chips (Today, 7 days, 30 days, Any) and a Place text box. Filter on `createdAt` and the location field on the client; show a dot on the button when a filter is active. There is no category field in the data. Adding categories means a new field on the report forms plus a rules change (`isValidLostItem` and found equivalent).
3. **Urdu**
   - `constants/i18n.ts` (English and Urdu dictionaries), a `LanguageProvider` that saves the choice in AsyncStorage, and a `useT()` hook. Add a Language switch row on Profile. Translate tab names, headers, buttons, labels and messages, screen by screen.
   - Right-to-left: `I18nManager.allowRTL(true)` and `forceRTL(true)`, then ask the user to close and reopen the app (no auto reload library is installed). On web set `document.dir`.
   - Inter has no Urdu letters, so Android falls back to its own Urdu font. Check how it looks.
4. **Push notifications**
   - Needs a build (APK or development build). Does not work in Expo Go on Android.
   - Install `expo-notifications` and `expo-device`. Register for a token after login and save it on the user document as `expoPushToken` (rules: add the field to the allowed list in `isValidUserProfile`).
   - Android needs Firebase Cloud Messaging: add `google-services.json` and upload the FCM V1 key with `eas credentials`.
   - Backend: new route `/notify-message` that checks the sender's Firebase token, loads the chat, finds the other person, reads their `expoPushToken` with the Admin SDK and posts to `https://exp.host/--/api/v2/push/send`. The app calls it after sending a message. Tapping the notification opens `/chat` with the same params.
   - The backend must be deployed first (item 6).
5. **Admin: suspend user** and a proper confirmation dialog (both are in the design canvas). Backend route `/admin/suspend-user` with `admin.auth().updateUser(uid, { disabled: true })` and a restore route; buttons Suspend/Restore on `app/(admin)/users.tsx`.
6. **Turn on R2 and deploy the signer**
   - Cloudflare dashboard: enable R2 (card needed, free allowance), create a bucket, make an API token.
   - Today the connected Cloudflare account has R2 off and no Workers, so photos are saved inside Firestore (slow, 1 MB limit risk). Put the deployed service URL in `EXPO_PUBLIC_UPLOAD_SIGNER_URL`.
   - Option A: deploy `backend/` on Render or Railway (free). Option B (cleaner): rewrite it as a Cloudflare Worker using an R2 binding and Firebase token check.
7. **Remaining polish**: Login/Sign-up centered card layout, chats inbox rows as cards, Home header, report forms hints, delete the hidden duplicate `app/(admin)/index.tsx`, test every screen on a real phone and fix spacing.
8. **Security leftovers**: create a new restricted Firebase API key and delete the old one (old key is in git history); add Firebase App Check; consider using an `admins/<uid>` document instead of the admin email in the rules; the in-memory rate limit resets when the backend restarts.

## 6. Known limits and notes
- Authenticated screens were checked with fake data in a temporary web preview (Metro alias for `firebase/firestore` and `firebase/auth` plus Playwright screenshots). Not tested on a real phone or with live Firebase. The preview files are not in the repo.
- Chat media messages are stored as photo/video/voice URLs. If R2 is not set up they are stored inline in Firestore.
- Deleting a chat thread leaves its messages behind (only the sender or admin may delete them).
- The old Vite web app in `src/` still exists (`npm run build:vite`, uses `VITE_` variables). `public/_headers` still has lines for its service worker; harmless.
- Tab bar and cards use theme tokens, so changing a colour in `constants/theme.ts` changes the whole app.

## 7. Commands
```bash
npm install
cp recover-me.env.txt .env          # then run the app
npx expo start                      # test in Expo Go
npm run typecheck                   # TypeScript check
npm run build                       # web build into dist/

# Cloudflare Pages settings: build command  npm run build ; output  dist ; env NODE_VERSION=22 plus all EXPO_PUBLIC_* values
# Direct upload instead of Git:
npx wrangler pages deploy dist --project-name recover-me

# Android APK with a direct install link:
npm install -g eas-cli
eas login
eas env:create --environment preview --name EXPO_PUBLIC_FIREBASE_API_KEY --value "..." --visibility sensitive   # repeat per variable
eas build --platform android --profile preview

# Firebase rules:
firebase deploy --only firestore:rules
```
After the first Pages deploy add the Pages domain in Firebase, Authentication, Settings, Authorized domains.

## 8. Design tokens (from `constants/theme.ts`)
Background #F8F9FF, surface #FFFFFF, primary (buttons) #041627, primary container #1A2B3C, secondary (sage) #276865, secondary container #ACEBE7, error #BA1A1A, text #0B1C30, muted text #64748B, border #E2E8F0. Font Inter. Radius: 8 buttons and inputs, 16 cards.

## 9. Starter prompt for the next AI
"You are helping me finish my React Native (Expo 54, Expo Router, Firebase, TypeScript) lost-and-found app called Recover Me. Read HANDOFF.md first. Keep all existing behaviour working, use the colours and fonts from constants/theme.ts, keep buttons at least 44px with accessibility labels, and do not push to GitHub until I say so. Start with item 1 in section 5 (unread badges), run `npm run typecheck` after each change, then continue down the list."
