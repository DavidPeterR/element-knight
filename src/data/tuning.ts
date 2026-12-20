// All timings are in ticks. The simulation runs at a fixed 60 ticks per second.
// These numbers mirror the timing table in the design bible, section 5.

export const TICKS_PER_SECOND = 60;
const perSecond = (px: number) => px / TICKS_PER_SECOND;

export const PARRY = 25;            // shield tap this close to the hit = parry
export const GRACE = 21;            // further attacks in this time are parried too
export const MASH_TAPS = 4;         // this many taps...
export const MASH_WINDOW = 60;      // ...inside this many ticks...
export const MASH_WOBBLE = 30;      // ...means no parry window for this long

export const STUN_PERFECT = 180;
export const STUN_PARRY = 96;
export const PERFECT_DAMAGE = 3;
export const PERFECT_BURST_RADIUS = 52;

export const HERO_HEARTS = 5;
export const HERO_PIPS = 5;
export const HERO_SPEED = perSecond(64);
export const HERO_SHIELD_SPEED = perSecond(30);
export const HERO_RADIUS = 5;
export const INVINCIBLE = 72;
export const PIP_REFILL = 84;
export const SWING_ACTIVE = 13;
export const SWING_COOLDOWN = 22;
export const SWING_REACH = 26;
export const SWING_ARC = 1.3;       // radians either side of facing
export const AIM_ASSIST = 48;

export const SHOT_SPEED = perSecond(62);
export const SHOT_RADIUS = 8;
export const REFLECT_SPEED = perSecond(120);
export const WAVE_SPEED = perSecond(90);   // enemy shockwaves stay slow to read

export const SPAWN = 48;
export const RECOVER = 42;
export const DOWN_TICKS = 102;
export const NEXT_WAVE = 90;

export const ARENA = 150;           // arena radius in world pixels

export const CUE_LESSONS = 5;       // gold cue shows for this many parries per attack type
export const ARROW_LESSONS = 3;     // advice arrows stop after this many monsters per element
export type CueMode = 'always' | 'learning' | 'off';
export const CUE_MODE: CueMode = 'learning';
