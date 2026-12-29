# MANIKA: 3D jewellery shop

A walkable jewellery shop in the browser (Three.js + Vite). Walk in, sit at the counter,
and Alex, the salesperson, shows pieces on a velvet tray.

```powershell
npm install
npm run dev
```

`npm run build` makes `dist/`. `npm test` checks the chat and the catalogue.

## Making it your shop

| What | Where |
| --- | --- |
| Shop name, WhatsApp number, products, prices and all words on screen | `src/content.js` |
| 3D look of each piece | `PRODUCT_STYLES` in `src/jewelry.js` |
| Floor plan, chairs, sofas | `src/layout.js`, `src/furniture.js` |

## Controls

WASD walk, drag to look, click a chair or sofa (or **E**) to sit. On a phone: left thumb
walks, right thumb looks. **Collection** lists every piece; **Graphics** sets the quality
(`?quality=low|medium|high` in the address also works).

## The salesperson model

`public/models/salesperson.glb` is generated (needs Python with numpy):

```powershell
cmd /c "git show 42435da:public/models/salesperson.glb > original.glb"
python tools/simplify_salesperson.py original.glb public/models/salesperson.glb
python tools/rig_salesperson.py
```

The first command fetches the unrigged scan from the first commit. Simplifying takes a few minutes.

## Not real yet

Checkout is a demonstration: no order or payment is sent anywhere.

## Admin panel

A piece can have **360° photos**: 24 to 36 photos taken in one full turn of a turning plate, camera still, chosen all at once. They are shown in the order of their file names.

`/admin` has two parts: **Products** (add, change, hide, delete) and **Store Settings** (shop name, WhatsApp number, salesperson, lines of text).

### On your computer
`npm run dev`, then open `http://localhost:5173/admin`. The test password is in `.env.example`. Changes are kept in a local Postgres database in `data/pg` (delete that folder to start again).

### Online (Vercel)
1. In the Vercel project, open **Storage** and add **Neon** (database) and **Blob** (photos and 3D files). Vercel adds `DATABASE_URL` and `BLOB_READ_WRITE_TOKEN` itself.
2. Under **Settings > Environment Variables**, add `ADMIN_PASSWORD` with a long password of your own.
3. Deploy. The tables are created, and filled with the built-in pieces, the first time they are read.

After making or replacing a model, shrink it: `node tools/compress_models.mjs`.
