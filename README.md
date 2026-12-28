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
