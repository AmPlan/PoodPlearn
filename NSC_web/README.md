# PoodPlearn Web

PoodPlearn is a web application for speech and language assessment and training.
It includes patient assessment and naming-training experiences, therapist
patient management and progress reports, and a REST API backed by PostgreSQL.

## Requirements

- Node.js and npm
- PostgreSQL
- The separate ASR service for audio transcription and grading features
- Google OAuth credentials

## Local development

From this directory, install the locked dependencies and create a local
environment file:

```bash
npm ci
cp .env.example .env
```

Configure `.env` before starting the application:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string used by Prisma |
| `BETTER_AUTH_SECRET` | Secret used by Better Auth to sign sessions |
| `BETTER_AUTH_URL` | Base URL of this app, for example `http://localhost:3000` |
| `ASR_SERVICE_URL` | Base URL of the ASR service; needed for speech features |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret |

Better Auth reads `BETTER_AUTH_SECRET`. If you copied the current template,
rename its `AUTH_SECRET` entry to `BETTER_AUTH_SECRET` in `.env`. Keep this
secret private and use a long, randomly generated value in deployed environments.

## Audio handling

Recorded answer audio is sent to the configured `ASR_SERVICE_URL` for
transcription and is not saved by the web app to disk or retained for playback.
The app sends a random filename without patient or answer details; it does not
provide an audio download or playback endpoint, and the therapist review UI
does not expose recordings. The ASR service receives the audio, so its
retention and access policies must be configured separately.

Generate the Prisma client, apply the checked-in migrations to your development
database, then start Next.js:

```bash
npx prisma generate
npx prisma migrate dev
npm run db:seed
npm run dev
```

The seed command creates the 30-question standard assessment and 36 training
sets based on `แบบฝึกหัด2.xlsx`, with three variants for each category and
difficulty represented in the workbook. Customize their questions, answers,
and media paths in `prisma/seed/sets/` before running the command. Shared
question types and content builders are in `prisma/seed/types.ts` and
`prisma/seed/builders.ts`; `prisma/seed/index.ts` combines the sets. The content
is a draft for development and is not clinically validated. Re-running the
command updates the named seed sets while preserving questions already
referenced by assessment or training results. It does not create user accounts
or patient records. The workbook has no towel image, so that naming item has an
empty image URL for you to replace when you add its media file.
Keep each regular training set title stable so reruns update the same set;
changing a title creates a new set. Empty audio URLs leave the prompt text-only.
Put custom media under `public/` and use its URL path, such as
`/training_images/example.png`.

Open [http://localhost:3000](http://localhost:3000). To run a production build,
use `npm run build`; it generates the Prisma client before building Next.js.

## Useful commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Generate Prisma client and build the app |
| `npm start` | Start the production server after building |
| `npm run lint` | Run Oxlint |
| `npm run fmt` | Format files with Oxfmt |
| `npm run test` | Run tests |
| `npm run db:seed` | Seed assessment categories, assessment, and training sets |
| `npm run auth:create-admin -- --email admin@example.com --password "<password>"` | Create an administrator |
| `npm run auth:allow-therapist -- --email therapist@example.com` | Allow a therapist to sign in with Google |

The command starts the local Next.js development server when one is not already
running. The main sign-in, patient assessment/training, and therapist patient
form cases mock API responses so they do not need real accounts or Google/ASR
services. Playwright's configured Chromium, Firefox, and WebKit projects can all
be run with `npx playwright test`. To test an already-running app at another
URL, set `PLAYWRIGHT_BASE_URL`; this skips starting a second server.

## Authentication

Better Auth supports email/password and Google sign-in. New and updated
passwords must be between 8 and 128 characters. Passwords are hashed with
Better Auth's built-in scrypt password hashing. Sessions expire after 12 hours
of inactivity and are refreshed hourly while active. Production cookies use
HttpOnly, Secure, and SameSite=Lax attributes. Better Auth rate limits its
email sign-in endpoint, including the app's compatibility login endpoint.

Google sign-in is allowed only for addresses present and enabled in the
`AllowedGoogleEmail` database table. Allow a therapist with:

```sh
npm run auth:allow-therapist -- --email therapist@example.com
```

This only adds the email to the allowlist; it does not create a user or
password. The user and therapist profile are created on their first Google
sign-in. Allowlisted addresses cannot sign up or sign in with a password.
An administrator can also allow a therapist's Google account with an
authenticated admin session:

```http
POST /api/v1/auth/google
Content-Type: application/json

{"allowGoogleEmail":"therapist@gmail.com"}
```

The endpoint adds the address to the allowlist; it does not create a user.
When the allowed person signs up with Google, the app creates the user and
linked therapist record.

## Database backup

With the repository's PostgreSQL Compose service running, run this command
from the repository root to export the database:

```bash
docker compose exec -T db pg_dump -U myuser -d mydatabase > export.sql
```
