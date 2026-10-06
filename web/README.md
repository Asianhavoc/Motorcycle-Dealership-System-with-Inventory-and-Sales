# Fieldwork Motors

The public inventory experience for the Motorcycle Dealership System. Built with Next.js App Router, TypeScript, Tailwind CSS, and Lucide icons.

## Development

```powershell
npm install
npm run dev
```

The app is served at [http://localhost:3000](http://localhost:3000). Run `npm run lint` and `npm run build` before shipping.

## Current increment

The app includes a PHP-priced sample catalogue with make/style filters, motorcycle detail pages, an illustrative financing calculator, a searchable sample branch directory, enquiry/test-ride/visit flows, an after-sales service appointment request, draft rider stories and event concepts, and an operational admin workspace at `/admin` for inventory, sales, inquiries, service jobs, and analytics. Inventory and branch records are in `src/lib/motorcycles.ts` and `src/lib/admin-data.ts` and must be replaced with verified dealer data.

All inventory, prices, locations, event concepts, finance assumptions, and seeded lead/sales/service records in local mode are illustrative. With MongoDB configured, the admin route requires an HTTP-only signed session and stores inventory, lead, sale, and service records in separate collections. Public inquiry and service forms use validated API routes. Database mode starts with the selected database’s existing records and does not insert sample seed data. Revenue is based on completed sale records; it is not audited financial reporting, and profit is unavailable without purchase-cost data.

The Atlas URI shared in chat included a password. Rotate it before use. Copy `.env.example` to `.env.local`, set `MONGODB_URI` there, retain `MONGODB_DATABASE=motorcycle_dealership_dev` for isolated testing, and configure `ADMIN_PASSWORD` plus a random `ADMIN_SESSION_SECRET` (32+ characters). Never commit `.env.local` or paste credentials into chat. Restart the dev server and open `/admin` to sign in. The database connection cannot be tested until a rotated URI is entered locally. Production use additionally needs rate limiting/CAPTCHA, staff roles, audit logging, database backups, and financial reconciliation.

The admin export creates an `.xlsx` workbook with separate Inventory, Sales, Inquiries, and Service jobs sheets. Spreadsheet formula-like text is escaped on export.

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
