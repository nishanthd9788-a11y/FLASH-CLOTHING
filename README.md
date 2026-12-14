# DUSKRY CLOTHZ

A responsive React/Vite storefront and Express REST API for DUSKRY CLOTHZ streetwear. The active catalog is limited to T-Shirts, Full Sleeve T-Shirts, Half Sleeve T-Shirts, Jerseys, and Jackets.

## Project layout

```text
flash-clothing/
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   ├── public/images/       # Supplied local image assets
│   └── src/                 # React storefront, admin product screen, and styles
├── backend/
│   ├── database.sql
│   ├── .env.example
│   └── src/
│       ├── config/          # Database connections and catalog rules
│       ├── controllers/
│       ├── middleware/
│       ├── models/
│       ├── routes/
│       └── server.js
└── .gitignore
```

## Requirements

- Node.js 18 or newer and npm
- MySQL 8.x for the primary database, or MongoDB 6+ as an alternative
- Razorpay test credentials only if you want to complete checkout through the gateway

## 1. Set up MySQL

Start your local MySQL server, then import the schema and sample catalog from the project root:

```powershell
mysql -u root -p < .\backend\database.sql
```

If the `mysql` command is not on your PATH, run `database.sql` from MySQL Workbench or another MySQL client. The SQL creates the `flash_clothing` database and seeds sample products with local image paths.

## 2. Configure and run the API

In PowerShell, from the project root:

```powershell
if (!(Test-Path .\backend\.env)) {
  Copy-Item .\backend\.env.example .\backend\.env
}
```

Edit `backend/.env`: set the local MySQL username, password, and database; replace `JWT_SECRET` with a private random value of at least 32 characters. Do not commit `.env`.

Set `INITIAL_ACCOUNT_PASSWORD` in this ignored `.env` file to the password for the configured account (`.env.example` sets `INITIAL_ACCOUNT_EMAIL` to `luffy@gmail.com`). Use a private password manager or secret manager; never put the password in source code, a command-line argument, or a committed file. After the database is ready, provision the optional customer account:

The script hashes the password with bcrypt before storing it. Re-running it resets that account's password and revokes its active sessions. Account registration is also available through the storefront. The API requires a valid `JWT_SECRET`; the initial-account email and password are only used by the optional provisioning script. MySQL's `auth_version` column is added automatically on startup for existing databases; new databases include it in `database.sql`.

```powershell
npm install
npm run provision:initial-account --workspace=flash-clothing-backend
npm run dev:backend
```

### Provision the administrator

The storefront does not include an administrator dashboard; administrator functions are available through the protected `/api/admin` endpoints. Set `INITIAL_ADMIN_EMAIL=admin123@gmail.com` and `INITIAL_ADMIN_PASSWORD` in the ignored `backend/.env` file. Use a private password; do not put it in `.env.example`, source code, or a committed file. Then, from `backend/`, run:

```powershell
npm run provision:admin
```

The script bcrypt-hashes the password and creates or promotes that account to the administrator role. If the account already exists, provisioning resets its password and revokes its existing sessions. Keep the environment file private and rotate this initial password after the first sign-in. Admin login uses the existing rate-limited authentication endpoint; all `/api/admin` routes enforce the administrator role on the server. After signing in as an administrator, manage products at `/admin/products`.

Run the API from the project root with `npm run dev:backend` (or `npm run start:backend`). It listens on the `PORT` in `backend/.env`, defaulting to `5000`. Check `http://localhost:5000/api/health` (replace the port if configured differently). The HTTP server starts even if the database is offline: health reports HTTP 503 with `status: "degraded"`, and database-backed routes return HTTP 503 with an explicit error. The backend logs the database connection failure; it does not substitute mock catalog or account data. Start the configured database and restart the API to restore database-backed requests.

## 3. Run the React frontend

Open a second terminal from the project root:

```powershell
npm run dev:frontend
```

Open the Vite URL shown in the terminal (usually `http://localhost:5173`). Vite resolves `App.css` from the frontend folder even when launched from the repository root, and derives its `/api` proxy target from `backend/.env`'s `PORT`. To override the target, set `VITE_API_PROXY_TARGET=http://127.0.0.1:<port>` in `frontend/.env.local`; restart Vite after changing environment variables. Leave `VITE_API_URL` unset for same-origin proxying.

The storefront uses client-side routes for `/`, `/shop`, `/new-arrivals`, `/collections`, `/collections/t-shirts`, `/collections/full-sleeve`, `/collections/half-sleeve`, `/collections/jerseys`, `/collections/jackets`, `/product/:id`, `/wishlist`, `/cart`, `/about`, `/contact`, `/login`, `/register`, `/account`, `/checkout`, `/order-success`, and `/admin/products`. Vite and its preview server serve the SPA fallback for direct route access. Production hosting must also rewrite these paths to `frontend/index.html`.

Create a production frontend build from the project root with `npm run build:frontend`.

## Database selection

MySQL is the default and uses `backend/database.sql`. To choose MongoDB instead, set `DATABASE_PROVIDER=mongodb` and `MONGODB_URI` in `backend/.env`; MongoDB is used exclusively, not as a second write target. The Mongoose schemas are created by the API on first use. Do not import the MySQL seed SQL when running MongoDB; add products using an authenticated administrator account/API.

## Backend order and payment APIs

The backend supports authenticated order creation and history through `/api/orders`, and optional Razorpay test payments. To enable test payments, set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in `backend/.env`, then restart the API. The API verifies the checkout signature and captured payment before changing payment status to `paid`; card details are handled by Razorpay and are never stored by this app.

The storefront loads only the five permitted apparel categories from the backend API, keeps guest carts in the browser, and syncs signed-in carts with the server using HttpOnly cookie sessions. Size choices are retained in carts and orders. Checkout creates a pending backend order and requires Razorpay test credentials to complete payment. The protected admin screen supports product creation, editing, removal, category/size selection, stock and price updates, and product-image uploads.

Checkout delivery details are stored with each order. MySQL adds the nullable `shipping_address` JSON column on startup for existing databases; MongoDB adds the field through its order schema. Product schema updates preserve existing rows and customer/order records; products outside the active apparel categories are excluded from storefront, cart, and admin product listings rather than bulk-deleted. MySQL also migrates the category column to a string type and adds size fields to products, carts, and order items.

## API overview

| Method | Endpoint                              | Access    | Purpose                        |
| ------ | ------------------------------------- | --------- | ------------------------------ |
| GET    | `/api/health`                         | Public    | API health                     |
| GET    | `/api/products?search=&category=`     | Public    | Search/filter catalog          |
| GET    | `/api/products/:id`                   | Public    | Product details                |
| POST   | `/api/products`                       | Admin     | Create a product               |
| PATCH  | `/api/products/:id`                   | Admin     | Update a product               |
| DELETE | `/api/products/:id`                   | Admin     | Delete a product               |
| POST   | `/api/auth/login`                     | Public    | Log in                         |
| POST   | `/api/auth/register`                  | Public    | Create a customer account      |
| GET    | `/api/auth/me`                        | Signed in | Current account                |
| POST   | `/api/auth/logout`                    | Signed in | Revoke the current account sessions |
| GET    | `/api/cart`                           | Signed in | Get saved cart                 |
| PUT    | `/api/cart/items`                     | Signed in | Set product quantity           |
| DELETE | `/api/cart/items/:productId`          | Signed in | Remove a cart item             |
| POST   | `/api/orders`                         | Signed in | Create a pending order         |
| GET    | `/api/orders`                         | Signed in | Order history                  |
| POST   | `/api/orders/:orderId/payment`        | Signed in | Create/get Razorpay test order |
| POST   | `/api/orders/:orderId/verify-payment` | Signed in | Verify payment server-side     |
| GET    | `/api/admin/overview`               | Admin     | Real order counts and sales analytics |
| GET    | `/api/admin/orders`                  | Admin     | Search, filter, sort, and paginate orders |
| GET    | `/api/admin/orders/:orderId`          | Admin     | Order detail and recorded status history |
| PATCH  | `/api/admin/orders/:orderId/status`   | Admin     | Update validated fulfillment status |
| GET    | `/api/admin/products`                 | Admin     | List catalog items              |
| POST   | `/api/admin/products/images`          | Admin     | Upload a JPEG, PNG, or WebP product image |
| POST/PATCH/DELETE | `/api/admin/products...`   | Admin     | Create, update, and remove products |
| GET    | `/api/admin/customers`                | Admin     | Paginated customer records      |

The browser session uses a short-lived JWT in an HttpOnly, SameSite cookie; the JWT is not returned in JSON or stored in browser JavaScript storage. Logout increments the account session version, invalidating existing sessions. Login and registration are rate limited, and mutating API requests validate their browser origin. Catalog reads are public; cart and order APIs require authentication, and product-management mutations and all admin APIs additionally require the `admin` role. Never expose a database password, initial account password, JWT secret, or Razorpay secret in frontend code.

Keep the frontend and API on the same site with the default `SESSION_COOKIE_SAME_SITE=lax`. If they must be on different sites, use HTTPS and set `SESSION_COOKIE_SAME_SITE=none`.

For either database provider, use `npm run provision:admin` rather than manually editing the role. Existing order records are migrated to a separate fulfillment status with an initial status-history entry when the API connects. Payment status remains independent of fulfillment status; revenue and best-seller totals include paid, non-cancelled orders only.

Payment card details are handled by Razorpay and are never exposed to the app.

## Images

The supplied images are copied to `frontend/public/images/`. Product records can use `/images/...` URLs, and administrator uploads are stored under `backend/uploads/products/` and served through `/uploads/...`. Uploads are restricted to valid JPEG, PNG, and WebP files up to 5 MB.

## Notes

- Initial account provisioning hashes passwords with bcrypt. Authentication uses short-lived, revocable signed JWT sessions.
- Input is validated in API controllers; SQL queries use parameters; CORS and unsafe request origins are restricted to `FRONTEND_ORIGIN`; Helmet and authentication rate limits are enabled.
- This starter does not include tax calculation, password reset, email delivery, or production payment credentials. Configure those before a real launch. Replace the footer's social-platform links with the official brand profiles before launch.
