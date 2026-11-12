# Motorcycle Dealership System

An evolving motorcycle dealership platform. The first increment is a public inventory experience built with Next.js, TypeScript, and Tailwind CSS.

## Run locally

```powershell
cd web
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Current scope

- Browse, search, style-filter, and price-sort motorcycles in Philippine pesos; MongoDB mode uses inventory records and local mode uses clearly labeled sample listings.
- Filter the catalogue by make and open individual motorcycle detail pages.
- Adjust an illustrative monthly financing estimate.
- Search illustrative branch records and enter a preferred branch in enquiry or service requests.
- Prepare enquiries for availability, test rides, visits, financing, and service.
- Request a sample service appointment with a preferred date, branch, and motorcycle.
- View rider-guide drafts, event concepts, and sample catalogue makes on Stories & events.
- Manage inventory, sales, customer inquiries, and service requests from `/admin`.
- Create, edit, search, and delete records in the admin workspace, including each motorcycle's gallery image URLs, alt text, and captions; completed sales adjust matching branch stock.
- View revenue, average sale value, completed sales, available stock, open inquiries, service queue, and lead conversion metrics.
- Export inventory, sales, inquiries, and service jobs together as an Excel workbook.

Motorcycle details, prices, branch names, events, and prefilled local records are illustrative until replaced with verified dealership data. Without MongoDB configured, admin CRUD and public inquiry/service requests use this browser’s local storage only. In MongoDB mode, the public catalogue and detail pages read from `inventory`; the password-protected admin dashboard reads and writes `inventory`, `leads`, `sales`, and `services`. Public request forms suggest MongoDB inventory when available and also accept a manually entered make and model. Motorcycle gallery URLs, alt text, and optional captions are stored with inventory records (image files are not uploaded). Public inquiry and service requests store the contact details and request information in MongoDB. The database is never seeded automatically; the admin can explicitly load fictional sample records only when all four collections are empty. Revenue sums completed sale records and is not accounting data; gross profit is unavailable until purchase cost is modeled.

## MongoDB development mode

The Atlas URI previously shared in chat contains a password. Rotate that Atlas password before using database mode, then copy `web/.env.example` to the ignored file `web/.env.local` and enter the rotated URI directly there. Do not paste credentials into chat or commit the file. Keep `MONGODB_DATABASE` pointed to the isolated `motorcycle_dealership_dev` database for testing. Set a strong `ADMIN_PASSWORD` and an `ADMIN_SESSION_SECRET` of at least 32 characters, restart Next.js, then open `/admin` and sign in. The replacement URI must be entered locally before a real Atlas connection can be verified. Use `cd web` before `npm run dev` from PowerShell.

This is still a development integration, not production-ready: protect public forms with rate limiting/CAPTCHA, configure least-privilege Atlas access and network allowlisting, add audit logs and staff roles, and reconcile costs/payments before relying on financial reports.

## Checks

```powershell
cd web
npm run lint
npm run build
```
