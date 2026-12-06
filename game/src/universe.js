/**
 * Seeded deterministic PRNG and Glass Belt star system generator.
 * Generates planets, orbital relays, derelicts, asteroid fields, and ion storm hazards.
 */

export function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const UPGRADE_CATALOG = [
  {
    id: 'drive',
    name: 'Ion Drive',
    maxLevel: 3,
    alloyCosts: [0, 18, 34],
    dataCosts: [0, 1, 3],
    summary: 'Boosts main thruster acceleration and trims fuel burn per burn.',
  },
  {
    id: 'scanner',
    name: 'Deep Scanner',
    maxLevel: 3,
    alloyCosts: [0, 14, 28],
    dataCosts: [0, 1, 2],
    summary: 'Expands pulse scan radius and reveals faint relay harmonics.',
  },
  {
    id: 'drill',
    name: 'Rover Spectro-Drill',
    maxLevel: 3,
    alloyCosts: [0, 16, 30],
    dataCosts: [0, 1, 2],
    summary: 'Increases surface outcrop yield and cuts rover scan duration.',
  },
  {
    id: 'plating',
    name: 'Ceramic Hull Plating',
    maxLevel: 3,
    alloyCosts: [0, 20, 38],
    dataCosts: [0, 0, 2],
    summary: 'Increases max hull integrity and cushions ion storm/asteroid hits.',
  },
];

const BODY_BLUEPRINTS = [
  {
    id: 'halcyon',
    name: 'Station Halcyon',
    kind: 'drydock',
    orbitRadius: 210,
    radius: 22,
    colorA: '#38bdf8',
    colorB: '#f59e0b',
    atmoColor: 'rgba(56, 189, 248, 0.25)',
    landable: true,
    isDrydock: true,
    subtitle: 'Orbital Drydock · Safe Harbor',
    lore: 'Brass-ringed cartography station anchored near the inner solar wind. Houses automated alloy fabricators and fuel condensers.',
    skyPalette: ['#0b1830', '#163158', '#38bdf8'],
    groundPalette: ['#1e293b', '#334155', '#475569'],
  },
  {
    id: 'vespera',
    name: 'Vespera',
    kind: 'gas-giant',
    orbitRadius: 380,
    radius: 44,
    hasRings: true,
    colorA: '#0ea5e9',
    colorB: '#14b8a6',
    atmoColor: 'rgba(20, 184, 166, 0.34)',
    landable: true,
    subtitle: 'Ringed Turquoise Giant · Skimmer Moonlet',
    lore: 'Immense turquoise storm bands cradle an upper-shelf silicate shoal where survey rovers harvest condensed deuterium.',
    skyPalette: ['#07192b', '#0d4057', '#2dd4bf'],
    groundPalette: ['#0f3042', '#174e63', '#22728a'],
    surfaceRichness: { alloys: 12, data: 2, fuel: 26 },
  },
  {
    id: 'nacre',
    name: 'Nacre',
    kind: 'ice-moon',
    orbitRadius: 530,
    radius: 27,
    colorA: '#a5f3fc',
    colorB: '#818cf8',
    atmoColor: 'rgba(165, 243, 252, 0.32)',
    landable: true,
    subtitle: 'Crystalline Ice World · Glacial Resonator',
    lore: 'Translucent prism ridges sing when swept by orbital radar. Beneath the frost shelf lie intact pre-collapse memory obelisks.',
    skyPalette: ['#0c122e', '#1e2c64', '#67e8f9'],
    groundPalette: ['#1c2d4a', '#2b4770', '#60a5fa'],
    surfaceRichness: { alloys: 16, data: 3, fuel: 16 },
  },
  {
    id: 'cinder4',
    name: 'Cinder-4',
    kind: 'volcanic',
    orbitRadius: 685,
    radius: 31,
    colorA: '#f97316',
    colorB: '#7f1d1d',
    atmoColor: 'rgba(249, 115, 22, 0.32)',
    landable: true,
    subtitle: 'Volcanic Forge World · Basalt Calderas',
    lore: 'Tidal flexing splits its obsidian crust into glowing magma veins rich in heavy hull alloys and thermal vents.',
    skyPalette: ['#1f0b0b', '#4b1610', '#fb923c'],
    groundPalette: ['#291311', '#441e18', '#ea580c'],
    surfaceRichness: { alloys: 24, data: 2, fuel: 14 },
  },
  {
    id: 'sable-reach',
    name: 'Sable Reach',
    kind: 'verdant',
    orbitRadius: 845,
    radius: 34,
    colorA: '#10b981',
    colorB: '#0f766e',
    atmoColor: 'rgba(16, 185, 129, 0.3)',
    landable: true,
    subtitle: 'Emerald Archipelago · Biolume Reefs',
    lore: 'Glass-fern archipelagos drift over shallow phosphor seas. Ancient cartographers built signal cairns along the tidal flats.',
    skyPalette: ['#071e1e', '#11443f', '#34d399'],
    groundPalette: ['#0f2d29', '#194a41', '#10b981'],
    surfaceRichness: { alloys: 15, data: 4, fuel: 20 },
  },
  {
    id: 'ss-oort',
    name: 'SS Oort',
    kind: 'derelict',
    orbitRadius: 990,
    radius: 19,
    colorA: '#cbd5e1',
    colorB: '#64748b',
    atmoColor: 'rgba(148, 163, 184, 0.22)',
    landable: false,
    isAnomaly: true,
    subtitle: 'Drifting Freighter · Distress Telemetry',
    lore: 'An abandoned ice-hauler tumbling silently along the outer belt. Its vault still hums on backup capacitors.',
  },
  {
    id: 'aurelia',
    name: 'Aurelia Vault',
    kind: 'sanctuary',
    orbitRadius: 1150,
    radius: 30,
    colorA: '#eab308',
    colorB: '#a855f7',
    atmoColor: 'rgba(168, 85, 247, 0.3)',
    landable: true,
    subtitle: 'Outer Sanctuary · Glass Monolith',
    lore: 'A gilded twilight dwarf planet ringed by floating obsidian mirrors. Houses the key harmonics for the Jump Gate.',
    skyPalette: ['#150b29', '#311557', '#facc15'],
    groundPalette: ['#24173a', '#3b245e', '#eab308'],
    surfaceRichness: { alloys: 20, data: 5, fuel: 18 },
  },
];

const RELAY_NAMES = [
  'Astrolabe Relay Alpha',
  'Astrolabe Relay Beta',
  'Astrolabe Relay Gamma',
];

export function generateUniverse(seed = 104) {
  const rand = mulberry32(seed);
  const star = {
    name: 'Helios Prime',
    x: 0,
    y: 0,
    radius: 66,
  };

  const bodies = BODY_BLUEPRINTS.map((bp, idx) => {
    const angle = (idx * 1.18) + rand() * 0.85;
    const x = Math.cos(angle) * bp.orbitRadius;
    const y = Math.sin(angle) * bp.orbitRadius;
    return {
      ...bp,
      x,
      y,
      angle,
      charted: bp.id === 'halcyon',
      scannedCount: bp.id === 'halcyon' ? 1 : 0,
      surfaceCleared: false,
      anomalyResolved: false,
      surfaceVisited: false,
      seedOffset: Math.floor(rand() * 10000),
    };
  });

  const relays = RELAY_NAMES.map((name, idx) => {
    const orbitRadius = 460 + idx * 320 + (rand() - 0.5) * 70;
    const angle = 0.65 + idx * 2.1 + rand() * 0.45;
    return {
      id: `relay-${idx + 1}`,
      name,
      kind: 'relay',
      orbitRadius,
      x: Math.cos(angle) * orbitRadius,
      y: Math.sin(angle) * orbitRadius,
      radius: 20,
      colorA: '#fbbf24',
      colorB: '#38bdf8',
      atmoColor: 'rgba(251, 191, 36, 0.35)',
      landable: false,
      isRelay: true,
      charted: false,
      activated: false,
      subtitle: 'Ancient Astrolabe Beacon · Jump Gate Node',
      lore: 'Triangulates the Glass Belt exit corridor. Requires an orbital pulse scan and 2 Data Cores or manual phase tuning.',
    };
  });

  const asteroids = [];
  for (let i = 0; i < 92; i++) {
    const beltRadius = 600 + rand() * 170;
    const angle = rand() * Math.PI * 2;
    const size = 5 + rand() * 11;
    const vertices = [];
    const sides = 6 + Math.floor(rand() * 4);
    for (let v = 0; v < sides; v++) {
      const a = (v / sides) * Math.PI * 2;
      const r = size * (0.72 + rand() * 0.44);
      vertices.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
    asteroids.push({
      x: Math.cos(angle) * beltRadius,
      y: Math.sin(angle) * beltRadius,
      vx: -Math.sin(angle) * (6 + rand() * 6),
      vy: Math.cos(angle) * (6 + rand() * 6),
      radius: size,
      rot: rand() * Math.PI * 2,
      rotSpeed: (rand() - 0.5) * 0.6,
      vertices,
      tone: i % 3 === 0 ? '#94a3b8' : '#64748b',
    });
  }

  const storms = [];
  for (let i = 0; i < 6; i++) {
    const r = 420 + i * 135 + rand() * 45;
    const a = 1.9 + i * 1.05 + rand() * 0.35;
    storms.push({
      id: `storm-${i + 1}`,
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      radius: 75 + rand() * 35,
      phase: rand() * Math.PI * 2,
    });
  }

  const stars = [];
  for (let i = 0; i < 360; i++) {
    stars.push({
      x: (rand() - 0.5) * 3400,
      y: (rand() - 0.5) * 3400,
      size: 0.7 + rand() * 1.9,
      layer: 0.25 + rand() * 0.65,
      hue: rand() > 0.8 ? '#bae6fd' : rand() > 0.65 ? '#fde68a' : '#e2e8f0',
      twinkle: rand() * Math.PI * 2,
    });
  }

  const nebulae = [
    { x: -380, y: -260, r: 460, color: 'rgba(14, 165, 233, 0.11)' },
    { x: 480, y: 310, r: 520, color: 'rgba(168, 85, 247, 0.10)' },
    { x: -120, y: 690, r: 440, color: 'rgba(16, 185, 129, 0.09)' },
    { x: 640, y: -520, r: 480, color: 'rgba(245, 158, 11, 0.08)' },
  ];

  const halcyon = bodies[0];
  return {
    seed,
    star,
    bodies,
    relays,
    allWaypoints: [...bodies, ...relays],
    asteroids,
    storms,
    stars,
    nebulae,
    spawn: {
      x: halcyon.x + 56,
      y: halcyon.y - 34,
    },
  };
}
