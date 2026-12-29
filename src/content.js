// ════════════════════════════════════════════════════════════════════════
// The shop's name, pieces and words. Name, contact and pieces come from the
// admin panel (/admin); the words on screen are written here.
// ════════════════════════════════════════════════════════════════════════
import { DEFAULT_SETTINGS, DEFAULT_PRODUCTS } from './defaults.js';

// Ask the server for what the admin panel saved. Without a server (tests, a static
// copy of the site) the shop opens with its built-in pieces.
async function saved() {
  if (typeof window === 'undefined') return {};
  try {
    const reply = await fetch('/api/store', { cache: 'no-cache', signal: AbortSignal.timeout(6000) });
    return reply.ok ? await reply.json() : {};
  } catch {
    return {};
  }
}
const store = await saved();

export const SHOP = { ...DEFAULT_SETTINGS, ...store.settings };
export const PRODUCTS = store.products ?? DEFAULT_PRODUCTS;

// Words on the screen. The keys are used in index.html as data-text="key".
export const TEXT = {
  pageTitle: `${SHOP.name} — ${SHOP.tagline} · 3D Shop`,
  shopName: SHOP.name,
  welcomeSmall: `${SHOP.tagline} · Since ${SHOP.since}`,
  welcomeLine: SHOP.welcomeLine,
  enter: 'Enter the Shop',
  loading: 'Getting the shop ready…',
  loadingPercent: (n) => `Loading… ${n}%`,
  controls: '<b>WASD</b> walk &nbsp;·&nbsp; <b>Drag</b> to look &nbsp;·&nbsp; <b>Scroll</b> to zoom',
  controlsTouch: 'Left thumb: walk · Right thumb: look · Tap a chair to sit',
  hintTouch: '<b>Left</b> to walk · <b>right</b> to look · <b>pinch</b> to zoom · <b>tap</b> a chair',
  hint: '<b>WASD</b> walk · <b>drag</b> to look · <b>scroll</b> or pinch to zoom · <b>click</b> a chair to sit',
  collection: 'All Jewellery',
  askHelper: `Ask ${SHOP.helper}`,
  helperName: SHOP.helper,
  helperRole: 'Sales Helper',
  askPlaceholder: 'Type here (rings, under 1 lakh, size)...',
  ask: 'Ask',
  entrance: 'Entrance',
  wishlist: 'Saved',
  bag: 'Bag',
  addToBag: 'Add to Bag',
  save: 'Save',
  savedDone: 'Saved ✓',
  remove: 'remove',
  whatsappPiece: 'Ask on WhatsApp',
  whatsappBag: 'Send bag on WhatsApp',
  panelNote: SHOP.panelNote,
  viewPhoto: 'Real photos 360°',
  viewModel: '3D view',
  metal: 'Metal',
  stone: 'Stone',
  style: 'Style',
  savedTitle: 'Saved Pieces',
  savedSub: 'Saved on this device',
  savedEmpty: 'Nothing saved yet. Tap a piece you like and save it here.',
  total: 'Total',
  bagTitle: 'Your Bag',
  bagSub: 'Free insured delivery',
  bagEmpty: 'Your bag is empty. Choose a piece to add it here.',
  checkout: 'Checkout',
  fullName: 'Your name',
  email: 'Email for the bill',
  courier: 'Home delivery (free)',
  pickup: 'Pick up from the shop',
  placeOrder: 'Place Order (Demo)',
  demoNote: 'This is a demo. No money is taken.',
  orderTitle: (ref) => `Order saved (${ref})`,
  orderThanks: (name, how) => `Thank you, ${name}. Your ${how} request is noted.`,
  addedToBag: (name, size) => `${name} (${size}) added to bag`,
  savedToast: (name) => `${name} saved`,
  emptyToast: 'Your bag is empty',
  backAtDoor: 'Back at the entrance',
  whatsappPieceMessage: (p, price, label, size) => `Hello, I like ${p.name} (${p.sku}), ${price}, ${label}: ${size}. Please tell me more.`,
  whatsappBagMessage: (lines, total) => `Hello, I want to ask about these pieces:\n${lines}\nTotal: ${total}`,

  // what the salesperson says
  chat: {
    welcome: `Welcome to ${SHOP.name}! I am ${SHOP.helper}. Tell me what you want to see, or pick a counter below.`,
    toLounge: 'Come to our sofa area. Sit and relax.',
    toEntrance: 'Back to the entrance. Tell me where to go next.',
    follow: (place, count, first) => `Come with me to the ${place}. We have ${count} pieces. First: ${first}.`,
    counter: (place) => `Please sit at our ${place}. Which piece should I show you?`,
    relax: 'Relax here. When you are ready, I can take you to any counter.',
    nth: (i, count, p, price) => `Piece ${i} of ${count}: **${p.name}** (${price}). ${p.desc}`,
    show: (p, price, made) => `Here is **${p.name}** (${price}). Made of ${p.metal} with ${made}. ${p.desc}`,
    opening: 'Opening the close-up view. Drag to turn the piece.',
    added: (name, size) => `**${name}** (${size}) is in your bag. See the next piece?`,
    startsAt: (price, name) => `Our pieces start at ${price} (${name}). Want to see it?`,
    under: (count, limit) => `We have ${count} piece${count > 1 ? 's' : ''} under ${limit}. Tap one to see it.`,
    cheapest: (price) => `Our pieces start at ${price}. These cost the least:`,
    trust: 'All our jewellery is real 18k gold or better, and the stones are checked and certified. Cleaning and repair are free for life.',
    found: (count, word) => `We have ${count} **${word}** piece${count > 1 ? 's' : ''}. Tap one to see it.`,
    sizes: 'Ring sizes are 5 to 9 (first size change is free). Necklaces are 16, 18 or 20 inch. Bangles are 2.4, 2.6 or 2.8.',
    sizesFor: (name, choices) => ` For **${name}** you can choose: ${choices}.`,
    delivery: 'Home delivery is free and takes 2 to 4 days. You can also pick up from the shop.',
    details: (p, price) => `**${p.name}** (${p.sku}) costs ${price}. Metal: ${p.metal}. Stone: ${p.gem}. Style: ${p.setting}. ${p.desc}`,
    gifts: (list) => `People love these as gifts: ${list}. Which one should I show?`,
    help: 'I can help. Say **rings**, **earrings**, **bangles**, **bridal** or **necklaces**. You can also ask for pieces **under ₹1 lakh**, or about **gold, size or delivery**.',
    next: 'Next ›',
    prev: '‹ Back',
    closeUp: 'Close-up',
    openSize: 'Choose size',
    showName: (label) => `Show ${label}`,
    giftsUnder: (price) => `🎁 Gifts under ${price}`,
  },
};
