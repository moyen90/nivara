# Nivara

Nivara is a premium modest-fashion commerce platform for Bangladesh. The
project is being built incrementally from the approved product and
architecture brief.

## Current functionality

The workspace contains a Next.js storefront, an Express API, a worker health
service, shared TypeScript packages, CI checks, MongoDB/Prisma identity and
catalog collections, Firebase ID-token verification, and customer
profile/address APIs. The storefront includes responsive navigation, category
and collection pages, product search/filter/sort/pagination, and product detail
pages. The admin console supports Firebase email/password sign-in, category and
product creation, and product publishing.

## Requirements

- Node.js 22 or newer
- pnpm 10.26.2
- MongoDB 6 or newer, configured as a replica set
- A Firebase project with Firebase Authentication enabled

## Local development

1. Copy `.env.example` to `.env`; set the Firebase project ID, public Firebase
   web app settings, and MongoDB replica-set connection string.
2. Install dependencies with `pnpm install`.
3. Push the Prisma schema and seed roles, categories, and demo catalog products:
   `pnpm --filter @nivara/database db:push` and
   `pnpm --filter @nivara/database seed`.
4. Configure Firebase Application Default Credentials locally, then run all
   applications with `pnpm dev`.
5. In Firebase Authentication, enable the Email/Password provider and create
   the intended administrator account. Set `ADMIN_BOOTSTRAP_FIREBASE_UID` to
   its Firebase UID and run
   `pnpm --filter @nivara/database bootstrap-owner` once. Remove the bootstrap
   UID after the role has been granted.

Product images must already be publicly readable from
`storage.googleapis.com`; the API validates those URLs and Next.js only
optimizes images from that host. Image uploading and signed upload URLs are not
part of the current admin console. The seeded products are illustrative demo
data with placeholder images and should be replaced before launch.

The web app is available at `http://localhost:3000`, the API at
`http://localhost:4000`, and the worker health server at
`http://localhost:8081`. The development scripts load the root `.env`;
the worker uses port 8081 locally while production uses the platform's
`PORT` setting.

## Checks

Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and
`pnpm format:check`.

The API and worker expose `/healthz` and `/readyz` health endpoints. These
endpoints report process liveness and dependency readiness. The API's
`/readyz` verifies its MongoDB connection.

See [database setup](./docs/database.md), [API routes](./docs/api.md), and
[authentication and security](./docs/security.md).
