// Lethal Reflex 启发式东方剑戟与水墨视觉系统
// 去掉魔法星芒，全部回归：水墨大圆弧刀风、拔刀寒芒、突刺气浪锥、地面龟裂碎石、黑白红冲击帧、瞬绽即碎的剑意彼岸花

function rand(min, max) {
  return min + Math.random() * (max - min);
}

// 1. 瞬绽即碎的剑意彼岸花（仅在重击/终章弹反瞬间绽开 0.35s 随即炸成满屏飞瓣，致敬 GIF 00:02 & 00:08，绝不长期糊屏！）
class FlashBloom {
  constructor(x, y, maxRadius, variant = 'crimson') {
    this.x = x;
    this.y = y;
    this.maxRadius = maxRadius;
    this.variant = variant; // 'crimson' | 'white'
    this.age = 0;
    this.duration = variant === 'white' ? 0.95 : 0.44;
    this.rotation = rand(0, Math.PI * 2);
    this.shattered = false;
    this.petals = [];
    const count = 18;
    for (let i = 0; i < count; i++) {
      this.petals.push({
        angle: (i / count) * Math.PI * 2 + rand(-0.08, 0.08),
        len: rand(0.75, 1.15),
        w: rand(0.85, 1.2),
        curl: rand(-0.28, 0.28),
      });
    }
    this.stamens = [];
    for (let i = 0; i < 32; i++) {
      this.stamens.push({
        angle: (i / 32) * Math.PI * 2 + rand(-0.1, 0.1),
        len: rand(1.12, 1.55),
        bend: rand(-0.42, 0.42),
      });
    }
  }

  update(dt, petalField) {
    this.age += dt;
    this.rotation += dt * 0.35;
    // 绽放至峰值瞬间立刻震碎成满屏飞瓣！
    if (!this.shattered && this.age >= this.duration * 0.42) {
      this.shattered = true;
      const burstCount = this.variant === 'white' ? 75 : 42;
      for (let i = 0; i < burstCount; i++) {
        const a = rand(0, Math.PI * 2);
        const dist = rand(12, this.maxRadius * 0.65);
        petalField.spawnPetal(
          this.x + Math.cos(a) * dist,
          this.y + Math.sin(a) * dist,
          Math.cos(a) * rand(220, 740),
          Math.sin(a) * rand(220, 740),
          this.variant === 'white' ? 'white_lily' : 'red_lily'
        );
      }
    }
  }

  get dead() {
    return this.age >= this.duration;
  }

  draw(ctx) {
    const u = Math.min(1, this.age / this.duration);
    // 极速绽放后迅速化散，留出绝对清晰的交锋视野
    const bloom = u < 0.38 ? 1 - Math.pow(1 - u / 0.38, 3) : 1 + (u - 0.38) * 0.55;
    const alpha = u < 0.38 ? Math.min(1, u * 5) : Math.max(0, 1 - (u - 0.38) / 0.62);
    if (alpha <= 0.01) return;

    const r = this.maxRadius * bloom;
    const isWhite = this.variant === 'white';

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);
    ctx.globalAlpha = alpha * (isWhite ? 0.92 : 0.78);

    // 纤细弯曲花蕊
    ctx.lineCap = 'round';
    for (const s of this.stamens) {
      const len = r * s.len;
      const sx = Math.cos(s.angle) * r * 0.1;
      const sy = Math.sin(s.angle) * r * 0.1;
      const cx = Math.cos(s.angle + s.bend * 0.45) * len * 0.58;
      const cy = Math.sin(s.angle + s.bend * 0.45) * len * 0.58;
      const ex = Math.cos(s.angle + s.bend) * len;
      const ey = Math.sin(s.angle + s.bend) * len;
      ctx.strokeStyle = isWhite ? 'rgba(245, 58, 78, 0.75)' : 'rgba(255, 115, 125, 0.68)';
      ctx.lineWidth = Math.max(1, r * 0.0045);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(cx, cy, ex, ey);
      ctx.stroke();

      ctx.fillStyle = isWhite ? '#ff2b45' : '#ffdf9e';
      ctx.beginPath();
      ctx.arc(ex, ey, Math.max(1.8, r * 0.01), 0, Math.PI * 2);
      ctx.fill();
    }

    // 修长反卷花瓣
    for (const p of this.petals) {
      const len = r * p.len;
      const w = r * 0.12 * p.w;
      const spread = u > 0.38 ? (u - 0.38) * r * 0.55 : 0;
      ctx.save();
      ctx.rotate(p.angle);
      ctx.translate(spread, 0);

      const grad = ctx.createLinearGradient(0, 0, len, 0);
      if (isWhite) {
        grad.addColorStop(0, '#c6ccda');
        grad.addColorStop(0.4, '#ffffff');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0.85)');
      } else {
        grad.addColorStop(0, '#4a0610');
        grad.addColorStop(0.45, '#d61c32');
        grad.addColorStop(0.9, '#ff4d62');
        grad.addColorStop(1, '#ff9aa4');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(r * 0.05, 0);
      ctx.bezierCurveTo(len * 0.3, -w, len * 0.72, -w * 0.65 + len * p.curl * 0.18, len, len * p.curl * 0.14);
      ctx.bezierCurveTo(len * 0.72, w * 0.65 + len * p.curl * 0.18, len * 0.3, w, r * 0.05, 0);
      ctx.fill();
      ctx.restore();
    }

    // 黑墨花心
    ctx.fillStyle = '#09080c';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.13, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

// 2. 樱花瓣、彼岸花瓣、飞溅碎石屑与枯墨飞沫系统
export class WuxiaParticleField {
  constructor() {
    this.petals = [];
    this.debris = [];
    this.sparks = [];
    this.maxPetals = 200;
  }

  reset(cx, cy, arenaR) {
    this.petals = [];
    this.debris = [];
    this.sparks = [];
    for (let i = 0; i < 22; i++) {
      this.petals.push(this._makeRimPetal(cx, cy, arenaR, 'sakura'));
    }
  }

  _makeRimPetal(cx, cy, arenaR, kind = 'sakura') {
    const angle = rand(0, Math.PI * 2);
    const dist = arenaR * rand(1.02, 1.85);
    return {
      x: cx + Math.cos(angle) * dist,
      y: cy + Math.sin(angle) * dist * 0.78,
      vx: rand(-45, 45),
      vy: rand(-30, 30),
      angle,
      dist,
      orbitSpeed: rand(0.22, 0.62),
      size: kind === 'sakura' ? rand(6, 14) : rand(8, 17),
      rot: rand(0, Math.PI * 2),
      vrot: rand(-5, 5),
      tumble: rand(0, Math.PI * 2),
      vtumble: rand(3, 7),
      kind, // 'sakura' | 'red_lily' | 'white_lily'
      burst: false,
      life: rand(4, 10),
    };
  }

  spawnPetal(x, y, vx, vy, kind = 'sakura') {
    if (this.petals.length >= this.maxPetals) this.petals.shift();
    this.petals.push({
      x, y, vx, vy,
      angle: 0, dist: 0, orbitSpeed: 0,
      size: kind === 'sakura' ? rand(8, 16) : rand(9, 19),
      rot: rand(0, Math.PI * 2),
      vrot: rand(-10, 10),
      tumble: rand(0, Math.PI * 2),
      vtumble: rand(4, 9),
      kind,
      burst: true,
      life: rand(1.0, 2.6),
    });
  }

  // 震碎石板的灰白碎石屑 + 黑墨滴（致敬 GIF 00:00.5 & 00:01.0）
  spawnStoneDebris(x, y, count = 14, speed = 420) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2);
      const sp = rand(speed * 0.25, speed);
      this.debris.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - rand(20, 90),
        size: rand(3, 8.5),
        rot: rand(0, Math.PI * 2),
        vrot: rand(-12, 12),
        isInk: Math.random() < 0.35,
        life: rand(0.32, 0.75),
        maxLife: 0.75,
      });
    }
  }

  // 冷铁交锋迸发的炽烈金属火星（带长拉丝速度线）
  spawnBladeSparks(x, y, dirAngle, count = 26, color = '#ffe5a3', speed = 680) {
    for (let i = 0; i < count; i++) {
      const spread = rand(-1.35, 1.35);
      const a = dirAngle + spread;
      const sp = rand(speed * 0.3, speed);
      this.sparks.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        len: rand(14, 42),
        color: i % 3 === 0 ? '#ffffff' : color,
        life: rand(0.16, 0.44),
        maxLife: 0.44,
      });
    }
  }

  applySlashWind(cx, cy, angle, radius = 480, power = 920) {
    const dxL = Math.cos(angle);
    const dyL = Math.sin(angle);
    for (const p of this.petals) {
      const rx = p.x - cx;
      const ry = p.y - cy;
      const d = Math.hypot(rx, ry);
      if (d > radius) continue;
      const f = (1 - d / radius) * power;
      const side = rx * dyL - ry * dxL >= 0 ? 1 : -1;
      p.vx += (-dyL * side + dxL * 0.4) * f;
      p.vy += (dxL * side + dyL * 0.4) * f;
      p.vrot += rand(-12, 12);
    }
  }

  update(dt, cx, cy, arenaR, phase, arenaSpin) {
    const targetRim = phase === 0 ? 16 : (phase === 1 ? 45 : (phase === 2 ? 95 : 145));
    while (this.petals.length < targetRim) {
      const kind = phase >= 3 && Math.random() < 0.35 ? 'red_lily' : 'sakura';
      this.petals.push(this._makeRimPetal(cx, cy, arenaR, kind));
    }

    for (let i = this.petals.length - 1; i >= 0; i--) {
      const p = this.petals[i];
      p.life -= dt;
      p.rot += p.vrot * dt;
      p.tumble += p.vtumble * dt;

      if (p.burst) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.12, dt);
        p.vy *= Math.pow(0.12, dt);
        p.vy += 32 * dt;
      } else {
        // 绕旋转擂台外围形成唯美的风涡樱花环，绝不挡住中央对决视线！
        p.angle += (p.orbitSpeed + arenaSpin * 0.65) * dt;
        const tx = cx + Math.cos(p.angle) * p.dist;
        const ty = cy + Math.sin(p.angle) * p.dist * 0.78;
        p.vx += (tx - p.x) * 2.4 * dt;
        p.vy += (ty - p.y) * 2.4 * dt;
        p.vx *= Math.pow(0.18, dt);
        p.vy *= Math.pow(0.18, dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      if (p.life <= 0) this.petals.splice(i, 1);
    }

    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life -= dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= Math.pow(0.06, dt);
      d.vy *= Math.pow(0.06, dt);
      d.vy += 260 * dt;
      d.rot += d.vrot * dt;
      if (d.life <= 0) this.debris.splice(i, 1);
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= Math.pow(0.06, dt);
      s.vy *= Math.pow(0.06, dt);
      if (s.life <= 0) this.sparks.splice(i, 1);
    }
  }

  drawPetals(ctx) {
    for (const p of this.petals) {
      const flip = Math.cos(p.tumble);
      const fade = Math.min(1, p.life * 1.1);
      ctx.save();
      ctx.globalAlpha = fade * (p.burst ? 0.92 : 0.76);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(1, Math.max(0.22, Math.abs(flip)));
      const s = p.size;

      if (p.kind === 'sakura') {
        ctx.fillStyle = flip > 0 ? '#ffc0d3' : '#eb7898';
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.5);
        ctx.bezierCurveTo(s * 0.6, -s * 0.45, s * 0.65, s * 0.35, 0, s * 0.6);
        ctx.bezierCurveTo(-s * 0.65, s * 0.35, -s * 0.6, -s * 0.45, 0, -s * 0.5);
        ctx.fill();
      } else if (p.kind === 'red_lily') {
        ctx.fillStyle = flip > 0 ? '#ff3850' : '#9c0d22';
        ctx.beginPath();
        ctx.moveTo(-s * 0.9, 0);
        ctx.quadraticCurveTo(0, -s * 0.32, s * 0.95, 0);
        ctx.quadraticCurveTo(0, s * 0.32, -s * 0.9, 0);
        ctx.fill();
      } else {
        ctx.fillStyle = flip > 0 ? '#ffffff' : '#d5deee';
        ctx.beginPath();
        ctx.moveTo(-s * 0.95, 0);
        ctx.quadraticCurveTo(0, -s * 0.3, s * 0.95, 0);
        ctx.quadraticCurveTo(0, s * 0.3, -s * 0.95, 0);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawDebrisAndSparks(ctx) {
    // 碎石块与黑墨滴
    for (const d of this.debris) {
      const t = Math.max(0, d.life / d.maxLife);
      ctx.save();
      ctx.globalAlpha = t;
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ctx.fillStyle = d.isInk ? '#09090d' : '#d6d2cc';
      ctx.beginPath();
      ctx.moveTo(-d.size * 0.6, -d.size * 0.35);
      ctx.lineTo(d.size * 0.55, -d.size * 0.45);
      ctx.lineTo(d.size * 0.4, d.size * 0.5);
      ctx.lineTo(-d.size * 0.45, d.size * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 炽热冷铁火星
    ctx.save();
    ctx.lineCap = 'round';
    for (const s of this.sparks) {
      const t = Math.max(0, s.life / s.maxLife);
      const sp = Math.hypot(s.vx, s.vy) || 1;
      const nx = s.vx / sp;
      const ny = s.vy / sp;
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = t;
      ctx.lineWidth = 2.6 * t;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - nx * s.len * t, s.y - ny * s.len * t);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// 3. 多层白墨刀风大圆弧（直接还原 GIF 00:00.0 的霸气多层刀风！）
class MultiBandSlash {
  constructor({ x, y, radius, startAngle, endAngle, color = '#ffffff', accent = '#6be0ff', thickness = 34, life = 0.32 }) {
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.startAngle = startAngle;
    this.endAngle = endAngle;
    this.color = color;
    this.accent = accent;
    this.thickness = thickness;
    this.life = life;
    this.maxLife = life;
  }

  update(dt) {
    this.life -= dt;
    this.radius += dt * 75;
  }

  draw(ctx) {
    const t = Math.max(0, this.life / this.maxLife);
    if (t <= 0) return;

    const steps = 28;
    const prog = 1 - Math.pow(t, 1.9);
    const a0 = this.startAngle + (this.endAngle - this.startAngle) * prog * 0.5;
    const a1 = this.endAngle;

    const drawBand = (rOff, wScale, fill, alphaMult, blur = 0) => {
      const outer = [];
      const inner = [];
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const a = a0 + (a1 - a0) * u;
        const taper = Math.pow(Math.sin(u * Math.PI), 0.7);
        const w = this.thickness * wScale * taper * (0.35 + 0.65 * t);
        const r = this.radius + rOff;
        outer.push([this.x + Math.cos(a) * (r + w * 0.55), this.y + Math.sin(a) * (r + w * 0.55)]);
        inner.push([this.x + Math.cos(a) * (r - w * 0.45), this.y + Math.sin(a) * (r - w * 0.45)]);
      }
      ctx.save();
      ctx.globalAlpha = Math.min(1, t * 1.45) * alphaMult;
      if (blur > 0) {
        ctx.shadowColor = fill;
        ctx.shadowBlur = blur;
      }
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(outer[0][0], outer[0][1]);
      for (let i = 1; i < outer.length; i++) ctx.lineTo(outer[i][0], outer[i][1]);
      for (let i = inner.length - 1; i >= 0; i--) ctx.lineTo(inner[i][0], inner[i][1]);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    // 外圈浓重黑墨刃影
    drawBand(-4, 1.22, '#07070b', 0.88, 0);
    // 主色锋刃带
    drawBand(2, 0.86, this.accent, 0.92, 16);
    // 核心雪白锐利刀风
    drawBand(6, 0.42, this.color, 1.0, 10);
    // 外缘平行细白风痕（GIF 00:00.0 的标志性双层刀风！）
    drawBand(this.thickness * 0.65, 0.14, '#ffffff', 0.8, 0);
  }
}

export class VFXManager {
  constructor() {
    this.field = new WuxiaParticleField();
    this.slashes = [];
    this.inkPools = [];      // 地面扩张的水墨黑池漩涡（GIF 00:01）
    this.inkWhips = [];      // 凌空甩出的粗犷水墨弧鞭（GIF 00:03）
    this.bladeGleams = [];   // 贴合刀锋/刀锷的极锐利寒芒（取代魔法十字星！）
    this.floorCracks = [];   // 地面石板受击龟裂（GIF 00:03.5）
    this.shockRings = [];    // 地面踏步/拼刀白色气浪环
    this.blooms = [];        // 终章/重击瞬绽即碎的剑意彼岸花（GIF 00:02 & 00:08）
    this.cutLines = [];      // 横贯天地的极细居合一闪白线 + 赤红飞白笔触（GIF 00:05 & 00:06.5）
    this.floatingTexts = [];

    this.impactFrame = 0;    // 高对比黑白红作画冲击帧
    this.impactMode = 'clash'; // 'clash' | 'finale' | 'miss'
    this.arenaRotOuter = 0;
    this.arenaRotMid = 0;
    this.arenaRotInner = 0;
    this.arenaSpinBoost = 0;
    this.arenaPulseGlow = 0;
    this.floatingShards = [];
    this.fireflies = [];
    this.moonRise = 0;
  }

  reset(cx, cy, arenaR) {
    this.field.reset(cx, cy, arenaR);
    this.slashes = [];
    this.inkPools = [];
    this.inkWhips = [];
    this.bladeGleams = [];
    this.floorCracks = [];
    this.shockRings = [];
    this.blooms = [];
    this.cutLines = [];
    this.floatingTexts = [];
    this.impactFrame = 0;
    this.arenaRotOuter = 0;
    this.arenaRotMid = 0;
    this.arenaRotInner = 0;
    this.arenaSpinBoost = 0;
    this.arenaPulseGlow = 0;
    this.moonRise = 0;

    // 外圈悬浮断裂古石块
    this.floatingShards = [];
    for (let i = 0; i < 16; i++) {
      this.floatingShards.push({
        angle: (i / 16) * Math.PI * 2 + rand(-0.1, 0.1),
        distMult: rand(1.14, 1.48),
        w: rand(16, 42),
        h: rand(8, 20),
        rot: rand(0, Math.PI),
        speed: rand(0.18, 0.45) * (i % 2 === 0 ? 1 : -0.7),
      });
    }

    // 后期浪漫上升的金色萤火/烛火微光
    this.fireflies = [];
    for (let i = 0; i < 55; i++) {
      this.fireflies.push({
        nx: rand(0.05, 0.95),
        ny: rand(0.05, 1.05),
        vy: rand(0.018, 0.052),
        swayPhase: rand(0, Math.PI * 2),
        size: rand(1.8, 4.6),
        hue: Math.random() < 0.65 ? '#ffdf9e' : '#ffb8d2',
      });
    }
  }

  // 贴合刀锋的极锐利寒芒（沿刀身/横向极窄极长拉丝，像真刀出鞘反光，而非魔法十字星！）
  spawnBladeGleam(x, y, angle = 0, color = '#ffffff', accent = '#ff4b5c', scale = 1.0) {
    this.bladeGleams.push({
      x, y, angle, color, accent, scale,
      life: 0.28, maxLife: 0.28,
    });
  }

  // 地面水墨漩涡池（居合蓄势 / 重击起手，致敬 GIF 00:01）
  spawnInkPool(x, y, maxR = 115, life = 0.72) {
    this.inkPools.push({
      x, y, r: 16, maxR, rot: rand(0, Math.PI * 2), life, maxLife: life,
    });
  }

  // 空中甩出的粗黑水墨弧鞭（影步起势，致敬 GIF 00:03）
  spawnInkWhip(x, y, radius, startAngle, endAngle, life = 0.34) {
    this.inkWhips.push({
      x, y, radius, startAngle, endAngle, life, maxLife: life,
    });
  }

  // 踏步 / 拼刀震裂地面石板（持久数秒后淡去，积累战斗史诗痕迹！）
  spawnFloorCrack(x, y, cx, cy, scale = 1.0) {
    const branches = [];
    const count = 5 + Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rand(-0.35, 0.35);
      const len = rand(38, 95) * scale;
      const midA = a + rand(-0.28, 0.28);
      branches.push({
        x1: Math.cos(midA) * len * 0.48,
        y1: Math.sin(midA) * len * 0.48,
        x2: Math.cos(a) * len,
        y2: Math.sin(a) * len,
      });
    }
    this.floorCracks.push({
      ox: x - cx,
      oy: (y - cy) / 0.78,
      branches,
      life: 4.5,
      maxLife: 4.5,
    });
    if (this.floorCracks.length > 10) this.floorCracks.shift();
  }

  spawnShockRing(x, y, maxR = 160, color = 'rgba(255,255,255,0.8)', lineWidth = 6, life = 0.34) {
    this.shockRings.push({ x, y, r: 12, maxR, color, lineWidth, life, maxLife: life });
  }

  spawnSlash(opts) {
    this.slashes.push(new MultiBandSlash(opts));
  }

  // 横贯屏幕的一闪白刃线 + 粗犷赤红飞白笔触（致敬 GIF 00:05.0 & 00:06.5！）
  spawnCutLine(x, y, angle, style = 'crimson_white', life = 0.42) {
    this.cutLines.push({ x, y, angle, style, life, maxLife: life });
    this.field.applySlashWind(x, y, angle, 750, 960);
  }

  spawnFlashBloom(x, y, maxR, variant = 'crimson') {
    this.blooms.push(new FlashBloom(x, y, maxR, variant));
  }

  triggerImpact(duration = 0.065, mode = 'clash') {
    this.impactFrame = Math.max(this.impactFrame, duration);
    this.impactMode = mode;
    this.arenaPulseGlow = Math.min(1.4, this.arenaPulseGlow + (mode === 'finale' ? 1.4 : 0.85));
  }

  addArenaSpin(impulse) {
    this.arenaSpinBoost += impulse;
  }

  spawnCalligraphy(x, y, text, color = '#ffffff', scale = 1) {
    this.floatingTexts.push({
      x, y, text, color, scale,
      vy: -52,
      life: 0.65,
      maxLife: 0.65,
    });
  }

  update(dt, cx, cy, arenaR, phase, beatPulse, isSilentNow = false) {
    // 圆形古石阵在 Phase 0 静止，Phase 1 微动，Phase 2 正式转动，Phase 3 高速旋动并在静默一拍刹那定格！
    const baseSpin = phase === 0 ? 0.0 : (phase === 1 ? 0.08 : (phase === 2 ? 0.44 : 0.92));
    const spinMult = isSilentNow ? 0.04 : 1.0;
    const spin = (baseSpin + this.arenaSpinBoost) * spinMult;

    this.arenaRotOuter += spin * dt;
    this.arenaRotMid -= spin * 1.25 * dt;
    this.arenaRotInner += spin * 0.68 * dt;
    this.arenaSpinBoost *= Math.pow(0.06, dt);
    this.arenaPulseGlow *= Math.pow(0.07, dt);

    for (const sh of this.floatingShards) {
      sh.angle += (sh.speed + spin * 0.6) * dt;
      sh.rot += dt * (0.4 + phase * 0.25);
    }

    const targetMoon = phase >= 3 ? 1.0 : (phase === 2 ? 0.55 : 0.0);
    this.moonRise += (targetMoon - this.moonRise) * Math.min(1, dt * 1.4);

    for (const ff of this.fireflies) {
      ff.ny -= ff.vy * (0.6 + phase * 0.45) * dt;
      ff.swayPhase += dt * 1.8;
      if (ff.ny < -0.05) {
        ff.ny = 1.05;
        ff.nx = rand(0.05, 0.95);
      }
    }

    this.field.update(dt, cx, cy, arenaR, phase, spin);

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].update(dt);
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
    for (let i = this.inkPools.length - 1; i >= 0; i--) {
      const p = this.inkPools[i];
      p.life -= dt;
      p.rot += dt * 4.5;
      const u = 1 - p.life / p.maxLife;
      p.r = 16 + (p.maxR - 16) * (1 - Math.pow(1 - Math.min(1, u * 1.6), 3));
      if (p.life <= 0) this.inkPools.splice(i, 1);
    }
    for (let i = this.inkWhips.length - 1; i >= 0; i--) {
      this.inkWhips[i].life -= dt;
      if (this.inkWhips[i].life <= 0) this.inkWhips.splice(i, 1);
    }
    for (let i = this.bladeGleams.length - 1; i >= 0; i--) {
      this.bladeGleams[i].life -= dt;
      if (this.bladeGleams[i].life <= 0) this.bladeGleams.splice(i, 1);
    }
    for (let i = this.floorCracks.length - 1; i >= 0; i--) {
      this.floorCracks[i].life -= dt;
      if (this.floorCracks[i].life <= 0) this.floorCracks.splice(i, 1);
    }
    for (let i = this.shockRings.length - 1; i >= 0; i--) {
      const r = this.shockRings[i];
      r.life -= dt;
      const u = 1 - r.life / r.maxLife;
      r.r = 12 + (r.maxR - 12) * (1 - Math.pow(1 - u, 3));
      if (r.life <= 0) this.shockRings.splice(i, 1);
    }
    for (let i = this.blooms.length - 1; i >= 0; i--) {
      this.blooms[i].update(dt, this.field);
      if (this.blooms[i].dead) this.blooms.splice(i, 1);
    }
    for (let i = this.cutLines.length - 1; i >= 0; i--) {
      this.cutLines[i].life -= dt;
      if (this.cutLines[i].life <= 0) this.cutLines.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.floatingTexts[i];
      f.life -= dt;
      f.y += f.vy * dt;
      f.vy *= Math.pow(0.18, dt);
      if (f.life <= 0) this.floatingTexts.splice(i, 1);
    }
    this.impactFrame = Math.max(0, this.impactFrame - dt);
  }

  // 1. 渐进浪漫东方夜色与升起的绯金巨月 + 萤火天灯（后期华丽浪漫感拉满，且完全位于剑客后方不挡视线！）
  drawBackdrop(ctx, width, height, cx, cy, phase, beatPulse) {
    const maxR = Math.max(width, height) * 0.85;
    const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, maxR);
    if (phase === 0) {
      bg.addColorStop(0, '#36343c');
      bg.addColorStop(0.56, '#1c1b22');
      bg.addColorStop(1, '#0b0b10');
    } else if (phase === 1) {
      bg.addColorStop(0, '#3a343d');
      bg.addColorStop(0.56, '#1a1821');
      bg.addColorStop(1, '#0a090f');
    } else if (phase === 2) {
      bg.addColorStop(0, '#442a3f');
      bg.addColorStop(0.56, '#1b1424');
      bg.addColorStop(1, '#08070e');
    } else {
      bg.addColorStop(0, `rgba(${96 + Math.round(beatPulse * 28)}, 32, 54, 1)`);
      bg.addColorStop(0.48, '#261224');
      bg.addColorStop(0.82, '#110a16');
      bg.addColorStop(1, '#060509');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Phase 2 & 3：一轮巨大的月白/绯樱满月自石阵上空缓缓升起，洒下浪漫光晕与薄雾！
    if (this.moonRise > 0.02) {
      const m = this.moonRise;
      const moonR = Math.min(width, height) * (0.24 + m * 0.12 + beatPulse * 0.015);
      const moonY = cy - height * (0.14 - m * 0.08);
      ctx.save();
      ctx.globalAlpha = m * (phase >= 3 ? 0.62 : 0.34);

      // 满月外晕（绯樱粉金浪漫光轮）
      const halo = ctx.createRadialGradient(cx, moonY, moonR * 0.4, cx, moonY, moonR * 2.2);
      if (phase >= 3) {
        halo.addColorStop(0, 'rgba(255, 224, 210, 0.65)');
        halo.addColorStop(0.38, 'rgba(255, 118, 152, 0.28)');
        halo.addColorStop(0.72, 'rgba(145, 72, 168, 0.1)');
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else {
        halo.addColorStop(0, 'rgba(255, 236, 214, 0.42)');
        halo.addColorStop(0.45, 'rgba(210, 145, 185, 0.15)');
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, moonY, moonR * 2.2, 0, Math.PI * 2);
      ctx.fill();

      // 月盘主体
      const disc = ctx.createRadialGradient(cx - moonR * 0.18, moonY - moonR * 0.18, moonR * 0.08, cx, moonY, moonR);
      disc.addColorStop(0, 'rgba(255, 250, 240, 0.92)');
      disc.addColorStop(0.65, phase >= 3 ? 'rgba(255, 198, 206, 0.68)' : 'rgba(242, 226, 216, 0.55)');
      disc.addColorStop(1, 'rgba(255, 140, 168, 0.08)');
      ctx.fillStyle = disc;
      ctx.beginPath();
      ctx.arc(cx, moonY, moonR, 0, Math.PI * 2);
      ctx.fill();

      // 月面飘过的一抹水墨流云带
      ctx.fillStyle = 'rgba(18, 12, 24, 0.34)';
      ctx.beginPath();
      ctx.ellipse(cx + Math.sin(this.arenaRotOuter * 0.5) * 45, moonY + moonR * 0.22, moonR * 1.35, moonR * 0.16, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Phase 2 & 3：漫天缓缓升腾的金色萤火与樱粉光尘
    if (phase >= 2) {
      const count = phase >= 3 ? this.fireflies.length : 22;
      ctx.save();
      for (let i = 0; i < count; i++) {
        const ff = this.fireflies[i];
        const fx = ff.nx * width + Math.sin(ff.swayPhase) * 24;
        const fy = ff.ny * height;
        const twinkle = 0.45 + 0.55 * Math.sin(ff.swayPhase * 1.9);
        ctx.globalAlpha = twinkle * (phase >= 3 ? 0.85 : 0.45);
        ctx.shadowColor = ff.hue;
        ctx.shadowBlur = 14;
        ctx.fillStyle = ff.hue;
        ctx.beginPath();
        ctx.arc(fx, fy, ff.size * (0.85 + beatPulse * 0.25), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // 2. Lethal Reflex 风格古石圆阵（同心石砖 + 真实龟裂 + 旋转浮石 + 水墨黑池）
  drawArena(ctx, cx, cy, radius, phase, beatPulse) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 0.78);

    // 圆形石板台基底
    const stone = ctx.createRadialGradient(0, 0, radius * 0.12, 0, 0, radius * 1.18);
    if (phase >= 3) {
      stone.addColorStop(0, '#3c333b');
      stone.addColorStop(0.68, '#231d25');
      stone.addColorStop(1, 'rgba(12, 10, 15, 0)');
    } else {
      stone.addColorStop(0, '#49454b');
      stone.addColorStop(0.7, '#28262d');
      stone.addColorStop(1, 'rgba(14, 13, 18, 0)');
    }
    ctx.fillStyle = stone;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.18, 0, Math.PI * 2);
    ctx.fill();

    // --- 外层石砖环（第二/三乐章旋转！）---
    ctx.save();
    ctx.rotate(this.arenaRotOuter);
    const rimGlow = this.arenaPulseGlow * 0.55 + beatPulse * 0.14;
    ctx.strokeStyle = phase >= 2
      ? `rgba(255, 224, 210, ${0.22 + rimGlow * 0.45})`
      : `rgba(215, 210, 205, ${0.15 + beatPulse * 0.08})`;
    ctx.lineWidth = phase >= 2 ? 3 : 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();

    // 粗犷古石砖辐射缝隙（旋转时极有实物机械/石台感！）
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.strokeStyle = 'rgba(8, 8, 12, 0.52)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * radius * 0.3, Math.sin(a) * radius * 0.3);
      ctx.lineTo(Math.cos(a) * radius * 1.02, Math.sin(a) * radius * 1.02);
      ctx.stroke();

      // 后期石缝泛出炽热红金/霜白剑气微光！
      if (phase >= 2 && rimGlow > 0.12) {
        ctx.strokeStyle = phase >= 3
          ? `rgba(255, 86, 104, ${rimGlow * 0.55})`
          : `rgba(180, 225, 255, ${rimGlow * 0.38})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * radius * 0.62, Math.sin(a) * radius * 0.62);
        ctx.lineTo(Math.cos(a) * radius * 1.0, Math.sin(a) * radius * 1.0);
        ctx.stroke();
      }
    }
    ctx.restore();

    // --- 中层逆转石环 ---
    ctx.save();
    ctx.rotate(this.arenaRotMid);
    ctx.strokeStyle = 'rgba(10, 10, 14, 0.55)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.66, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = phase >= 2
      ? `rgba(245, 198, 150, ${0.18 + rimGlow * 0.38})`
      : 'rgba(220, 214, 206, 0.1)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([36, 16]);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.66, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // --- 内环 ---
    ctx.save();
    ctx.rotate(this.arenaRotInner);
    ctx.strokeStyle = 'rgba(10, 10, 14, 0.45)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Phase 2 & 3：外围被剑气震碎悬空旋转的碎石残块（极帅的东方武侠超现实奇观！）
    if (phase >= 2) {
      const shardAlpha = phase >= 3 ? 0.85 : 0.48;
      for (const sh of this.floatingShards) {
        const sx = Math.cos(sh.angle) * radius * sh.distMult;
        const sy = Math.sin(sh.angle) * radius * sh.distMult;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(sh.rot);
        ctx.globalAlpha = shardAlpha;
        ctx.fillStyle = phase >= 3 ? '#221820' : '#26242c';
        ctx.strokeStyle = phase >= 3 ? `rgba(255, 88, 106, ${0.35 + rimGlow * 0.5})` : 'rgba(200, 210, 220, 0.25)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-sh.w * 0.5, -sh.h * 0.35);
        ctx.lineTo(sh.w * 0.45, -sh.h * 0.5);
        ctx.lineTo(sh.w * 0.52, sh.h * 0.35);
        ctx.lineTo(-sh.w * 0.38, sh.h * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // 地面受击龟裂石纹
    for (const cr of this.floorCracks) {
      const t = Math.min(1, cr.life / 1.4);
      ctx.save();
      ctx.translate(cr.ox, cr.oy);
      ctx.globalAlpha = t * 0.78;
      ctx.strokeStyle = '#08070b';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      for (const b of cr.branches) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 地面旋转水墨黑池（致敬 GIF 00:01.0！）
    for (const pool of this.inkPools) {
      const t = Math.max(0, pool.life / pool.maxLife);
      ctx.save();
      ctx.translate(pool.x - cx, (pool.y - cy) / 0.78);
      ctx.rotate(pool.rot);
      ctx.globalAlpha = Math.min(1, t * 1.6) * 0.88;

      const g = ctx.createRadialGradient(0, 0, pool.r * 0.15, 0, 0, pool.r);
      g.addColorStop(0, 'rgba(4, 4, 7, 0.96)');
      g.addColorStop(0.74, 'rgba(10, 10, 16, 0.86)');
      g.addColorStop(1, 'rgba(10, 10, 16, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, pool.r, 0, Math.PI * 2);
      ctx.fill();

      // 黑池内的白色旋涡水墨笔纹
      ctx.strokeStyle = 'rgba(220, 232, 240, 0.35)';
      ctx.lineWidth = 2.2;
      for (let k = 0; k < 3; k++) {
        const a0 = k * 2.1;
        ctx.beginPath();
        ctx.arc(0, 0, pool.r * (0.48 + k * 0.18), a0, a0 + 1.45);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 地面冲击气浪环
    for (const sr of this.shockRings) {
      const t = Math.max(0, sr.life / sr.maxLife);
      ctx.save();
      ctx.translate(sr.x - cx, (sr.y - cy) / 0.78);
      ctx.globalAlpha = t * 0.82;
      ctx.strokeStyle = sr.color;
      ctx.lineWidth = sr.lineWidth * t;
      ctx.beginPath();
      ctx.arc(0, 0, sr.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  // 3. 融入场景的「刀路杀气细线 + 突刺气浪锥」（支持本体与左右分身同时多向扑杀！）
  drawAttackTelegraph(ctx, hits, curBeat, actors, player, phase) {
    for (const h of hits) {
      if (h.judged) continue;
      const attacker = actors[h.actor || 'rival'] || actors.rival;
      if (!attacker || attacker.opacity <= 0.1) continue;

      // (A) 居合与所有 +1 拍快刀（普通斩 / 双影快刀 / 空拍插刀）：提前 1 拍拉起震颤的「拔刀杀气丝」，视觉 100% 统一！
      if ((h.style === 'aaab' || h.style === 'quick' || h.style === 'silent' || h.style === 'finale') && curBeat >= h.beat - 1.02 && curBeat < h.beat + 0.08) {
        const u = Math.max(0, Math.min(1, (curBeat - (h.beat - 1.02)) / 1.02));
        const alpha = u < 0.75 ? u * 0.75 : 0.75 + (u - 0.75) * 1.0;
        ctx.save();
        ctx.globalAlpha = Math.min(0.92, alpha);
        ctx.strokeStyle = h.actor === 'cloneL'
          ? '#d8a6ff'
          : (h.style === 'finale' || h.style === 'silent' ? '#ffffff' : '#ffe3b3');
        ctx.lineWidth = 1.2 + Math.pow(u, 3) * 2.6;
        ctx.setLineDash([14, 8]);
        ctx.beginPath();
        ctx.moveTo(attacker.x, attacker.y);
        ctx.lineTo(player.x, player.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // (B) 临近 B 拍（最后 0.42 拍）：该攻击者整个人贴地突进，刀尖爆发出「疾风突刺火刃锥」！
      const lead = h.style === 'clone' ? 0.38 : 0.44;
      if (curBeat >= h.beat - lead && curBeat <= h.beat + 0.12) {
        const p = Math.max(0, Math.min(1, (curBeat - (h.beat - lead)) / lead));
        const dx = player.x - attacker.x;
        const dy = player.y - attacker.y;
        const ang = Math.atan2(dy, dx);
        const coneLen = 64 + p * (72 + phase * 12);
        const coneW = 13 + p * 15;

        ctx.save();
        ctx.translate(attacker.x + Math.cos(ang) * 20, attacker.y + Math.sin(ang) * 20);
        ctx.rotate(ang);

        const midCol = h.actor === 'cloneL'
          ? 'rgba(184, 108, 255, 0.82)'
          : (h.actor === 'cloneR'
            ? 'rgba(145, 228, 255, 0.82)'
            : (h.style === 'aabb' ? 'rgba(255, 92, 65, 0.78)' : 'rgba(255, 210, 125, 0.8)'));

        const grad = ctx.createLinearGradient(0, 0, coneLen, 0);
        grad.addColorStop(0, 'rgba(255, 65, 50, 0)');
        grad.addColorStop(0.55, midCol);
        grad.addColorStop(1, 'rgba(255, 255, 255, 0.96)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, -coneW * 0.75);
        ctx.lineTo(coneLen, 0);
        ctx.lineTo(0, coneW * 0.75);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(coneLen * 0.25, -coneW * 0.24);
        ctx.lineTo(coneLen * 1.12, 0);
        ctx.lineTo(coneLen * 0.25, coneW * 0.24);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 245, 230, 0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(coneLen * 0.45, 0, 7, coneW * 1.15, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.restore();
      }
    }
  }

  // 4. 刀风大弧、黑墨鞭、刀锋寒芒与碎石火星
  drawCombatFX(ctx) {
    // 粗犷水墨弧鞭（影步起势，致敬 GIF 00:03）
    for (const w of this.inkWhips) {
      const t = Math.max(0, w.life / w.maxLife);
      ctx.save();
      ctx.globalAlpha = t * 0.9;
      ctx.strokeStyle = '#07070b';
      ctx.lineWidth = 14 * t;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.radius, w.startAngle, w.endAngle);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 78, 92, 0.55)';
      ctx.lineWidth = 3 * t;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.radius + 5, w.startAngle, w.endAngle);
      ctx.stroke();
      ctx.restore();
    }

    // 多层白墨大圆弧刀风
    for (const sl of this.slashes) {
      sl.draw(ctx);
    }

    // 贴合刀锋的冷冽横向寒芒（像刀出鞘一刹的反光！）
    for (const g of this.bladeGleams) {
      const t = Math.max(0, g.life / g.maxLife);
      const pop = Math.sin(t * Math.PI);
      const len = (95 + 55 * (1 - t)) * g.scale;
      const thin = (3.5 + 5 * pop) * g.scale;
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.angle);
      ctx.globalAlpha = Math.min(1, t * 1.5);
      ctx.shadowColor = g.accent;
      ctx.shadowBlur = 18;

      // 极窄极长的横向主刀芒（像经典剑戟动漫里刀锷处的冷光一闪）
      ctx.fillStyle = g.accent;
      ctx.beginPath();
      ctx.ellipse(0, 0, len, thin * 1.4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = g.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, len * 0.85, thin * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();

      // 极短的垂直折射尖刺（保持克制，绝不变成四方魔法星）
      ctx.beginPath();
      ctx.ellipse(0, 0, thin * 0.45, len * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 碎石与金属火星
    this.field.drawDebrisAndSparks(ctx);
  }

  // 5. 顶层瞬间爆发演出：瞬绽即碎的彼岸花、黑白红作画冲击帧、横贯一闪与书法字
  drawPostFX(ctx, width, height) {
    // 瞬绽即碎的剑意彼岸花（仅持续 0.35s 随即炸成满屏飞瓣！）
    for (const b of this.blooms) {
      b.draw(ctx);
    }

    // 剑戟片高对比冲击帧（致敬 GIF 00:05.0 & 00:07.5）
    if (this.impactFrame > 0) {
      const t = Math.min(1, this.impactFrame / 0.065);
      ctx.save();
      if (this.impactMode === 'finale') {
        ctx.fillStyle = `rgba(255, 255, 255, ${0.78 * t})`;
      } else if (this.impactMode === 'clash') {
        ctx.fillStyle = `rgba(245, 245, 250, ${0.42 * t})`;
      } else {
        ctx.fillStyle = `rgba(220, 24, 46, ${0.38 * t})`;
      }
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // 横贯屏幕的一闪白刃 + 粗犷赤红飞白笔触（GIF 00:05.0！）
    for (const cl of this.cutLines) {
      const t = Math.max(0, cl.life / cl.maxLife);
      const len = Math.hypot(width, height) * 1.25;
      ctx.save();
      ctx.translate(cl.x, cl.y);
      ctx.rotate(cl.angle);
      ctx.globalAlpha = Math.pow(t, 0.72);

      if (cl.style === 'crimson_white') {
        // 粗犷血红毛笔拖曳底带
        ctx.fillStyle = 'rgba(224, 30, 48, 0.82)';
        ctx.beginPath();
        ctx.moveTo(-len, -16 * t);
        ctx.lineTo(len, 6 * t);
        ctx.lineTo(len, 38 * t);
        ctx.lineTo(-len, 18 * t);
        ctx.closePath();
        ctx.fill();
      }

      // 极锐利雪白核心一闪线
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 24;
      ctx.fillStyle = '#ffffff';
      const w = (cl.style === 'finale' ? 38 : 16) * t;
      ctx.beginPath();
      ctx.moveTo(-len, 0);
      ctx.lineTo(0, -w);
      ctx.lineTo(len, 0);
      ctx.lineTo(0, w);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 书法判定字
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of this.floatingTexts) {
      const t = Math.max(0, f.life / f.maxLife);
      const pop = t > 0.84 ? 1 + (t - 0.84) * 2.4 : 1;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.scale(f.scale * pop, f.scale * pop);
      ctx.globalAlpha = Math.min(1, t * 1.6);
      ctx.font = '700 32px "Songti SC", "Noto Serif SC", serif';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.94)';
      ctx.shadowBlur = 16;
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }
}
