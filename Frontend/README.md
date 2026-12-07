# RentSnap — frontend v1.2 · Premium MVP

A standalone Next.js App Router workspace for the seven-day RentSnap Django REST MVP. This is an operational rental workspace with developer diagnostics: all business records are loaded from your backend, not sample fixtures. The design uses a muted forest-green palette, responsive navigation, operational dashboard, compact searchable tables, two-column booking on larger screens and rental lifecycle progress. The dashboard includes live counts of active rentals due today and past their scheduled due date (including returned but unsettled rentals). Inventory detail offers a standalone date-based availability check.

## 1. Folder arrangement

Extract the archive next to your existing backend:

```
RentSnap/
  rentsnap-backend/  # existing Django project (unchanged)
  rentsnap-frontend/ # this directory
```

Requirements: Node.js 20.9+ (a supported Node LTS release recommended), npm, and your existing Django environment. The frontend uses Next.js 16, React 19, React DOM 19, Lucide React icons, native fetch and Tailwind CSS v4. JavaScript/JSX is used to keep the code approachable. Tailwind CSS v4, @tailwindcss/postcss and PostCSS are declared as development dependencies. No Redux, Axios or frontend database is required. `npm install` resolves dependencies in `package.json`; a lockfile will be generated on your machine (none is included because package registry access was unavailable when this archive was prepared).

## 2. Start the backend (PowerShell, terminal 1)

```powershell
cd rentsnap-backend
.\.venv\Scripts\Activate.ps1
python manage.py check
python manage.py runserver 127.0.0.1:8000
```

Use your existing `.env`, database and migrations. For local HTTP, use `DEBUG=True` and include `127.0.0.1` in `ALLOWED_HOSTS`. Check http://127.0.0.1:8000/api/health/ first. If you are using PostgreSQL, ensure its service is running. Do not recreate or delete the database.

## 3. Start the frontend (PowerShell, terminal 2)

```powershell
cd rentsnap-frontend
Copy-Item .env.example .env.local
npm install
npm run dev
```

Do not overwrite `.env.local` if you already created it. If you use the default local Django address, `.env.local` is optional: the proxy defaults to `http://127.0.0.1:8000`. No Gunicorn, Waitress, Uvicorn, Docker, Nginx or new Django packages are needed for local use. Open http://localhost:3000. The supplied default is `DJANGO_API_URL=http://127.0.0.1:8000` (do not append `/api`). If the backend host differs, edit `.env.local` and restart Next.js. The server-side route handler forwards permitted API calls to Django on your behalf. Requests from the browser are same-origin, so there is no need to install `django-cors-headers`, modify CORS, or disable CSRF for this JWT workflow. Swagger still runs directly on Django; the sidebar link is specifically for the default local backend.

```powershell
npm run build
npm run start
```

Stop the dev server before running `npm run start` on the same port. The production build requires a working Next.js server; static export is not supported. Use the patched releases of dependencies and review `npm audit` before deployment.

## 4. Verify the full workflow

1. Register an owner account using the email/password form. Sign in. Create a shop. Dashboard starts with actual counts from the backend.
2. Inventory: add Plastic Chair (100 units, BDT 20/day) and Folding Table (20 units, BDT 150/day). Open records, edit name/rate/quantity, archive/reactivate a product. Catalog shows owned stock, not date-specific availability.
3. Customers: add Rahim Uddin and a phone number. Search and edit the contact, open rental history, or start a booking from the customer detail.
4. Rentals: create a booking starting today, ending two days later (3 inclusive days). Select the customer and 30 chairs. Use **Check availability**; the price estimate should be BDT 1,800. Confirm. Django remains authoritative on stock and pricing. An availability preview is not a reservation.
5. Open the new rental. Record a BDT 500 payment, verify BDT 1,300 due. Dispatch all items. Try a partial return with total returned = 20; 10 units remain outstanding. Repeat 20, then submit total 30. The rental stays ACTIVE.
6. Record BDT 1,300; the Complete button becomes enabled. Complete and verify read-only details. A separate unpaid BOOKED rental can be cancelled instead. Return and payment forms reject obviously invalid values before sending; use Swagger for negative API tests (e.g. excessive return, overpayment, cross-shop IDs, duplicate dispatch).
7. Check dashboard totals, list filters, customer search, sorting, page navigation and detail views. The lists use actual backend pagination; there is no artificial client-side limit on selecting customers/products.
8. Register a second account in another browser profile or private window. Do not create a shop for it. From the owner's Shop & staff view, assign that registered email. Sign in as staff or use Check membership. Verify that inventory writes and staff assignment are not exposed to staff. Register a third account with its own shop to verify tenant isolation via Swagger/tests.
9. Shop & staff includes manual access-token refresh and current user/membership reload. Click the health indicator to check the public health endpoint.

Use the **API activity** panel (sidebar or top-bar) to inspect the most recent 40 frontend API calls, HTTP status, duration and expandable JSON responses. Login/registration/refresh response bodies are hidden. Other responses may contain customer information, so don't share logs publicly. No fake dashboard data or simulated backend is used.

## 5. Endpoint coverage

| Method / Django route | UI entry |
|---|---|
| GET /api/health/ | Health status / click to recheck |
| POST /api/auth/register/ | Create account |
| POST /api/auth/login/ | Sign in |
| POST /api/auth/refresh/ | Automatic refresh after 401, manual refresh |
| GET /api/auth/me/ | Session initialization / fetch account |
| POST /api/shops/ | Create shop onboarding |
| GET /api/shops/me/ | Session initialization / membership reload |
| GET, POST /api/shops/staff/ | Owner team list and assignment |
| GET, POST /api/products/ | Inventory, booking picker, add product |
| GET, PATCH /api/products/{id}/ | Product dialog / edit |
| PATCH /api/products/{id}/status/ | Archive or reactivate |
| GET, POST /api/customers/ | Customers, booking picker, add customer |
| GET, PATCH /api/customers/{id}/ | Customer dialog / edit |
| GET /api/rentals/availability/ | Booking availability check per product |
| GET, POST /api/rentals/ | Rental list / confirm booking |
| GET /api/rentals/{id}/ | Rental detail dialog |
| POST /api/rentals/{id}/dispatch/ | Confirm full dispatch |
| POST /api/rentals/{id}/return/ | Cumulative return form |
| POST /api/rentals/{id}/payments/ | Record offline payment |
| POST /api/rentals/{id}/cancel/ | Cancel unpaid booking |
| POST /api/rentals/{id}/complete/ | Complete settled rental |
| GET /api/dashboard/ | Overview metrics |

The generated Django OpenAPI schema and Swagger remain available separately for developer diagnostics. Platform Django Admin is not replicated in this frontend.

## 6. Code organization

```
app/
  layout.js          # App Router shell and metadata
  page.js            # Workspace entry
  globals.css        # Tailwind import, theme tokens, shared controls & contextual rules
  icon.svg           # App favicon
  api/backend/[...path]/route.js  # Allowlisted Django API proxy
components/
  workspace.js       # Auth, onboarding, sidebar, dashboard, staff, API activity
  catalog.js         # Inventory and customer CRUD dialogs
  rentals.js         # Rental list, booking, availability and lifecycle dialogs
  ui.js              # Shared controls, loading/error states, pagination, dialogs
lib/
  api.js             # API client, session, refresh, diagnostics, money/date helpers
```

## 7. Important decisions / limitations

- Built against the project guide, Day 1–7 implementation and backend README, not a live repository/schema. Exact field names match the tutorial (`role`, `customer_name`, `product_name`, `can_complete`, `outstanding_receivables`, etc.). If your backend differs, inspect the response in API activity and align the field or path in `lib/api.js` / the relevant component. The backend always enforces permissions and constraints.
- The UI is a functional MVP/testing workspace, not a fully hardened public SaaS release. Tokens are stored in browser `sessionStorage` per tab (not localStorage). They are accessible to scripts running on the origin. For public production, use a hardened BFF with HttpOnly secure cookies, CSRF defenses and appropriate security headers. Logout clears client tokens; it does not revoke already-issued JWTs. Do not host this frontend publicly without reviewing authentication, proxy security, rate limits, HTTPS and monitoring.
- GET requests can retry once after a token refresh; writes are never automatically replayed. If a write times out or returns an ambiguous error, reload the record and verify its result before submitting again, particularly payments. The backend has no payment idempotency key.
- Date range uses Asia/Dhaka and inclusive rental days. Currency is BDT; the estimate uses integer-cent arithmetic. Backend prices and balances are authoritative.
- The frontend follows the tutorial's dispatch date restriction, preserves existing archived bookings, and does not add refunds, deposits, staff removal, subscriptions, online payments or other excluded features.
- The Tailwind v4 core compiler, JavaScript/JSX syntax and four mocked helper tests passed in the packaging environment, but a complete Next.js build and browser/live-backend QA were not possible because npm registry DNS resolution failed and the actual Django backend is unavailable. Run `npm install`, `npm run build` and the end-to-end workflow on your machine before relying on this frontend.

## 8. Tailwind styling

This version uses Tailwind CSS v4 via `@import "tailwindcss";` and `postcss.config.mjs`. Theme tokens live in `app/globals.css` (`bg-canvas`, `text-brand`, `border-line`, `shadow-panel` etc.). Most static layout classes and responsive breakpoints are utilities directly in JSX; shared controls and nested/state-specific rules use `@apply` in the stylesheet. The 4px spacing token preserves the original proportions. A few custom declarations preserve gradients, transitions and accessibility behavior. No Tailwind v3 config or `tailwindcss init -p` command is needed.

If upgrading an existing copy, replace the source files with this version, keep your `.env.local`, and run `npm install` again. The backend, native fetch helper, API paths and proxy remain unchanged.

Run `npm run test:helpers` to execute four mock-based tests of the API helper (no Django or Next.js process needed). These are not a replacement for the live integration checklist.
