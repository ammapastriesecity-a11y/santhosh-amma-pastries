# Production Deployment, Custom Domain & Owner Admin Guide — Amma Pastries E-City

Your project is production-ready as a zero-build static web app (`index.html`, `admin.html`, `css/`, `js/`, `data/catalog.json`, `images/`, `assets/`, `vercel.json`, `robots.txt`, `site.webmanifest`).

---

## Step 1: Push Your Website to GitHub

Run this single command in Mac Terminal:

```bash
cd "/Users/shaman/amma pastry ecity" && git -c credential.helper= -c credential.helper=osxkeychain push -u origin main
```

When prompted:
- **Username:** `ammapastriesecity-a11y`
- **Password:** paste a GitHub Personal Access Token (from **GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens** with **Contents: Read and write** access for `santhosh-amma-pastries`).

---

## Step 2: Deploy Live on Vercel (Free HTTPS)

1. Open **https://vercel.com/new**.
2. Import **`ammapastriesecity-a11y/santhosh-amma-pastries`**.
3. Use these exact settings:
   - **Framework Preset:** `Other`
   - **Build Command:** *(leave empty)*
   - **Output Directory:** `.`
4. Click **Deploy**. Your site will go live in ~15–30 seconds.

`vercel.json` is already configured with:
- Clean URLs (`/admin` opens `admin.html` cleanly)
- `Cache-Control: public, max-age=0, must-revalidate` on `/data/*` so published menu updates appear instantly for every customer
- Long-term caching on images and assets plus security headers

---

## Step 3: Connect Your Custom Domain

1. In your Vercel Project → **Settings → Domains**, enter your domain (e.g., `ammapastriesecity.com` and `www.ammapastriesecity.com`).
2. Add the DNS records shown by Vercel at your domain registrar:
   - **Root domain (`@`):** `A` record → `76.76.21.21`
   - **`www` subdomain:** `CNAME` record → `cname.vercel-dns.com`
3. Wait for automatic HTTPS/SSL verification.
4. *(Optional)* Update `siteUrl` in `js/config.js` with your live `https://yourdomain.com` URL.

---

## Step 4: Manage Your Menu with the Owner Admin Dashboard (`/admin`)

Once live, visit **`https://<your-domain>/admin`** (or click **Owner Admin** in the website footer, or locally at `http://localhost:8080/admin.html`).

- **Default Passcode:** `amma2026`
  > **Important:** Change `admin.passcode` inside `js/config.js` to your own private passcode before sharing your live site widely.
- **What you can do from your phone or laptop:**
  - **Add New Item:** Name, category, price (`₹`), weight/pack size, description, Bestseller / Featured / Fresh Cream Cake toggles, and photo upload.
  - **Edit Any Item:** Update prices, names, descriptions, weights, or badges anytime.
  - **Change / Upload Photos:** Click **Photo** on any product row (or drag & drop inside Add/Edit) to upload directly from your phone camera or gallery. Photos are automatically compressed for fast loading.
  - **Delete Items:** Remove discontinued products with a confirmation step.
  - **Instant Draft Preview:** Edits save immediately in your browser so you can preview them on the storefront before publishing.
- **Publishing Changes Live for All Customers:**
  1. Click **Publish Live** in the Admin Dashboard header.
  2. Paste a GitHub Fine-Grained Personal Access Token with **Contents: Read and write** permission for `ammapastriesecity-a11y/santhosh-amma-pastries` (saved only in your browser).
  3. Click **Publish Live to Website**. Uploaded photos are committed to `images/uploads/` and the updated menu is committed to `data/catalog.json` — Vercel automatically redeploys your live site in ~15–30 seconds at zero extra cost.
  4. You can also click **Download `catalog.json`** anytime for an offline backup.

---

## Pre-Launch Checklist

- [x] Official Amma Pastries logo installed at `assets/logo/amma-pastries-logo.jpg`
- [x] Complete 95-product catalog seeded in `data/catalog.json` with 69 unique local photos
- [x] WhatsApp ordering routed exclusively to `+91 8150952899`
- [x] Owner Admin Dashboard built at `/admin.html` (`/admin`)
- [ ] Push to GitHub (`main`)
- [ ] Import & deploy in Vercel
- [ ] Connect custom domain DNS records
- [ ] Change default `admin.passcode` in `js/config.js`
