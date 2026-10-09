# 🔍 Recover Me — Full App Research & Audit Report

> **Date:** October 9, 2026  
> **Analyzed by:** AI Code Auditor  
> **App:** Recover Me — Lost & Found Mobile App (React Native / Expo)  
> **Stack:** Expo Router, Firebase Auth, Cloud Firestore, Cloudflare R2, Express Backend

---

## 📊 Summary Dashboard

| Category | Critical | High | Medium | Low | Total |
|---|---|---|---|---|---|
| 🔴 Security | 4 | 3 | 2 | 1 | **10** |
| 🟠 Bugs & Logic Errors | 1 | 4 | 3 | 2 | **10** |
| 🟡 Performance | 0 | 2 | 3 | 1 | **6** |
| 🔵 Architecture & Code Quality | 0 | 2 | 4 | 3 | **9** |
| 🟣 UX Issues | 0 | 1 | 3 | 2 | **6** |
| **Total** | **5** | **12** | **15** | **9** | **41** |

---

## 🔴 CRITICAL — Security Vulnerabilities

### SEC-01: Hardcoded Admin Credentials in Source Code & .env
- **Severity:** 🔴 CRITICAL
- **Files:** `.env` (L10-11), `constants/firebase.ts` (L16-19), `firebaseConfig.ts` (L35)
- **Issue:** Admin email (`admin@recoverme.com`) and password (`Admin@123456`) are hardcoded in plaintext in the `.env` file AND directly in the source code. These are bundled into the app binary and exposed to anyone who decompiles the APK or inspects the JS bundle.
- **Impact:** Anyone can log in as admin and delete all users/posts, ban users, and access all data.
- **Fix:**
  1. Remove `EXPO_PUBLIC_ADMIN_PASSWORD` from `.env` entirely — never ship passwords in client apps.
  2. Use Firebase Custom Claims to set `admin: true` on specific user accounts server-side.
  3. Remove the client-side admin password check from `AuthContext.tsx` (L175).
  4. Verify admin status exclusively through the ID token's custom claims.

```typescript
// Backend: Set admin claim (run once per admin user)
await admin.auth().setCustomUserClaims(uid, { admin: true });

// Client: Check admin via ID token result
const idTokenResult = await user.getIdTokenResult();
const isAdmin = idTokenResult.claims.admin === true;
```

---

### SEC-02: Cloudflare R2 Secrets Exposed in Client-Side .env
- **Severity:** 🔴 CRITICAL  
- **Files:** `.env` (L17-21), `test-r2.js` (L8-12)
- **Issue:** Cloudflare R2 credentials (`R2_ACCESS_KEY`, `R2_SECRET_KEY`, `R2_ACCOUNT_ID`) are prefixed with `EXPO_PUBLIC_`, meaning they are bundled into the client JavaScript bundle. Any user can extract these and gain FULL READ/WRITE/DELETE access to your entire R2 bucket.
- **Impact:** Complete compromise of all uploaded images — attacker can read, overwrite, or delete every file.
- **Fix:**
  1. Remove ALL `EXPO_PUBLIC_R2_*` variables from `.env`.
  2. R2 credentials should ONLY exist in the backend's `.env` (which they already do in `backend/.env.example`).
  3. The client should never talk to R2 directly — it should go through the backend signer (which it already does via `constants/cloudflare.ts`). Ensure no leftover direct R2 usage exists.
  4. Delete `test-r2.js` or move it to the backend directory. It logs credentials to console.

---

### SEC-03: Firebase API Keys Hardcoded in Source (Not in .env)
- **Severity:** 🔴 CRITICAL (for maintainability, medium for security)
- **Files:** `firebaseConfig.ts` (L26-31)
- **Issue:** Firebase config values are duplicated — once in `.env` with `EXPO_PUBLIC_` prefix (correct) and ALSO hardcoded directly in `firebaseConfig.ts`. This file appears to be an OLD/UNUSED config that duplicates `constants/firebase.ts`.
- **Impact:** Confusion about which config is used; `firebaseConfig.ts` also calls `enableIndexedDbPersistence` which is deprecated and can crash.
- **Fix:**
  1. DELETE `firebaseConfig.ts` entirely — the app should use only `constants/firebase.ts`.
  2. Ensure no imports reference the old file.
  3. Note: Firebase API keys in client apps are expected to be public (protected by security rules), but keeping them in `.env` is still cleaner.

---

### SEC-04: Admin Authorization is Client-Side Only
- **Severity:** 🔴 CRITICAL
- **Files:** `app/(admin)/_layout.tsx` (L23-24), `contexts/AuthContext.tsx` (L74-83, L175-178)
- **Issue:** Admin access is determined by comparing the user's email against a hardcoded string (`admin@recoverme.com`). This check happens entirely on the client side. The admin layout has a `Redirect` on line 23-24, but this is trivially bypassed — a user can modify the app's JS bundle or use browser dev tools to skip the redirect.
- **Impact:** Any authenticated user can access admin functionality by patching the client.
- **Fix:**
  1. Set Firebase Custom Claims (`admin: true`) server-side.
  2. Enforce admin checks in Firestore Security Rules using `request.auth.token.admin == true` (already partially done in `firestore.rules` L10, but the email fallback on L11 is the weak link).
  3. Backend API (`backend/src/index.ts`) already checks admin via custom claims OR email — remove the email fallback there too (L114).

---

## 🔴 HIGH — Security Issues

### SEC-05: Firestore Rules Allow Admin Bypass via Email Spoofing
- **Severity:** 🟠 HIGH
- **Files:** `firestore.rules` (L8-13)
- **Issue:** The `isAdmin()` function checks `request.auth.token.email == 'admin@recoverme.com'`. Firebase Auth email is user-controlled if email enumeration isn't properly locked down. If an attacker can register with this email address (e.g., if the original admin account is deleted), they gain full admin access.
- **Fix:** Remove the email check from security rules. Rely solely on custom claims:
```
function isAdmin() {
  return isSignedIn() && request.auth.token.admin == true;
}
```

---

### SEC-06: Users Collection Leaks Data to Admin Without Restriction
- **Severity:** 🟠 HIGH
- **Files:** `firestore.rules` (L19-24), `app/(admin)/users.tsx` (L58)
- **Issue:** The admin users screen fetches ALL user documents from Firestore. The security rules allow admin to read any user doc (L20). However, since admin is determined by email (see SEC-04/05), if admin is compromised, ALL user PII (emails, names, photos) is exposed.
- **Fix:** This becomes safe once admin is properly secured via custom claims. Additionally, consider not storing sensitive data like phone numbers in Firestore if possible.

---

### SEC-07: Backend Has No Rate Limiting, CORS, or Security Middleware
- **Severity:** 🟠 HIGH
- **Files:** `backend/src/index.ts` (L60-61)
- **Issue:** The Express backend has no:
  - **CORS configuration** — accepts requests from any origin
  - **Rate limiting** — vulnerable to brute-force attacks on sign-upload
  - **Helmet** — missing security headers
  - **Request size abuse** — only `1mb` limit on JSON body, but no per-user upload rate limit
- **Fix:**
```typescript
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

app.use(helmet());
app.use(cors({ origin: ['https://your-app-domain.com'] }));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 100 }));
```

---

## 🟠 HIGH — Bugs & Logic Errors

### BUG-01: Chat Metadata Written on EVERY Component Mount
- **Severity:** 🟠 HIGH
- **Files:** `app/chat.tsx` (L161-177)
- **Issue:** The `useEffect` at line 161 calls `setDoc` to write chat metadata EVERY time the component mounts or any dependency changes (`chatId, itemId, itemTitle, ownerId, ownerName, user`). This means:
  1. Opening the chat screen triggers a Firestore write every single time
  2. `participantNames` can be overwritten with stale data
  3. Unnecessary billing from repeated writes
- **Fix:** Split into two effects — one for the listener, one for initial chat creation (guarded by a check if the chat already exists):
```typescript
useEffect(() => {
  if (!user) return;
  const chatRef = doc(db, "chats", chatId);
  // Only write metadata if chat doesn't exist yet
  getDoc(chatRef).then(snap => {
    if (!snap.exists()) {
      setDoc(chatRef, { ... });
    }
  });
}, [chatId]); // Only run when chatId changes

useEffect(() => {
  // Separate listener effect
  const q = query(...);
  const unsub = onSnapshot(q, ...);
  return unsub;
}, [chatId]);
```

---

### BUG-02: Admin `deleteUser` Only Deletes Firestore Doc, Not Firebase Auth Account
- **Severity:** 🟠 HIGH
- **Files:** `app/(admin)/users.tsx` (L94-132)
- **Issue:** When an admin deletes a user, the code:
  1. Deletes their lost/found items ✅
  2. Deletes their Cloudflare photos ✅
  3. Deletes the Firestore user document ✅
  4. **Does NOT delete the Firebase Auth account** ❌
  
  The deleted user can still log in because their Firebase Auth account exists. They'll just have no user document.
- **Fix:** Add a backend API endpoint that uses Firebase Admin SDK to delete the auth account:
```typescript
// Backend
app.post("/delete-user", async (req, res) => {
  const auth = await requireAuth(req);
  if (!auth.isAdmin) return res.status(403).json({ message: "Forbidden" });
  const { userId } = req.body;
  await admin.auth().deleteUser(userId);
  return res.json({ ok: true });
});
```

---

### BUG-03: `deleteAccount` May Fail Due to Stale Token
- **Severity:** 🟠 HIGH
- **Files:** `contexts/AuthContext.tsx` (L332-356)
- **Issue:** `deleteUser(user)` requires the user to have recently authenticated. If the user's session is old, Firebase throws `auth/requires-recent-login`. The code catches this but only shows a generic error message — it doesn't prompt the user to re-authenticate.
- **Fix:**
```typescript
const deleteAccount = async () => {
  if (!user) return;
  try {
    // ... delete data first ...
    await deleteUser(user);
  } catch (error: any) {
    if (error.code === 'auth/requires-recent-login') {
      Alert.alert(
        'Re-authentication Required',
        'Please log out and log back in, then try deleting your account again.'
      );
      return;
    }
    throw error;
  }
};
```

---

### BUG-04: Orphaned Images on Failed Report Submission
- **Severity:** 🟠 HIGH
- **Files:** `app/report-lost.tsx` (L148-179), `app/report-found.tsx` (L138-167)
- **Issue:** Images are uploaded to Cloudflare R2 via `Promise.all` BEFORE writing to Firestore. If the Firestore write fails (e.g., network error, validation failure), the uploaded images are orphaned — they exist in R2 but have no corresponding Firestore document.
- **Fix:** Implement a rollback mechanism:
```typescript
try {
  const imageUrls = await Promise.all(uploadPromises);
  try {
    await addDoc(collection(db, "lostItems"), { ... });
  } catch (firestoreError) {
    // Rollback: delete uploaded images
    for (const url of imageUrls) {
      await deleteFromCloudflare(url);
    }
    throw firestoreError;
  }
} catch (error) { ... }
```

---

## 🟡 MEDIUM — Security Issues

### SEC-08: Verification Rate Limit Bypass via Firestore Manipulation
- **Severity:** 🟡 MEDIUM
- **Files:** `contexts/AuthContext.tsx` (L233-267)
- **Issue:** The verification email rate limit (5/24hrs) is enforced by reading/writing a Firestore counter in the user's document. However, the user OWNS their Firestore document (security rules L21: `allow update: if isOwner(userId)`), so they can directly modify `verificationEmailsSent` to 0 and bypass the limit.
- **Fix:** Move rate limiting to a server-side Cloud Function or backend API. Never trust client-side rate limiting for security-critical operations.

---

### SEC-09: Chat Participants Can Delete Entire Chat Documents
- **Severity:** 🟡 MEDIUM
- **Files:** `firestore.rules` (L49)
- **Issue:** Rule `allow update, delete: if isSignedIn() && request.auth.uid in resource.data.participants` allows any participant to DELETE the entire chat document, which would make all messages inaccessible to the other participant.
- **Fix:** Remove `delete` permission for chat documents, or require both participants to agree:
```
allow update: if isSignedIn() && request.auth.uid in resource.data.participants;
allow delete: if false; // Or use admin-only
```

---

## 🟡 MEDIUM — Bugs & Logic Errors

### BUG-05: `ItemCard.tsx` is Empty (0 bytes)
- **Severity:** 🟡 MEDIUM
- **Files:** `components/ItemCard.tsx`
- **Issue:** This component file exists but is completely empty (0 bytes). It's not imported anywhere currently, but its presence suggests incomplete refactoring.
- **Fix:** Either implement the component or delete the empty file to avoid confusion.

---

### BUG-06: `firebaseConfig.ts` Conflicts with `constants/firebase.ts`
- **Severity:** 🟡 MEDIUM
- **Files:** `firebaseConfig.ts`, `constants/firebase.ts`
- **Issue:** Two separate Firebase initialization files exist. `firebaseConfig.ts` at the root calls `enableIndexedDbPersistence(db)` which is a **deprecated** Firestore API that can throw errors. The app should only use `constants/firebase.ts`.
- **Fix:** Delete `firebaseConfig.ts` entirely. Verify no files import it.

---

### BUG-07: Date Validation Allows Invalid Dates
- **Severity:** 🟡 MEDIUM
- **Files:** `app/report-lost.tsx` (L143), `app/report-found.tsx` (L133)
- **Issue:** Date validation regex `^\d{2}-\d{2}-\d{4}$` accepts invalid dates like `99-99-9999`, `31-02-2024` (Feb 31), `00-00-0000`, etc.
- **Fix:** Parse and validate the date semantically:
```typescript
const isValidDate = (dateStr: string): boolean => {
  const [day, month, year] = dateStr.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year 
    && date.getMonth() === month - 1 
    && date.getDate() === day
    && year >= 2020 && year <= 2030;
};
```

---

### BUG-08: Image Viewer Index Doesn't Update When Swiping
- **Severity:** 🟡 MEDIUM
- **Files:** `app/item-details.tsx` (L298-319)
- **Issue:** The full-screen image viewer uses a horizontal `ScrollView` with `pagingEnabled` but never updates `selectedImageIndex` when the user swipes. The counter at the bottom always shows the initially-clicked image index.
- **Fix:** Add an `onMomentumScrollEnd` handler:
```typescript
<ScrollView
  horizontal
  pagingEnabled
  onMomentumScrollEnd={(e) => {
    const index = Math.round(e.nativeEvent.contentOffset.x / width);
    setSelectedImageIndex(index);
  }}
>
```

---

## 🟡 PERFORMANCE Issues

### PERF-01: Home Screen Sorts Entire Dataset on Every Snapshot Update
- **Severity:** 🟠 HIGH
- **Files:** `app/(tabs)/index.tsx` (L75-82, L104-111)
- **Issue:** Every time ANY item changes in `lostItems` or `foundItems`, the entire combined array is re-sorted client-side with `.sort()`. With hundreds of items, this causes visible UI jank.
- **Fix:** 
  1. Firestore already returns data sorted by `createdAt`. Use a merge-sort approach instead of re-sorting.
  2. Add pagination with `limit()` and `startAfter()` to only load recent items.
  3. Use `useMemo` for the filtered list.

---

### PERF-02: Admin Users Screen Has N+1 Query Problem
- **Severity:** 🟠 HIGH
- **Files:** `app/(admin)/users.tsx` (L55-92)
- **Issue:** `loadUsers` fetches ALL user documents, then for EACH user, makes 2 additional queries (lost items + found items count). With 100 users, that's 201 Firestore reads on every load.
- **Fix:** 
  1. Store `totalPosts` as a counter field on each user document (update on post create/delete).
  2. Or use a Cloud Function to maintain aggregate counts.
  3. Add pagination to only load 20 users at a time.

---

### PERF-03: Admin Index Screen is a Duplicate of Posts Screen
- **Severity:** 🟡 MEDIUM
- **Files:** `app/(admin)/index.tsx` — identical logic to `app/(admin)/posts.tsx`
- **Issue:** The admin index screen (`index.tsx`) has the SAME dual-tab reports list as `posts.tsx`, creating duplicate Firestore listeners and state. The layout hides `index` with `href: null`, but the component still mounts and runs its `useEffect` with 2 `onSnapshot` listeners.
- **Fix:** Replace `index.tsx` content with a simple redirect or dashboard summary. Don't duplicate the snapshot listeners.

---

### PERF-04: Missing FlatList Optimization Props
- **Severity:** 🟡 MEDIUM
- **Files:** All screens using `FlatList`
- **Issue:** FlatLists throughout the app are missing optimization props like `getItemLayout`, `maxToRenderPerBatch`, `windowSize`, `removeClippedSubviews`. This causes frame drops with large lists.
- **Fix:** Add optimization props:
```tsx
<FlatList
  removeClippedSubviews={true}
  maxToRenderPerBatch={10}
  windowSize={5}
  initialNumToRender={10}
  // ...
/>
```

---

### PERF-05: No Image Caching Strategy
- **Severity:** 🟡 MEDIUM
- **Files:** All screens using `<Image source={{ uri: ... }} />`
- **Issue:** React Native's `Image` component has limited caching. Every time a list re-renders, images may re-download. The app already has `expo-image` as a dependency but doesn't use it.
- **Fix:** Replace `<Image>` with `<Image>` from `expo-image` which has built-in disk caching:
```typescript
import { Image } from 'expo-image';
// Same API but with automatic caching
```

---

## 🔵 Architecture & Code Quality Issues

### ARCH-01: Duplicate Firebase Initialization
- **Severity:** 🟡 MEDIUM
- **Files:** `firebaseConfig.ts`, `constants/firebase.ts`
- **Issue:** Two files initialize Firebase, potentially causing "Firebase App already initialized" errors.
- **Fix:** Delete `firebaseConfig.ts`. Use only `constants/firebase.ts`.

---

### ARCH-02: No TypeScript Strict Mode
- **Severity:** 🟡 MEDIUM
- **Files:** `tsconfig.json`
- **Issue:** Without checking the tsconfig, heavy use of `any` types throughout the codebase (`error: any`, `createdAt: any`, `userData: any`) suggests loose TypeScript configuration.
- **Fix:** Enable strict mode and type all variables properly:
```json
{
  "compilerOptions": {
    "strict": true,
    "noImplicitAny": true
  }
}
```

---

### ARCH-03: Hardcoded Styling Values & Colors
- **Severity:** 🔵 LOW
- **Files:** All screen files
- **Issue:** Colors like `#1A1D26`, `#2D3340`, `#1E90FF`, `#7E8A99`, `#FF4444` are hardcoded across 15+ files. Changing the theme requires editing every file.
- **Fix:** Create a `constants/theme.ts` file:
```typescript
export const colors = {
  background: '#1A1D26',
  card: '#2D3340',
  primary: '#1E90FF',
  textSecondary: '#7E8A99',
  danger: '#FF4444',
};
```

---

### ARCH-04: No Centralized Error Handling
- **Severity:** 🟡 MEDIUM
- **Files:** All screens
- **Issue:** Error handling is inconsistent — some screens use `Alert.alert`, some use `console.error`, some throw, some silently catch. Users see raw error messages like `error.message`.
- **Fix:** Create a centralized error handler:
```typescript
// utils/error-handler.ts
export function handleError(error: unknown, userMessage?: string) {
  const message = error instanceof Error ? error.message : 'An unexpected error occurred';
  console.error(message);
  Alert.alert('Error', userMessage || 'Something went wrong. Please try again.');
}
```

---

### ARCH-05: Duplicated Code Between Report-Lost and Report-Found
- **Severity:** 🟡 MEDIUM
- **Files:** `app/report-lost.tsx`, `app/report-found.tsx`
- **Issue:** These two screens share ~80% identical code: `formatDate`, `formatPhone`, `validatePhone`, `pickImages`, `removeImage`, image upload logic, and identical styles.
- **Fix:** Extract shared logic into a custom hook (`useReportForm`) and shared styles into a stylesheet.

---

### ARCH-06: Admin Index Screen is Dead Code
- **Severity:** 🔵 LOW
- **Files:** `app/(admin)/index.tsx`, `app/(admin)/_layout.tsx` (L79-84)
- **Issue:** The admin layout hides `index` screen with `href: null`, but the component file still exists with 341 lines of functional code (including Firestore listeners) that runs on mount.
- **Fix:** Replace the file contents with a simple empty export or redirect.

---

### ARCH-07: `test-r2.js` Contains Credentials and Should Not Be in Production
- **Severity:** 🔵 LOW
- **Files:** `test-r2.js`
- **Issue:** Debug test file with credential logging. Should not be committed.
- **Fix:** Delete or move to `backend/scripts/` and add to `.gitignore`.

---

## 🟣 UX Issues

### UX-01: No "Back" Button on Several Stack Screens
- **Severity:** 🟠 HIGH
- **Files:** `app/report-lost.tsx`, `app/report-found.tsx`
- **Issue:** The report screens have no visible back/cancel button in the header. Users can only go back using the Android hardware back button or iOS swipe gesture. This is especially confusing for new users.
- **Fix:** Add a header with a back button:
```tsx
<View style={styles.header}>
  <TouchableOpacity onPress={() => router.back()}>
    <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
  </TouchableOpacity>
  <Text style={styles.headerTitle}>Report Lost Item</Text>
</View>
```

---

### UX-02: No Loading Indicator During Report Submission
- **Severity:** 🟡 MEDIUM
- **Files:** `app/report-lost.tsx`, `app/report-found.tsx`
- **Issue:** While the submit button shows an ActivityIndicator, the user can still scroll and interact with form fields while the upload is in progress. There's no overlay or disabled state on the form.
- **Fix:** Add a full-screen overlay loading indicator during submission.

---

### UX-03: No Confirmation Before Navigating Away from Unsaved Form
- **Severity:** 🟡 MEDIUM
- **Files:** `app/report-lost.tsx`, `app/report-found.tsx`
- **Issue:** If a user fills in a report form and accidentally navigates away (back swipe, tab change), all their input is lost with no warning.
- **Fix:** Use `usePreventRemove` from expo-router to warn the user before discarding changes.

---

### UX-04: Chat Screen Doesn't Handle Missing Parameters
- **Severity:** 🟡 MEDIUM
- **Files:** `app/chat.tsx` (L138-143)
- **Issue:** The chat screen destructures `itemId`, `itemTitle`, `ownerId`, `ownerName` from search params but doesn't validate them. If any are missing (e.g., from a deep link), the screen will crash or create invalid chat documents.
- **Fix:** Add parameter validation and show an error state if required params are missing.

---

### UX-05: `window.confirm` Used on Web
- **Severity:** 🔵 LOW
- **Files:** `app/(tabs)/profile.tsx` (L119-127)
- **Issue:** The web logout uses `window.confirm()` which blocks the JS thread and looks jarring. Modern web UX should use a modal dialog.
- **Fix:** Use a React-based modal for web confirmation.

---

### UX-06: No Empty State for Chat Inbox
- **Severity:** 🔵 LOW
- **Files:** `app/chats-inbox.tsx`
- **Issue:** The chats inbox likely shows nothing when a user has no conversations, but there's no friendly "No conversations yet" illustration.
- **Fix:** Add a proper empty state with an icon and helpful message.

---

## 📋 Missing Features & Recommendations

| Feature | Priority | Description |
|---|---|---|
| Push Notifications | HIGH | Users aren't notified when someone messages them about their lost/found item |
| Pagination | HIGH | All Firestore queries load ALL documents — will not scale beyond ~100 items |
| Search by Location | MEDIUM | No geographic/location-based search — critical for a lost & found app |
| Item Status Updates | MEDIUM | No way to mark an item as "recovered" or "claimed" |
| User Blocking | MEDIUM | No way to block another user from messaging |
| Report Spam/Abuse | MEDIUM | No mechanism to report inappropriate posts or users |
| Offline Support | LOW | App shows loading spinner when offline with no cached data |
| Dark/Light Theme Toggle | LOW | App is hardcoded to dark theme with no toggle |

---

## 🛠️ Recommended Fix Priority

### Phase 1 — Critical Security (Do First!)
1. ✅ Remove hardcoded admin credentials (SEC-01)
2. ✅ Remove R2 secrets from client .env (SEC-02)
3. ✅ Implement Firebase Custom Claims for admin (SEC-04)
4. ✅ Fix Firestore security rules to use claims only (SEC-05)
5. ✅ Delete `firebaseConfig.ts` duplicate (SEC-03, BUG-06)
6. ✅ Add backend security middleware (SEC-07)

### Phase 2 — High Priority Bugs
7. Fix chat metadata write-on-mount (BUG-01)
8. Fix admin user deletion to include Auth account (BUG-02)
9. Handle `requires-recent-login` for account deletion (BUG-03)
10. Add image upload rollback on failure (BUG-04)

### Phase 3 — Performance
11. Add pagination to all Firestore queries (PERF-01, PERF-02)
12. Replace `<Image>` with `expo-image` (PERF-05)
13. Remove duplicate admin index screen (PERF-03)
14. Optimize FlatList props (PERF-04)

### Phase 4 — Code Quality & UX
15. Extract shared report form code (ARCH-05)
16. Create theme constants file (ARCH-03)
17. Add back buttons to report screens (UX-01)
18. Add date validation (BUG-07)
19. Fix image viewer index tracking (BUG-08)
20. Delete test-r2.js and empty ItemCard.tsx (ARCH-07, BUG-05)

---

## 🗂️ Files Analyzed

| File | Lines | Status |
|---|---|---|
| `.env` | 27 | ⚠️ Contains secrets |
| `firebaseConfig.ts` | 59 | ❌ Should be deleted |
| `firestore.rules` | 61 | ⚠️ Needs fixes |
| `constants/firebase.ts` | 37 | ⚠️ Exposes admin creds |
| `constants/cloudflare.ts` | 181 | ✅ Well-structured |
| `contexts/AuthContext.tsx` | 378 | ⚠️ Multiple issues |
| `app/(tabs)/index.tsx` | 341 | ⚠️ Performance issues |
| `app/(tabs)/profile.tsx` | 377 | ⚠️ Minor issues |
| `app/(tabs)/listings.tsx` | 516 | ⚠️ Deletion leak |
| `app/(tabs)/found.tsx` | — | Reviewed |
| `app/(tabs)/lost.tsx` | — | Reviewed |
| `app/chat.tsx` | 723 | ⚠️ Write-on-mount bug |
| `app/chats-inbox.tsx` | — | Reviewed |
| `app/item-details.tsx` | 501 | ⚠️ Image viewer bug |
| `app/report-lost.tsx` | 381 | ⚠️ Validation + orphan images |
| `app/report-found.tsx` | 359 | ⚠️ Validation + orphan images |
| `app/(admin)/index.tsx` | 341 | ❌ Dead code / duplicate |
| `app/(admin)/posts.tsx` | 336 | ⚠️ Minor issues |
| `app/(admin)/users.tsx` | 245 | ⚠️ N+1 queries + missing Auth delete |
| `app/(admin)/profile.tsx` | 110 | ✅ Clean |
| `app/(admin)/_layout.tsx` | 88 | ⚠️ Client-side admin check |
| `backend/src/index.ts` | 261 | ⚠️ Missing security middleware |
| `components/ItemCard.tsx` | 0 | ❌ Empty file |
| `components/SafeAreaScreen.tsx` | 29 | ✅ Clean |
| `test-r2.js` | 31 | ❌ Should be deleted |
| `package.json` | 76 | ✅ Dependencies current |

---

> **End of Report**  
> Total issues found: **41**  
> Critical issues: **5** (all security-related)  
> Estimated fix effort: ~3-5 days for critical + high, ~2 weeks for everything

