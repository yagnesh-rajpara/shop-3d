// Product catalogue — the single source of truth for the 3D labels and the DOM panel.
export const PRODUCTS = [
  {
    id: 'ring-solitaire', name: 'Éclat Solitaire', cat: 'Ring', price: 2450, sku: 'AU-R101',
    metal: '18k yellow gold', gem: '0.7 ct brilliant-cut diamond, VS1', setting: 'Six-claw crown',
    desc: 'A single brilliant suspended in a six-claw crown, cut to throw light in every direction. Our signature engagement piece since 1987.',
  },
  {
    id: 'ring-sapphire', name: 'Minuit Halo', cat: 'Ring', price: 1890, sku: 'AU-R214',
    metal: '18k white gold', gem: 'Ceylon blue sapphire, 0.9 ct', setting: 'Diamond halo, pavé band',
    desc: 'A deep Ceylon sapphire ringed by sixteen pavé diamonds — midnight blue framed in starlight.',
  },
  {
    id: 'ring-emerald', name: 'Verde Cocktail', cat: 'Ring', price: 2120, sku: 'AU-R307',
    metal: '18k yellow gold', gem: 'Colombian emerald, 1.1 ct', setting: 'Bezel, open gallery',
    desc: 'A Colombian emerald held in a polished bezel with an open gallery that lets the stone breathe. Made for evenings that run late.',
  },
  {
    id: 'ring-rose', name: 'Rosé Twist', cat: 'Ring', price: 1290, sku: 'AU-R412',
    metal: '18k rose gold', gem: 'Morganite, 0.8 ct', setting: 'Twisted shoulder, claw set',
    desc: 'Warm rose gold twisted like ribbon around a soft pink morganite. Quietly romantic.',
  },
  {
    id: 'ring-onyx', name: 'Noir Signet', cat: 'Ring', price: 980, sku: 'AU-R508',
    metal: '18k yellow gold', gem: 'Black onyx, hand-polished', setting: 'Satin signet',
    desc: 'A satin-finished signet set with hand-polished onyx. The house piece for those who wear gold low and slow.',
  },
  {
    id: 'ring-eternity', name: 'Lumière Eternity', cat: 'Ring', price: 1740, sku: 'AU-R633',
    metal: '18k white gold', gem: 'Twenty-two pavé diamonds', setting: 'Full eternity band',
    desc: 'Twenty-two diamonds set shoulder to shoulder in an unbroken circle. No beginning, no end.',
  },
  {
    id: 'neck-pearl', name: 'Mer Strand', cat: 'Necklace', price: 980, sku: 'AU-N110',
    metal: '18k gold clasp', gem: 'Forty-one Akoya pearls', setting: 'Hand-knotted strand',
    desc: 'Forty-one Akoya pearls, each hand-knotted on silk. Lustre like water at dawn.',
  },
  {
    id: 'neck-chain', name: 'Solaire Chain', cat: 'Necklace', price: 1250, sku: 'AU-N208',
    metal: '18k yellow gold', gem: '—', setting: 'Curb chain, 2.4 mm',
    desc: 'A dense 18k curb chain that catches light with every turn. Worn alone, it is enough.',
  },
  {
    id: 'neck-sapphire', name: 'Goutte Pendant', cat: 'Necklace', price: 1640, sku: 'AU-N315',
    metal: '18k white gold', gem: 'Blue sapphire briolette, 1.3 ct', setting: 'Single bale drop',
    desc: 'A sapphire briolette cut as a teardrop, suspended from a whisper of white gold.',
  },
  {
    id: 'ear-studs', name: 'Pointe Studs', cat: 'Earrings', price: 1120, sku: 'AU-E121',
    metal: '18k white gold', gem: '0.5 ct tw brilliant diamonds', setting: 'Four-claw stud',
    desc: 'Half a carat of brilliant in each ear, set low so the stones sit close to the lobe and close to the light.',
  },
  {
    id: 'ear-drops', name: 'Cascade Drops', cat: 'Earrings', price: 890, sku: 'AU-E240',
    metal: '18k yellow gold', gem: 'Faceted white topaz', setting: 'Articulated three-drop',
    desc: 'Three articulated white topaz drops that move when you do. Made for candlelight.',
  },
  {
    id: 'brace-tennis', name: 'Rivière Tennis', cat: 'Bracelet', price: 2300, sku: 'AU-B130',
    metal: '18k white gold', gem: '3.2 ct tw graduated diamonds', setting: 'Four-claw line',
    desc: 'Graduated diamonds in a seamless river of white gold. Our most requested anniversary gift.',
  },
  {
    id: 'brace-cuff', name: 'Aurélie Cuff', cat: 'Bracelet', price: 1050, sku: 'AU-B214',
    metal: '18k yellow gold', gem: '—', setting: 'Open cuff, hand-forged',
    desc: 'A hand-forged open cuff with a soft hammered finish. Weighty enough to feel, light enough to forget.',
  },
];

export const money = (n) => '$' + n.toLocaleString('en-US');

export function optionsFor(product) {
  if (product.cat === 'Ring') return { label: 'Ring Size', choices: ['5', '6', '7', '8', '9'] };
  if (product.cat === 'Necklace') return { label: 'Chain Length', choices: ['16"', '18"', '20"'] };
  if (product.cat === 'Bracelet') return { label: 'Fit', choices: ['Small', 'Medium', 'Large'] };
  return { label: 'Fit', choices: ['One size'] };
}
