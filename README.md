# Rida Photo Studio

**Your Memories, Beautifully Framed.**

A premium, responsive interactive catalogue and PDF portfolio for **Rida Photo Studio** — personalised photo frames and meaningful gifts, handcrafted in Pakistan.

This is intentionally **not a conventional e-commerce checkout**. Customers explore the collection, design a frame around their own photographs, download a keepsake design summary, and complete a personal order conversation on WhatsApp.

## Highlights

### Customer experience
- Editorial, fully responsive homepage with consistent Rida Photo Studio branding
- Eight-piece signature collection with original, locally hosted WebP product imagery
- Category, occasion, price, text and saved-item filtering with five sorting options
- Product quick views, size selection and persistent shortlist drawer
- Full-screen collection search and mobile navigation
- Brand story, craftsmanship, care guide, FAQs and WhatsApp-connected contact form

### Interactive Custom Studio
- Drag-and-drop or device photo upload (JPG, PNG, WEBP; 10 MB per file)
- Client-side image optimisation and print-resolution guidance
- **Multi-photo layouts:** four uploads for Kinfolk Storyboard and two for Vows in Verse
- Canvas-based crop repositioning, zoom and 90° rotation
- Live frame size, finish, archival mount and caption typography controls
- Original, warm and monochrome photo treatments
- Optional signature gift wrap, handwritten note and quantity pricing
- Wall/studio preview modes and an expanded interactive preview
- Order review with customer details and clear WhatsApp photo-attachment handoff

### Branded PDFs
- **2026 Portfolio:** an A4 editorial cover, studio philosophy, product spreads with live catalogue data/pricing, and ordering/contact guide
- **Custom Design Summary:** the customer's rendered frame, photos, crop, caption, specifications and estimated price
- Generated entirely in the browser with jsPDF; no email gate or third-party PDF service

### Studio Admin (`/admin`)
- Branded access screen and responsive operational dashboard
- Sample orders clearly labelled and removable in one click
- Product create/edit/delete, image upload, sizes, prices, finishes, occasions and features
- Homepage featuring and catalogue visibility controls
- Order/enquiry pipeline, search, filters, detailed order drawer and customer WhatsApp shortcut
- CSV order export
- Live portfolio generation and visual brand reference
- WhatsApp/contact settings plus JSON backup and restore

## Tech stack

- React 19 + TypeScript (strict)
- Vite 6
- React Router 7
- Framer Motion (with reduced-motion support)
- jsPDF 4 (dynamically imported)
- Lucide icons
- Self-hosted Cormorant Garamond and DM Sans via Fontsource
- Custom responsive CSS; no UI framework dependency

## Run locally

```bash
npm install
npm run dev
```

Vite binds to `0.0.0.0` and accepts preview hosts. Open the URL printed in the terminal.

### Production build

```bash
npm run typecheck
npm run build
npm run preview
```

The deployable static site is written to `dist/`.

## Business configuration

Copy `.env.example` to `.env.local` and set your real public contact details:

```env
VITE_WHATSAPP_NUMBER=923001234567
VITE_STUDIO_EMAIL=hello@ridaphotostudio.com
VITE_INSTAGRAM_HANDLE=@ridaphotostudio
VITE_STUDIO_LOCATION=Rawalpindi, Pakistan
```

Use the WhatsApp number in international format without `+` or spaces. You can also update all of these at any time in **Studio Admin → Settings & data**. Saved browser settings take precedence over environment defaults.

> The included WhatsApp number and email are launch placeholders. Replace them before sharing the site with customers.

## Admin access

- URL: `/admin` (also linked discreetly in the footer)
- Demo access code: **`rida2026`**

The admin initially includes four labelled sample orders so every workflow can be explored. Select **Clear sample orders** in the dashboard banner when ready.

## Data & privacy model

- Catalogue edits, shortlist, orders and studio settings persist in browser `localStorage`.
- Customer-uploaded photographs remain in memory only and are **not persisted or uploaded to a server**.
- Browsers cannot automatically attach local files to a `wa.me` message. The order flow therefore transfers the complete design specification and clearly prompts the customer to attach original photographs in WhatsApp.
- Use **Admin → Settings & data → Download studio backup** for portable JSON backups.

### Production integration note

The included admin gate and local persistence make the project fully usable as a single-device catalogue, portfolio and prototype. For a multi-device production business, connect the existing typed data layer to a backend database/storage service and replace the demo browser gate with server-side authentication. No payment gateway is required for the WhatsApp ordering model.

## Deployment

Deploy `dist/` to any static host. Configure SPA fallback so routes such as `/collection`, `/studio` and `/admin` serve `index.html`.

- Netlify-compatible `_redirects` is included in `public/`.
- On Vercel/another host, add a filesystem-first rewrite to `/index.html`.

## Project structure

```text
public/images/          Optimised local brand and product photography
src/components/         Header, footer, cards, drawers, canvas preview, PDF/order UI
src/context/            Persistent catalogue, shortlist, order and settings state
src/data/               Default products, finishes and labelled sample orders
src/lib/                WhatsApp helpers, browser storage and PDF/canvas rendering
src/pages/              Home, Collection, Studio, Story, Contact, Admin and 404
src/styles.css          Customer-facing design system
src/admin.css           Studio workspace design system
src/responsive.css      Tablet/mobile layouts and reduced-motion handling
```

## Validation performed

- Strict TypeScript check and optimised production build
- Dependency security audit: **0 vulnerabilities**
- Automated desktop and 390px mobile browser checks across all major routes
- End-to-end test of filtering, shortlist, four-photo upload, pricing, both PDF downloads, WhatsApp message creation, admin order persistence/status, product editing and CSV export
- Automated WCAG A/AA checks across public pages and all admin sections with reduced motion enabled
