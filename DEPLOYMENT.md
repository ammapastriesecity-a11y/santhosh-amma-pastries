# Production Deployment & Custom Domain Guide — Amma Pastries E-City

Your project is production-ready as a zero-build static web app (`index.html`, `css/`, `js/`, `images/`, `assets/`, `vercel.json`, `robots.txt`, `site.webmanifest`).

---

## Step 1: Add Your Official Bakery Logo

1. Copy your original logo file (PNG with transparent background, SVG, or WebP) into:
   ```
   assets/logo/amma-pastries-logo.png
   ```
2. If your logo uses a different filename or extension (for example `assets/logo/logo.svg`), update `logo.src` in `js/config.js`.
3. Your exact original logo will automatically appear across:
   - Desktop & mobile navigation bar
   - Mobile navigation drawer
   - Homepage hero banner
   - Footer
   - Page loader & browser tab favicon

---

## Step 2: Deploy to Production (Vercel Recommended)

Because this site requires no build step, deployment takes under a minute:

1. Push this folder to a GitHub repository (or drag-and-drop / deploy directly via Vercel or Netlify).
2. In **Vercel Dashboard** → **Add New Project** → select your repository:
   - **Framework Preset:** `Other`
   - **Build Command:** *(leave empty)*
   - **Output Directory:** `.`
3. Click **Deploy**. `vercel.json` is already configured with clean URLs, security headers, and aggressive image/asset caching.

---

## Step 3: Connect Your Custom Domain

1. In your Vercel Project → **Settings** → **Domains**, enter your custom domain (e.g., `ammapastriesecity.com` and `www.ammapastriesecity.com`).
2. Add the DNS records shown by Vercel at your domain registrar (GoDaddy, Namecheap, Cloudflare, Google Domains, etc.):
   - **Root domain (`@`):** `A` record pointing to `76.76.21.21`
   - **`www` subdomain:** `CNAME` record pointing to `cname.vercel-dns.com`
3. SSL/HTTPS certificates are provisioned automatically once DNS propagates.
4. *(Optional)* Update `siteUrl` in `js/config.js` with your live `https://yourdomain.com` URL.

---

## Pre-Launch Checklist

- [ ] Official logo placed in `assets/logo/amma-pastries-logo.png`
- [ ] WhatsApp checkout tested end-to-end with `+91 8150952899`
- [ ] Ghee Cake (`₹110 / 250g`) and Chocolate Cheesecake (`₹450`) weights confirmed
- [ ] Custom domain DNS records connected and HTTPS active
