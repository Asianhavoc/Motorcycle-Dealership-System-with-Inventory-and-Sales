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

- Browse, search, style-filter, and price-sort sample motorcycle listings in Philippine pesos.
- Filter the catalogue by make and open individual motorcycle detail pages.
- Adjust an illustrative monthly financing estimate.
- Search sample branch records and select a preferred branch.
- Prepare enquiries for availability, test rides, visits, financing, and service.
- Request a sample service appointment with a preferred date, branch, and motorcycle.
- View rider-guide drafts, event concepts, and sample catalogue makes on Stories & events.
- Manage inventory, sales, customer inquiries, and service requests from `/admin`.
- Create, edit, search, and delete records in the admin workspace; completed sample sales adjust matching branch stock.
- View revenue, average sale value, completed sales, available stock, open inquiries, service queue, and lead conversion metrics.

Motorcycle details, prices, branch names, events, and prefilled records are demo content. Admin CRUD and public inquiry/service requests are saved to the current browser’s local storage only; they are not shared across staff, devices, or browsers. There is no login, database, payment provider, or CRM integration. Do not use real customer or financial data in this prototype. The revenue report sums completed records and is not accounting data; gross profit is not calculated because purchase cost is not modeled. For the app to start from PowerShell, run `cd web` before `npm run dev`. To prepare email drafts, copy `web/.env.example` to `web/.env.local`, set `NEXT_PUBLIC_DEALERSHIP_EMAIL` to a real dealership inbox, and restart the dev server. Production use requires PostgreSQL persistence, authentication and staff roles, server-side validation, secure lead handling, and payment/financial reconciliation.

## Checks

```powershell
cd web
npm run lint
npm run build
```
