E-KENZO ROBLOX TOP UP
=====================

1) Website
- Render Start Command: npm start
- Node server uses process.env.PORT automatically.
- Main page: index.html
- Roblox top-up page: roblox.html
- Legacy freefire.html redirects to roblox.html.
- QR payment image is kept at assets/icons/aba-qr.jpg.

2) Roblox username lookup API
- Website endpoint is configured in script.js:
  https://jn-roblox-lookup.azhary01966.workers.dev/lookup
- Cloudflare Worker source is included as roblox-api-worker.js.
- Open Cloudflare Dashboard > Workers & Pages > jn-roblox-lookup.
- Replace the Worker code with the contents of roblox-api-worker.js, then Save and Deploy.
- The Worker accepts POST /lookup with JSON: {"username":"RobloxUsername"}.
- It returns Roblox username, display name, user ID, and avatar URL.
- CORS is enabled for browser requests.

3) Robux packages and prices
- Current example package prices are in roblox.html and products.json.
- Please confirm/update the store's final selling prices before accepting customer payments.

4) Existing assets and payment details
- Original logo, banners, bank icons, Telegram icon, and ABA/KHQR QR image are retained.
- The selected payment method UI and QR modal remain in place.
