# MongoDB database and identity

The Prisma schema is in `packages/database/prisma/schema.prisma`. Prisma's
MongoDB connector stores IDs as BSON ObjectIds and relations as ObjectId
references. The
identity model stores Firebase UIDs, normalized unique email/phone values,
customer profiles, roles, user-role assignments, and Bangladesh address
fields. The catalog model adds hierarchical categories, products, variants,
product images, collections, and ordered collection membership. UUIDs are
not used for database IDs; request-tracing IDs remain UUIDs. Product prices
are integer BDT poisha, not floating-point taka. Checkout adds persisted
delivery-fee settings and orders containing server-calculated totals plus
immutable product and shipping-address snapshots.

## Connection and schema setup

Set `MONGODB_URI` in the repository-root `.env` file. Local development uses
a replica-set URI such as
`mongodb://localhost:27017/nivara?replicaSet=rs0`; MongoDB Atlas replica sets
also work. Prisma transactions are used for identity synchronization,
address-default updates, and catalog changes, so a standalone MongoDB server
is not sufficient. Configure and initiate a local single-node replica set if
you are not using Atlas.

Push the schema and seed:

```sh
pnpm --filter @nivara/database db:push
pnpm --filter @nivara/database seed
```

Prisma Migrate does not support MongoDB. Review schema changes and run
`pnpm --filter @nivara/database db:push` deliberately in each environment;
the application does not modify the schema automatically.

MongoDB enforces declared unique indexes. Invariants such as one default
address per customer and one primary image per product are maintained by
transactional service logic. API validation enforces positive prices,
fulfillment rules, image ordering, and category hierarchy rules.
Nullable email and phone values are not indexed as unique directly because
MongoDB unique indexes treat missing/null values differently from relational
databases. Required lookup-key fields enforce uniqueness and use a per-Firebase
UID sentinel when the user has no email or phone.

## Initial owner

Create the owner account in Firebase Authentication first. Set
`ADMIN_BOOTSTRAP_FIREBASE_UID` to that account's Firebase UID in the root
`.env`, then run:

```sh
pnpm --filter @nivara/database bootstrap-owner
```

The script only grants the `OWNER` role to the explicitly configured UID. It
does not create Firebase credentials or expose an unauthenticated bootstrap
API. Remove the bootstrap UID from the environment after it completes.

## Initial catalog

The seed command creates the `CUSTOMER`, `OWNER`, `MANAGER`, and `OPERATOR`
roles, three starting categories, and four illustrative published products:
two kurtis and two co-ord sets, each with S/M/L/XL variants. They have
placeholder artwork in the storefront and are safe to re-seed by slug and SKU.
Replace their names, descriptions, prices, and add real product images before
launch; the sample records are not a statement of actual stock.
