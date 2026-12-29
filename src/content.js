// ════════════════════════════════════════════════════════════════════════
// Everything you may want to change about the shop is in this one file:
// name, WhatsApp number, every piece with its price, and the words on screen.
// ════════════════════════════════════════════════════════════════════════

export const SHOP = {
  name: 'MANIKA',                  // shown on the walls, the counter and every screen
  tagline: 'Fine Jewelry',
  since: '1987',
  helper: 'Alex',                  // the salesperson's name
  // WhatsApp number with country code, digits only (India: '91' + 10 digits).
  // While empty, WhatsApp opens with the message ready and the visitor picks the contact.
  whatsapp: '',
};

// Words on the screen. The keys are used in index.html as data-text="key".
export const TEXT = {
  pageTitle: `${SHOP.name} — ${SHOP.tagline} · 3D Shop`,
  shopName: SHOP.name,
  welcomeSmall: `${SHOP.tagline} · Since ${SHOP.since}`,
  welcomeLine: 'Walk in, sit down, and see every piece up close.',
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
  panelNote: 'Free insured delivery or pick up from the shop. Free cleaning and repair for life.',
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

// Sample pieces with sample prices: replace them with the shop's real stock.
export const PRODUCTS = [
  {
    id: 'ring-solitaire', name: 'Éclat Solitaire', cat: 'Ring', price: 208000, sku: 'AU-R101',
    metal: '18k yellow gold', gem: '0.7 ct diamond', setting: 'Six claws',
    desc: 'One big diamond held by six small claws. Our favourite engagement ring.',
  },
  {
    id: 'ring-infinity', name: 'Sangam Twist', cat: 'Ring', price: 38000, sku: 'AU-R900',
    metal: '18k yellow gold', gem: 'Small diamonds', setting: 'Two crossing bands',
    desc: 'Two gold bands cross each other and make two small loops, lined with little diamonds.',
    photo: './photos/ring-infinity.png',
  },
  {
    id: 'ring-sapphire', name: 'Minuit Halo', cat: 'Ring', price: 161000, sku: 'AU-R214',
    metal: '18k white gold', gem: 'Blue sapphire, 0.9 carat', setting: 'Stones all around',
    desc: 'A deep blue sapphire with small diamonds all around it.',
  },
  {
    id: 'ring-emerald', name: 'Verde Cocktail', cat: 'Ring', price: 180000, sku: 'AU-R307',
    metal: '18k yellow gold', gem: 'Green emerald, 1.1 carat', setting: 'Gold rim',
    desc: 'A green emerald in a smooth gold rim. Great for evening parties.',
  },
  {
    id: 'ring-rose', name: 'Rosé Twist', cat: 'Ring', price: 110000, sku: 'AU-R412',
    metal: '18k rose gold', gem: 'Morganite, 0.8 carat', setting: 'Twisted band',
    desc: 'Two twisted gold strands with a soft pink stone. Sweet and simple.',
  },
  {
    id: 'ring-onyx', name: 'Noir Signet', cat: 'Ring', price: 83000, sku: 'AU-R508',
    metal: '18k yellow gold', gem: 'Black onyx, hand-polished', setting: 'Flat top',
    desc: 'A smooth gold ring with a flat black stone on top.',
  },
  {
    id: 'ring-eternity', name: 'Lumière Eternity', cat: 'Ring', price: 148000, sku: 'AU-R633',
    metal: '18k white gold', gem: 'Twenty-two pavé diamonds', setting: 'Stones all round',
    desc: 'Twenty-two diamonds all the way round, with no start and no end.',
  },
  {
    id: 'neck-lakshmi-haar', name: 'Devi Haar', cat: 'Necklace', price: 485000, sku: 'AU-N900',
    metal: '22k yellow gold', gem: 'Rubies and emeralds', setting: 'Temple work',
    desc: 'A long haar of gold leaves with a round goddess pendant and little gold bells.',
  },
  {
    id: 'neck-vanki-choker', name: 'Chandra Choker', cat: 'Necklace', price: 362000, sku: 'AU-N901',
    metal: '22k yellow gold', gem: 'Rubies and emeralds', setting: 'Temple work',
    desc: 'A wide moon-shaped choker covered in fine gold grains, with a round centre piece.',
  },
  {
    id: 'neck-pearl', name: 'Mer Strand', cat: 'Necklace', price: 83000, sku: 'AU-N110',
    metal: '18k gold clasp', gem: 'Forty-one Akoya pearls', setting: 'Tied by hand',
    desc: 'Forty-one white pearls, tied one by one on silk thread.',
  },
  {
    id: 'neck-chain', name: 'Solaire Chain', cat: 'Necklace', price: 106000, sku: 'AU-N208',
    metal: '18k yellow gold', gem: '—', setting: 'Link chain',
    desc: 'A thick gold chain that shines as you move. Looks good on its own.',
  },
  {
    id: 'neck-sapphire', name: 'Goutte Pendant', cat: 'Necklace', price: 139000, sku: 'AU-N315',
    metal: '18k white gold', gem: 'Blue sapphire, 1.3 carat', setting: 'Single drop',
    desc: 'A blue drop-shaped sapphire on a thin white gold chain.',
  },
  {
    id: 'ear-studs', name: 'Pointe Studs', cat: 'Earrings', price: 95000, sku: 'AU-E121',
    metal: '18k white gold', gem: '0.5 carat diamonds', setting: 'Stud with four claws',
    desc: 'A small diamond for each ear. Easy to wear every day.',
  },
  {
    id: 'ear-drops', name: 'Cascade Drops', cat: 'Earrings', price: 75000, sku: 'AU-E240',
    metal: '18k yellow gold', gem: 'White topaz', setting: 'Three drops',
    desc: 'Three white stones that swing as you move.',
  },
  {
    id: 'brace-tennis', name: 'Rivière Tennis', cat: 'Bracelet', price: 196000, sku: 'AU-B130',
    metal: '18k white gold', gem: '3.2 carat diamonds', setting: 'Line of stones',
    desc: 'A full line of diamonds. A very popular anniversary gift.',
  },
  {
    id: 'brace-cuff', name: 'Manika Cuff', cat: 'Bracelet', price: 89000, sku: 'AU-B214',
    metal: '18k yellow gold', gem: '—', setting: 'Open bangle, hand made',
    desc: 'An open gold bangle made by hand. Easy to slip on.',
  },
  {
    id: 'ring-trilogy', name: 'Teen Tara Trilogy', cat: 'Ring', price: 175000, sku: 'AU-R710',
    metal: '18k white gold', gem: 'Three diamonds', setting: 'Three stones',
    desc: 'Three diamonds for your past, present and future.',
  },
  {
    id: 'ring-bloom', name: 'Gulab Cluster', cat: 'Ring', price: 92000, sku: 'AU-R715',
    metal: '18k rose gold', gem: 'Morganite and diamonds', setting: 'Flower shape',
    desc: 'Small stones set like a flower on a thin ring.',
  },
  {
    id: 'ring-polki', name: 'Rajwada Polki', cat: 'Ring', price: 128000, sku: 'AU-R720',
    metal: '22k yellow gold', gem: 'Polki diamonds and ruby', setting: 'Kundan work',
    desc: 'A large, round festive ring with uncut diamonds and a ruby.',
  },
  {
    id: 'ring-milgrain', name: 'Virasat Band', cat: 'Ring', price: 42000, sku: 'AU-R730',
    metal: '22k yellow gold', gem: '—', setting: 'Beaded edge',
    desc: 'A wide gold band with tiny beads on both edges.',
  },
  {
    id: 'ring-ruby', name: 'Manik Halo', cat: 'Ring', price: 156000, sku: 'AU-R735',
    metal: '18k yellow gold', gem: 'Ruby, 0.9 carat', setting: 'Diamond halo',
    desc: 'A red ruby with small diamonds around it.',
  },
  {
    id: 'ring-paveband', name: 'Sitara Band', cat: 'Ring', price: 68000, sku: 'AU-R740',
    metal: '18k rose gold', gem: 'Two rows of pavé diamonds', setting: 'Small stones band',
    desc: 'Two lines of small diamonds. Looks lovely worn with other rings.',
  },
  {
    id: 'neck-choker', name: 'Noor Kundan Choker', cat: 'Necklace', price: 385000, sku: 'AU-N401',
    metal: '22k yellow gold', gem: 'Polki, emerald and pearls', setting: 'Kundan choker',
    desc: 'A bridal neck piece with green stones and hanging pearls.',
  },
  {
    id: 'neck-temple', name: 'Lakshmi Temple Haar', cat: 'Necklace', price: 342000, sku: 'AU-N410',
    metal: '22k yellow gold', gem: 'Ruby and pearls', setting: 'Gold coin work',
    desc: 'Gold coins and a red stone centre, in South Indian temple style.',
  },
  {
    id: 'neck-ranihaar', name: 'Maharani Rani Haar', cat: 'Necklace', price: 465000, sku: 'AU-N420',
    metal: '22k yellow gold', gem: 'Ruby, pearls and diamonds', setting: 'Long, three lines',
    desc: 'A long three-line necklace with a big red centre piece.',
  },
  {
    id: 'neck-emerald', name: 'Panna Mala', cat: 'Necklace', price: 218000, sku: 'AU-N430',
    metal: '18k yellow gold', gem: 'Emerald beads and polki', setting: 'Two lines of beads',
    desc: 'Two lines of green beads with a round pendant.',
  },
  {
    id: 'neck-satlada', name: 'Moti Satlada', cat: 'Necklace', price: 165000, sku: 'AU-N440',
    metal: '18k gold', gem: 'Freshwater pearls and sapphire', setting: 'Four lines',
    desc: 'Four lines of pearls, one below the other.',
  },
  {
    id: 'neck-mangal', name: 'Saubhagya Mangalsutra', cat: 'Mangalsutra', price: 98000, sku: 'AU-M101',
    metal: '22k yellow gold', gem: 'Black beads', setting: 'Two gold cups',
    desc: 'The classic black bead mangalsutra with two gold cups.',
  },
  {
    id: 'neck-mangal-solo', name: 'Ek Tara Mangalsutra', cat: 'Mangalsutra', price: 112000, sku: 'AU-M110',
    metal: '18k yellow gold', gem: 'Diamond and black beads', setting: 'One diamond',
    desc: 'A modern mangalsutra with one diamond.',
  },
  {
    id: 'ear-jhumka', name: 'Rani Jhumka', cat: 'Earrings', price: 86000, sku: 'AU-E310',
    metal: '22k yellow gold', gem: 'Ruby and pearls', setting: 'Bell jhumka',
    desc: 'Gold bell jhumkas with red stones and pearls.',
  },
  {
    id: 'ear-jhumka-emerald', name: 'Hara Jhumka', cat: 'Earrings', price: 89000, sku: 'AU-E315',
    metal: '22k yellow gold', gem: 'Emerald and pearls', setting: 'Bell jhumka',
    desc: 'Gold bell jhumkas with green stones that swing as you turn.',
  },
  {
    id: 'ear-chandbali', name: 'Chand Bali', cat: 'Earrings', price: 134000, sku: 'AU-E320',
    metal: '22k yellow gold', gem: 'Emerald and pearls', setting: 'Moon shape',
    desc: 'Moon-shaped earrings edged with pearls.',
  },
  {
    id: 'ear-kundan', name: 'Kundan Latkan', cat: 'Earrings', price: 76000, sku: 'AU-E330',
    metal: '22k yellow gold', gem: 'Polki, ruby and pearls', setting: 'Hanging drops',
    desc: 'Two-step hanging earrings with a pearl fringe.',
  },
  {
    id: 'ear-hoops', name: 'Surya Hoops', cat: 'Earrings', price: 38000, sku: 'AU-E340',
    metal: '18k yellow gold', gem: '—', setting: 'Plain hoop',
    desc: 'Plain shiny gold hoops for daily wear.',
  },
  {
    id: 'ear-bali', name: 'Heera Bali', cat: 'Earrings', price: 118000, sku: 'AU-E350',
    metal: '18k white gold', gem: 'Brilliant diamonds', setting: 'Diamond hoop',
    desc: 'Round hoops with a line of diamonds.',
  },
  {
    id: 'brace-bangles', name: 'Swarna Bangles', cat: 'Bangles', price: 245000, sku: 'AU-G101',
    metal: '22k yellow and rose gold', gem: '—', setting: 'Set of seven',
    desc: 'Seven thin gold bangles with beaded edges.',
  },
  {
    id: 'brace-ruby-bangles', name: 'Laal Choodi Set', cat: 'Bangles', price: 268000, sku: 'AU-G110',
    metal: '22k yellow gold', gem: 'Ruby enamel', setting: 'Set of seven',
    desc: 'A set of gold and red bangles to wear together.',
  },
  {
    id: 'brace-kada', name: 'Panna Polki Kada', cat: 'Bangles', price: 195000, sku: 'AU-G120',
    metal: '22k yellow gold', gem: 'Emerald and diamonds', setting: 'Wide bangle',
    desc: 'A wide gold kada with green stones and diamonds.',
  },
  {
    id: 'brace-kada-rose', name: 'Neelam Kada', cat: 'Bangles', price: 172000, sku: 'AU-G130',
    metal: '18k rose gold', gem: 'Sapphire and diamonds', setting: 'Wide bangle',
    desc: 'A wide rose gold kada with blue stones.',
  },
  {
    id: 'brace-charm', name: 'Moti Charm Bracelet', cat: 'Bracelet', price: 64000, sku: 'AU-B310',
    metal: '18k rose gold', gem: 'Morganite and pearls', setting: 'Charm chain',
    desc: 'A thin chain with small stones and pearls hanging from it.',
  },
  {
    id: 'bridal-tikka', name: 'Dulhan Maang Tikka', cat: 'Bridal', price: 72000, sku: 'AU-D101',
    metal: '22k yellow gold', gem: 'Polki, ruby and pearls', setting: 'Maang tikka',
    desc: 'A round gold piece worn on the forehead by the bride.',
  },
  {
    id: 'bridal-nath', name: 'Shaadi Nath', cat: 'Bridal', price: 48000, sku: 'AU-D110',
    metal: '22k yellow gold', gem: 'Pearls, ruby and emerald', setting: 'Nose ring with chain',
    desc: 'A bridal nose ring with pearls and a chain.',
  },
  {
    id: 'bridal-payal', name: 'Chham Chham Payal', cat: 'Bridal', price: 24000, sku: 'AU-D120',
    metal: 'Sterling silver', gem: '—', setting: 'Pair of anklets',
    desc: 'A pair of silver anklets with tiny bells.',
  },
];
