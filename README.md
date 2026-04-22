# HAFEX — Customer Website

Premium standalone Shopify-style storefront built with **HTML, CSS, JavaScript** + **Firebase** (Auth + Firestore).
Completely independent — no API or shared backend.

## Features
- Premium navy/gold UI, glass header, gradient hero
- Google Sign-In (Firebase Authentication)
- Dynamic categories ("All Categories" + dynamic) — empty state when none
- Product list with **stock awareness** + animated "Out of Stock" stamp
- Add to Cart drawer + Wishlist drawer + Search
- **COD only** checkout (online payment removed as requested)
- Full checkout form: customer details, full delivery address, summary
- Auto Order ID + automatic invoice (Amazon-style)
- **Animated order success screen** with tick, confetti and ripples
- Stock auto-decrements on order
- "My Orders" page with status, payment info and invoice button
- Invoice: HTML view + Print + Download PDF (`html2pdf.js`)

## Setup
1. Firebase project: enable **Auth → Google** + **Firestore**.
2. Paste your config into `firebase-config.js`.
3. Open `index.html` (or `npx serve .`).

### Firestore collections
- `categories` — `{ name }`
- `products`   — `{ name, price, image, description, categoryId, stock }`
- `orders`     — created at checkout

## Files
- `index.html` — storefront
- `style.css`  — premium styling + animations
- `script.js`  — full app logic
- `invoice.html` — standalone invoice viewer
- `firebase-config.js` — credentials
- `assets/logo.png` — HAFEX logo
