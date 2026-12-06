/**
 * Planetary Surface Rover Expedition module.
 * Generates terrain heightmaps, scannable geological/ruin outcrops, and rover physics.
 */

import { mulberry32 } from './universe.js';

const OUTCROP_TYPES = [
  {
    kind: 'crystal',
    label: 'Resonant Prism Spire',
    color: '#38bdf8',
    reward: { alloys: 6, data: 1, fuel: 4 },
    note: 'Spectrometer logged crystalline lattice harmonics (+6 Alloys, +1 Data, +4 Fuel).',
  },
  {
    kind: 'ruin',
    label: 'Precursor Waystone',
    color: '#fbbf24',
    reward: { alloys: 4, data: 2, fuel: 0 },
    note: 'Recovered intact star-chart memory glyph from buried monolith (+4 Alloys, +2 Data).',
  },
  {
    kind: 'vent',
    label: 'Deuterium Thermal Vent',
    color: '#10b981',
    reward: { alloys: 3, data: 0, fuel: 16 },
    note: 'Condensed cryo-fuel vapor directly into reserve cells (+3 Alloys, +16 Fuel).',
  },
  {
    kind: 'alloy',
    label: 'Meteoritic Alloy Vein',
    color: '#fb7185',
    reward: { alloys: 11, data: 0, fuel: 2 },
    note: 'Extracted high-tensile orbital plating ore (+11 Alloys, +2 Fuel).',
  },
];

export function createSurfaceExpedition(body, seedBase) {
  const rand = mulberry32(seedBase + (body.seedOffset || 17));
  const worldWidth = 2200;
  const phaseA = rand() * Math.PI * 2;
  const phaseB = rand() * Math.PI * 2;
  const ampA = 28 + rand() * 18;
  const ampB = 14 + rand() * 10;

  const heightAt = (x) => {
    const flatZone = Math.max(0, 1 - Math.abs(x - 220) / 140);
    const raw = Math.sin(x * 0.0048 + phaseA) * ampA + Math.cos(x * 0.013 + phaseB) * ampB;
    return 335 + raw * (1 - flatZone * 0.75);
  };

  const outcrops = [];
  const slots = [470, 820, 1180, 1540, 1890];
  slots.forEach((baseX, idx) => {
    const x = baseX + (rand() - 0.5) * 90;
    const template = OUTCROP_TYPES[(idx + Math.floor(rand() * OUTCROP_TYPES.length)) % OUTCROP_TYPES.length];
    outcrops.push({
      id: `${body.id}-outcrop-${idx}`,
      x,
      y: heightAt(x),
      kind: template.kind,
      label: template.label,
      color: template.color,
      reward: { ...template.reward },
      note: template.note,
      scanned: false,
      scanProgress: 0,
    });
  });

  const peaks = [];
  for (let i = 0; i <= 36; i++) {
    const px = (i / 36) * worldWidth;
    peaks.push({
      x: px,
      y: 225 + Math.sin(i * 0.55 + phaseA) * 34 + Math.cos(i * 1.15 + phaseB) * 16,
    });
  }

  return {
    body,
    worldWidth,
    landerX: 220,
    rover: {
      x: 340,
      vx: 0,
      facing: 1,
      wheelSpin: 0,
      targetX: null,
      scanningId: null,
      laserActive: false,
    },
    heightAt,
    outcrops,
    peaks,
    popups: [],
  };
}

export function stepSurfaceExpedition(surface, input, drillLevel, dt, callbacks) {
  const { rover, worldWidth } = surface;
  let driveDir = 0;
  if (input.left) driveDir -= 1;
  if (input.right) driveDir += 1;

  if (driveDir !== 0) {
    rover.targetX = null;
  } else if (rover.targetX !== null) {
    const diff = rover.targetX - rover.x;
    if (Math.abs(diff) > 12) {
      driveDir = Math.sign(diff);
    } else {
      rover.targetX = null;
    }
  }

  const maxSpeed = 165 + (drillLevel - 1) * 18;
  const accel = 420;
  if (driveDir !== 0) {
    rover.vx += driveDir * accel * dt;
    rover.facing = driveDir;
  } else {
    rover.vx *= Math.pow(0.015, dt);
    if (Math.abs(rover.vx) < 2) rover.vx = 0;
  }
  rover.vx = Math.max(-maxSpeed, Math.min(maxSpeed, rover.vx));
  rover.x = Math.max(90, Math.min(worldWidth - 90, rover.x + rover.vx * dt));
  rover.wheelSpin += rover.vx * dt * 0.08;

  // Check nearby scannable outcrop
  let nearest = null;
  let nearestDist = 115;
  for (const node of surface.outcrops) {
    if (node.scanned) continue;
    const d = Math.abs(node.x - rover.x);
    if (d < nearestDist) {
      nearest = node;
      nearestDist = d;
    }
  }

  const wantsScan = input.scan || rover.scanningId !== null;
  rover.laserActive = false;

  if (wantsScan && nearest) {
    rover.laserActive = true;
    rover.scanningId = nearest.id;
    rover.facing = nearest.x >= rover.x ? 1 : -1;
    const rate = 0.72 + (drillLevel - 1) * 0.35;
    nearest.scanProgress = Math.min(1, nearest.scanProgress + rate * dt);
    callbacks.onLaserTick?.();
    if (nearest.scanProgress >= 1) {
      nearest.scanned = true;
      rover.scanningId = null;
      rover.laserActive = false;
      const bonusMult = 1 + (drillLevel - 1) * 0.25;
      const harvest = {
        alloys: Math.round(nearest.reward.alloys * bonusMult),
        data: nearest.reward.data,
        fuel: Math.round(nearest.reward.fuel * bonusMult),
      };
      surface.popups.push({
        x: nearest.x,
        y: nearest.y - 42,
        text: `+${harvest.alloys} Alloys${harvest.data ? ` · +${harvest.data} Data` : ''}${harvest.fuel ? ` · +${harvest.fuel} Fuel` : ''}`,
        color: nearest.color,
        life: 2.2,
      });
      callbacks.onOutcropHarvested?.(nearest, harvest);
    }
  } else if (!wantsScan) {
    rover.scanningId = null;
  }

  surface.popups = surface.popups
    .map((p) => ({ ...p, y: p.y - 18 * dt, life: p.life - dt }))
    .filter((p) => p.life > 0);
}
