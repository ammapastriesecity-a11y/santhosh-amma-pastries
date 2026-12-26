# Amma Pastries E-City — Bakery E-Commerce Storefront

A premium, responsive bakery e-commerce website for **Amma Pastries E-City** (Electronic City Phase I, Bengaluru) with a complete 95-product catalogue, interactive shopping cart with localStorage persistence, cake customization modal, and dynamic WhatsApp Click-to-Chat checkout.

## Project Structure

- `index.html` — Complete storefront layout, navigation, hero, categories, bestsellers, cakes showcase, searchable catalogue, cart drawer, cake customizer, and WhatsApp checkout modal.
- `css/styles.css` — Luxury bakery theme using Warm Ivory (`#FFF9F0`), Chocolate Brown (`#452719`), Caramel Gold (`#C69A59`), Cream (`#F5E9D8`), and Dark Espresso (`#24150F`).
- `js/config.js` — **Single centralized business configuration file** (WhatsApp number `+91 8150952899`, store address, brand copy, and ordering notices).
- `js/products.js` — **All 95 menu items** across 7 featured categories and 3 menu groups, with easy-to-edit prices, weights, bestseller flags, and local image paths.
- `js/cart.js` — Shopping cart store with `localStorage` persistence and cake customization line-item support.
- `js/whatsapp.js` — Dynamic WhatsApp order message generator using `encodeURIComponent()` and `https://wa.me/918150952899?text=...`.
- `js/app.js` — UI rendering, live search, category filtering, price sorting, cake customization, and checkout validation.
- `images/` — Local high-resolution bakery photography (easy to replace with your own store photos).

## How to Update Business Details or Menu Prices

1. **Change WhatsApp Number or Store Address**: Edit `js/config.js`.
2. **Update Product Prices, Weights, or Photos**: Edit `js/products.js` or replace image files inside `images/`.

## Running Locally

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080` in your browser. Deploy directly to Vercel, Netlify, or any static web host with zero build step required.
