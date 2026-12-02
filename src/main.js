import Phaser from 'phaser';
import { CONFIG, createFighter, applyHit, resetCombo, resolveRound, formatClock } from './combat.js';
import { ROSTER, pickOpponent } from './roster.js';
import { loadProfile, recordMatch } from './storage.js';
import { chooseAIAction } from './ai.js';

const W = 1280;
const H = 720;
const GROUND = 630;
const MAX_STAGE = 3;
const P1 = { left: 'A', right: 'D', jump: 'W', punch: 'F', kick: 'G', special: 'H' };
const P2 = { left: 'LEFT', right: 'RIGHT', jump: 'UP', punch: 'K', kick: 'L', special: 'SEMICOLON' };

function toHex(color) { return Number(color.replace('#', '0x')); }

function drawAvatar(scene, key, color) {
  if (scene.textures.exists(key)) return;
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

// Padrão SF3: escolha de lutador antes da luta, cada um com seus poderes.
class Select extends Phaser.Scene {
  constructor() { super('Select'); }

  create() {
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x12042a, 0x12042a, 0x05020c, 0x05020c, 1);
    bg.fillRect(0, 0, W, H);
    this.add.text(W / 2, 46, 'ESCOLHA SEU AVATAR', { fontFamily: 'Georgia, serif', fontSize: '40px', color: '#ffd166', fontStyle: 'bold' }).setOrigin(0.5);
    this.add.text(W / 2, 96, 'P1 A/D · F confirmar   ·   P alterna 2 jogadores   ·   P2 ←/→ · K', { fontSize: '17px', color: '#b9a8d6' }).setOrigin(0.5);

    const profile = loadProfile();
    this.add.text(W / 2, H - 42, `VITÓRIAS ${profile.wins}   ·   DERROTAS ${profile.losses}   ·   MELHOR FASE ${profile.bestStage}`, { fontSize: '16px', color: '#8d7ba8' }).setOrigin(0.5);

    this.cursor = [0, 1];
    this.confirmed = [false, false];
    this.twoPlayer = false;
    this.cards = [];

    ROSTER.forEach((def, i) => {
      drawAvatar(this, def.id, toHex(def.color));
      const x = W / 2 + (i - 1) * 330;
      const y = 380;
      const box = this.add.graphics();
      box.fillStyle(0x1b0d33, 0.9); box.fillRect(x - 140, y - 170, 280, 340);
      box.lineStyle(2, 0x6a4a9c, 1); box.strokeRect(x - 140, y - 170, 280, 340);
      this.add.image(x, y - 40, def.id).setScale(1.7);
      this.add.text(x, y + 62, def.name, { fontFamily: 'Georgia, serif', fontSize: '24px', color: def.color, fontStyle: 'bold' }).setOrigin(0.5);
      this.add.text(x, y + 98, def.tag, { fontSize: '14px', color: '#9d8bb8' }).setOrigin(0.5);
      this.add.text(x, y + 128, def.special ? `ESPECIAL: ${def.special.name}` : 'ESPECIAL: em pesquisa', { fontSize: '13px', color: '#cab8e6' }).setOrigin(0.5);
      this.cards.push({ x, y, box });
    });

    this.marks = this.add.graphics();
    this.msg = this.add.text(W / 2, H - 90, 'MODO ARCADE · escolha com A/D e aperte F', { fontSize: '18px', color: '#ffd166' }).setOrigin(0.5);
    this.keys = this.input.keyboard.addKeys('A,D,F,LEFT,RIGHT,K,P');
    this.lastMoveAt = [0, 0];
  }

  update() {
    const now = this.time.now;
    if (Phaser.Input.Keyboard.JustDown(this.keys.P)) {
      this.twoPlayer = !this.twoPlayer;
      this.confirmed = [false, false];
      this.msg.setText(this.twoPlayer ? 'VERSUS LOCAL · os dois jogadores precisam confirmar' : 'MODO ARCADE · você contra os avatares');
      playBlip(this.twoPlayer ? 760 : 520, 0.1, 'sine');
    }
    const players = [
      { i: 0, left: this.keys.A, right: this.keys.D, confirm: this.keys.F },
      { i: 1, left: this.keys.LEFT, right: this.keys.RIGHT, confirm: this.keys.K },
    ];
    for (const p of players) {
      if (p.i === 1 && !this.twoPlayer) continue;
      if (this.confirmed[p.i]) continue;
      let dir = 0;
      if (Phaser.Input.Keyboard.JustDown(p.left)) dir = -1;
      if (Phaser.Input.Keyboard.JustDown(p.right)) dir = 1;
      if (dir && now - this.lastMoveAt[p.i] > 90) {
        this.cursor[p.i] = (this.cursor[p.i] + dir + ROSTER.length) % ROSTER.length;
        this.lastMoveAt[p.i] = now;
        playBlip(480, 0.05, 'sine');
      }
      if (Phaser.Input.Keyboard.JustDown(p.confirm)) {
        this.confirmed[p.i] = true;
        playBlip(700, 0.12, 'triangle');
      }
    }

    this.marks.clear();
    this.cards.forEach((c, i) => {
      const color = this.confirmed[0] && this.cursor[0] === i ? 0xffd166 : null;
      const color2 = this.confirmed[1] && this.cursor[1] === i ? 0x53e0ff : null;
      if (color) { this.marks.lineStyle(6, color, 1); this.marks.strokeRect(c.x - 145, c.y - 175, 290, 350); }
      if (this.twoPlayer && color2) { this.marks.lineStyle(6, color2, 1); this.marks.strokeRect(c.x - 152, c.y - 182, 304, 364); }
      if (!this.confirmed[0] && this.cursor[0] === i) { this.marks.lineStyle(5, 0xffe08a, 0.9); this.marks.strokeRect(c.x - 145, c.y - 175, 290, 350); }
      if (this.twoPlayer && !this.confirmed[1] && this.cursor[1] === i) { this.marks.lineStyle(5, 0x53e0ff, 0.9); this.marks.strokeRect(c.x - 152, c.y - 182, 304, 364); }
    });

    if (this.confirmed[0] && (!this.twoPlayer || this.confirmed[1])) {
      this.scene.start('Arena', {
        p1: ROSTER[this.cursor[0]],
        p2: this.twoPlayer ? ROSTER[this.cursor[1]] : pickOpponent(ROSTER[this.cursor[0]], 1),
        stage: 1,
        cpu: !this.twoPlayer,
      });
    }
  }
}

class Arena extends Phaser.Scene {
  constructor() { super('Arena'); }

  create(data) {
    this.def1 = data?.p1 || ROSTER[0];
    this.def2 = data?.p2 || pickOpponent(this.def1, 1);
    this.stage = data?.stage || 1;
    this.cpu = data?.cpu ?? true;
    this.startedAt = this.time.now;
    this.over = false;
    this.recorded = false;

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

    drawAvatar(this, this.def1.id, toHex(this.def1.color));
    drawAvatar(this, this.def2.id, toHex(this.def2.color));
    drawAvatar(this, 'spark', 0xffffff);

    const ground = this.add.zone(W / 2, GROUND + 30, W - 120, 60);
    this.physics.add.existing(ground, true);

    const mk = (def, x, controls) => {
      const sprite = this.physics.add.sprite(x, GROUND - 60, def.id);
      sprite.setCircle(34, 14, 14).setCollideWorldBounds(true).setBounce(0);
      this.physics.add.collider(sprite, ground);
      return {
        ...createFighter(def.id, def.name, def.color),
        sprite, controls, facing: x < W / 2 ? 1 : -1,
        nextAttack: 0, nextSpecial: 0, lastHitAt: 0, def,
      };
    };
    this.p1 = mk(this.def1, 420, P1);
    this.p2 = mk(this.def2, 860, P2);
    this.p2.isCPU = this.cpu;

    this.keys = this.input.keyboard.addKeys('A,D,W,F,G,H,LEFT,RIGHT,UP,K,L,SEMICOLON,R,ESC');
    this.hud = this.add.graphics();
    this.add.text(W / 2, 26, 'AVATARES   ⚡   PORRADA', { fontFamily: 'Georgia, serif', fontSize: '30px', color: '#ffd166', fontStyle: 'bold' }).setOrigin(0.5);
    this.stageText = this.add.text(W / 2, 62, `FASE ${this.stage} / ${MAX_STAGE}`, { fontSize: '17px', color: '#c9a7ff' }).setOrigin(0.5);
    this.clock = this.add.text(W / 2, 92, '07:00', { fontFamily: 'monospace', fontSize: '30px', color: '#ffffff' }).setOrigin(0.5);
    this.add.text(W / 2, H - 28, this.cpu ? 'A/D W F G H(esp)  |  IA adversária  |  R recomeçar · ESC menu' : 'P1 A/D W F G H(esp)  |  P2 ←/→ ↑ K L ;(esp)  |  R recomeçar · ESC menu', { fontSize: '14px', color: '#b9a8d6' }).setOrigin(0.5);
    this.banner = this.add.text(W / 2, H / 2, '', { fontFamily: 'Georgia, serif', fontSize: '46px', color: '#ffe08a', fontStyle: 'bold', align: 'center' }).setOrigin(0.5).setDepth(10).setVisible(false);
    this.moveText = this.add.text(W / 2, H / 2 + 150, '', { fontSize: '26px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5).setDepth(10);
    this.combo1 = this.add.text(40, 120, '', { fontSize: '26px', color: this.def1.color, fontStyle: 'bold' });
    this.combo2 = this.add.text(W - 240, 120, '', { fontSize: '26px', color: this.def2.color, fontStyle: 'bold' });
    this.name1 = this.add.text(40, 150, this.p1.name, { fontSize: '20px', color: this.def1.color, fontStyle: 'bold' });
    this.name2 = this.add.text(W - 40, 150, this.p2.name, { fontSize: '20px', color: this.def2.color, fontStyle: 'bold' }).setOrigin(1, 0);
    this.hpText1 = this.add.text(40, 176, '', { fontSize: '13px', color: '#ffffff' });
    this.hpText2 = this.add.text(W - 40, 176, '', { fontSize: '13px', color: '#ffffff' }).setOrigin(1, 0);

    this.events.on('shutdown', () => { if (playBlip.ctx) playBlip.ctx.close(); });
  }

  hit(attacker, defender, damage, label) {
    if (this.over || this.time.now < attacker.nextAttack) return;
    attacker.nextAttack = this.time.now + 330;

    const dx = defender.sprite.x - attacker.sprite.x;
    const dy = Math.abs(defender.sprite.y - attacker.sprite.y);
    if (Math.sign(dx) !== attacker.facing || Math.abs(dx) > 130 || dy > 110) { playBlip(180, 0.05, 'sine'); return; }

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
    this.checkVerdict();
  }

  special(attacker, defender) {
    const def = attacker.def.special;
    if (!def || this.over || this.time.now < attacker.nextSpecial) return;
    attacker.nextSpecial = this.time.now + (def.cooldown || 2600);
    const dx = Math.abs(defender.sprite.x - attacker.sprite.x);
    const dy = Math.abs(defender.sprite.y - attacker.sprite.y);
    if (dx > 520 || dy > 180) { playBlip(180, 0.05, 'sine'); return; }
    const r = applyHit(attacker, defender, def.damage);
    Object.assign(attacker, r.attacker);
    Object.assign(defender, r.defender);
    attacker.lastHitAt = (this.time.now - this.startedAt) / 1000;
    this.moveText.setText(def.name).setColor(attacker.def.color);
    this.tweens.add({ targets: this.moveText, alpha: 0, duration: 900, delay: 500, onComplete: () => { this.moveText.setText(''); this.moveText.alpha = 1; } });
    defender.sprite.setTint(0xffffff);
    this.time.delayedCall(140, () => defender.sprite.clearTint());
    this.spark(defender.sprite.x, defender.sprite.y - 10, 4);
    this.cameras.main.shake(180, 0.008);
    playBlip(120, 0.3, 'sawtooth');
    this.checkVerdict();
  }

  checkVerdict() {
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
    const p1Won = verdict.winner === this.p1.id;
    const name = verdict.winner === this.p1.id ? this.p1.name : verdict.winner === this.p2.id ? this.p2.name : 'NINGUÉM';
    let text;
    if (!this.recorded) {
      recordMatch({ won: p1Won, stage: this.stage, character: this.def1.id });
      this.recorded = true;
    }
    if (verdict.winner === null) {
      text = `EMPATE!\n${verdict.reason.toUpperCase()}\n\nR PRA RECOMEÇAR · ESC MENU`;
    } else if (p1Won && this.stage < MAX_STAGE) {
      text = `${name} VENCE A FASE ${this.stage}!\n\nF PRÓXIMA LUTA · R RECOMEÇAR · ESC MENU`;
    } else if (p1Won) {
      text = `CAMPEÃO DO HEPTÁGONO! ${name}\n\nR PRA RECOMEÇAR · ESC MENU`;
    } else {
      text = `${name} VENCEU.\nDERROTA NA FASE ${this.stage}\n\nR RECOMEÇAR · ESC MENU`;
    }
    this.banner.setText(text).setVisible(true);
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

  moveAI() {
    if (!this.p2.isCPU || this.over) return;
    const action = chooseAIAction({
      self: { x: this.p2.sprite.x, y: this.p2.sprite.y, nextAttack: this.p2.nextAttack, nextSpecial: this.p2.nextSpecial },
      target: { x: this.p1.sprite.x, y: this.p1.sprite.y, health: this.p1.health },
      now: this.time.now,
    });
    this.p2.facing = Math.sign(this.p1.sprite.x - this.p2.sprite.x) || this.p2.facing;
    this.p2.sprite.setFlipX(this.p2.facing === -1);
    this.p2.sprite.setVelocityX(action.move * 230);
    if (action.attack === 'punch') this.hit(this.p2, this.p1, CONFIG.punchDamage, 'soco');
    if (action.attack === 'kick') this.hit(this.p2, this.p1, CONFIG.kickDamage, 'chute');
    if (action.attack === 'special') this.special(this.p2, this.p1);
  }

  update() {
    if (Phaser.Input.Keyboard.JustDown(this.keys.ESC)) { this.scene.start('Select'); return; }
    if (Phaser.Input.Keyboard.JustDown(this.keys.R)) { this.scene.restart({ p1: this.def1, p2: this.def2, stage: this.stage, cpu: this.cpu }); return; }
    if (this.over && this.p1.health > 0 && Phaser.Input.Keyboard.JustDown(this.keys.F)) {
      if (this.stage < MAX_STAGE) {
        this.scene.start('Arena', { p1: this.def1, p2: pickOpponent(this.def1, this.stage + 1), stage: this.stage + 1, cpu: this.cpu });
      }
      return;
    }

    const elapsed = (this.time.now - this.startedAt) / 1000;
    this.clock.setText(formatClock(elapsed));

    if (!this.over) {
      this.move(this.p1, this.keys, 280);
      if (this.p2.isCPU) this.moveAI();
      else this.move(this.p2, this.keys, 280);
      if (Phaser.Input.Keyboard.JustDown(this.keys.F)) this.hit(this.p1, this.p2, CONFIG.punchDamage, 'soco');
      if (Phaser.Input.Keyboard.JustDown(this.keys.G)) this.hit(this.p1, this.p2, CONFIG.kickDamage, 'chute');
      if (!this.p2.isCPU && Phaser.Input.Keyboard.JustDown(this.keys.K)) this.hit(this.p2, this.p1, CONFIG.punchDamage, 'soco');
      if (!this.p2.isCPU && Phaser.Input.Keyboard.JustDown(this.keys.L)) this.hit(this.p2, this.p1, CONFIG.kickDamage, 'chute');
      if (Phaser.Input.Keyboard.JustDown(this.keys.H)) this.special(this.p1, this.p2);
      if (!this.p2.isCPU && Phaser.Input.Keyboard.JustDown(this.keys.SEMICOLON)) this.special(this.p2, this.p1);

      if (elapsed - this.p1.lastHitAt > 1.2 && this.p1.combo) Object.assign(this.p1, resetCombo(this.p1));
      if (elapsed - this.p2.lastHitAt > 1.2 && this.p2.combo) Object.assign(this.p2, resetCombo(this.p2));
      this.checkVerdict();
    }

    this.hud.clear();
    this.drawBar(40, 100, 420, this.p1, this.def1.color);
    this.drawBar(W - 460, 100, 420, this.p2, this.def2.color);
    this.combo1.setText(this.p1.combo > 1 ? `${this.p1.combo}x COMBO!` : '');
    this.combo2.setText(this.p2.combo > 1 ? `${this.p2.combo}x COMBO!` : '');
    this.hpText1.setText(`${Math.ceil(this.p1.health)} / ${CONFIG.maxHealth}  ·  ${this.p1.hits} acertos`);
    this.hpText2.setText(`${Math.ceil(this.p2.health)} / ${CONFIG.maxHealth}  ·  ${this.p2.hits} acertos`);
  }

  drawBar(x, y, width, fighter, color) {
    const ratio = Math.max(0, fighter.health / CONFIG.maxHealth);
    this.hud.fillStyle(0x000000, 0.65); this.hud.fillRect(x - 3, y - 3, width + 6, 26);
    this.hud.fillStyle(0x40204a, 1); this.hud.fillRect(x, y, width, 20);
    this.hud.fillStyle(toHex(color), 1);
    this.hud.fillRect(x + width * (1 - ratio), y, width * ratio, 20);
    this.hud.lineStyle(2, 0xffffff, 0.7); this.hud.strokeRect(x, y, width, 20);
  }
}

window.__game = new Phaser.Game({
  type: Phaser.AUTO,
  width: W, height: H,
  parent: document.body,
  backgroundColor: '#07030f',
  physics: { default: 'arcade', arcade: { gravity: { y: 1500 }, debug: false } },
  scene: [Select, Arena],
});
