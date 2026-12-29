// 风格化武士/斗笠剑客（支持真实踏步沉身、左右影步闪身、贴地突刺冲杀、纯白冲击剪影与黑烟残影）

class ClothRibbon {
  constructor(segments = 10, segLen = 9.5, color = '#58c9ff', width = 7) {
    this.segments = segments;
    this.segLen = segLen;
    this.color = color;
    this.width = width;
    this.pts = [];
    for (let i = 0; i < segments; i++) {
      this.pts.push({ x: 0, y: 0 });
    }
    this.initialized = false;
  }

  reset(x, y) {
    for (let i = 0; i < this.segments; i++) {
      this.pts[i].x = x - i * this.segLen;
      this.pts[i].y = y;
    }
    this.initialized = true;
  }

  update(anchorX, anchorY, dt, windX = -110, windY = 18, time = 0, phase = 0) {
    if (!this.initialized) this.reset(anchorX, anchorY);
    this.pts[0].x = anchorX;
    this.pts[0].y = anchorY;

    for (let i = 1; i < this.segments; i++) {
      const prev = this.pts[i - 1];
      const cur = this.pts[i];
      const wave = Math.sin(time * 9.5 - i * 0.7 + phase) * 58;
      cur.x += (windX + wave * 0.35) * dt;
      cur.y += (windY + wave) * dt;

      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const d = Math.hypot(dx, dy) || 0.001;
      cur.x = prev.x + (dx / d) * this.segLen;
      cur.y = prev.y + (dy / d) * this.segLen;
    }
  }

  draw(ctx, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < this.segments - 1; i++) {
      const t = 1 - i / (this.segments - 1);
      ctx.strokeStyle = this.color;
      ctx.lineWidth = Math.max(1.2, this.width * t);
      ctx.beginPath();
      ctx.moveTo(this.pts[i].x, this.pts[i].y);
      ctx.lineTo(this.pts[i + 1].x, this.pts[i + 1].y);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export class Duelist {
  constructor(role = 'player') {
    this.role = role; // 'player' | 'rival' | 'cloneL' | 'cloneR'
    this.x = 0;
    this.y = 0;
    this.targetX = 0;
    this.targetY = 0;
    this.facing = role === 'player' ? 0 : Math.PI;
    this.swordAngle = role === 'player' ? -0.6 : Math.PI + 0.6;
    this.targetSwordAngle = this.swordAngle;
    this.scale = 1;
    this.opacity = role.startsWith('clone') ? 0 : 1;
    this.targetOpacity = role.startsWith('clone') ? 0 : 1;
    this.crouchFactor = 1;
    this.pose = 'idle'; // 'idle' | 'stepBack' | 'iaiSheath' | 'lunge' | 'sidestepL' | 'sidestepR' | 'slash' | 'parry' | 'stagger'
    this.poseTimer = 0;
    this.flashWhite = 0;
    this.afterimages = [];
    this.afterimageCooldown = 0;

    // 呼应 Lethal Reflex：青月浪人 vs 赤鬼本体 vs 墨紫左分身 vs 霜青右分身
    const palettes = {
      player: ['#56c2ff', '#9ee6ff'],
      rival: ['#ff5638', '#ff8942'],
      cloneL: ['#b86bff', '#e0b8ff'],
      cloneR: ['#e8f4ff', '#ff7092'],
    };
    const [ribbonColor, ribbonColor2] = palettes[role] || palettes.rival;
    this.ribbonA = new ClothRibbon(10, 9.5, ribbonColor, role.startsWith('clone') ? 6 : 7.2);
    this.ribbonB = new ClothRibbon(8, 8.5, ribbonColor2, role.startsWith('clone') ? 4.4 : 5.2);
  }

  snapTo(x, y) {
    this.x = x;
    this.y = y;
    this.targetX = x;
    this.targetY = y;
    this.ribbonA.reset(x, y);
    this.ribbonB.reset(x, y);
  }

  // 返回刀锷 / 刀锋位置，方便把「拔刀寒芒」精准贴在真实武器上！
  getBladeTip(ratio = 0.65) {
    const len = (this.role === 'player' ? 68 : 76) * ratio;
    return {
      x: this.x + Math.cos(this.swordAngle) * (20 + len),
      y: this.y + Math.sin(this.swordAngle) * (20 + len),
    };
  }

  getHiltPos() {
    return {
      x: this.x + Math.cos(this.swordAngle) * 20,
      y: this.y + Math.sin(this.swordAngle) * 20,
    };
  }

  setPose(pose, duration = 0.25, slashDir = 1) {
    this.pose = pose;
    this.poseTimer = duration;
    if (pose === 'slash' || pose === 'parry') {
      this.targetSwordAngle = this.facing + slashDir * 1.55;
    } else if (pose === 'sidestepL') {
      this.targetSwordAngle = this.facing - 1.65;
    } else if (pose === 'sidestepR') {
      this.targetSwordAngle = this.facing + 1.65;
    } else if (pose === 'iaiSheath' || pose === 'stepBack') {
      // 经典居合收刀：刀身斜收腰际，等待出鞘一闪！
      this.targetSwordAngle = this.facing + Math.PI * 0.84;
    } else if (pose === 'lunge') {
      // 突刺/平刃疾冲：刀尖直指对手咽喉！
      this.targetSwordAngle = this.facing;
    }
  }

  // 留下黑烟/霜白武士残影（致敬 GIF 00:00.0 的厚重重叠黑影！）
  leaveAfterimage(tint) {
    this.afterimages.push({
      x: this.x,
      y: this.y,
      facing: this.facing,
      swordAngle: this.swordAngle,
      tint: tint || (this.role === 'player' ? 'rgba(95, 200, 255, 0.42)' : 'rgba(14, 12, 18, 0.72)'),
      rim: this.role === 'player' ? 'rgba(140, 225, 255, 0.45)' : 'rgba(255, 76, 56, 0.45)',
      life: 0.42,
      maxLife: 0.42,
    });
  }

  update(dt, time, windStrength = 1, lookTarget = null, moveSpeed = 14) {
    const prevX = this.x;
    const prevY = this.y;

    const lerp = Math.min(1, dt * moveSpeed);
    this.x += (this.targetX - this.x) * lerp;
    this.y += (this.targetY - this.y) * lerp;

    if (lookTarget) {
      this.facing = Math.atan2(lookTarget.y - this.y, lookTarget.x - this.x);
    }

    if (this.poseTimer > 0) {
      this.poseTimer -= dt;
      if (this.poseTimer <= 0 && this.pose !== 'iaiSheath') {
        this.pose = 'idle';
      }
    }

    if (this.pose === 'idle') {
      this.targetSwordAngle = this.facing + (this.role === 'player' ? -0.68 : 0.68) + Math.sin(time * 3.4) * 0.08;
    } else if (this.pose === 'lunge') {
      this.targetSwordAngle = this.facing;
    }

    const targetCrouch = (this.pose === 'iaiSheath' || this.pose === 'stepBack') ? 0.88 : (this.pose === 'lunge' ? 1.08 : 1.0);
    this.crouchFactor += (targetCrouch - this.crouchFactor) * Math.min(1, dt * 16);

    let diff = this.targetSwordAngle - this.swordAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.swordAngle += diff * Math.min(1, dt * 24);

    // 高速身法移动时自动拉出连贯黑墨残影！
    const speed = Math.hypot(this.x - prevX, this.y - prevY) / Math.max(0.001, dt);
    this.afterimageCooldown -= dt;
    if (speed > 210 && this.afterimageCooldown <= 0) {
      this.leaveAfterimage();
      this.afterimageCooldown = 0.026;
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }

    this.flashWhite = Math.max(0, this.flashWhite - dt * 5.5);
    this.opacity += (this.targetOpacity - this.opacity) * Math.min(1, dt * 8);

    const windX = (-115 - windStrength * 130) - (this.x - prevX) * 7;
    const windY = (18 + windStrength * 22) - (this.y - prevY) * 7;
    const backX = this.x - Math.cos(this.facing) * 14;
    const backY = this.y - Math.sin(this.facing) * 14;
    this.ribbonA.update(backX, backY - 6, dt, windX, windY, time, this.role === 'player' ? 0 : 2.1);
    this.ribbonB.update(backX, backY + 4, dt, windX * 0.9, windY + 12, time, this.role === 'player' ? 1.4 : 3.7);
  }

  draw(ctx, beatPulse = 0) {
    if (this.opacity <= 0.02) return;
    ctx.save();
    ctx.globalAlpha = this.opacity;

    const isClone = this.role === 'cloneL' || this.role === 'cloneR';

    // 1. 黑烟/墨影残影链
    for (const ai of this.afterimages) {
      const t = Math.max(0, ai.life / ai.maxLife);
      this._drawSilhouette(ctx, ai.x, ai.y, ai.facing, ai.swordAngle, ai.tint, ai.rim, t * 0.78 * this.opacity);
    }

    // 2. 俯斜地面投影
    ctx.save();
    ctx.translate(this.x + 12, this.y + 24);
    ctx.scale(1.18, 0.52);
    ctx.fillStyle = isClone ? 'rgba(20, 8, 34, 0.45)' : 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 分身幽影墨雾光环
    if (isClone) {
      ctx.save();
      const aura = ctx.createRadialGradient(this.x, this.y, 10, this.x, this.y, 46);
      aura.addColorStop(0, this.role === 'cloneL' ? 'rgba(145, 70, 255, 0.32)' : 'rgba(220, 240, 255, 0.28)');
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(this.x, this.y, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. 飘带
    this.ribbonA.draw(ctx, 0.94 * this.opacity);
    this.ribbonB.draw(ctx, 0.88 * this.opacity);

    // 4. 武士本体
    ctx.save();
    ctx.translate(this.x, this.y);
    const breath = 1 + beatPulse * 0.035;
    const s = this.scale * breath * this.crouchFactor * (isClone ? 0.94 : 1);
    ctx.scale(s, s);

    const isPlayer = this.role === 'player';
    const whiteHit = this.flashWhite > 0.28;

    // 羽织/披风与护肩
    ctx.save();
    ctx.rotate(this.facing);
    ctx.fillStyle = whiteHit ? '#ffffff' : (isPlayer ? '#1b2334' : (this.role === 'cloneL' ? '#1c1228' : (this.role === 'cloneR' ? '#1e222e' : '#251318')));
    ctx.beginPath();
    ctx.ellipse(-6, 0, 23, 27, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 太刀（居合收刀时显出黑鞘，出刀时寒光雪亮）
    ctx.save();
    ctx.rotate(this.swordAngle);
    const bladeLen = isPlayer ? 70 : 76;

    if (this.pose === 'iaiSheath' || this.pose === 'stepBack') {
      ctx.strokeStyle = '#0e0e14';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(16 + bladeLen * 0.9, -2);
      ctx.stroke();

      ctx.strokeStyle = isPlayer ? '#8be3ff' : (this.role === 'cloneL' ? '#d49eff' : '#ffd59e');
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(20, -6);
      ctx.lineTo(20, 6);
      ctx.stroke();
    } else {
      ctx.shadowColor = isPlayer ? '#80e4ff' : (this.role === 'cloneL' ? '#c084ff' : (this.role === 'cloneR' ? '#e8f6ff' : '#ff4b4b'));
      ctx.shadowBlur = this.pose === 'lunge' || this.pose === 'parry' || this.pose === 'slash' ? 22 : 8;

      ctx.strokeStyle = '#181820';
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(24, 0);
      ctx.stroke();

      ctx.strokeStyle = whiteHit ? '#ffffff' : (isPlayer ? '#eef9ff' : (this.role === 'cloneL' ? '#f3e5ff' : '#ffe8e8'));
      ctx.lineWidth = 3.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.quadraticCurveTo(22 + bladeLen * 0.55, -5.5, 22 + bladeLen, -2);
      ctx.stroke();
    }
    ctx.restore();

    // 标志性大斗笠
    const hatR = 28;
    const hatGrad = ctx.createRadialGradient(-5, -6, 2, 0, 0, hatR);
    if (whiteHit) {
      hatGrad.addColorStop(0, '#ffffff');
      hatGrad.addColorStop(1, '#e8eef5');
    } else if (isPlayer) {
      hatGrad.addColorStop(0, '#626b7e');
      hatGrad.addColorStop(0.55, '#2d3446');
      hatGrad.addColorStop(1, '#141822');
    } else if (this.role === 'cloneL') {
      hatGrad.addColorStop(0, '#4f2c68');
      hatGrad.addColorStop(0.55, '#211230');
      hatGrad.addColorStop(1, '#0d0714');
    } else if (this.role === 'cloneR') {
      hatGrad.addColorStop(0, '#5a6375');
      hatGrad.addColorStop(0.55, '#242936');
      hatGrad.addColorStop(1, '#0e1018');
    } else {
      hatGrad.addColorStop(0, '#662b26');
      hatGrad.addColorStop(0.55, '#2e1416');
      hatGrad.addColorStop(1, '#12080a');
    }
    ctx.fillStyle = hatGrad;
    ctx.beginPath();
    ctx.arc(0, 0, hatR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = whiteHit ? 'rgba(180,190,205,0.4)' : 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * hatR, Math.sin(a) * hatR);
      ctx.stroke();
    }

    const rimColor = isPlayer
      ? 'rgba(130, 220, 255, 0.58)'
      : (this.role === 'cloneL'
        ? 'rgba(205, 145, 255, 0.72)'
        : (this.role === 'cloneR' ? 'rgba(235, 245, 255, 0.72)' : 'rgba(255, 102, 76, 0.68)'));
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, hatR - 1, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.rotate(this.facing);
    ctx.strokeStyle = isPlayer ? '#7be0ff' : (this.role === 'cloneL' ? '#d096ff' : (this.role === 'cloneR' ? '#f2f7ff' : '#ff5b42'));
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(6, 0, 9.5, -Math.PI * 0.55, Math.PI * 0.55);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = isPlayer ? '#dff7ff' : (this.role === 'cloneL' ? '#eccaff' : '#ff9878');
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();
  }

  _drawSilhouette(ctx, x, y, facing, swordAngle, tint, rim, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.arc(0, 0, 27, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.rotate(swordAngle);
    ctx.strokeStyle = tint;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(88, -2);
    ctx.stroke();
    ctx.restore();
  }
}
