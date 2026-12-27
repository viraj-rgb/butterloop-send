# Butterloop Send: development

Setting up is in the [README](../README.md).

## Interface

- src/main.jsx lays out the page. src/ui holds one file per part (pairing card, composer, received list, dialogs, drawings). src/styles holds the matching stylesheets, with every colour in tokens.css for both the light and dark themes.
- From 900px wide the page shows two cards side by side. Below that it is a single column and dialogs become bottom sheets.
- src/copy.js holds the wording that depends on where the app runs.
- npm run scenes opens any screen with sample data and no pairing, for design work: http://127.0.0.1:4195/?scene=connected (add &theme=dark). The scene names are in scripts/scenes-store.txt.
- node scripts/local-review.mjs writes outputs/Butterloop-Send.html, a single offline file with two connected views.
- Keep the QR finder squares sharp-cornered. Rounded ones stopped weaker scanners from reading the code.

## Transfer behavior

Compare the three words on both screens before confirming. Files are chunked and verified incrementally with SHA-256 before acknowledgement. Keep both tabs in front. Interrupted files must restart. Completed files are removed from the outgoing queue after acknowledgement. Received items stay in browser memory until cleared, explicitly disconnected, or the tab closes. A receiver with the File System Access API can stream one large file to disk. The in-memory limits are 180 MiB on touch devices and 512 MiB on other devices. Batches allow up to 100 files, and text messages allow up to 8,000 UTF-16 units.

## Deployment

Live at https://send.butterloop.com since 2026-12-23. Two parts:

- The page is static and sits in the Vercel project butterloop-send. Vercel forwards /api/pair to the pairing service. The butterloop.com DNS at GoDaddy has a CNAME record named send that points to Vercel.
- The pairing service is the Cloudflare Worker butterloop-send-api (worker/api.js, settings in wrangler.toml) with the D1 database butterloop-send. It only answers requests that carry the shared key Vercel adds. The key is the Worker secret PROXY_KEY, with the same value in .env.deploy, which git ignores.

To publish a change to the page, run these from this folder. FOLDER is any folder outside a git repository. Link it once with npx vercel link --project butterloop-send.

    npm test
    npm run build
    node deploy/package.mjs FOLDER https://butterloop-send-api.ACCOUNT.workers.dev
    cd FOLDER
    npx vercel deploy --prebuilt --prod

To publish a change to the pairing service, run npx wrangler deploy here. If .env.deploy is lost, write a new PROXY_KEY of at least 32 characters into it, run npx wrangler secret put PROXY_KEY with the same value, then publish the page again.

Rate limits count visitors by x-vercel-forwarded-for, because Cloudflare replaces x-real-ip with the address of the Vercel server.

The relay needs two more Worker secrets, TURN_KEY_ID and TURN_KEY_API_TOKEN, from a key made under Realtime, TURN Server in the Cloudflare dashboard. Without them everything still works on networks that allow direct connections. The limit of 4,000 relay grants a day is RELAYS_PER_DAY in worker/pairing.js.
