# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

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
