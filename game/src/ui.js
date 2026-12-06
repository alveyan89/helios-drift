/**
 * DOM HUD & Modal Controller for Helios Drift.
 */

import { UPGRADE_CATALOG } from './universe.js';

export class GameUI {
  constructor(engine) {
    this.engine = engine;
    this.el = {
      seedLabel: document.getElementById('seed-label'),
      overlaySeed: document.getElementById('overlay-seed'),
      modeBadge: document.getElementById('mode-badge'),
      chartedCount: document.getElementById('charted-count'),
      relaysCount: document.getElementById('relays-count'),
      cycleCount: document.getElementById('cycle-count'),
      valFuel: document.getElementById('val-fuel'),
      barFuel: document.getElementById('bar-fuel'),
      valHull: document.getElementById('val-hull'),
      barHull: document.getElementById('bar-hull'),
      valEnergy: document.getElementById('val-energy'),
      barEnergy: document.getElementById('bar-energy'),
      valAlloys: document.getElementById('val-alloys'),
      valData: document.getElementById('val-data'),
      targetName: document.getElementById('target-name'),
      targetMeta: document.getElementById('target-meta'),
      targetDesc: document.getElementById('target-desc'),
      targetTags: document.getElementById('target-tags'),
      systemsSummary: document.getElementById('systems-summary'),
      waypointList: document.getElementById('waypoint-list'),
      discoveryLog: document.getElementById('discovery-log'),
      hudCoords: document.getElementById('hud-coords'),
      hudHint: document.getElementById('hud-hint'),
      statusBanner: document.getElementById('status-banner'),
      btnScan: document.getElementById('btn-scan'),
      btnLand: document.getElementById('btn-land'),
      btnAutopilot: document.getElementById('btn-autopilot'),
      btnBrake: document.getElementById('btn-brake'),
      btnMute: document.getElementById('btn-mute'),
      overlayScreen: document.getElementById('overlay-screen'),
      modalBackdrop: document.getElementById('modal-backdrop'),
      modalKicker: document.getElementById('modal-kicker'),
      modalTitle: document.getElementById('modal-title'),
      modalBody: document.getElementById('modal-body'),
      modalActions: document.getElementById('modal-actions'),
    };
  }

  render() {
    const e = this.engine;
    const r = e.resources;

    this.el.seedLabel.textContent = String(e.seed);
    this.el.overlaySeed.textContent = String(e.seed);

    this.el.modeBadge.textContent = e.mode === 'surface' ? 'SURFACE ROVER' : 'ORBITAL FLIGHT';
    this.el.modeBadge.className = `pill-value ${e.mode === 'surface' ? 'accent-amber' : 'accent-cyan'}`;

    const charted = e.universe.bodies.filter((b) => b.charted).length;
    const relaysOn = e.universe.relays.filter((rel) => rel.activated).length;
    this.el.chartedCount.textContent = `${charted} / ${e.universe.bodies.length}`;
    this.el.relaysCount.textContent = `${relaysOn} / ${e.universe.relays.length}`;
    this.el.cycleCount.textContent = e.cycle.toFixed(1).padStart(5, '0');

    this.el.valFuel.textContent = `${Math.round(r.fuel)} / ${r.maxFuel}`;
    this.el.barFuel.style.width = `${Math.max(0, Math.min(100, (r.fuel / r.maxFuel) * 100))}%`;

    this.el.valHull.textContent = `${Math.round(r.hull)} / ${r.maxHull}`;
    this.el.barHull.style.width = `${Math.max(0, Math.min(100, (r.hull / r.maxHull) * 100))}%`;

    this.el.valEnergy.textContent = `${Math.round(r.energy)} / ${r.maxEnergy}`;
    this.el.barEnergy.style.width = `${Math.max(0, Math.min(100, (r.energy / r.maxEnergy) * 100))}%`;

    this.el.valAlloys.textContent = String(r.alloys);
    this.el.valData.textContent = String(r.data);

    this.el.systemsSummary.innerHTML = [
      `Drive Mk ${e.upgrades.drive}`,
      `Scan Mk ${e.upgrades.scanner}`,
      `Drill Mk ${e.upgrades.drill}`,
      `Hull Mk ${e.upgrades.plating}`,
    ].map((s) => `<span>${s}</span>`).join('');

    this.renderTargetPanel();
    this.renderWaypoints();
    this.renderDiscoveryLog();
    this.renderHudChips();
    this.renderActionBar();
    this.renderOverlays();
  }

  renderTargetPanel() {
    const e = this.engine;
    const wp = e.getTargetWaypoint();
    if (!wp) return;
    const dist = Math.round(Math.hypot(wp.x - e.ship.x, wp.y - e.ship.y));
    this.el.targetName.textContent = wp.name;
    this.el.targetMeta.textContent = `${wp.subtitle} · ${dist} km`;
    this.el.targetDesc.textContent = wp.lore;

    const tags = [];
    tags.push(wp.charted ? '<span class="tag done">CHARTED</span>' : '<span class="tag warn">UNCHARTED</span>');
    if (wp.isRelay) {
      tags.push(wp.activated ? '<span class="tag done">ONLINE</span>' : '<span class="tag warn">OFFLINE</span>');
    } else if (wp.isDrydock) {
      tags.push('<span class="tag">DRYDOCK</span>');
    } else if (wp.landable) {
      tags.push(wp.surfaceCleared ? '<span class="tag done">SURVEYED</span>' : '<span class="tag">ROVER SITE</span>');
    }
    this.el.targetTags.innerHTML = tags.join('');
  }

  renderWaypoints() {
    const e = this.engine;
    this.el.waypointList.innerHTML = '';
    for (const wp of e.universe.allWaypoints) {
      const dist = Math.round(Math.hypot(wp.x - e.ship.x, wp.y - e.ship.y));
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `waypoint-btn${wp.id === e.targetId ? ' active' : ''}`;
      const badge = wp.isRelay
        ? (wp.activated ? '✦' : '◈')
        : wp.isDrydock ? '⚓' : wp.isAnomaly ? '⚠' : '●';
      btn.innerHTML = `<span>${badge} ${wp.name}</span><span class="waypoint-dist">${dist} km</span>`;
      btn.addEventListener('click', () => e.selectWaypoint(wp.id));
      this.el.waypointList.appendChild(btn);
    }
  }

  renderDiscoveryLog() {
    const e = this.engine;
    this.el.discoveryLog.innerHTML = '';
    for (const item of e.log) {
      const li = document.createElement('li');
      li.className = `log-entry ${item.kind}`;
      li.innerHTML = `
        <div class="log-head"><span>${item.title}</span><span>DAY ${item.day}</span></div>
        <div>${item.text}</div>
      `;
      this.el.discoveryLog.appendChild(li);
    }
  }

  renderHudChips() {
    const e = this.engine;
    if (e.mode === 'surface' && e.surface) {
      const rx = Math.round(e.surface.rover.x);
      this.el.hudCoords.textContent = `ROVER X=${rx}m · VEL ${Math.round(e.surface.rover.vx)} m/s`;
      this.el.hudHint.textContent = 'A/D or Click Ground to Drive · Space Scan Outcrop · E Liftoff';
    } else {
      const spd = Math.round(Math.hypot(e.ship.vx, e.ship.vy));
      this.el.hudCoords.textContent = `POS (${Math.round(e.ship.x)}, ${Math.round(e.ship.y)}) · VEL ${spd} km/s`;
      this.el.hudHint.textContent = 'WASD / Click Map to Fly · Space Scan · E Land / Dock';
    }
    this.el.statusBanner.textContent = e.statusBanner;
    this.el.btnMute.textContent = e.audio.muted ? 'Audio: OFF' : 'Audio: ON';
  }

  renderActionBar() {
    const e = this.engine;
    if (e.mode === 'surface') {
      this.el.btnScan.textContent = 'Spectro-Scan [Space]';
      this.el.btnLand.textContent = 'Liftoff to Orbit [E]';
      this.el.btnLand.disabled = false;
      this.el.btnAutopilot.disabled = true;
      this.el.btnBrake.disabled = true;
    } else {
      this.el.btnScan.textContent = 'Pulse Scan [Space]';
      const near = e.getNearestWaypoint(125);
      if (near) {
        const { wp } = near;
        this.el.btnLand.disabled = false;
        this.el.btnLand.textContent = wp.isDrydock
          ? 'Open Drydock [E]'
          : wp.isRelay
            ? 'Align Relay [E]'
            : wp.isAnomaly
              ? 'Inspect Derelict [E]'
              : `Land Rover on ${wp.name} [E]`;
      } else {
        this.el.btnLand.textContent = 'Deploy Rover / Dock [E]';
        this.el.btnLand.disabled = true;
      }
      this.el.btnAutopilot.disabled = false;
      this.el.btnBrake.disabled = false;
    }
  }

  renderOverlays() {
    const e = this.engine;
    this.el.overlayScreen.classList.toggle('hidden', e.started);

    if (!e.modal) {
      this.el.modalBackdrop.classList.add('hidden');
      return;
    }

    this.el.modalBackdrop.classList.remove('hidden');
    this.el.modalBody.innerHTML = '';
    this.el.modalActions.innerHTML = '';

    if (e.modal === 'codex') {
      this.renderCodexModal();
    } else if (e.modal === 'drydock') {
      this.renderDrydockModal();
    } else if (e.modal === 'encounter') {
      this.renderEncounterModal();
    } else if (e.modal === 'victory' || e.modal === 'gameover') {
      this.renderEndModal(e.modal === 'victory');
    }
  }

  renderCodexModal() {
    const e = this.engine;
    this.el.modalKicker.textContent = 'CARTOGRAPHER STAR CODEX';
    this.el.modalTitle.textContent = `Glass Belt Survey — Sector ${e.seed}`;

    const grid = document.createElement('div');
    grid.className = 'modal-grid';
    for (const wp of e.universe.allWaypoints) {
      const card = document.createElement('div');
      card.className = 'modal-item';
      const status = wp.isRelay
        ? (wp.activated ? 'ONLINE' : 'OFFLINE')
        : wp.charted ? (wp.surfaceCleared ? 'FULLY SURVEYED' : 'CHARTED') : 'UNEXPLORED';
      card.innerHTML = `
        <h3>${wp.name} <span class="tag ${wp.charted || wp.activated ? 'done' : 'warn'}">${status}</span></h3>
        <p>${wp.charted ? wp.lore : 'Telemetry encrypted — fly within sensor range and run Pulse Scan [Space].'}</p>
      `;
      grid.appendChild(card);
    }
    this.el.modalBody.appendChild(grid);
  }

  renderDrydockModal() {
    const e = this.engine;
    const r = e.resources;
    this.el.modalKicker.textContent = 'STATION HALCYON · ORBITAL FABRICATOR';
    this.el.modalTitle.textContent = `Drydock Fabricator (${r.alloys} Alloys · ${r.data} Data)`;

    const supplyRow = document.createElement('div');
    supplyRow.className = 'modal-grid';

    const refuelCard = document.createElement('div');
    refuelCard.className = 'modal-item';
    refuelCard.innerHTML = '<h3>Condense Deuterium Fuel</h3><p>Convert 4 Alloys into +45 Fuel.</p>';
    const btnRefuel = document.createElement('button');
    btnRefuel.className = 'btn btn-primary';
    btnRefuel.textContent = 'Refuel (4 Alloys)';
    btnRefuel.disabled = r.alloys < 4 || r.fuel >= r.maxFuel;
    btnRefuel.addEventListener('click', () => e.buyDrydockService('refuel'));
    refuelCard.appendChild(btnRefuel);

    const repairCard = document.createElement('div');
    repairCard.className = 'modal-item';
    repairCard.innerHTML = '<h3>Weld Hull Plating</h3><p>Spend 6 Alloys to restore +40 Hull.</p>';
    const btnRepair = document.createElement('button');
    btnRepair.className = 'btn btn-primary';
    btnRepair.textContent = 'Repair (6 Alloys)';
    btnRepair.disabled = r.alloys < 6 || r.hull >= r.maxHull;
    btnRepair.addEventListener('click', () => e.buyDrydockService('repair'));
    repairCard.appendChild(btnRepair);

    supplyRow.append(refuelCard, repairCard);
    this.el.modalBody.appendChild(supplyRow);

    const upGrid = document.createElement('div');
    upGrid.className = 'modal-grid';
    for (const item of UPGRADE_CATALOG) {
      const cur = e.upgrades[item.id];
      const maxed = cur >= item.maxLevel;
      const aCost = maxed ? 0 : item.alloyCosts[cur];
      const dCost = maxed ? 0 : item.dataCosts[cur];

      const card = document.createElement('div');
      card.className = 'modal-item';
      card.innerHTML = `<h3>${item.name} (Mk ${cur}/${item.maxLevel})</h3><p>${item.summary}</p>`;
      const btn = document.createElement('button');
      btn.className = 'btn btn-accent';
      btn.textContent = maxed ? 'MAX LEVEL' : `Upgrade (${aCost} Alloys, ${dCost} Data)`;
      btn.disabled = maxed || r.alloys < aCost || r.data < dCost;
      btn.addEventListener('click', () => e.buyDrydockService(item.id));
      card.appendChild(btn);
      upGrid.appendChild(card);
    }
    this.el.modalBody.appendChild(upGrid);
  }

  renderEncounterModal() {
    const e = this.engine;
    const target = e.encounterBody;
    if (!target) return;

    if (target.isRelay) {
      this.el.modalKicker.textContent = 'ANCIENT ASTROLABE RELAY';
      this.el.modalTitle.textContent = target.name;
      this.el.modalBody.innerHTML = `
        <p>${target.lore}</p>
        <p>Choose how to bring the beacon online and lock its corridor harmonic:</p>
      `;

      const bCore = document.createElement('button');
      bCore.className = 'btn btn-primary';
      bCore.textContent = 'Upload 2 Data Cores (Clean Alignment)';
      bCore.disabled = e.resources.data < 2;
      bCore.addEventListener('click', () => e.resolveEncounter('core'));

      const bManual = document.createElement('button');
      bManual.className = 'btn btn-accent';
      bManual.textContent = 'Overload Capacitors (35 Energy, -8 Hull)';
      bManual.disabled = e.resources.energy < 35;
      bManual.addEventListener('click', () => e.resolveEncounter('manual'));

      this.el.modalActions.append(bCore, bManual);
    } else if (target.isAnomaly) {
      this.el.modalKicker.textContent = 'DERELICT SIGNAL ENCOUNTER';
      this.el.modalTitle.textContent = target.name;
      this.el.modalBody.innerHTML = `
        <p>${target.lore}</p>
        <p>Sensors detect a sealed titanium hold and intact external fuel manifolds.</p>
      `;

      const bBreach = document.createElement('button');
      bBreach.className = 'btn btn-accent';
      bBreach.textContent = 'Breach Vault (+18 Alloys, +2 Data, -12 Hull)';
      bBreach.addEventListener('click', () => e.resolveEncounter('breach'));

      const bTap = document.createElement('button');
      bTap.className = 'btn btn-primary';
      bTap.textContent = 'Siphon Fuel Manifold (+28 Fuel, +1 Data)';
      bTap.addEventListener('click', () => e.resolveEncounter('tap'));

      this.el.modalActions.append(bTap, bBreach);
    }
  }

  renderEndModal(won) {
    const e = this.engine;
    const charted = e.universe.bodies.filter((b) => b.charted).length;
    const relaysOn = e.universe.relays.filter((rel) => rel.activated).length;
    this.el.modalKicker.textContent = won ? 'JUMP GATE IGNITED' : 'EXPEDITION LOST';
    this.el.modalTitle.textContent = won
      ? 'Glass Belt Charted — Corridor Open!'
      : 'ISV Meridian Stranded in the Drift';
    this.el.modalBody.innerHTML = `
      <p>${
        won
          ? 'All 3 Astrolabe Relays locked into resonance. The Glass Belt jump corridor flares gold across the sector.'
          : 'Fuel reserves or structural integrity collapsed before the final relay lock could be completed.'
      }</p>
      <p><strong>Worlds Charted:</strong> ${charted}/${e.universe.bodies.length} · <strong>Relays Online:</strong> ${relaysOn}/3 · <strong>Days Elapsed:</strong> ${e.cycle.toFixed(1)}</p>
    `;

    const btnAgain = document.createElement('button');
    btnAgain.className = 'btn btn-primary';
    btnAgain.textContent = 'New Star Sector';
    btnAgain.addEventListener('click', () => e.initGame(e.seed + 17, true));
    this.el.modalActions.appendChild(btnAgain);
  }
}
