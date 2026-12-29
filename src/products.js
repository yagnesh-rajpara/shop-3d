// Product helpers. The products themselves are listed in content.js.
import { PRODUCTS } from './content.js';
export { PRODUCTS };

// which section of the counter a piece belongs to
const ZONE_OF_CAT = { Ring: 'rings', Earrings: 'earrings', Bangles: 'bangles', Bracelet: 'bangles', Bridal: 'bridal', Necklace: 'necklaces', Mangalsutra: 'necklaces' };
export const zoneOf = (p) => ZONE_OF_CAT[p.cat];
// how many pieces each counter section can show
export const COUNTER_ROOM = { rings: 14, earrings: 10, bangles: 10, bridal: 4, necklaces: 12 };
export const ZONE_NAMES = { rings: 'Rings', earrings: 'Earrings', bangles: 'Bangles', bridal: 'Bridal', necklaces: 'Necklaces' };

export const money = (n) => '₹' + n.toLocaleString('en-IN');

export function optionsFor(product) {
  if (product.cat === 'Ring') return { label: 'Ring Size', choices: ['5', '6', '7', '8', '9'] };
  if (product.cat === 'Necklace') return { label: 'Chain Length', choices: ['16"', '18"', '20"'] };
  if (product.cat === 'Bangles') return { label: 'Bangle Size', choices: ['2.4', '2.6', '2.8'] };
  if (product.cat === 'Mangalsutra') return { label: 'Chain Length', choices: ['18"', '22"'] };
  if (product.cat === 'Bracelet') return { label: 'Fit', choices: ['Small', 'Medium', 'Large'] };
  return { label: 'Fit', choices: ['One size'] };
}
