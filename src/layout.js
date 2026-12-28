// Shared floor plan: an L-shaped service counter (north wall + east wall), its three
// sections and the chairs in front of them.
export const COUNTER = { depth: 0.7, height: 0.92 };

// The two arms of the L. `ry` turns local +z towards the customer side.
// Room: 12 wide (x) by 19 deep (z); the entrance is in the south wall.
export const ARMS = [
  { x: -3.2, z: 1.125, ry: Math.PI / 2, length: 14.15 },    // west
  { x: 1.225, z: -6.3, ry: 0, length: 9.55 },               // north
];

export const START = { x: 0.9, z: 7.8, yaw: 0.32 };   // just inside the door, facing the corner of the L
export const SEATED_EYE = 1.24;
const CHAIR_V = 0.87;   // chair distance in front of the counter's centre line
const STAFF_V = -0.8;   // staff walk behind it
export const STAFF_CORNER = { x: -4.0, z: -7.1 };

// Each kind of jewellery has its own stretch of counter, its own tray and its own chairs.
// `seats` are the chair positions along the counter.
export const SECTIONS = [
  { zone: 'rings', title: 'RINGS', x: -3.2, z: 4.9, ry: Math.PI / 2, seats: [0, 1.15] },
  { zone: 'earrings', title: 'EARRINGS', x: -3.2, z: 1.6, ry: Math.PI / 2, seats: [0, 1.15] },
  { zone: 'bangles', title: 'BANGLES & BRACELETS', x: -3.2, z: -1.7, ry: Math.PI / 2, seats: [0, 1.15] },
  { zone: 'bridal', title: 'BRIDAL', x: -3.2, z: -4.55, ry: Math.PI / 2, seats: [0, 0.8] },
  { zone: 'necklaces', title: 'NECKLACES & MANGALSUTRA', x: 0.5, z: -6.3, ry: 0, seats: [0, -1.6, 1.6] },
];

// u runs along the counter (to the customer's right), v towards the customer.
export function toWorld(s, u, v) {
  return {
    x: s.x + u * Math.cos(s.ry) + v * Math.sin(s.ry),
    z: s.z - u * Math.sin(s.ry) + v * Math.cos(s.ry),
  };
}

export const SEATS = SECTIONS.flatMap((s) => s.seats.map((u, i) => {
  const chair = toWorld(s, u, CHAIR_V);
  const stand = toWorld(s, u, CHAIR_V + 0.8);
  return {
    id: `${s.zone}-${i}`,
    zone: s.zone,
    u,
    x: chair.x,
    z: chair.z,
    ry: s.ry,
    standX: stand.x,
    standZ: stand.z,
    // face the middle of this section's tray
    yaw: s.ry + Math.atan2(u, CHAIR_V),
    pitch: -0.3,
  };
}));

// The sofas on the east wall, facing the counter.
export const SOFAS = [-1.6, 1.9, 5.4];
SEATS.push(...SOFAS.map((z, i) => ({
  id: `lounge-${i}`, zone: 'lounge', x: 5.2, z, standX: 4.2, standZ: z + 1.05,
  yaw: Math.PI / 2, pitch: -0.08, eye: 1.12,
})));

// Where the salesperson stands behind a section.
export const staffSpot = (s, u = 0) => toWorld(s, u, STAFF_V);
