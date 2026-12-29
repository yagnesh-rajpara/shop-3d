# From 3D shop to jewellery software

The goal: one system for designs, physical stock with tags, billing, and customers,
with the 3D shop as its front window.

## Built
- **Design master** (`products`), **file library** (`assets`), **store settings**
- Schema changes are numbered steps in `server/schema.js`: add, never edit

## The key idea: a design is not a piece
`products` is a design ("Devi Haar"). Every physical article made to that design gets
its own tag, weight and history. Billing sells tagged pieces, not designs.

## Next, in this order
1. **Staff accounts**: `users` (name, role, password hash), `audit_log`. Needed before
   billing, so every bill and change has a name on it. Replaces the single password.
2. **Stock and tagging**: `items` (tag_no unique, product_id, purity, gross_weight,
   stone_weight, net_weight, huid, cost, status: in stock / on approval / sold / returned),
   `stock_moves`. Tag printing with a barcode or QR code; scanning finds the item.
3. **Customers**: `customers` (name, phone unique, address, GSTIN, occasions, notes).
4. **Billing**: `metal_rates` (date, purity, rate per gram), `invoices`, `invoice_lines`
   (item, weight, rate, making charge, stone value, tax), `payments`, old-gold exchange,
   returns. A saved invoice is never edited or deleted, only cancelled with a reversal.
5. **Reports**: daily sales, stock value, dues, slow movers.

## Rules to keep it sound
- Money as `numeric(12,2)`, weights as `numeric(10,3)` grams. Never floating point.
- One invoice is written in one database transaction, with a gap-free number.
- Lists are searched and paged in the database, never loaded whole.
- Tax rates, invoice layout and hallmark fields must be confirmed with the shop's
  accountant before the billing step is built.
- Back up the database before any live billing.
