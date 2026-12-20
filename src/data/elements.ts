// The one element table. Every attack and every parry reads it; nothing else
// in the code may decide who beats whom. (Design bible, section 4.)

export const WATER = 0, FIRE = 1, METAL = 2, EARTH = 3, AIR = 4;

export interface ElementDef { name: string; c: string; d: string; l: string }

export const ELEMENTS: readonly ElementDef[] = [
  { name: 'Water', c: '#3fa0ff', d: '#1c5fc4', l: '#bfe2ff' },
  { name: 'Fire',  c: '#ff6b2b', d: '#b8320f', l: '#ffd36b' },
  { name: 'Metal', c: '#aeb7c6', d: '#6b7486', l: '#f1f4f9' },
  { name: 'Earth', c: '#79b33a', d: '#4a7a22', l: '#c9e58a' },
  { name: 'Air',   c: '#bdeef5', d: '#6fb9c9', l: '#ffffff' },
];

export const SUPER = 3, NORMAL = 1, WEAK = 0.5;

// DAMAGE[attacker][target]. Rows and columns: Water, Fire, Metal, Earth, Air.
export const DAMAGE: readonly (readonly number[])[] = [
  /* Water */ [WEAK,   SUPER,  NORMAL, NORMAL, WEAK  ],
  /* Fire  */ [WEAK,   WEAK,   SUPER,  NORMAL, NORMAL],
  /* Metal */ [NORMAL, WEAK,   WEAK,   SUPER,  NORMAL],
  /* Earth */ [NORMAL, NORMAL, WEAK,   WEAK,   SUPER ],
  /* Air   */ [SUPER,  NORMAL, NORMAL, WEAK,   WEAK  ],
];

/** True when element `a` beats element `b`. */
export const beats = (a: number, b: number): boolean => DAMAGE[a][b] === SUPER;

/** The element that beats `el`. */
export const counterOf = (el: number): number => DAMAGE.findIndex(row => row[el] === SUPER);
