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

## Self-hosting behind Nginx (Linux)

This is a server-rendered Next.js application, not a static site. Run its Node.js server as a private service and let Nginx terminate HTTPS and proxy requests to it. The included systemd unit assumes Ubuntu/Debian-style paths, a `fieldwork` service account, a project checkout at `/opt/fieldwork-motors/web`, and Node.js at `/usr/bin/node`. Use an active Node.js LTS release supported by Next.js 16 (Node.js 24 LTS recommended).

1. Point your domain's DNS to the server. Install Nginx, Certbot with its Nginx plugin, and Node.js. Allow inbound ports 80 and 443 only; keep port 3000 private.
2. Create an unprivileged `fieldwork` service account if needed (`sudo useradd --system --user-group --home-dir /opt/fieldwork-motors --create-home --shell /usr/sbin/nologin fieldwork`), deploy the repository so the app is in `/opt/fieldwork-motors/web`, and run `sudo chown -R fieldwork:fieldwork /opt/fieldwork-motors`. The unit runs with a read-only filesystem except Next.js's runtime cache. Build as `fieldwork` on the Linux host:

   ```sh
   sudo -u fieldwork -H sh -c 'cd /opt/fieldwork-motors/web && npm ci'
   sudo -u fieldwork -H sh -c 'cd /opt/fieldwork-motors/web && npm run lint && npx tsc --noEmit'
   sudo -u fieldwork -H sh -c 'cd /opt/fieldwork-motors/web && NEXT_PUBLIC_DEALERSHIP_EMAIL=verified@example.com npm run build'
   ```

   The build creates `.next/standalone`; the `postbuild` step copies `public/` and `.next/static/` into it. Build on the Linux host (or a compatible Linux CI runner) instead of copying a Windows build, since native dependencies and file links can be platform-specific.
3. Create `/etc/fieldwork-motors/production.env` for systemd with one `KEY=value` per line and no `export` statements. Put the server-side values from `.env.example` there, set `MONGODB_DATABASE` to a dedicated production database, and set `SITE_URL=https://your-domain`. Keep this file outside the repository and restrict it to root (`sudo chown root:root /etc/fieldwork-motors/production.env && sudo chmod 600 /etc/fieldwork-motors/production.env`). `NEXT_PUBLIC_DEALERSHIP_EMAIL` is embedded in the browser bundle at build time; set it in the build command, not just the runtime environment file.
4. Install and start the service. Check `/usr/bin/node` in the unit matches `command -v node` on your host.

   ```sh
   sudo cp /opt/fieldwork-motors/web/deploy/systemd/fieldwork-motors.service /etc/systemd/system/
   sudo systemctl daemon-reload
   sudo systemctl enable --now fieldwork-motors
   sudo journalctl -u fieldwork-motors -n 100 --no-pager
   curl -fsS http://127.0.0.1:3000/api/health
   ```

   The health endpoint confirms the Next.js process responds; it does not verify MongoDB or payment/email providers.
5. Copy `deploy/nginx/fieldwork-motors.conf` to `/etc/nginx/conf.d/fieldwork-motors.conf`, set `server_name` to hostname(s) that resolve to this host and that clients will use, then run `sudo nginx -t && sudo systemctl reload nginx`. The template listens on port 8080 for local Windows/Tailscale setups. For public Linux hosting, change both `listen` directives to port 80 before issuing a certificate. The config forwards the original client IP and HTTPS scheme, supports Next.js streaming, and proxies to the loopback-only Node service. If Nginx is behind a CDN or another proxy, configure Nginx real-IP handling with only that provider's trusted IP ranges.
6. Issue a certificate for the configured domain(s), for example `sudo certbot --nginx -d example.com -d www.example.com`, then verify `https://your-domain/api/health`. Keep the site's canonical HTTPS URL in `SITE_URL`; the production admin cookie is Secure and requires HTTPS. Configure the Stripe webhook at `https://your-domain/api/stripe/webhook` and verify the provider credentials, MongoDB access, email delivery, and complete reservation/refund flow before accepting customers.

The Node service binds only to `127.0.0.1:3000`; do not expose that port through the firewall. On updates, deploy the new code, run `npm ci` and `npm run build` from `web/`, then restart the service with `sudo systemctl restart fieldwork-motors`. Check `sudo systemctl status fieldwork-motors` and the service journal after each deployment. The checked-in Nginx and systemd examples are Linux deployment templates and must be adjusted for your domain, paths, Node installation, and host.

## Production setup

Before deploying:

1. Create a dedicated MongoDB database/user for this app. Set `MONGODB_URI` and an explicit, non-development `MONGODB_DATABASE` in the deployment environment. Use MongoDB Atlas or another replica-set deployment because reservation and appointment writes use transactions. Restrict database network access to the deployment, and configure tested backups and restore procedures.
2. Set `ADMIN_PASSWORD` to a unique password with at least 16 characters and `ADMIN_SESSION_SECRET` to a cryptographically random secret with at least 32 characters. Keep both server-side. The current dashboard has a single shared admin login; it does not provide staff roles or an audit log.
3. Configure `SITE_URL` to the canonical HTTPS origin (for example, `https://dealership.example`). Do not include a path, query, or fragment.
4. Configure Stripe in live mode with `STRIPE_SECRET_KEY`. Add a Stripe webhook pointing to `https://<your-domain>/api/stripe/webhook`, subscribe it to `checkout.session.completed`, `checkout.session.expired`, and `charge.refunded`, then set the endpoint's signing secret as `STRIPE_WEBHOOK_SECRET`. Test a full checkout, expiry, cancellation, and refund in Stripe before opening reservations. The ₱1,000 charge is a reservation deposit; it is not the motorcycle purchase price.
5. Configure a verified Resend sender using `RESEND_API_KEY` and `DEALERSHIP_EMAIL_FROM`. Set `DEALERSHIP_EMAIL_TO` for staff notifications and `NEXT_PUBLIC_DEALERSHIP_EMAIL` for the public contact display. Without Resend configuration, the app records requests but does not send email.
6. Replace all illustrative/sample branch, address, hours, pricing, and inventory data with verified dealership data. Confirm the production MongoDB collections and inventory before accepting payments.
7. Deploy with the [Nginx self-hosting steps above](#self-hosting-behind-nginx-linux) or your chosen Node.js hosting platform. Set secrets in that platform's runtime environment, then verify the public pages, `/admin` login, Stripe webhook delivery, email delivery, rate-limit behavior, and database restore plan.

Public requests, reservations, and admin login have database-backed rate limits. CAPTCHA, individual staff accounts/roles, audit logging, financial reconciliation, and operational alerts for missed provider events or failed refunds remain additional production controls to plan. Never use development credentials, Stripe test keys, or fictional seed data for live sales.

The admin export creates an `.xlsx` workbook with separate Inventory, Sales, Inquiries, and Service jobs sheets. Spreadsheet formula-like text is escaped on export.

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
