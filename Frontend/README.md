# RentSnap — Frontend v3.0

Next.js App Router frontend for the existing RentSnap Django REST backend, including the Maintenance application. It uses the existing forest-green identity, a compact shared workspace, actual URL routes and real API data. There are no runtime demo records, mock-server fallbacks or frontend database.

## 1. Install alongside your existing backend

Extract the ZIP so your project looks like this (keep the existing backend unchanged):

```text
RentSnap/
├── Backend/         # existing Django project, manage.py, .venv, migrations, .env
└── frontend/        # this folder
    ├── app/
    ├── components/
    ├── features/
    ├── lib/
    ├── tests/
    └── package.json
```

Use Node.js 20.9+ (a supported Node LTS release is recommended). The stack is Next.js 16, React 19, JavaScript/JSX, Tailwind CSS v4 and Lucide React, with native fetch. There is no Redux, Axios or additional Django dependency.

### Terminal 1 — existing backend (PowerShell)

```powershell
cd Backend
.\.venv\Scripts\Activate.ps1
python manage.py check
python manage.py migrate
python manage.py runserver 127.0.0.1:8000
```

Use the existing PostgreSQL database and configuration. The Maintenance application, URL inclusion and migrations must be installed on Django, and the rental/inventory service integration must be present. Do not delete existing databases or migrations. For local HTTP, ensure `DEBUG=True` and `127.0.0.1` is an allowed host. Check http://127.0.0.1:8000/api/health/.

### Terminal 2 — frontend (PowerShell)

From the RentSnap root:

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:3000. The default Django URL is `http://127.0.0.1:8000`, so environment configuration is optional. To change it, copy `.env.example` to `.env.local`, edit the URL and restart Next:

```powershell
Copy-Item .env.example .env.local
```

Do not overwrite an existing `.env.local`. `DJANGO_API_URL` is the server-side backend base URL, without `/api`. `NEXT_PUBLIC_SWAGGER_URL` is the browser-accessible API documentation URL. The same-origin Next.js proxy forwards requests with JWT authentication; no CORS/CSRF settings need to be weakened or modified for this local JWT workflow.

The package manifest retains the previous dependency ranges. A lockfile is not included because dependency installation was blocked by DNS in the packaging environment. `npm install` generates one; commit it for reproducible future installs.

## 2. URL structure

The old component-driven tab switching is replaced with actual Next.js route segments. Navigation uses URLs and supports direct links, browser refresh, and back/forward history. The shared workspace layout manages login, shop setup, membership, health, diagnostics and navigation across pages. Login and shop onboarding remain a shared access gate rather than separate public URL routes. All creation forms use contextual dialogs on the current page; rental and maintenance detail records retain dedicated URLs. Successful creation closes the dialog, refreshes live data, and offers a View record link in the toast.

| URL | Purpose |
| --- | --- |
| `/` | Redirect to dashboard |
| `/dashboard` | Live operational summary and attention queue |
| `/rentals` | Rental list, status/date/search/customer filters, pagination |
| `/rentals/new` | Legacy redirect to booking dialog on Rentals |
| `/rentals/[id]` | Detail, dispatch, returns, payments, cancel, completion |
| `/inventory` | Catalog, add/edit/archive/reactivate, date availability and maintenance links |
| `/maintenance` | Maintenance list, global status counts, filters, warning severity |
| `/maintenance/new` | Legacy redirect to assignment dialog on Maintenance |
| `/maintenance/[id]` | Lifecycle timeline, reason, initiator, stock impact and permitted actions |
| `/customers` | Contacts, edit, customer rental history and booking shortcuts |
| `/shop` | Shop membership, staff assignment and session controls |

Deep-link examples:

- `/rentals?status=ACTIVE&due_to=2026-12-09`
- `/rentals?customer_id=3`
- `/rentals/new?customer_id=3`
- `/maintenance?product=5&status=IN_PROGRESS`
- `/maintenance/new?product=5`

## 3. Source architecture

```text
frontend/
├── app/
│   ├── (workspace)/              # route group; not part of the URL
│   │   ├── layout.js            # persistent authenticated workspace shell
│   │   ├── dashboard/page.js
│   │   ├── rentals/
│   │   │   ├── page.js
│   │   │   ├── new/page.js       # compatibility redirect only
│   │   │   └── [id]/page.js
│   │   ├── inventory/page.js
│   │   ├── maintenance/
│   │   │   ├── page.js
│   │   │   ├── new/page.js       # compatibility redirect only
│   │   │   └── [id]/page.js
│   │   ├── customers/page.js
│   │   └── shop/page.js
│   ├── api/backend/[...path]/route.js
│   ├── globals.css              # design tokens, shared styles, responsive layouts
│   ├── layout.js
│   └── page.js
├── components/
│   ├── WorkspaceShell.jsx       # shared shell and workspace context
│   └── ui.js                    # buttons, forms, dialogs, data states, pagination, useData
├── features/
│   ├── auth/                    # sign-in, registration, shop setup
│   ├── dashboard/
│   ├── catalog/                 # products/customers, forms, detail, availability
│   ├── rentals/                 # list, table, booking, detail, action forms, picker
│   ├── maintenance/             # list, assignment, detail, status indicators, workflow helpers
│   ├── shop/
│   └── diagnostics/             # API activity inspector
├── lib/
│   ├── api.js                   # JWT, requests, refresh, formatting, pagination helpers
│   └── backend-proxy.mjs         # explicit allowlist, forwarding, backend errors
├── tests/
│   ├── api.test.mjs
│   ├── maintenance.test.mjs
│   └── proxy.test.mjs
├── .env.example
├── postcss.config.mjs
└── package.json
```

Pages own navigation; features own workflows; shared UI handles common interaction patterns. Server-side code holds only the configured backend URL. Django is the source of truth for all business state.

## 4. API contract (34 method/route combinations)

All paths below are relative to Django `/api/` with trailing slashes. The Next proxy maps `/api/backend/...` to these routes and preserves query parameters and status codes.

| Path | Method | Used for |
| --- | --- | --- |
| `health/` | GET | Health indicator |
| `auth/register/` | POST | Register account |
| `auth/login/` | POST | Obtain JWT tokens |
| `auth/refresh/` | POST | Refresh access token |
| `auth/me/` | GET | Current user |
| `shops/` | POST | Create shop |
| `shops/me/` | GET | Membership, role, current shop |
| `shops/staff/` | GET, POST | Staff list and existing account assignment |
| `products/` | GET, POST | Catalog list and create |
| `products/{id}/` | GET, PATCH | Product detail and edit |
| `products/{id}/status/` | PATCH | Archive/reactivate |
| `customers/` | GET, POST | Contact list and create |
| `customers/{id}/` | GET, PATCH | Customer detail and edit |
| `rentals/` | GET, POST | Rental list and booking |
| `rentals/availability/` | GET | Date-based quantity preview |
| `rentals/{id}/` | GET | Rental detail |
| `rentals/{id}/dispatch/` | POST | Full dispatch |
| `rentals/{id}/return/` | POST | Cumulative item returns |
| `rentals/{id}/payments/` | POST | Offline payment |
| `rentals/{id}/cancel/` | POST | Cancel unpaid booking |
| `rentals/{id}/complete/` | POST | Complete settled rental |
| `dashboard/` | GET | Live summary |
| `maintenance/` | GET, POST | Paginated records and assignment |
| `maintenance/{id}/` | GET | Maintenance detail |
| `maintenance/{id}/start/` | POST | ASSIGNED → IN_PROGRESS |
| `maintenance/{id}/finish/` | POST | IN_PROGRESS → FINISHED |
| `maintenance/{id}/return/` | POST | Allowed active stages → RETURNED_TO_STOCK |

Maintenance assignment sends exactly `{product_id, quantity, reason}`. Its actions need no body. List query parameters are `status`, `product`, `search`, `ordering`, `page`. No invented warning-filter endpoint, maintenance cost field, expected return date, or available-maintenance quantity endpoint is used. The warning label, outcome and blocks-stock indicator come from the server response. Status counts use paginated API `count`, not current-page row counts. Open maintenance counts are record counts, not quantities, and are global to the current shop, independent of list filters.

### Role and lifecycle semantics

| Operation | Owner | Staff |
| --- | --- | --- |
| View records | Yes | Yes |
| Assign | Yes | No |
| Start | Yes | Yes |
| Finish | Yes | Yes |
| Return/cancel/interruption | Yes | No |

Assigned, in-progress and finished records block stock. Only physical return releases it; total owned quantity never changes. Seven-day and ten-day warnings are operational indicators, not automatic release or push notifications. Existing confirmed bookings at any future date are protected by the Django assignment service. The frontend displays owned quantity, not an invented estimate of assignable stock; Django validates the actual requested quantity. Direct edit/delete is unavailable. Archived products remain selectable for maintenance because the agreed service allows repairing owned archived stock.

## 5. Manual acceptance checks against your Django backend

Use an owner test account in a development database, not live customer records. Test with staff in a separate browser profile.

1. Register, sign in, create a shop or check membership. Verify dashboard, health indicator and sign-out.
2. Create a chair product with 100 owned units and a daily rate; create a customer. Check inventory search, edit, archive/reactivate, customer edit/history, and pagination.
3. Assign 30 chairs to maintenance. Verify the new record is ASSIGNED and the owned quantity stays 100. Date availability for a period without rental commitments should now be 70.
4. Start maintenance, finish it, and verify availability remains 70. Return to stock; availability becomes 100. Confirm the outcome is COMPLETED. Also try an assigned record returned without starting (CANCELLED) and an in-progress record returned without finishing (INTERRUPTED).
5. Create a rental for 30 chairs across three inclusive days. Verify price calculation, date preview and booking. Record an offline payment, dispatch all, enter cumulative returned quantities (e.g. 20 then 30), settle remaining balance and complete. Verify a separate unpaid booking can be cancelled.
6. Check maintenance cannot consume an existing rental commitment and a rental cannot book blocked maintenance stock. Try reducing total owned stock below combined commitments; backend should reject the write. No client-only stock rules replace server checks.
7. Sign in as staff: maintenance list/detail/start/finish work; assignment and stock release are unavailable. Use backend tests or Swagger to verify forbidden requests and cross-shop isolation.
8. Open list filters, status counts, product maintenance history links, warning labels and record URLs. Reload a detail page and use browser back/forward. Test 7-day/10-day thresholds with appropriately aged records in a disposable test database.
9. Use API activity for request/response debugging and Swagger for schema validation. Authentication payloads are redacted from the inspector; other responses can contain private shop data, so do not publish them.

## 6. Local verification commands

```powershell
npm test
npm run build
npm run start
```

Stop `npm run dev` before running `npm run start` on the same port. `npm test` uses Node's built-in test runner and does not require npm dependencies. It exercises date/money/query helpers, JWT refresh behavior, write non-replay, authentication payload redaction, maintenance action permissions, input payloads, status/warning semantics, and proxy forwarding of all 34 method/route combinations with mocked fetch.

For Django, run `python manage.py test maintenance -v 2`, `python manage.py test -v 2` and `python manage.py spectacular --file schema.yml --validate --fail-on-warn` in your backend. Use PostgreSQL to verify row locks. The frontend does not replace backend test coverage.

## 7. UI design decisions

Based on the supplied Universal UI/UX Design Guidelines: a consistent white workspace with deep evergreen sidebar, high-contrast financial focal panel, restrained lime accents and semantic statuses; single primary action per screen; compact metric strips; grouped workflow forms; progression based on actual lifecycle timestamps; semantic warnings with text; restrained borders and shadows; contextual dialogs for booking, maintenance assignment, payment, returns and catalog changes; actual pages for major modules and detail records; responsive maintenance cards on smaller displays; keyboard focus and reduced-motion styles; loading, empty, error and disabled states. No essential API operations were removed from the previous Premium frontend.

## 8. Verification status and limitations

- 13 local Node tests pass, including all 34 API method/route combinations against mocked responses.
- 41 JS/JSX/MJS source modules parsed; relative imports and unresolved local symbol checks passed. Tailwind v4.1.10 compiled the stylesheet with extracted candidate classes.
- **Full Next.js installation/build and real Django end-to-end verification were not possible here:** npm registry DNS resolution failed (`EAI_AGAIN`), and the actual Django repository/running backend was not supplied. Run the above commands locally. No lockfile or node_modules are bundled.
- JWT tokens remain in browser sessionStorage, as in the previous local MVP. This is not a hardened production authentication architecture. Use HTTPS and review auth, security, dependency patches and deployment configuration before public production use.
- No automatic push/email warnings, no customer portal, no new database fields, no maintenance expenses, no partial maintenance release. Backend behavior and exact contracts follow the previously agreed implementation. If you changed API paths or serializer fields locally, adjust them accordingly.

### v3 update

Creation buttons open native dialogs in the existing workspace, preserving list filters and location. Product and customer shortcuts preselect the relevant record. Booking, maintenance assignment, rental return/payment, and staff assignment forms are dialogs; maintenance lifecycle confirmations also use dialogs. The previous `/new` routes are compatibility redirects, not dedicated form pages. On creation, lists reload and the toast links to the detail record. Styling overrides live in `app/premium.css`. No API contracts or backend changes were introduced.

Verification in the packaging environment: Node helper/API proxy tests pass (13 tests, all 34 API method/route pairs); JSX syntax and relative imports checked. A full Next.js build and browser-to-Django verification remain to be run locally because npm dependencies were unavailable in the packaging environment.
