import Phaser from 'phaser';
import { CONFIG, createFighter, applyHit, resetCombo, resolveRound, formatClock } from './combat.js';

const W = 1280;
const H = 720;
const GROUND = 630;
const P1 = { left: 'A', right: 'D', jump: 'W', punch: 'F', kick: 'G' };
const P2 = { left: 'LEFT', right: 'RIGHT', jump: 'UP', punch: 'K', kick: 'L' };

function drawAvatar(scene, key, color) {
  const g = scene.add.graphics();
  g.fillStyle(color, 0.18); g.fillCircle(48, 48, 46);
  g.fillStyle(color, 0.9);  g.fillCircle(48, 48, 34);
  g.lineStyle(4, 0xffffff, 0.85); g.strokeCircle(48, 48, 39);
  g.fillStyle(0xfff8e7, 1); g.fillCircle(37, 43, 5); g.fillCircle(59, 43, 5);
  g.fillStyle(0x120826, 1); g.fillCircle(38, 44, 2); g.fillCircle(58, 44, 2);
  g.lineStyle(3, 0x120826, 0.8); g.lineBetween(41, 62, 55, 62);
  g.generateTexture(key, 96, 96);
  g.destroy();
}

function playBlip(freq, duration = 0.09, type = 'triangle') {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = playBlip.ctx || (playBlip.ctx = new Ctx());
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(60, freq / 2), ctx.currentTime + duration);
    gain.gain.setValueAtTime(0.09, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + duration);
  } catch { /* áudio é enfeite, nunca quebra o jogo */ }
}

class Arena extends Phaser.Scene {
  constructor() { super('Arena'); }

  create() {
    this.startedAt = this.time.now;
    this.over = false;

    // Heptágono cósmico (nota 02-conceito): uma arena, sete lados.
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x12042a, 0x12042a, 0x05020c, 0x05020c, 1);
    bg.fillRect(0, 0, W, H);
    const pts = [];
    for (let i = 0; i < 7; i++) {
      const ang = -Math.PI / 2 + (i * 2 * Math.PI) / 7;
      pts.push(new Phaser.Geom.Point(640 + Math.cos(ang) * 350, 340 + Math.sin(ang) * 320));
    }
    bg.lineStyle(5, 0xffd166, 0.85); bg.strokePoints(pts, true);
    bg.lineStyle(2, 0x9b5cff, 0.5); bg.strokePoints(pts.map(p => new Phaser.Geom.Point(640 + (p.x - 640) * 0.82, 340 + (p.y - 340) * 0.82)), true);
    bg.fillStyle(0xb06bff, 0.07); bg.fillPoints(pts, true);
    bg.lineStyle(4, 0xffd166, 0.5); bg.lineBetween(150, GROUND + 18, 1130, GROUND + 18);

    drawAvatar(this, 'moises', 0xffe08a);
    drawAvatar(this, 'krishna', 0x53e0ff);
    drawAvatar(this, 'spark', 0xffffff);

    const ground = this.add.zone(W / 2, GROUND + 30, W - 120, 60);
    this.physics.add.existing(ground, true);

    const mk = (key, label, color, x, controls) => {
      const sprite = this.physics.add.sprite(x, GROUND - 60, key);
      sprite.setCircle(34, 14, 14).setCollideWorldBounds(true).setBounce(0);
      this.physics.add.collider(sprite, ground);
      return { ...createFighter(key, label, color), sprite, controls, facing: x < W / 2 ? 1 : -1, nextAttack: 0, lastHitAt: 0 };
    };
    this.p1 = mk('moises', 'MOISÉS', '#ffe08a', 420, P1);
    this.p2 = mk('krishna', 'KRISHNA', '#53e0ff', 860, P2);

    this.keys = this.input.keyboard.addKeys('A,D,W,F,G,LEFT,RIGHT,UP,K,L,R');
    this.hud = this.add.graphics();
    this.title = this.add.text(W / 2, 26, 'AVATARES   ⚡   PORRADA', { fontFamily: 'Georgia, serif', fontSize: '30px', color: '#ffd166', fontStyle: 'bold' }).setOrigin(0.5);
    this.clock = this.add.text(W / 2, 76, '07:00', { fontFamily: 'monospace', fontSize: '34px', color: '#ffffff' }).setOrigin(0.5);
    this.hint = this.add.text(W / 2, H - 28, 'P1  A/D mover · W pular · F soco · G chute     |     P2  ←/→ mover · ↑ pular · K soco · L chute     |     R recomeçar', { fontSize: '15px', color: '#b9a8d6' }).setOrigin(0.5);
    this.banner = this.add.text(W / 2, H / 2, '', { fontFamily: 'Georgia, serif', fontSize: '54px', color: '#ffe08a', fontStyle: 'bold', align: 'center' }).setOrigin(0.5).setDepth(10).setVisible(false);
    this.combo1 = this.add.text(40, 120, '', { fontSize: '26px', color: '#ffe08a', fontStyle: 'bold' });
    this.combo2 = this.add.text(W - 240, 120, '', { fontSize: '26px', color: '#53e0ff', fontStyle: 'bold' });
    this.name1 = this.add.text(40, 70, this.p1.name, { fontSize: '20px', color: '#ffe08a', fontStyle: 'bold' });
    this.name2 = this.add.text(W - 40, 70, this.p2.name, { fontSize: '20px', color: '#53e0ff', fontStyle: 'bold' }).setOrigin(1, 0);
    this.hpText1 = this.add.text(40, 122, '', { fontSize: '13px', color: '#ffffff' });
    this.hpText2 = this.add.text(W - 40, 122, '', { fontSize: '13px', color: '#ffffff' }).setOrigin(1, 0);

    this.events.on('shutdown', () => { if (playBlip.ctx) playBlip.ctx.close(); });
  }

  hit(attacker, defender, damage, label) {
    if (this.over || this.time.now < attacker.nextAttack) return;
    attacker.nextAttack = this.time.now + 330;

    const dx = defender.sprite.x - attacker.sprite.x;
    const dy = Math.abs(defender.sprite.y - attacker.sprite.y);
    const inFront = Math.sign(dx) === attacker.facing;
    if (!inFront || Math.abs(dx) > 130 || dy > 110) { playBlip(180, 0.05, 'sine'); return; }

    const r = applyHit(attacker, defender, damage);
    Object.assign(attacker, r.attacker);
    Object.assign(defender, r.defender);
    attacker.lastHitAt = (this.time.now - this.startedAt) / 1000;

    defender.sprite.setTint(0xff5c7a);
    this.time.delayedCall(110, () => defender.sprite.clearTint());
    defender.sprite.setVelocityX(attacker.facing * 230);
    this.cameras.main.shake(90, 0.004);
    this.spark(defender.sprite.x, defender.sprite.y - 10, r.multiplier);
    playBlip(label === 'chute' ? 240 : 420, 0.12, 'square');
    if (label === 'chute') playBlip(900, 0.05, 'triangle');

    const verdict = resolveRound(this.p1, this.p2, (this.time.now - this.startedAt) / 1000);
    if (verdict.winner || verdict.reason === 'empate') this.finish(verdict);
  }

  spark(x, y, multiplier) {
    const n = 6 + Math.round(multiplier * 3);
    for (let i = 0; i < n; i++) {
      const s = this.add.image(x, y, 'spark').setScale(0.16).setTint(i % 2 ? 0xffd166 : 0xffffff).setDepth(9);
      this.tweens.add({
        targets: s,
        x: x + Phaser.Math.Between(-100, 100),
        y: y + Phaser.Math.Between(-110, 40),
        alpha: 0, scale: 0, angle: Phaser.Math.Between(-180, 180),
        duration: Phaser.Math.Between(260, 520),
        onComplete: () => s.destroy(),
      });
    }
  }

  finish(verdict) {
    if (this.over) return;
    this.over = true;
    const name = verdict.winner === this.p1.id ? this.p1.name : verdict.winner === this.p2.id ? this.p2.name : 'NINGUÉM';
    this.banner.setText(`${verdict.winner ? name + ' VENCE!' : 'EMPATE!'}\n${verdict.reason.toUpperCase()}\n\nR PRA RECOMEÇAR`).setVisible(true);
    playBlip(660, 0.35, 'sawtooth');
  }

  move(p, keys, speed) {
    if (this.over) return;
    const left = keys[p.controls.left].isDown;
    const right = keys[p.controls.right].isDown;
    if (left) { p.sprite.setVelocityX(-speed); p.facing = -1; }
    else if (right) { p.sprite.setVelocityX(speed); p.facing = 1; }
    else p.sprite.setVelocityX(0);
    p.sprite.setFlipX(p.facing === -1);
    if (Phaser.Input.Keyboard.JustDown(keys[p.controls.jump]) && p.sprite.body.blocked.down) {
      p.sprite.setVelocityY(-620);
      playBlip(520, 0.08, 'sine');
    }
  }

  update() {
    if (Phaser.Input.Keyboard.JustDown(this.keys.R)) { this.scene.restart(); return; }

    const elapsed = (this.time.now - this.startedAt) / 1000;
    this.clock.setText(formatClock(elapsed));

    if (!this.over) {
      this.move(this.p1, this.keys, 280);
      this.move(this.p2, this.keys, 280);
      if (Phaser.Input.Keyboard.JustDown(this.keys.F)) this.hit(this.p1, this.p2, CONFIG.punchDamage, 'soco');
      if (Phaser.Input.Keyboard.JustDown(this.keys.G)) this.hit(this.p1, this.p2, CONFIG.kickDamage, 'chute');
      if (Phaser.Input.Keyboard.JustDown(this.keys.K)) this.hit(this.p2, this.p1, CONFIG.punchDamage, 'soco');
      if (Phaser.Input.Keyboard.JustDown(this.keys.L)) this.hit(this.p2, this.p1, CONFIG.kickDamage, 'chute');

      if (elapsed - this.p1.lastHitAt > 1.2 && this.p1.combo) Object.assign(this.p1, resetCombo(this.p1));
      if (elapsed - this.p2.lastHitAt > 1.2 && this.p2.combo) Object.assign(this.p2, resetCombo(this.p2));

      const verdict = resolveRound(this.p1, this.p2, elapsed);
      if (verdict.winner || verdict.reason === 'empate') this.finish(verdict);
    }

    this.hud.clear();
    this.drawBar(40, 100, 420, this.p1, '#ffe08a', true);
    this.drawBar(W - 460, 100, 420, this.p2, '#53e0ff', false);
    this.combo1.setText(this.p1.combo > 1 ? `${this.p1.combo}x COMBO!` : '');
    this.combo2.setText(this.p2.combo > 1 ? `${this.p2.combo}x COMBO!` : '');
    this.hpText1.setText(`${Math.ceil(this.p1.health)} / ${CONFIG.maxHealth}  ·  ${this.p1.hits} acertos`);
    this.hpText2.setText(`${Math.ceil(this.p2.health)} / ${CONFIG.maxHealth}  ·  ${this.p2.hits} acertos`);
  }

  drawBar(x, y, width, fighter, color, leftSide) {
    const ratio = Math.max(0, fighter.health / CONFIG.maxHealth);
    this.hud.fillStyle(0x000000, 0.65); this.hud.fillRect(x - 3, y - 3, width + 6, 26);
    this.hud.fillStyle(0x40204a, 1); this.hud.fillRect(x, y, width, 20);
    const fill = leftSide ? width * ratio : width * ratio;
    this.hud.fillStyle(Number(color.replace('#', '0x')), 1);
    this.hud.fillRect(leftSide ? x : x + width - fill, y, fill, 20);
    this.hud.lineStyle(2, 0xffffff, 0.7); this.hud.strokeRect(x, y, width, 20);
  }
}

window.__game = new Phaser.Game({
  type: Phaser.AUTO,
  width: W, height: H,
  parent: document.body,
  backgroundColor: '#07030f',
  physics: { default: 'arcade', arcade: { gravity: { y: 1500 }, debug: false } },
  scene: [Arena],
});
