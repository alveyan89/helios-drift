/**
 * Layered Canvas 2D Renderer for Space Flight Mode and Planetary Surface Rover Mode.
 */

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  render(state) {
    const ctx = this.ctx;
    const width = this.canvas.clientWidth || this.canvas.width;
    const height = this.canvas.clientHeight || this.canvas.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (this.canvas.width !== Math.round(width * dpr) || this.canvas.height !== Math.round(height * dpr)) {
      this.canvas.width = Math.round(width * dpr);
      this.canvas.height = Math.round(height * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    if (state.mode === 'surface' && state.surface) {
      this.renderSurface(ctx, width, height, state);
    } else {
      this.renderSpace(ctx, width, height, state);
    }

    ctx.restore();
  }

  renderSpace(ctx, w, h, state) {
    const { universe, ship, camera, pulses, time } = state;

    // Deep space background gradient
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
    bg.addColorStop(0, '#0c1630');
    bg.addColorStop(0.55, '#070d1d');
    bg.addColorStop(1, '#03050d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Parallax starfield
    for (const st of universe.stars) {
      const sx = ((st.x - camera.x * st.layer) % (w + 400) + (w + 400)) % (w + 400) - 200;
      const sy = ((st.y - camera.y * st.layer) % (h + 400) + (h + 400)) % (h + 400) - 200;
      if (sx < -4 || sx > w + 4 || sy < -4 || sy > h + 4) continue;
      const alpha = 0.45 + 0.4 * Math.sin(time * 1.9 + st.twinkle);
      ctx.globalAlpha = Math.max(0.2, Math.min(0.95, alpha));
      ctx.fillStyle = st.hue;
      ctx.beginPath();
      ctx.arc(sx, sy, st.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(w * 0.5 - camera.x, h * 0.5 - camera.y);

    // Painted nebula clouds
    for (const neb of universe.nebulae) {
      const grad = ctx.createRadialGradient(neb.x, neb.y, 20, neb.x, neb.y, neb.r);
      grad.addColorStop(0, neb.color);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(neb.x, neb.y, neb.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Orbit tracks
    ctx.lineWidth = 1;
    for (const body of universe.bodies) {
      ctx.strokeStyle = body.charted ? 'rgba(56, 189, 248, 0.16)' : 'rgba(148, 163, 184, 0.11)';
      ctx.setLineDash([5, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, body.orbitRadius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Ion storm eddies
    for (const storm of universe.storms) {
      const sg = ctx.createRadialGradient(storm.x, storm.y, 10, storm.x, storm.y, storm.radius);
      sg.addColorStop(0, 'rgba(167, 139, 250, 0.24)');
      sg.addColorStop(0.6, 'rgba(139, 92, 246, 0.11)');
      sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(storm.x, storm.y, storm.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(196, 181, 253, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      const rot = time * 0.8 + storm.phase;
      ctx.arc(storm.x, storm.y, storm.radius * 0.55, rot, rot + Math.PI * 1.25);
      ctx.stroke();
    }

    // Asteroid belt rocks
    for (const rock of universe.asteroids) {
      ctx.save();
      ctx.translate(rock.x, rock.y);
      ctx.rotate(rock.rot);
      ctx.fillStyle = rock.tone;
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.beginPath();
      rock.vertices.forEach((v, i) => {
        if (i === 0) ctx.moveTo(v.x, v.y);
        else ctx.lineTo(v.x, v.y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Central star Helios Prime
    const starGlow = ctx.createRadialGradient(0, 0, 12, 0, 0, 145);
    starGlow.addColorStop(0, '#fff7ed');
    starGlow.addColorStop(0.28, '#fbbf24');
    starGlow.addColorStop(0.6, 'rgba(249, 115, 22, 0.28)');
    starGlow.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = starGlow;
    ctx.beginPath();
    ctx.arc(0, 0, 145, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(0, 0, universe.star.radius * 0.68, 0, Math.PI * 2);
    ctx.fill();

    // Planets, Drydock, Derelict, and Relays
    for (const wp of universe.allWaypoints) {
      this.drawWaypoint(ctx, wp, state);
    }

    // Active sonar scan pulses
    for (const pulse of pulses) {
      const progress = pulse.age / pulse.maxAge;
      const radius = progress * pulse.maxRadius;
      ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - progress) * 0.78})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(pulse.x, pulse.y, radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(251, 191, 36, ${(1 - progress) * 0.35})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(pulse.x, pulse.y, radius * 0.76, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Autopilot course line
    if (ship.autopilotTarget) {
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(ship.autopilotTarget.x, ship.autopilotTarget.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Velocity / drift vector indicator
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 8) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(ship.x + ship.vx * 0.45, ship.y + ship.vy * 0.45);
      ctx.stroke();
    }

    // Survey ship ISV Meridian
    this.drawShip(ctx, ship, time);

    ctx.restore();

    // Off-screen target directional pointer + mini radar inset
    this.drawRadarInset(ctx, w, h, state);
  }

  drawWaypoint(ctx, wp, state) {
    const isTarget = state.targetId === wp.id;
    const { time } = state;

    // Atmosphere halo
    const halo = ctx.createRadialGradient(wp.x, wp.y, wp.radius * 0.5, wp.x, wp.y, wp.radius * 1.9);
    halo.addColorStop(0, wp.atmoColor || 'rgba(56, 189, 248, 0.2)');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(wp.x, wp.y, wp.radius * 1.9, 0, Math.PI * 2);
    ctx.fill();

    if (wp.isRelay) {
      // Astrolabe Relay diamond + rotating rings
      ctx.save();
      ctx.translate(wp.x, wp.y);
      ctx.rotate(time * (wp.activated ? 0.9 : 0.25));
      ctx.strokeStyle = wp.activated ? '#10b981' : '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, wp.radius * 1.05, 0, Math.PI * 1.55);
      ctx.stroke();
      ctx.rotate(Math.PI * 0.7);
      ctx.strokeStyle = wp.activated ? '#34d399' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(0, 0, wp.radius * 0.72, 0, Math.PI * 1.4);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = wp.activated ? '#34d399' : '#fde68a';
      ctx.beginPath();
      ctx.moveTo(wp.x, wp.y - 10);
      ctx.lineTo(wp.x + 10, wp.y);
      ctx.lineTo(wp.x, wp.y + 10);
      ctx.lineTo(wp.x - 10, wp.y);
      ctx.closePath();
      ctx.fill();
    } else if (wp.isDrydock) {
      // Brass ring drydock silhouette
      ctx.save();
      ctx.translate(wp.x, wp.y);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, wp.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-wp.radius * 1.25, 0);
      ctx.lineTo(wp.radius * 1.25, 0);
      ctx.moveTo(0, -wp.radius * 1.25);
      ctx.lineTo(0, wp.radius * 1.25);
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (wp.isAnomaly) {
      // Derelict hull
      ctx.save();
      ctx.translate(wp.x, wp.y);
      ctx.rotate(-0.4 + Math.sin(time * 0.4) * 0.08);
      ctx.fillStyle = '#94a3b8';
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-16, -7, 32, 14, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = wp.anomalyResolved ? '#10b981' : '#fb7185';
      ctx.beginPath();
      ctx.arc(7, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      // Shaded planet body
      const bodyGrad = ctx.createRadialGradient(
        wp.x - wp.radius * 0.35,
        wp.y - wp.radius * 0.35,
        wp.radius * 0.15,
        wp.x,
        wp.y,
        wp.radius
      );
      bodyGrad.addColorStop(0, wp.colorA);
      bodyGrad.addColorStop(0.72, wp.colorB);
      bodyGrad.addColorStop(1, '#090d1a');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, wp.radius, 0, Math.PI * 2);
      ctx.fill();

      // Atmospheric band / rim highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, wp.radius, 0, Math.PI * 2);
      ctx.stroke();

      if (wp.hasRings) {
        ctx.save();
        ctx.translate(wp.x, wp.y);
        ctx.rotate(-0.28);
        ctx.strokeStyle = 'rgba(165, 243, 252, 0.58)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(0, 0, wp.radius * 1.78, wp.radius * 0.48, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.32)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, wp.radius * 2.02, wp.radius * 0.56, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Target lock reticle
    if (isTarget) {
      const pulse = 5 + Math.sin(time * 5) * 2;
      const r = wp.radius + 10 + pulse * 0.4;
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, r, -0.35, 0.35);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, r, Math.PI - 0.35, Math.PI + 0.35);
      ctx.stroke();
    }

    // Label tag
    const statusTag = wp.isRelay
      ? wp.activated ? ' [ONLINE]' : ' [RELAY]'
      : wp.surfaceCleared ? ' ✓' : wp.charted ? ' •' : '';
    ctx.font = '600 11px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    const label = `${wp.name}${statusTag}`;
    const textW = ctx.measureText(label).width;
    const ly = wp.y + wp.radius + 18;
    ctx.fillStyle = 'rgba(6, 9, 19, 0.78)';
    ctx.beginPath();
    ctx.roundRect(wp.x - textW / 2 - 6, ly - 10, textW + 12, 15, 4);
    ctx.fill();
    ctx.fillStyle = isTarget ? '#fbbf24' : wp.isRelay ? '#fde68a' : '#e2e8f0';
    ctx.fillText(label, wp.x, ly + 1);
  }

  drawShip(ctx, ship, time) {
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);

    // Thruster flame when thrusting
    if (ship.thrusting) {
      const flicker = 14 + Math.sin(time * 48) * 5;
      const flame = ctx.createLinearGradient(-12, 0, -12 - flicker, 0);
      flame.addColorStop(0, '#f8fafc');
      flame.addColorStop(0.35, '#38bdf8');
      flame.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-11, -5);
      ctx.lineTo(-14 - flicker, 0);
      ctx.lineTo(-11, 5);
      ctx.closePath();
      ctx.fill();
    }

    // Sleek survey cutter silhouette
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-6, -10);
    ctx.lineTo(-12, -7);
    ctx.lineTo(-9, 0);
    ctx.lineTo(-12, 7);
    ctx.lineTo(-6, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Brass dorsal spine & cyan canopy
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-7, -2, 11, 4);
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.ellipse(5, 0, 5, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawRadarInset(ctx, w, h, state) {
    const size = 94;
    const cx = w - size * 0.5 - 12;
    const cy = size * 0.5 + 12;
    const scale = (size * 0.46) / 1300;

    ctx.save();
    ctx.fillStyle = 'rgba(6, 11, 24, 0.84)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Sun dot
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fill();

    for (const wp of state.universe.allWaypoints) {
      const px = cx + wp.x * scale;
      const py = cy + wp.y * scale;
      ctx.fillStyle = wp.isRelay
        ? (wp.activated ? '#10b981' : '#fbbf24')
        : wp.id === state.targetId
          ? '#f97316'
          : '#38bdf8';
      ctx.beginPath();
      ctx.arc(px, py, wp.id === state.targetId ? 3 : 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ship blip
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx + state.ship.x * scale, cy + state.ship.y * scale, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  renderSurface(ctx, w, h, state) {
    const { surface, time } = state;
    const { body, rover, outcrops, peaks, landerX, popups } = surface;
    const sky = body.skyPalette || ['#0b1830', '#163158', '#38bdf8'];
    const gnd = body.groundPalette || ['#1e293b', '#334155', '#475569'];

    const camX = Math.max(0, Math.min(surface.worldWidth - w, rover.x - w * 0.42));

    // Alien atmospheric sky
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, sky[0]);
    skyGrad.addColorStop(0.55, sky[1]);
    skyGrad.addColorStop(1, gnd[0]);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // Horizon ringed gas giant & moon
    ctx.save();
    const moonX = w * 0.74 - camX * 0.05;
    const moonY = 92;
    const mg = ctx.createRadialGradient(moonX - 14, moonY - 12, 8, moonX, moonY, 54);
    mg.addColorStop(0, sky[2]);
    mg.addColorStop(1, 'rgba(15, 23, 42, 0.35)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(moonX, moonY, 86, 19, -0.22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Aurora ribbon across upper sky
    ctx.save();
    ctx.strokeStyle = sky[2];
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 18;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 24) {
      const y = 78 + Math.sin(x * 0.012 + time * 1.1) * 18 + Math.cos(x * 0.024 - time * 0.7) * 8;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(-camX, 0);

    // Far parallax ridge
    ctx.fillStyle = gnd[0];
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (const p of peaks) {
      ctx.lineTo(p.x, p.y);
    }
    ctx.lineTo(surface.worldWidth, h);
    ctx.closePath();
    ctx.fill();

    // Foreground terrain ridge
    const terrGrad = ctx.createLinearGradient(0, 290, 0, h);
    terrGrad.addColorStop(0, gnd[2]);
    terrGrad.addColorStop(0.25, gnd[1]);
    terrGrad.addColorStop(1, '#090d18');
    ctx.fillStyle = terrGrad;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= surface.worldWidth; x += 16) {
      ctx.lineTo(x, surface.heightAt(x));
    }
    ctx.lineTo(surface.worldWidth, h);
    ctx.closePath();
    ctx.fill();

    // Terrain rim highlight
    ctx.strokeStyle = sky[2];
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= surface.worldWidth; x += 16) {
      const y = surface.heightAt(x);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Lander shuttle module
    const landerY = surface.heightAt(landerX);
    ctx.save();
    ctx.translate(landerX, landerY);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.lineTo(-10, -24);
    ctx.moveTo(22, 0);
    ctx.lineTo(10, -24);
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(0, -64);
    ctx.lineTo(18, -22);
    ctx.lineTo(-18, -22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-13, -34, 26, 7);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(0, -44, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Scannable outcrops / ruins / vents
    let activeTarget = null;
    for (const node of outcrops) {
      ctx.save();
      ctx.translate(node.x, node.y);
      ctx.globalAlpha = node.scanned ? 0.38 : 1;

      if (node.kind === 'crystal') {
        ctx.fillStyle = node.color;
        ctx.beginPath();
        ctx.moveTo(-12, 0);
        ctx.lineTo(-4, -36);
        ctx.lineTo(5, -14);
        ctx.lineTo(12, -42);
        ctx.lineTo(18, 0);
        ctx.closePath();
        ctx.fill();
      } else if (node.kind === 'ruin') {
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = node.color;
        ctx.lineWidth = 2;
        ctx.fillRect(-13, -44, 26, 44);
        ctx.strokeRect(-13, -44, 26, 44);
        ctx.fillStyle = node.color;
        ctx.beginPath();
        ctx.arc(0, -25, 5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = node.color;
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.lineTo(-7, -22);
        ctx.lineTo(6, -26);
        ctx.lineTo(16, 0);
        ctx.closePath();
        ctx.fill();
      }

      // Label + scan progress bar
      ctx.globalAlpha = 1;
      ctx.font = '600 11px "Inter", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = node.scanned ? '#64748b' : '#f8fafc';
      ctx.fillText(node.scanned ? `${node.label} (Done)` : node.label, 0, -68);

      if (!node.scanned && node.scanProgress > 0) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-26, -58, 52, 6);
        ctx.fillStyle = node.color;
        ctx.fillRect(-26, -58, 52 * node.scanProgress, 6);
      }
      ctx.restore();

      if (!node.scanned && Math.abs(node.x - rover.x) < 115) {
        activeTarget = node;
      }
    }

    // 6-wheeled survey rover
    const ry = surface.heightAt(rover.x);
    const slope = (surface.heightAt(rover.x + 12) - surface.heightAt(rover.x - 12)) / 24;
    const tilt = Math.atan(slope);

    // Spectrograph laser beam when active
    if (rover.laserActive && activeTarget) {
      ctx.save();
      ctx.strokeStyle = activeTarget.color;
      ctx.lineWidth = 3.2;
      ctx.shadowColor = activeTarget.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(rover.x + rover.facing * 20, ry - 26);
      ctx.lineTo(activeTarget.x, activeTarget.y - 20);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(rover.x, ry);
    ctx.rotate(tilt);

    // Headlamp beam
    const beam = ctx.createLinearGradient(rover.facing * 22, -20, rover.facing * 150, -8);
    beam.addColorStop(0, 'rgba(186, 230, 253, 0.34)');
    beam.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(rover.facing * 22, -21);
    ctx.lineTo(rover.facing * 155, -36);
    ctx.lineTo(rover.facing * 155, 6);
    ctx.closePath();
    ctx.fill();

    // Chassis + mast
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-26, -24, 52, 13, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-16, -29, 20, 5);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(rover.facing * 14, -24);
    ctx.lineTo(rover.facing * 18, -36);
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(rover.facing * 20, -36, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // 3 visible wheels (6-wheel bogie silhouette)
    for (const wx of [-19, 0, 19]) {
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(wx, -6, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(wx, -6);
      ctx.lineTo(wx + Math.cos(rover.wheelSpin) * 6, -6 + Math.sin(rover.wheelSpin) * 6);
      ctx.stroke();
    }
    ctx.restore();

    // Floating harvest popups
    for (const p of popups) {
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }

    ctx.restore();

    // Top-left planetary badge inside surface viewport
    ctx.fillStyle = 'rgba(6, 9, 19, 0.78)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(12, 12, 275, 42, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 13px "Inter", system-ui, sans-serif';
    ctx.fillText(`SURFACE EXPEDITION: ${body.name.toUpperCase()}`, 22, 30);
    const remaining = outcrops.filter((o) => !o.scanned).length;
    ctx.fillStyle = '#38bdf8';
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillText(`Sites Remaining: ${remaining}/${outcrops.length} · E to Liftoff`, 22, 46);
  }
}
