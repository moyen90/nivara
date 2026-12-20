# API foundation

All implemented REST endpoints are under `/api/v1`. Successful responses use
`{ "success": true, "data": ..., "meta": { "requestId": "..." } }`.
Errors use the same request ID and include a stable error code and message.
Validation failures also include field-level details. Product prices are
integer BDT poisha serialized as decimal strings; for example, `"320000"`
means ৳3,200.00.

## Authentication

Customer routes require `Authorization: Bearer <Firebase ID token>`. The API
verifies tokens with Firebase Admin, checks revocation, synchronizes the
Firebase UID into the local database, and assigns the `CUSTOMER` role if
needed. Role and ownership information is always resolved server-side.

## Customer

| Method   | Path                       | Purpose                                          |
| -------- | -------------------------- | ------------------------------------------------ |
| `POST`   | `/auth/session`            | Verify token and synchronize the Firebase user    |
| `GET`    | `/me`                      | Read the authenticated customer's profile        |
| `PATCH`  | `/me`                      | Update display name or Bangladesh phone number   |
| `GET`    | `/me/addresses`            | List only the authenticated customer's addresses |
| `POST`   | `/me/addresses`            | Create an address                                |
| `PATCH`  | `/me/addresses/:addressId` | Update an owned address                          |
| `DELETE` | `/me/addresses/:addressId` | Delete an owned address                          |

Phone inputs accept common Bangladesh national and `+880` forms and are stored
in E.164 form. Address data includes division, district, upazila/thana, area,
address line, and optional postal code.

## Checkout and orders

| Method  | Path                       | Access        | Purpose                                        |
| ------- | -------------------------- | ------------- | ---------------------------------------------- |
| `GET`   | `/checkout/config`         | Public        | Read delivery rates and available payments     |
| `POST`  | `/checkout/orders`         | Customer      | Validate cart/address and create an order      |
| `GET`   | `/me/orders/:orderNumber`  | Order owner   | Read the authenticated customer's order        |
| `GET`   | `/admin/settings/delivery` | Owner/manager | Read delivery fees in poisha                   |
| `PATCH` | `/admin/settings/delivery` | Owner/manager | Update the inside/outside Dhaka delivery fees  |

Order creation accepts a saved address ID, customer email, payment method, and
product/variant IDs with quantities and expected current prices. The API
revalidates ownership, availability, and prices, then calculates authoritative
subtotal, delivery area, fee, and total. Delivery is classified as inside
Dhaka when the saved address district is `Dhaka` (case-insensitive); all other
districts use the outside-Dhaka fee. The fees are configured in integer poisha.

Cash-on-delivery orders are confirmed immediately and remain unpaid. Online
orders are confirmed only after the server verifies the gateway transaction,
invoice, currency, and amount. A browser return URL is informational and is
never treated as proof of payment.

SSLCOMMERZ and bKash stay unavailable until their server-side credentials and
a public HTTPS `API_PUBLIC_URL` are configured. See the checkout variables in
[`.env.example`](../.env.example). Keep gateway secrets out of browser
configuration and source control. Configure sandbox merchant credentials for
testing; only use live mode with production merchant credentials.

Gateway callbacks are handled at `/payments/sslcommerz/{success,fail,cancel,ipn}`
and `/payments/bkash/callback`. The API validates SSLCOMMERZ callbacks with
merchant signature checks and the validation server, and executes/queries
bKash transactions before recording payment. These callback URLs must be
reachable from the providers over HTTPS.

## Public catalog

| Method | Path                            | Purpose                                        |
| ------ | ------------------------------- | ---------------------------------------------- |
| `GET`  | `/categories`                   | List active categories                         |
| `GET`  | `/collections`                  | List published collections                     |
| `GET`  | `/products`                     | Search/filter/sort/paginate published products |
| `GET`  | `/products/:slug`               | Read a published product                       |
| `GET`  | `/products/:productId/variants` | List active variants for a published product   |

Product-list filters include `category`, `collection`, `search`, `minPrice`,
`maxPrice`, `sort`, `page`, and `limit`. `minPrice` and `maxPrice` are integer
BDT poisha strings. The list response includes pagination metadata.
Database resource IDs use 24-character MongoDB ObjectId hex strings; request
IDs in response metadata remain UUIDs.

## Catalog administration

All admin routes require a verified Firebase ID token and a server-assigned
`OWNER` or `MANAGER` role. Browser-supplied role values are ignored.

| Method  | Path                                             | Purpose                        |
| ------- | ------------------------------------------------ | ------------------------------ |
| `GET`   | `/admin/categories`                              | List categories                |
| `POST`  | `/admin/categories`                              | Create a category              |
| `PATCH` | `/admin/categories/:categoryId`                  | Update a category              |
| `GET`   | `/admin/products`                                | List products and variants     |
| `POST`  | `/admin/products`                                | Create a product with variants |
| `PATCH` | `/admin/products/:productId`                     | Update or publish a product    |
| `POST`  | `/admin/products/:productId/variants`            | Add a product variant          |
| `PATCH` | `/admin/products/:productId/variants/:variantId` | Update a product variant       |
| `POST`  | `/admin/products/:productId/images`              | Add a product image URL        |
| `GET`   | `/admin/collections`                             | List collections               |
| `POST`  | `/admin/collections`                             | Create a collection            |
| `PATCH` | `/admin/collections/:collectionId`               | Update a collection            |
| `GET`   | `/admin/settings/delivery`                        | Read delivery fees                |
| `PATCH` | `/admin/settings/delivery`                        | Update delivery fees              |

Product image URLs must use HTTPS on `storage.googleapis.com`. The current
admin UI provides category/product creation and draft/publish controls;
collection management and image upload are API/storage setup tasks rather
than UI workflows.
