# Recover Me

Community Lost & Found application for **Web (installable PWA)**, **Android**, and **iOS** with real-time item browsing, photo reporting (2–3 photos), real-time chat (text, images, video, voice notes), and admin moderation.

## Run Locally (Works Immediately Without API Keys)

When Firebase keys are not configured yet, the Web app automatically runs in local preview mode with cross-tab synchronization and built-in Member / Admin demo accounts.

```bash
npm install
npm run dev
```

Open `http://localhost:3000` (or install it directly as a standalone app from Chrome / Android / iOS Safari).

## Production Web Build

```bash
npm run build
npm run preview
```

## Cloudflare Pages

Use the repository root with Node.js `22.12.0` or newer (`.nvmrc` and `.node-version` are included):

- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Environment variables:** optional (uses `firebase-applet-config.json` automatically; `VITE_UPLOAD_SIGNER_URL` is optional).

## Connect Real Keys Later

Copy `.env.example` to `.env` and fill in your Firebase (`VITE_FIREBASE_*` / `EXPO_PUBLIC_FIREBASE_*`) and optional upload signer (`VITE_UPLOAD_SIGNER_URL` / `EXPO_PUBLIC_UPLOAD_SIGNER_URL`) values.

## Expo Native (Android / iOS)

```bash
npx expo start
```

- `npm run android` — Open Android emulator / connected device
- `npm run ios` — Open iOS simulator
- `npm test` — Run Jest test suite
- `npm run lint` — Run ESLint checks


## Secure Cloudflare R2 uploads

Client-side R2 signing is no longer supported in this app. The mobile/web app now expects a backend signer endpoint and never stores R2 secret keys.

Set this environment variable in your Expo app:

```bash
EXPO_PUBLIC_UPLOAD_SIGNER_URL=https://your-api.example.com
```

Required backend endpoints:

1. `POST /sign-upload`
   Body:

```json
{
  "folder": "lost_items",
  "userId": "firebase-user-id",
  "contentType": "image/jpeg"
}
```

Response:

```json
{
  "uploadUrl": "https://signed-put-url",
  "publicUrl": "https://public-file-url",
  "headers": {
    "x-amz-acl": "private"
  }
}
```

2. `POST /delete-object`
   Body:

```json
{
  "url": "https://public-file-url"
}
```

3. `POST /delete-user-photos`
   Body:

```json
{
  "userId": "firebase-user-id"
}
```

Security requirements:

1. Verify Firebase ID token from `Authorization: Bearer <token>` on every endpoint.
2. Keep R2 credentials only on the backend (never in Expo public env vars).
3. Validate that `folder` is in an allowlist and that users can only upload/delete their own files unless admin.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
