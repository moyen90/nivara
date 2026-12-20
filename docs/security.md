# Authentication and security

Firebase Authentication is the identity provider. The API accepts Firebase ID
tokens as bearer tokens, verifies them with the Firebase Admin SDK, and checks
revocation status before resolving a local user. Configure
`FIREBASE_PROJECT_ID` and Application Default Credentials. On Google Cloud,
use a least-privilege service account; locally, use Google Cloud Application
Default Credentials or set `GOOGLE_APPLICATION_CREDENTIALS` to a service
account JSON file kept outside the repository. Restrict access to that file and
never commit it. Keep `FIREBASE_PROJECT_ID` equal to
`NEXT_PUBLIC_FIREBASE_PROJECT_ID`. For local ADC, set its quota project to the
same Firebase project with
`gcloud auth application-default set-quota-project <firebase-project-id>`.
The Google Cloud project must have the Identity Toolkit API
(`identitytoolkit.googleapis.com`) enabled. When using a quota project, the
authenticated principal needs permission to use it.

The storefront supports Firebase email/password and Google popup sign-in.
Enable the Google provider in Firebase Authentication and add each storefront
host to Firebase's authorized domains before using Google sign-in.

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

Checkout trusts neither cart prices nor a browser-provided payment status. The
API reloads owned addresses and active, published variants, checks each
submitted price against the current catalog price, and calculates totals from
database values. Orders preserve item and shipping-address snapshots. A
gateway return only triggers server-to-server verification; only verified
invoice, currency, and amount details can mark an online order paid.

SSLCOMMERZ and bKash credentials belong only in the API environment. Online
methods stay unavailable unless credentials and a public HTTPS callback base
URL are configured. Use provider sandbox credentials for testing and keep
production keys outside source control. Redirect and callback query parameters
are not evidence of payment.

Catalog image URLs are restricted to HTTPS `storage.googleapis.com` URLs,
matching the Next.js image allowlist. The current workflow expects images to
be uploaded and made publicly readable in the configured bucket separately;
it does not yet issue signed upload URLs.

The initial owner is granted by the one-time
`ADMIN_BOOTSTRAP_FIREBASE_UID` script described in
[database setup](./database.md). Do not expose owner bootstrap through a
public API.
