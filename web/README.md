# Fieldwork Motors

The public inventory experience for the Motorcycle Dealership System. Built with Next.js App Router, TypeScript, Tailwind CSS, and Lucide icons.

## Development

```powershell
npm install
npm run dev
```

The app is served at [http://localhost:3000](http://localhost:3000). Run `npm run lint` and `npm run build` before shipping.

## Current increment

The app includes a PHP-priced catalogue with make/style filters, motorcycle detail pages, an illustrative financing calculator, a searchable sample branch directory, enquiry/test-ride/visit flows, an after-sales service appointment request, draft rider stories and event concepts, and an operational admin workspace at `/admin` for inventory, sales, inquiries, service jobs, and analytics. Without MongoDB, the storefront uses the illustrative motorcycles in `src/lib/motorcycles.ts`; in MongoDB mode it reads available inventory records from the `inventory` collection. Branches, prices, events, and other dealer facts must be replaced with verified information.

All inventory, prices, locations, event concepts, finance assumptions, and local sample records are illustrative. With MongoDB configured, admin access requires an HTTP-only signed session and stores inventory, lead, sale, and service records in separate collections. Public inquiry and service forms use validated API routes, preserve the submitted contact information, suggest MongoDB inventory when available, and allow a manually entered make and model. Gallery entries store public image URLs, alt text, and optional captions; image files are not uploaded. The database is never seeded automatically. An authenticated admin can explicitly load fictional sample records only when all four collections are empty. Revenue is based on completed sale records; it is not audited financial reporting, and profit is unavailable without purchase-cost data.

Financing inquiries start with a pending finance review. Staff can record an external provider's decision; approved inquiries can be added to Sales as Cash, Financing, or Other, with the sale linked to and closing the original inquiry. The dashboard does not submit loan applications or make credit decisions. Existing sale records without a sale type are displayed as Cash for compatibility.

The MongoDB URI previously shared in chat contained a password. Rotate that credential before use; never commit `.env.local` or paste credentials into chat. Copy `.env.example` to `.env.local`, set `MONGODB_URI`, and keep `MONGODB_DATABASE=motorcycle_dealership_dev` for isolated testing. Restart the dev server and open `/admin` to sign in. The database connection cannot be tested until a rotated URI is entered locally.

## Production setup

Before deploying:

1. Create a dedicated MongoDB database/user for this app. Set `MONGODB_URI` and an explicit, non-development `MONGODB_DATABASE` in the deployment environment. Use MongoDB Atlas or another replica-set deployment because reservation and appointment writes use transactions. Restrict database network access to the deployment, and configure tested backups and restore procedures.
2. Set `ADMIN_PASSWORD` to a unique password with at least 16 characters and `ADMIN_SESSION_SECRET` to a cryptographically random secret with at least 32 characters. Keep both server-side. The current dashboard has a single shared admin login; it does not provide staff roles or an audit log.
3. Configure `SITE_URL` to the canonical HTTPS origin (for example, `https://dealership.example`). Do not include a path, query, or fragment.
4. Configure Stripe in live mode with `STRIPE_SECRET_KEY`. Add a Stripe webhook pointing to `https://<your-domain>/api/stripe/webhook`, subscribe it to `checkout.session.completed`, `checkout.session.expired`, and `charge.refunded`, then set the endpoint's signing secret as `STRIPE_WEBHOOK_SECRET`. Test a full checkout, expiry, cancellation, and refund in Stripe before opening reservations. The ₱1,000 charge is a reservation deposit; it is not the motorcycle purchase price.
5. Configure a verified Resend sender using `RESEND_API_KEY` and `DEALERSHIP_EMAIL_FROM`. Set `DEALERSHIP_EMAIL_TO` for staff notifications and `NEXT_PUBLIC_DEALERSHIP_EMAIL` for the public contact display. Without Resend configuration, the app records requests but does not send email.
6. Replace all illustrative/sample branch, address, hours, pricing, and inventory data with verified dealership data. Confirm the production MongoDB collections and inventory before accepting payments.
7. Deploy with Vercel environment variables set for the Production environment, then verify the public pages, `/admin` login, Stripe webhook delivery, email delivery, rate-limit behavior, and database restore plan.

Public requests, reservations, and admin login have database-backed rate limits. CAPTCHA, individual staff accounts/roles, audit logging, financial reconciliation, and operational alerts for missed provider events or failed refunds remain additional production controls to plan. Never use development credentials, Stripe test keys, or fictional seed data for live sales.

The admin export creates an `.xlsx` workbook with separate Inventory, Sales, Inquiries, and Service jobs sheets. Spreadsheet formula-like text is escaped on export.

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
