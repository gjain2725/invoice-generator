# Invoice Generation Tool

A full-stack, single-user invoice generator for Indian GST invoices. Static
front-end + Netlify Functions + Netlify Blobs. No separate server, no auth.

## Features
- **Create page** (`index.html`) — form on the left, pixel-accurate A4 live preview on the right.
- **Line items** with Qty / Rate / Discount % / Tax % and auto-calculated amounts.
- **Indian GST** — CGST+SGST (intra-state) or IGST (inter-state), GSTIN fields, ₹ Indian number formatting, amount in words.
- **Download PDF** — high-quality A4 PDF generated from the exact preview (`html2pdf.js`). Filename `INV-<number>-<Client>-<Date>.pdf`.
- **History page** (`history.html`) — list all saved invoices with View / Download / Edit / Delete.
- **Settings page** (`settings.html`) — company details, logo, bank/UPI, default notes/terms/tax, invoice prefix, brand colour.
- **Persistence** — invoices stored via Netlify Functions + Netlify Blobs. Falls back to `localStorage` automatically when the backend isn't reachable (e.g. opening files directly).

## Run locally
```bash
npm install
npm run dev      # netlify dev -> http://localhost:8888
```
> Use `netlify dev` (not a plain file open) to exercise the Functions + Blobs backend.
> Opening the HTML directly still works, but data is saved to `localStorage` only.

## Deploy to Netlify
```bash
npm install
netlify login          # once
netlify init           # link/create a site (uses netlify.toml)
npm run deploy         # netlify deploy --prod
```
Netlify Blobs needs no setup — it is provisioned automatically for the site.

## File layout
```
index.html / history.html / settings.html
css/   app.css (chrome) · invoice.css (the document)
js/    utils · invoice-render · api · form · preview · pdf · history · settings
netlify/functions/  save-invoice · get-invoices · get-invoice · delete-invoice
netlify.toml · package.json
```

## Customising the look
Open **Settings** and set your company details, upload a logo, and pick a
brand/accent colour — the invoice template updates accordingly. Colours, fonts
(Google Font "Inter"), and layout live in `css/invoice.css` and
`js/invoice-render.js` if you want to match a specific template exactly.
