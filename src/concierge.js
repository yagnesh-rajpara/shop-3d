import { PRODUCTS, money, optionsFor } from './products.js';

const ZONE_ITEMS = {
  rings: PRODUCTS.filter((p) => p.cat === 'Ring').map((p) => p.id),
  island2: PRODUCTS.filter((p) => p.cat === 'Earrings' || p.cat === 'Bracelet').map((p) => p.id),
  necklaces: PRODUCTS.filter((p) => p.cat === 'Necklace').map((p) => p.id),
};

const ZONE_LABELS = {
  rings: 'Rings Island',
  island2: 'Earrings & Bracelets Island',
  necklaces: 'Necklace Vitrines',
  lounge: 'Salon Lounge',
  entrance: 'Boutique Entrance',
};

const KEYWORDS = {
  rings: ['ring', 'rings', 'angoothi', 'engagement', 'solitaire', 'signet', 'halo', 'eternity'],
  island2: ['earring', 'earrings', 'stud', 'drop', 'bracelet', 'bracelets', 'cuff', 'tennis', 'bangle'],
  necklaces: ['necklace', 'necklaces', 'pendant', 'chain', 'pearl', 'pearls', 'haar', 'mala', 'moti'],
  lounge: ['lounge', 'sit', 'chair', 'mirror', 'rest', 'salon'],
  entrance: ['entrance', 'door', 'reception', 'start', 'desk'],
};

function matchesAny(text, words) {
  return words.some((w) => text.includes(w));
}

export function createConcierge({ onGuideZone, onShowcasePiece, onOpenFullPanel, onAddToBag }) {
  let tourIds = [];
  let tourIndex = -1;
  let activePieceId = null;

  function setActivePiece(id) {
    activePieceId = id;
  }

  function currentPiece() {
    return PRODUCTS.find((p) => p.id === activePieceId) || null;
  }

  function greet() {
    return {
      text: "Welcome to AURELIA! I'm Alex, your personal jeweler. Tell me what you're looking for — or choose a section and I'll walk you over and showcase each piece.",
      chips: [
        { label: '💍 Rings', action: 'zone:rings' },
        { label: '✨ Earrings & Bracelets', action: 'zone:island2' },
        { label: '📿 Necklaces', action: 'zone:necklaces' },
        { label: '🎁 Gifts under $1,500', action: 'query:under 1500' },
        { label: '🛋️ Lounge', action: 'zone:lounge' },
      ],
    };
  }

  function startZoneTour(zone) {
    if (zone === 'lounge' || zone === 'entrance') {
      tourIds = [];
      tourIndex = -1;
      onGuideZone(zone, () => {});
      return {
        text: zone === 'lounge'
          ? 'Right this way to our Salon Lounge — feel free to admire the leaning mirrors and take a moment.'
          : 'Returning to the boutique entrance and reception desk. Let me know wherever you would like to explore next!',
        chips: [
          { label: '💍 Show me Rings', action: 'zone:rings' },
          { label: '✨ Earrings & Bracelets', action: 'zone:island2' },
          { label: '📿 Necklaces', action: 'zone:necklaces' },
        ],
      };
    }

    const ids = ZONE_ITEMS[zone] || [];
    tourIds = ids;
    tourIndex = 0;

    onGuideZone(zone, () => {
      if (tourIds.length) {
        activePieceId = tourIds[0];
        onShowcasePiece(tourIds[0], { index: 0, total: tourIds.length });
      }
    });

    const first = PRODUCTS.find((p) => p.id === ids[0]);
    return {
      text: `Follow me to the ${ZONE_LABELS[zone]}! I'll guide you through our ${ids.length} pieces one by one, starting with ${first?.name || 'the first piece'}.`,
      tourPiece: first,
      tourPos: { index: 0, total: ids.length },
      chips: [
        { label: 'Next Piece ›', action: 'tour:next' },
        { label: '360° Inspect', action: `inspect:${ids[0]}` },
        { label: 'Add to Bag', action: `bag:${ids[0]}` },
      ],
    };
  }

  function stepTour(dir) {
    if (!tourIds.length) {
      // Fallback: step across all products
      tourIds = PRODUCTS.map((p) => p.id);
      const curIdx = tourIds.indexOf(activePieceId);
      tourIndex = curIdx === -1 ? 0 : (curIdx + dir + tourIds.length) % tourIds.length;
    } else {
      tourIndex = (tourIndex + dir + tourIds.length) % tourIds.length;
    }
    const id = tourIds[tourIndex];
    activePieceId = id;
    const p = PRODUCTS.find((x) => x.id === id);
    onShowcasePiece(id, { index: tourIndex, total: tourIds.length });

    return {
      text: `Piece ${tourIndex + 1} of ${tourIds.length}: **${p.name}** (${money(p.price)}) — ${p.desc}`,
      tourPiece: p,
      tourPos: { index: tourIndex, total: tourIds.length },
      chips: [
        { label: '‹ Prev', action: 'tour:prev' },
        { label: 'Next Piece ›', action: 'tour:next' },
        { label: '360° Inspect', action: `inspect:${p.id}` },
        { label: 'Add to Bag', action: `bag:${p.id}` },
      ],
    };
  }

  function showSinglePiece(id) {
    const p = PRODUCTS.find((x) => x.id === id);
    if (!p) return greet();
    const zone = p.cat === 'Ring' ? 'rings' : p.cat === 'Necklace' ? 'necklaces' : 'island2';
    tourIds = ZONE_ITEMS[zone];
    tourIndex = Math.max(0, tourIds.indexOf(id));
    activePieceId = id;

    onGuideZone(zone, () => {
      onShowcasePiece(id, { index: tourIndex, total: tourIds.length });
    });

    return {
      text: `Let me show you **${p.name}** (${money(p.price)}). Crafted in ${p.metal} with ${p.gem === '—' ? p.setting : p.gem}. ${p.desc}`,
      tourPiece: p,
      tourPos: { index: tourIndex, total: tourIds.length },
      chips: [
        { label: 'Next Piece ›', action: 'tour:next' },
        { label: '360° Inspect', action: `inspect:${p.id}` },
        { label: 'Add to Bag', action: `bag:${p.id}` },
      ],
    };
  }

  function handleAction(action) {
    if (action.startsWith('zone:')) return startZoneTour(action.slice(5));
    if (action === 'tour:next') return stepTour(1);
    if (action === 'tour:prev') return stepTour(-1);
    if (action.startsWith('piece:')) return showSinglePiece(action.slice(6));
    if (action.startsWith('inspect:')) {
      const id = action.slice(8);
      onOpenFullPanel(id);
      return { text: 'Opening the 360° macro viewer and size options on your right — drag to inspect every facet!' };
    }
    if (action.startsWith('bag:')) {
      const id = action.slice(4);
      const p = PRODUCTS.find((x) => x.id === id);
      if (p) {
        const defVar = optionsFor(p).choices[0];
        onAddToBag(p, defVar);
        return {
          text: `Added **${p.name}** (${defVar}) to your shopping bag! Would you like to see the next piece or review your bag?`,
          chips: [
            { label: 'Next Piece ›', action: 'tour:next' },
            { label: '💍 Explore Rings', action: 'zone:rings' },
          ],
        };
      }
    }
    if (action.startsWith('query:')) return answerQuery(action.slice(6));
    return greet();
  }

  function answerQuery(raw) {
    const q = (raw || '').trim().toLowerCase();
    if (!q) return greet();

    // 1. Tour step commands
    if (matchesAny(q, ['next', 'agla', 'baju', 'aage', 'another', 'dusra'])) {
      return stepTour(1);
    }
    if (matchesAny(q, ['prev', 'previous', 'pichla', 'back'])) {
      return stepTour(-1);
    }

    // 2. Add to bag intent for active piece
    if (matchesAny(q, ['add to bag', 'buy', 'kharidna', 'cart', 'le lo']) && currentPiece()) {
      return handleAction(`bag:${currentPiece().id}`);
    }

    // 3. Budget / Price queries (e.g. "under 1500", "2000 se kam", "cheapest", "affordable")
    const numMatch = q.match(/\b(\d{3,5})\b/);
    if (numMatch && matchesAny(q, ['under', 'below', 'less', 'budget', 'kam', 'max', 'tak', 'within'])) {
      const limit = Number(numMatch[1]);
      const hits = PRODUCTS.filter((p) => p.price <= limit).sort((a, b) => a.price - b.price);
      if (!hits.length) {
        return {
          text: `Our pieces start at ${money(Math.min(...PRODUCTS.map((p) => p.price)))} (Cascade Drops). Would you like me to show our most accessible pieces?`,
          chips: [{ label: 'Show Cascade Drops ($890)', action: 'piece:ear-drops' }],
        };
      }
      return {
        text: `We have ${hits.length} piece${hits.length > 1 ? 's' : ''} under ${money(limit)} — tap any below and I'll walk you right over:`,
        chips: hits.slice(0, 5).map((p) => ({ label: `${p.name} (${money(p.price)})`, action: `piece:${p.id}` })),
      };
    }

    if (matchesAny(q, ['cheap', 'sasta', 'lowest', 'affordable', 'starting price'])) {
      const sorted = [...PRODUCTS].sort((a, b) => a.price - b.price).slice(0, 4);
      return {
        text: `Our boutique collection starts at ${money(sorted[0].price)}. Here are our most approachable fine jewelry pieces:`,
        chips: sorted.map((p) => ({ label: `${p.name} (${money(p.price)})`, action: `piece:${p.id}` })),
      };
    }

    // 4. Specific gemstone / metal search
    const gemMap = [
      ['diamond', ['diamond', 'heera', 'solitaire', 'pave', 'pavé']],
      ['sapphire', ['sapphire', 'neelam', 'blue']],
      ['emerald', ['emerald', 'panna', 'green']],
      ['pearl', ['pearl', 'pearls', 'moti', 'akoya']],
      ['onyx', ['onyx', 'black']],
      ['morganite', ['morganite', 'pink']],
      ['topaz', ['topaz']],
      ['rose gold', ['rose gold', 'rose']],
      ['white gold', ['white gold', 'platinum', 'silver']],
      ['yellow gold', ['yellow gold', 'gold', 'sona']],
    ];
    for (const [label, words] of gemMap) {
      if (matchesAny(q, words) && !matchesAny(q, ['care', 'clean', 'size'])) {
        const hits = PRODUCTS.filter((p) =>
          (p.gem + ' ' + p.metal + ' ' + p.name + ' ' + p.desc).toLowerCase().includes(label)
        );
        if (hits.length) {
          return {
            text: `Here ${hits.length === 1 ? 'is our' : 'are our ' + hits.length} **${label}** piece${hits.length > 1 ? 's' : ''}. Tap one to let me take you to it:`,
            chips: hits.slice(0, 5).map((p) => ({ label: `${p.name} (${money(p.price)})`, action: `piece:${p.id}` })),
          };
        }
      }
    }

    // 5. Store policy / sizing / care / shipping / certification Q&A
    if (matchesAny(q, ['size', 'sizing', 'fit', 'naap', 'length'])) {
      const p = currentPiece();
      const extra = p ? ` For **${p.name}**, available options are ${optionsFor(p).choices.join(', ')}.` : '';
      return {
        text: `Our rings come in US sizes 5–9 (with complimentary first-time resizing within 30 days), necklaces in 16"/18"/20", and bracelets in Small, Medium, and Large.${extra}`,
        chips: p ? [{ label: 'Open Size Selector', action: `inspect:${p.id}` }] : [{ label: '💍 Browse Rings', action: 'zone:rings' }],
      };
    }
    if (matchesAny(q, ['delivery', 'shipping', 'courier', 'pickup', 'time', 'kab'])) {
      return {
        text: 'We offer complimentary insured courier delivery (2–4 business days with signature required) or private salon pickup right here at our reception desk.',
      };
    }
    if (matchesAny(q, ['warranty', 'care', 'clean', 'guarantee', 'certificate', 'certified', 'real', 'karat', '18k'])) {
      return {
        text: 'Every Aurelia piece is crafted in solid 18k gold with independently certified gemstones, and includes our Lifetime Care Programme (annual ultrasonic cleaning, prong checks, and polishing).',
      };
    }

    // 6. Zone navigation intents
    for (const [zone, words] of Object.entries(KEYWORDS)) {
      if (matchesAny(q, words)) {
        return startZoneTour(zone);
      }
    }

    // 7. Specific question about currently showcased piece
    const cur = currentPiece();
    if (cur && matchesAny(q, ['price', 'cost', 'kitne', 'detail', 'about', 'batao', 'explain', 'metal', 'stone', 'gem', 'setting'])) {
      return {
        text: `**${cur.name}** (${cur.sku}) is ${money(cur.price)}. Metal: ${cur.metal} · Gemstone: ${cur.gem} · Setting: ${cur.setting}. ${cur.desc}`,
        chips: [
          { label: '360° Inspect', action: `inspect:${cur.id}` },
          { label: 'Add to Bag', action: `bag:${cur.id}` },
          { label: 'Next Piece ›', action: 'tour:next' },
        ],
      };
    }

    // 8. Gift / recommendation general intent
    if (matchesAny(q, ['gift', 'anniversary', 'birthday', 'present', 'recommend', 'suggest', 'best', 'popular'])) {
      return {
        text: 'Our most loved gifts are the **Rivière Tennis** bracelet ($2,300), **Mer Strand** Akoya pearls ($980), and **Pointe Studs** ($1,120). Which would you like me to show you first?',
        chips: [
          { label: 'Rivière Tennis ($2,300)', action: 'piece:brace-tennis' },
          { label: 'Mer Strand ($980)', action: 'piece:neck-pearl' },
          { label: 'Pointe Studs ($1,120)', action: 'piece:ear-studs' },
        ],
      };
    }

    // 9. Helpful fallback
    return {
      text: "I'd love to help with that! You can ask me to take you to **Rings**, **Earrings & Bracelets**, or **Necklaces**, ask for pieces **under $1,500**, or ask about **18k gold, sizing, certification, or delivery**.",
      chips: [
        { label: '💍 Tour Rings', action: 'zone:rings' },
        { label: '✨ Tour Earrings & Bracelets', action: 'zone:island2' },
        { label: '📿 Tour Necklaces', action: 'zone:necklaces' },
      ],
    };
  }

  return { greet, handleAction, answerQuery, setActivePiece };
}
