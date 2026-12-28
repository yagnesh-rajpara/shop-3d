// WhatsApp link to the number set in content.js.
import { SHOP } from './content.js';

export const whatsappLink = (message) => `https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent(message)}`;
