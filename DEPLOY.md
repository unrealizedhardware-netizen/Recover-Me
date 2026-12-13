# Recover Me: run, host and install

Everything below uses only free tiers. Copy your settings file first:

```bash
cp recover-me.env.txt .env          # the file Claude gave you. Never commit it.
npm install
```

## 1. Test on your phone (Expo Go, what you do today)
```bash
npx expo start
```

## 2. Website on Cloudflare Pages (free, works from any browser)
**Cloudflare dashboard > Workers & Pages > Create > Pages > Connect to Git > Recover-Me**

| Setting | Value |
|---|---|
| Framework preset | None |
| Build command | `npm run build` (runs `expo export --platform web` and adds the install tags) |
| Build output directory | `dist` |
| Root directory | `/` |

**Settings > Environment variables** (add to Production and Preview), copy every `EXPO_PUBLIC_*` line from your `.env`, plus:

| Name | Value |
|---|---|
| `NODE_VERSION` | `22` |

Then **Save and Deploy**. You get a link like `https://recover-me.pages.dev`.

Without Git (upload from your PC):
```bash
npm run build
npx wrangler login
npx wrangler pages deploy dist --project-name recover-me
```

**Important after the first deploy:** Firebase console > Authentication > Settings > **Authorized domains** > add `recover-me.pages.dev` (and your own domain if you add one). Without this, login fails on the website.

Phone users: open the link in Chrome, menu (3 dots), **Add to Home screen**.

## 3. Android app file (APK) with a direct download link, no Play Store
```bash
npm install -g eas-cli
eas login
# Save your settings once on Expo's servers (they are baked into the app):
eas env:create --environment preview --name EXPO_PUBLIC_FIREBASE_API_KEY --value "PASTE_VALUE" --visibility sensitive
# repeat for each EXPO_PUBLIC_* line in your .env (AUTH_DOMAIN, PROJECT_ID, STORAGE_BUCKET,
# MESSAGING_SENDER_ID, APP_ID, DATABASE_ID, ADMIN_EMAIL, GOOGLE_WEB_CLIENT_ID, UPLOAD_SIGNER_URL)
eas build --platform android --profile preview
```
When the build finishes, Expo shows a page with a **QR code and an install link** for the APK. Open that link on an Android phone, download, and install (allow "install unknown apps" when asked). Free Expo accounts get a limited number of builds per month and may wait in a queue.

Want your own stable link? Download the APK from that page and upload it to **GitHub > Releases** (free). Share the release link.

Do not use `eas update` for this: it only works inside Expo Go, so every user would need Expo Go.

## 4. Backend for photos (Cloudflare R2)
The app needs the signer service in `/backend` to store photos in R2. Until it is deployed and `EXPO_PUBLIC_UPLOAD_SIGNER_URL` is set, photos are saved inside Firestore (slow and limited).
1. Cloudflare dashboard > R2 > enable R2 (needs a payment card, free allowance applies) > create a bucket.
2. Deploy `/backend` on any Node host (Render or Railway free tier): build `npm install && npm run build`, start `npm start`, and set the variables from `backend/.env.example`.
3. Put the service URL in `EXPO_PUBLIC_UPLOAD_SIGNER_URL` and redeploy.

## 5. Firebase rules
```bash
npm install -g firebase-tools
firebase login
firebase deploy --only firestore:rules
```

## Protecting your Firebase key
A Firebase web key always ships inside the app, so it cannot be fully secret. It is out of GitHub now, but it is still in old commits, so: Google Cloud console > APIs & Services > Credentials > create a new key restricted to your Android package `com.recoverme.app` and your Pages domain, put it in `.env` and in the Cloudflare/EAS variables, then delete the old key.
