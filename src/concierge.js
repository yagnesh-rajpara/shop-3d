import { PRODUCTS, money, optionsFor, zoneOf } from './products.js';
import { TEXT } from './content.js';

const SAY = TEXT.chat;

const inZone = (zone) => PRODUCTS.filter((p) => zoneOf(p) === zone).map((p) => p.id);
const ZONE_ITEMS = Object.fromEntries(['rings', 'earrings', 'bangles', 'bridal', 'necklaces'].map((z) => [z, inZone(z)]));

const ZONE_LABELS = {
  rings: 'Ring Counter',
  earrings: 'Earrings Counter',
  bangles: 'Bangles & Bracelets Counter',
  bridal: 'Bridal Counter',
  necklaces: 'Necklace Counter',
  lounge: 'Sofa Area',
  entrance: 'Entrance',
};

const KEYWORDS = {
  rings: ['ring', 'rings', 'angoothi', 'engagement', 'solitaire', 'signet', 'halo', 'eternity'],
  earrings: ['earring', 'stud', 'drop', 'jhumka', 'bali', 'chandbali', 'hoop'],
  bangles: ['bracelet', 'cuff', 'tennis', 'bangle', 'kada', 'choodi'],
  bridal: ['tikka', 'nath', 'payal', 'anklet', 'bridal'],
  necklaces: ['necklace', 'pendant', 'chain', 'pearl', 'haar', 'mala', 'moti', 'choker', 'mangalsutra', 'satlada'],
  lounge: ['lounge', 'sit', 'chair', 'mirror', 'rest', 'salon'],
  entrance: ['entrance', 'door', 'reception', 'start', 'desk'],
};

// Whole words only (plural "s" allowed), so "earrings" is not "ring" and "interested" is not "rest".
function matchesAny(text, words) {
  return words.some((w) => {
    const safe = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?<![\\p{L}\\p{N}])${safe}s?(?![\\p{L}\\p{N}])`, 'u').test(text);
  });
}

// "1,00,000", "1 lakh", "1.5 lac", "80k", "90 hazaar" → rupees
export function parseBudget(text) {
  const plain = text.replace(/(\d),(?=\d)/g, '$1');
  const units = { lakh: 100000, lakhs: 100000, lac: 100000, k: 1000, thousand: 1000, hazaar: 1000, hazar: 1000 };
  for (const [, num, unit] of plain.matchAll(/(\d+(?:\.\d+)?)\s*(lakhs|lakh|lac|thousand|hazaar|hazar|k)?(?![\p{L}\p{N}])/gu)) {
    const value = Number(num) * (units[unit] || 1);
    if (value >= 1000) return value;
  }
  return null;
}

const label = (p) => `${p.name} (${money(p.price)})`;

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
      text: SAY.welcome,
      chips: [
        { label: '💍 Rings', action: 'zone:rings' },
        { label: '✨ Earrings', action: 'zone:earrings' },
        { label: '⭕ Bangles', action: 'zone:bangles' },
        { label: '👰 Bridal', action: 'zone:bridal' },
        { label: '📿 Necklaces', action: 'zone:necklaces' },
        { label: SAY.giftsUnder(money(100000)), action: 'query:under 100000' },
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
        text: zone === 'lounge' ? SAY.toLounge : SAY.toEntrance,
        chips: [
          { label: '💍 Show me Rings', action: 'zone:rings' },
          { label: '✨ Earrings', action: 'zone:earrings' },
        { label: '⭕ Bangles', action: 'zone:bangles' },
        { label: '👰 Bridal', action: 'zone:bridal' },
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
      text: SAY.follow(ZONE_LABELS[zone], ids.length, first?.name || ''),
      tourPiece: first,
      tourPos: { index: 0, total: ids.length },
      chips: [
        { label: SAY.next, action: 'tour:next' },
        { label: SAY.closeUp, action: `inspect:${ids[0]}` },
        { label: TEXT.addToBag, action: `bag:${ids[0]}` },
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
      text: SAY.nth(tourIndex + 1, tourIds.length, p, money(p.price)),
      tourPiece: p,
      tourPos: { index: tourIndex, total: tourIds.length },
      chips: [
        { label: SAY.prev, action: 'tour:prev' },
        { label: SAY.next, action: 'tour:next' },
        { label: SAY.closeUp, action: `inspect:${p.id}` },
        { label: TEXT.addToBag, action: `bag:${p.id}` },
      ],
    };
  }

  function showSinglePiece(id) {
    const p = PRODUCTS.find((x) => x.id === id);
    if (!p) return greet();
    const zone = zoneOf(p);
    tourIds = ZONE_ITEMS[zone];
    tourIndex = Math.max(0, tourIds.indexOf(id));
    activePieceId = id;

    onGuideZone(zone, () => {
      onShowcasePiece(id, { index: tourIndex, total: tourIds.length });
    });

    return {
      text: SAY.show(p, money(p.price), p.gem === '—' ? p.setting : p.gem),
      tourPiece: p,
      tourPos: { index: tourIndex, total: tourIds.length },
      chips: [
        { label: SAY.next, action: 'tour:next' },
        { label: SAY.closeUp, action: `inspect:${p.id}` },
        { label: TEXT.addToBag, action: `bag:${p.id}` },
      ],
    };
  }

  function seated(zone) {
    if (!ZONE_ITEMS[zone]) {
      return {
        text: SAY.relax,
        chips: [
          { label: '💍 Rings', action: 'zone:rings' },
          { label: '✨ Earrings', action: 'zone:earrings' },
        { label: '⭕ Bangles', action: 'zone:bangles' },
        { label: '👰 Bridal', action: 'zone:bridal' },
          { label: '📿 Necklaces', action: 'zone:necklaces' },
        ],
      };
    }
    tourIds = ZONE_ITEMS[zone];
    tourIndex = -1;
    activePieceId = null;
    return {
      text: SAY.counter(ZONE_LABELS[zone]),
      chips: tourIds.map((id) => {
        const p = PRODUCTS.find((x) => x.id === id);
        return { label: `${p.name} (${money(p.price)})`, action: `piece:${id}` };
      }),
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
      return { text: SAY.opening };
    }
    if (action.startsWith('bag:')) {
      const id = action.slice(4);
      const p = PRODUCTS.find((x) => x.id === id);
      if (p) {
        const defVar = optionsFor(p).choices[0];
        onAddToBag(p, defVar);
        return {
          text: SAY.added(p.name, defVar),
          chips: [
            { label: SAY.next, action: 'tour:next' },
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
    if (matchesAny(q, ['prev', 'previous', 'pichla', 'back']) && !matchesAny(q, KEYWORDS.entrance)) {
      return stepTour(-1);
    }

    // 2. Add to bag intent for active piece
    if (matchesAny(q, ['add to bag', 'buy', 'kharidna', 'cart', 'le lo']) && currentPiece()) {
      return handleAction(`bag:${currentPiece().id}`);
    }

    // 3. Budget queries (e.g. "under 1,00,000", "1 lakh se kam", "80k tak")
    const limit = parseBudget(q);
    if (limit && matchesAny(q, ['under', 'below', 'less', 'budget', 'kam', 'max', 'tak', 'within', 'andar'])) {
      const hits = PRODUCTS.filter((p) => p.price <= limit).sort((a, b) => a.price - b.price);
      if (!hits.length) {
        const low = [...PRODUCTS].sort((a, b) => a.price - b.price)[0];
        return {
          text: SAY.startsAt(money(low.price), low.name),
          chips: [{ label: SAY.showName(label(low)), action: `piece:${low.id}` }],
        };
      }
      return {
        text: SAY.under(hits.length, money(limit)),
        chips: hits.slice(0, 5).map((p) => ({ label: label(p), action: `piece:${p.id}` })),
      };
    }

    if (matchesAny(q, ['cheap', 'sasta', 'lowest', 'affordable', 'starting price'])) {
      const sorted = [...PRODUCTS].sort((a, b) => a.price - b.price).slice(0, 4);
      return {
        text: SAY.cheapest(money(sorted[0].price)),
        chips: sorted.map((p) => ({ label: `${p.name} (${money(p.price)})`, action: `piece:${p.id}` })),
      };
    }

    // Trust questions come before the metal search, so "is it real gold?" is answered
    const assurance = {
      text: SAY.trust,
    };
    if (matchesAny(q, ['real', 'genuine', 'asli', 'certificate', 'certified', 'hallmark', 'warranty', 'guarantee'])) {
      return assurance;
    }

    // 4. Specific gemstone / metal search
    const gemMap = [
      ['diamond', ['diamond', 'heera', 'solitaire', 'pave', 'pavé']],
      ['sapphire', ['sapphire', 'neelam', 'blue']],
      ['emerald', ['emerald', 'panna', 'green']],
      ['ruby', ['ruby', 'manik', 'red']],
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
            text: SAY.found(hits.length, label),
            chips: hits.slice(0, 5).map((p) => ({ label: `${p.name} (${money(p.price)})`, action: `piece:${p.id}` })),
          };
        }
      }
    }

    // 5. Store policy / sizing / care / shipping / certification Q&A
    if (matchesAny(q, ['size', 'sizing', 'fit', 'naap', 'length'])) {
      const p = currentPiece();
      const extra = p ? SAY.sizesFor(p.name, optionsFor(p).choices.join(', ')) : '';
      return {
        text: SAY.sizes + extra,
        chips: p ? [{ label: SAY.openSize, action: `inspect:${p.id}` }] : [{ label: '💍 Browse Rings', action: 'zone:rings' }],
      };
    }
    if (matchesAny(q, ['delivery', 'shipping', 'courier', 'pickup', 'time', 'kab'])) {
      return {
        text: SAY.delivery,
      };
    }
    if (matchesAny(q, ['care', 'clean', 'cleaning', 'karat', '18k'])) return assurance;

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
        text: SAY.details(cur, money(cur.price)),
        chips: [
          { label: SAY.closeUp, action: `inspect:${cur.id}` },
          { label: TEXT.addToBag, action: `bag:${cur.id}` },
          { label: SAY.next, action: 'tour:next' },
        ],
      };
    }

    // 8. Gift / recommendation general intent
    if (matchesAny(q, ['gift', 'anniversary', 'birthday', 'present', 'recommend', 'suggest', 'best', 'popular'])) {
      const picks = ['brace-tennis', 'neck-pearl', 'ear-studs'].map((id) => PRODUCTS.find((p) => p.id === id)).filter(Boolean);
      return {
        text: SAY.gifts(picks.map((p) => `**${p.name}** (${money(p.price)})`).join(', ')),
        chips: picks.map((p) => ({ label: label(p), action: `piece:${p.id}` })),
      };
    }

    // 9. Helpful fallback
    return {
      text: SAY.help,
      chips: [
        { label: '💍 Tour Rings', action: 'zone:rings' },
        { label: '✨ Earrings', action: 'zone:earrings' },
        { label: '⭕ Bangles', action: 'zone:bangles' },
        { label: '👰 Bridal', action: 'zone:bridal' },
        { label: '📿 Tour Necklaces', action: 'zone:necklaces' },
      ],
    };
  }

  return { greet, seated, handleAction, answerQuery, setActivePiece };
}
