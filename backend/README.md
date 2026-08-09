# R2 Signer Backend

This backend signs Cloudflare R2 uploads and performs delete operations.

## Setup

1. Install dependencies

```bash
npm install
```

2. Copy environment file

```bash
cp .env.example .env
```

3. Configure Firebase Admin credentials for token verification.

Use one of:

- `GOOGLE_APPLICATION_CREDENTIALS` path to service account JSON
- hosting platform managed service identity

4. Run in development

```bash
npm run dev
```

## Endpoints

- `GET /health`
- `POST /sign-upload`
- `POST /delete-object`
- `POST /delete-user-photos`

All POST routes require `Authorization: Bearer <firebase-id-token>`.
