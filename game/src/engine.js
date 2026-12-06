/**
 * Core Game Simulation & State Engine for Helios Drift.
 */

import { generateUniverse, UPGRADE_CATALOG } from './universe.js';
import { createSurfaceExpedition, stepSurfaceExpedition } from './rover.js';

export class GameEngine {
  constructor(audio, onUiChange) {
    this.audio = audio;
    this.onUiChange = onUiChange;
    this.input = {
      up: false,
      down: false,
      left: false,
      right: false,
      scan: false,
      brake: false,
    };
    this.initGame(104, false);
  }

  initGame(seed = 104, skipIntro = false) {
    this.seed = seed;
    this.universe = generateUniverse(seed);
    this.time = 0;
    this.cycle = 1.0;
    this.started = skipIntro;
    this.ended = false;
    this.mode = 'flight'; // 'flight' | 'surface'
    this.surface = null;
    this.modal = null; // null | 'codex' | 'drydock' | 'encounter' | 'victory' | 'gameover'
    this.encounterBody = null;

    this.ship = {
      x: this.universe.spawn.x,
      y: this.universe.spawn.y,
      vx: 0,
      vy: 0,
      angle: -0.4,
      thrusting: false,
      autopilotTarget: null,
    };

    this.camera = {
      x: this.ship.x,
      y: this.ship.y,
    };

    this.resources = {
      fuel: 100,
      maxFuel: 100,
      hull: 100,
      maxHull: 100,
      energy: 100,
      maxEnergy: 100,
      alloys: 12,
      data: 1,
    };

    this.upgrades = {
      drive: 1,
      scanner: 1,
      drill: 1,
      plating: 1,
    };

    this.pulses = [];
    this.targetId = 'vespera';
    this.statusBanner = 'Station Halcyon undocked. Fly toward Vespera or press Space to pulse scan.';
    this.log = [
      {
        day: '001.0',
        kind: 'discovery',
        title: 'Expedition Launched',
        text: 'ISV Meridian cleared Station Halcyon drydock. All 3 Astrolabe Relays await harmonic lock.',
      },
      {
        day: '001.0',
        kind: 'relay',
        title: 'Primary Directive',
        text: 'Scan nearby worlds, land your rover for Alloys & Data Cores, and activate 3 Relays.',
      },
    ];
    this.hitCooldown = 0;
    this.onUiChange?.();
  }

  addLog(title, text, kind = 'info') {
    const day = this.cycle.toFixed(1).padStart(5, '0');
    this.log.unshift({ day, kind, title, text });
    if (this.log.length > 32) this.log.length = 32;
    this.onUiChange?.();
  }

  selectWaypoint(id) {
    this.targetId = id;
    const wp = this.universe.allWaypoints.find((w) => w.id === id);
    if (wp) {
      this.statusBanner = `Locked navigation telemetry onto ${wp.name}.`;
    }
    this.audio.playClick();
    this.onUiChange?.();
  }

  getTargetWaypoint() {
    return this.universe.allWaypoints.find((w) => w.id === this.targetId) || this.universe.bodies[0];
  }

  getNearestWaypoint(maxDist = Infinity) {
    let best = null;
    let bestD = maxDist;
    for (const wp of this.universe.allWaypoints) {
      const d = Math.hypot(wp.x - this.ship.x, wp.y - this.ship.y);
      if (d < bestD) {
        best = wp;
        bestD = d;
      }
    }
    return best ? { wp: best, dist: bestD } : null;
  }

  engageAutopilotToSelected() {
    if (this.mode !== 'flight' || !this.started || this.ended) return;
    const wp = this.getTargetWaypoint();
    if (!wp) return;
    this.ship.autopilotTarget = { x: wp.x, y: wp.y, id: wp.id, name: wp.name };
    this.statusBanner = `Autopilot course set for ${wp.name}.`;
    this.audio.playClick();
    this.onUiChange?.();
  }

  setCoursePoint(worldX, worldY) {
    if (this.mode !== 'flight' || !this.started || this.ended) return;
    // Check if click landed on a waypoint directly
    for (const wp of this.universe.allWaypoints) {
      if (Math.hypot(wp.x - worldX, wp.y - worldY) <= wp.radius + 22) {
        this.targetId = wp.id;
        this.ship.autopilotTarget = { x: wp.x, y: wp.y, id: wp.id, name: wp.name };
        this.statusBanner = `Course locked to ${wp.name}.`;
        this.audio.playClick();
        this.onUiChange?.();
        return;
      }
    }
    this.ship.autopilotTarget = { x: worldX, y: worldY, id: null, name: 'Nav Point' };
    this.statusBanner = 'Manual waypoint plotted on star chart.';
    this.audio.playClick();
    this.onUiChange?.();
  }

  triggerPulseScan() {
    if (!this.started || this.ended) return;
    if (this.mode === 'surface') {
      return;
    }
    if (this.resources.energy < 12) {
      this.statusBanner = 'Insufficient capacitor energy for Pulse Scan (needs 12).';
      this.onUiChange?.();
      return;
    }

    this.resources.energy = Math.max(0, this.resources.energy - 12);
    const maxRadius = 260 + (this.upgrades.scanner - 1) * 95;
    this.pulses.push({ x: this.ship.x, y: this.ship.y, age: 0, maxAge: 1.15, maxRadius });
    this.audio.playScan();

    let foundAnything = false;
    for (const wp of this.universe.allWaypoints) {
      const dist = Math.hypot(wp.x - this.ship.x, wp.y - this.ship.y);
      if (dist <= maxRadius + wp.radius) {
        if (!wp.charted) {
          wp.charted = true;
          this.resources.data += 1;
          foundAnything = true;
          this.addLog(`Charted ${wp.name}`, `${wp.subtitle}. Telemetry recorded (+1 Data Core).`, 'discovery');
        }
        if (wp.isRelay && !wp.activated) {
          this.targetId = wp.id;
          foundAnything = true;
          this.statusBanner = `${wp.name} in range! Press [E] to align Astrolabe Relay.`;
        }
      }
    }

    if (!foundAnything) {
      this.statusBanner = `Pulse Scan swept ${maxRadius} km radius — fly closer to uncharted signatures.`;
    }
    this.onUiChange?.();
  }

  triggerContextAction() {
    if (!this.started || this.ended) return;

    if (this.mode === 'surface') {
      this.liftoffFromSurface();
      return;
    }

    const near = this.getNearestWaypoint(125);
    if (!near) {
      this.statusBanner = 'Move closer to a planet, Station Halcyon, derelict, or Relay to interact.';
      this.onUiChange?.();
      return;
    }

    const { wp } = near;
    this.targetId = wp.id;
    if (!wp.charted) {
      wp.charted = true;
      this.resources.data += 1;
      this.addLog(`Charted ${wp.name}`, 'Proximity telemetry acquired (+1 Data Core).', 'discovery');
    }

    if (wp.isDrydock) {
      this.openModal('drydock');
      return;
    }

    if (wp.isRelay) {
      if (wp.activated) {
        this.statusBanner = `${wp.name} is already locked onto the Jump Gate corridor.`;
        this.onUiChange?.();
        return;
      }
      this.encounterBody = wp;
      this.openModal('encounter');
      return;
    }

    if (wp.isAnomaly) {
      if (wp.anomalyResolved) {
        this.statusBanner = `${wp.name} vault has already been salvaged.`;
        this.onUiChange?.();
        return;
      }
      this.encounterBody = wp;
      this.openModal('encounter');
      return;
    }

    if (wp.landable) {
      this.landOnPlanet(wp);
    }
  }

  landOnPlanet(body) {
    this.mode = 'surface';
    this.ship.vx = 0;
    this.ship.vy = 0;
    this.ship.thrusting = false;
    this.ship.autopilotTarget = null;
    this.surface = createSurfaceExpedition(body, this.seed);
    this.audio.playLand();
    if (!body.surfaceVisited) {
      body.surfaceVisited = true;
      this.addLog(`Landed on ${body.name}`, 'Survey rover deployed. Drive with A/D and press Space to scan outcrops.', 'discovery');
    }
    this.statusBanner = `Rover deployed on ${body.name}. Drive [A/D] & Scan [Space] · [E] Liftoff.`;
    this.onUiChange?.();
  }

  liftoffFromSurface() {
    if (this.mode !== 'surface' || !this.surface) return;
    const body = this.surface.body;
    const done = this.surface.outcrops.filter((o) => o.scanned).length;
    if (done === this.surface.outcrops.length) {
      body.surfaceCleared = true;
    }
    this.mode = 'flight';
    this.surface = null;
    this.audio.playLand();
    this.statusBanner = `Returned to orbit above ${body.name}.`;
    this.onUiChange?.();
  }

  resolveEncounter(choice) {
    const target = this.encounterBody;
    if (!target) return;

    if (target.isRelay) {
      if (choice === 'core') {
        if (this.resources.data < 2) {
          this.statusBanner = 'Need 2 Data Cores for instant harmonic calibration!';
          this.onUiChange?.();
          return;
        }
        this.resources.data -= 2;
        this.activateRelay(target, 'Calibrated relay lenses with 2 Data Cores.');
      } else if (choice === 'manual') {
        if (this.resources.energy < 35) {
          this.statusBanner = 'Need 35 Energy for manual pulse resonance.';
          this.onUiChange?.();
          return;
        }
        this.resources.energy -= 35;
        this.resources.hull = Math.max(5, this.resources.hull - 8);
        this.activateRelay(target, 'Forced harmonic lock with 35 Energy (-8 Hull from backwash).');
      }
      this.closeModal();
      return;
    }

    if (target.isAnomaly) {
      target.anomalyResolved = true;
      if (choice === 'breach') {
        this.resources.alloys += 18;
        this.resources.data += 2;
        this.resources.hull = Math.max(5, this.resources.hull - 12);
        this.addLog('SS Oort Vault Breached', 'Cut open cryo-lock: +18 Alloys, +2 Data Cores (-12 Hull).', 'discovery');
      } else {
        this.resources.fuel = Math.min(this.resources.maxFuel, this.resources.fuel + 28);
        this.resources.data += 1;
        this.addLog('SS Oort Auxiliary Tap', 'Siphoned pristine fuel manifold: +28 Fuel, +1 Data Core.', 'discovery');
      }
      this.audio.playRelay();
      this.closeModal();
    }
  }

  activateRelay(relay, methodText) {
    relay.activated = true;
    relay.charted = true;
    this.audio.playRelay();
    const online = this.universe.relays.filter((r) => r.activated).length;
    this.addLog(`${relay.name} Online (${online}/3)`, methodText, 'relay');
    this.statusBanner = `${relay.name} aligned! (${online}/3 Relays Online)`;

    if (online >= this.universe.relays.length) {
      this.ended = true;
      this.openModal('victory');
    }
    this.onUiChange?.();
  }

  buyDrydockService(kind) {
    if (kind === 'refuel') {
      if (this.resources.alloys < 4 || this.resources.fuel >= this.resources.maxFuel) return;
      this.resources.alloys -= 4;
      this.resources.fuel = Math.min(this.resources.maxFuel, this.resources.fuel + 45);
      this.addLog('Halcyon Refuel', 'Condensed +45 Fuel from 4 Alloys.', 'info');
      this.audio.playClick();
    } else if (kind === 'repair') {
      if (this.resources.alloys < 6 || this.resources.hull >= this.resources.maxHull) return;
      this.resources.alloys -= 6;
      this.resources.hull = Math.min(this.resources.maxHull, this.resources.hull + 40);
      this.addLog('Halcyon Hull Patch', 'Repaired +40 Hull integrity using 6 Alloys.', 'info');
      this.audio.playClick();
    } else {
      const item = UPGRADE_CATALOG.find((u) => u.id === kind);
      if (!item) return;
      const cur = this.upgrades[kind];
      if (cur >= item.maxLevel) return;
      const aCost = item.alloyCosts[cur];
      const dCost = item.dataCosts[cur];
      if (this.resources.alloys < aCost || this.resources.data < dCost) return;
      this.resources.alloys -= aCost;
      this.resources.data -= dCost;
      this.upgrades[kind] = cur + 1;
      if (kind === 'plating') {
        this.resources.maxHull += 25;
        this.resources.hull += 25;
      }
      this.addLog(`${item.name} Mk ${cur + 1}`, `Fabricated upgrade at Station Halcyon.`, 'discovery');
      this.audio.playRelay();
    }
    this.onUiChange?.();
  }

  openModal(name) {
    this.modal = name;
    this.onUiChange?.();
  }

  closeModal() {
    this.modal = null;
    this.encounterBody = null;
    this.onUiChange?.();
  }

  step(dt) {
    const clampedDt = Math.min(dt, 0.05);
    this.time += clampedDt;
    if (!this.started || this.ended) return;

    this.cycle += clampedDt * 0.14;
    this.hitCooldown = Math.max(0, this.hitCooldown - clampedDt);
    this.resources.energy = Math.min(this.resources.maxEnergy, this.resources.energy + 7.5 * clampedDt);

    // Update asteroids rotation/drift
    for (const rock of this.universe.asteroids) {
      rock.rot += rock.rotSpeed * clampedDt;
    }

    // Update active radar pulses
    this.pulses = this.pulses
      .map((p) => ({ ...p, age: p.age + clampedDt }))
      .filter((p) => p.age < p.maxAge);

    if (this.modal) return;

    if (this.mode === 'surface' && this.surface) {
      stepSurfaceExpedition(this.surface, this.input, this.upgrades.drill, clampedDt, {
        onLaserTick: () => this.audio.playLaser(),
        onOutcropHarvested: (node, harvest) => {
          this.resources.alloys += harvest.alloys;
          this.resources.data += harvest.data;
          this.resources.fuel = Math.min(this.resources.maxFuel, this.resources.fuel + harvest.fuel);
          this.addLog(`${this.surface.body.name}: ${node.label}`, node.note, 'discovery');
          this.audio.playRelay();
        },
      });
      return;
    }

    this.stepFlight(clampedDt);
  }

  stepFlight(dt) {
    const { ship, resources, upgrades } = this;
    let ax = 0;
    let ay = 0;
    const manualInput = this.input.up || this.input.down || this.input.left || this.input.right;

    if (manualInput) {
      ship.autopilotTarget = null;
      if (this.input.up) ay -= 1;
      if (this.input.down) ay += 1;
      if (this.input.left) ax -= 1;
      if (this.input.right) ax += 1;
    } else if (ship.autopilotTarget) {
      const dx = ship.autopilotTarget.x - ship.x;
      const dy = ship.autopilotTarget.y - ship.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 42) {
        ship.autopilotTarget = null;
        ship.vx *= 0.4;
        ship.vy *= 0.4;
      } else {
        ax = dx / dist;
        ay = dy / dist;
      }
    }

    const thrustPower = 165 + (upgrades.drive - 1) * 42;
    const fuelRate = Math.max(0.8, 1.95 - (upgrades.drive - 1) * 0.45);
    const len = Math.hypot(ax, ay);
    ship.thrusting = len > 0 && resources.fuel > 0;

    if (ship.thrusting) {
      const nx = ax / len;
      const ny = ay / len;
      ship.vx += nx * thrustPower * dt;
      ship.vy += ny * thrustPower * dt;
      ship.angle = Math.atan2(ny, nx);
      resources.fuel = Math.max(0, resources.fuel - fuelRate * dt);
      this.audio.playThrust();
    }

    if (this.input.brake) {
      ship.vx *= Math.pow(0.08, dt);
      ship.vy *= Math.pow(0.08, dt);
    } else {
      ship.vx *= Math.pow(0.62, dt);
      ship.vy *= Math.pow(0.62, dt);
    }

    const maxSpeed = 235 + (upgrades.drive - 1) * 45;
    const spd = Math.hypot(ship.vx, ship.vy);
    if (spd > maxSpeed) {
      ship.vx = (ship.vx / spd) * maxSpeed;
      ship.vy = (ship.vy / spd) * maxSpeed;
    }

    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;

    // Gentle solar boundary pull
    const distFromStar = Math.hypot(ship.x, ship.y);
    if (distFromStar < 92) {
      const push = (92 - distFromStar) * 2.5;
      ship.x += (ship.x / Math.max(1, distFromStar)) * push;
      ship.y += (ship.y / Math.max(1, distFromStar)) * push;
    }

    // Smooth camera follow
    this.camera.x += (ship.x - this.camera.x) * Math.min(1, dt * 6);
    this.camera.y += (ship.y - this.camera.y) * Math.min(1, dt * 6);

    // Hazard checks: asteroids & ion storms
    const armorFactor = 1 - (upgrades.plating - 1) * 0.25;
    if (this.hitCooldown <= 0) {
      for (const rock of this.universe.asteroids) {
        if (Math.hypot(rock.x - ship.x, rock.y - ship.y) < rock.radius + 12) {
          this.hitCooldown = 1.1;
          const dmg = Math.round(9 * armorFactor);
          resources.hull = Math.max(0, resources.hull - dmg);
          ship.vx *= -0.45;
          ship.vy *= -0.45;
          this.audio.playImpact();
          this.addLog('Belt Impact', `Glancing asteroid collision (-${dmg} Hull).`, 'warning');
          break;
        }
      }
    }

    for (const storm of this.universe.storms) {
      if (Math.hypot(storm.x - ship.x, storm.y - ship.y) < storm.radius) {
        resources.energy = Math.max(0, resources.energy - 14 * dt);
        if (this.hitCooldown <= 0) {
          this.hitCooldown = 1.4;
          const dmg = Math.round(5 * armorFactor);
          resources.hull = Math.max(0, resources.hull - dmg);
          this.addLog('Ion Storm Shear', `Electrostatic discharge inside storm cloud (-${dmg} Hull).`, 'warning');
        }
      }
    }

    // Proximity auto-charting
    for (const wp of this.universe.allWaypoints) {
      if (!wp.charted && Math.hypot(wp.x - ship.x, wp.y - ship.y) < wp.radius + 78) {
        wp.charted = true;
        resources.data += 1;
        this.addLog(`Charted ${wp.name}`, `${wp.subtitle} (+1 Data Core).`, 'discovery');
      }
    }

    // Fail conditions
    if (resources.hull <= 0 || (resources.fuel <= 0 && spd < 4)) {
      this.ended = true;
      this.openModal('gameover');
    }
  }
}
