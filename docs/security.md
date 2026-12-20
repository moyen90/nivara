# Authentication and security

Firebase Authentication is the identity provider. The API accepts Firebase ID
tokens as bearer tokens, verifies them with the Firebase Admin SDK, and checks
revocation status before resolving a local user. Configure
`FIREBASE_PROJECT_ID` and Application Default Credentials. On Google Cloud,
use a least-privilege service account; locally, use Google Cloud Application
Default Credentials. Never commit service-account keys or tokens.

Customer profile and address routes derive the user ID from the verified
token and local database record. Address reads, updates, and deletes include
the owning user ID in their database predicates. Role assignments are stored
separately from Firebase claims; browser-supplied roles are not trusted.
MongoDB stores IDs as ObjectIds, and Prisma emulates relations without
database foreign keys, so ownership and relationship checks stay in the
service layer.

Customer phone numbers are validated as Bangladesh mobile numbers and stored
in normalized E.164 form. Email and phone values have unique constraints.
Errors return request IDs and do not expose Firebase tokens, database
connection details, or internal exception messages.

Catalog administration is limited to users with the server-side `OWNER` or
`MANAGER` role. Use the one-time owner bootstrap process to grant the first
role; never accept role names from a browser request. Firebase web settings
are public client configuration, but Firebase Admin credentials and database
credentials must remain server-side.

Catalog image URLs are restricted to HTTPS `storage.googleapis.com` URLs,
matching the Next.js image allowlist. The current workflow expects images to
be uploaded and made publicly readable in the configured bucket separately;
it does not yet issue signed upload URLs.

The initial owner is granted by the one-time
`ADMIN_BOOTSTRAP_FIREBASE_UID` script described in
[database setup](./database.md). Do not expose owner bootstrap through a
public API.
