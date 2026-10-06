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

All inventory, prices, locations, event concepts, finance assumptions, and seeded lead/sales/service records are illustrative. CRUD and public form submissions persist to this browser only using local storage. The admin route has no authentication and must not be exposed for real business operations. Revenue is based on completed demo sale records; it is not audited financial reporting, and profit is unavailable without purchase-cost data. Enquiry and service requests do not leave the browser unless the optional email-draft setting is configured. Production use needs a server/database, authentication/authorization, server-side validation, secure CRM/email integration, and payment reconciliation.

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
