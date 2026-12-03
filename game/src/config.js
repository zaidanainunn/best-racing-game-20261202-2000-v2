// SENJA HARBOR GP: HARBOR CHAMPIONSHIP — configuration.
// One visual direction: wet neon dusk. MAGENTA is the single dominant neon hue;
// cyan is a small draft/nitro accent only, amber only small warm harbor lamps.
export const VIEW = { w: 1280, h: 720 };
export const SEG_LEN = 200;
export const RUMBLE = 3;
export const DRAW = 160;
export const CAM_H = 1050;
export const CAM_DEPTH = 0.84;
export const LAPS = 3;
export const POINTS = [10, 8, 6, 5, 4, 3, 2, 1];
export const DT = 1 / 60;

// [segments, curve, sector name] — curve -6..6, 0 = straight.
export const TRACKS = [
  {
    id: 'harbor',
    name: 'HARBOR DUSK',
    sub: 'Flowing dusk circuit · 9 sectors · wet neon',
    rain: 0.55,
    sky: ['#2b1a4e', '#7a2d6d', '#e0643f'],
    fog: '#3a2b52',
    sections: [
      [70, 0, 'START/FINISH'],
      [90, 1, 'DOCK STRAIGHT'],
      [60, 3, 'CRANE BEND'],
      [50, -2, 'NEON CHICANE'],
      [40, 2, 'NEON CHICANE'],
      [100, 0, 'PIER STRAIGHT'],
      [70, -4, 'LIGHTHOUSE LOOP'],
      [60, 4, 'CONTAINER S-CURVES'],
      [50, -4, 'CONTAINER S-CURVES'],
      [60, 6, 'HARBOR HAIRPIN'],
      [50, -3, 'SUNSET SWEEP'],
    ],
  },
  {
    id: 'storm',
    name: 'STORM QUAY',
    sub: 'Tight night circuit · heavy rain · 9 sectors',
    rain: 1.0,
    sky: ['#0d1026', '#2a1a4e', '#5e2a63'],
    fog: '#241a3a',
    sections: [
      [60, 0, 'START/FINISH'],
      [70, 2, 'QUAY STRAIGHT'],
      [50, 5, 'CRANE YARD'],
      [40, -6, 'WAREHOUSE HAIRPIN'],
      [60, 3, 'RAIN CHICANE'],
      [50, -3, 'RAIN CHICANE'],
      [80, 0, 'GANTRY STRAIGHT'],
      [60, -5, 'BREAKWATER BEND'],
      [70, 4, 'STORM LOOP'],
      [50, -2, 'DOCK SWEEP'],
      [50, 1, 'QUAY STRAIGHT'],
    ],
  },
];

export const PLAYER_CARS = [
  { id: 'komet', name: 'KOMET GT', desc: 'Balanced · all-round', top: 1.0, accel: 1.0, grip: 1.0, color: '#ff2e88', accent: '#ffd166' },
  { id: 'petir', name: 'PETIR S', desc: 'Top speed · loose rear', top: 1.06, accel: 0.94, grip: 0.92, color: '#ff7847', accent: '#ff2e88' },
  { id: 'badak', name: 'BADAK X', desc: 'Grip · corner rocket', top: 0.96, accel: 1.02, grip: 1.1, color: '#22d3ee', accent: '#ff2e88' },
];

// 7 rivals: own top speed / accel / grip, own silhouette colour.
export const RIVALS = [
  { name: 'NIX', color: '#f5f0ff', top: 1.0, accel: 1.0, grip: 1.0 },
  { name: 'RUE', color: '#ffd166', top: 0.98, accel: 1.04, grip: 0.98 },
  { name: 'MIRA', color: '#7ef0c1', top: 0.97, accel: 0.98, grip: 1.04 },
  { name: 'VEX', color: '#c084fc', top: 0.99, accel: 1.02, grip: 0.96 },
  { name: 'ORIN', color: '#ff9f43', top: 0.96, accel: 1.0, grip: 1.02 },
  { name: 'SOL', color: '#facc15', top: 0.95, accel: 0.96, grip: 1.0 },
  { name: 'KAI', color: '#94a3b8', top: 0.94, accel: 1.06, grip: 0.94 },
];

export const ROAD = {
  asphalt: '#2a2438',
  asphaltDark: '#241f30',
  lane: '#e8e6f0',
  edge: '#ff2e88',
  rumbleA: '#ff2e88',
  rumbleB: '#f5f0ff',
  ground: '#171224',
  water: '#241a33',
};
