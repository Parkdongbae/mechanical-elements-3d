// 스타링크 관(PRD 4-3): 둥근 방(반지름 16 m, 별 하늘 돔). 가운데 머리 위에 큰 지구(코드로 그린 대륙·밤낮 경계·구름·대기 빛)와
// 그 둘레를 도는 위성 별자리(InstancedMesh 하나에 수천 기, 여러 궤도 껍질). 둘레에 전시대 8개(체험 3개 + 전시 4개 + 퀴즈).

import * as THREE from 'three';
import type { Experience, ExperienceCtx, Hall } from '../../types';
import type { HallKit } from '../../kit/hallkit';
import { getHall } from '../../registry';
import { Particles, glowSprite, lightCone, lightPool } from '../../kit/fx';
import { darkMetal, emissive } from '../../kit/mats';
import { FONT, textPlane, textSprite } from '../../kit/text';
import { LAYER_NO_REFLECT } from '../../kit/env';
import { sfx } from '../../kit/audio';
import { Earth, earthTextures } from './earthtex';
import { Constellation, orbitPoint } from './constellation';
import {
  CYAN,
  CYAN2,
  ConnectModel,
  DeployExhibit,
  DeployExp,
  PhasedModel,
  PhoneExhibit,
  PhoneExp,
  ReentryExhibit,
  ReentryExp,
  SatelliteExhibit,
  SatelliteExp,
  latencyModel,
  type Local
} from './exhibits';
import { ConnectExp } from './exp-connect';
import { LatencyExp } from './exp-latency';
import { PhasedExp } from './exp-phased';
import { TEXT } from './data';

const R = 16;
const H = 7.5;
const DOME = 5.5;
const EY = 4.1; // 지구 가운데 높이
const ER = 2.9; // 지구 반지름(m) — 위성 고도는 같은 비율(550 km → 0.25 m)
const DOOR_A = Math.PI / 2;
const SUN = new THREE.Vector3(0.75, 0.3, 0.6).normalize();

/** 둘레 전시대 각도(문 양옆을 비우고 고르게) */
function ringAngle(k: number): number {
  return DOOR_A + 0.78 + k * ((Math.PI * 2 - 1.56) / 7);
}

// ───────── 가운데 지구 체험 ─────────

class EarthExp implements Experience {
  private hiLine: THREE.Line | null = null;
  private linesBtn: HTMLButtonElement | null = null;
  private note: HTMLElement | null = null;
  constructor(private hall: StarlinkHall) {}
  enter(x: ExperienceCtx): void {
    const T = TEXT.earth;
    x.panel.text(T.intro);
    for (const s of T.stats) x.panel.card().set(...s);
    x.panel.text(T.why, 'mk-exp-note');
    x.panel.text(T.model(this.hall.sats?.count ?? 0), 'mk-exp-small');
    x.panel.choices(T.view, (i) => this.view(x, i), 1);
    x.panel.slider({ label: T.speed, min: 1, max: 20, step: 1, value: this.hall.timeK, format: T.speedFmt, ends: T.speedEnds, onInput: (v) => (this.hall.timeK = v) });
    const row = document.createElement('div');
    row.className = 'mk-exp-row';
    x.panel.body.appendChild(row);
    this.linesBtn = x.panel.button(T.lines, () => this.toggleLines());
    row.append(this.linesBtn, x.panel.button(T.follow, () => this.follow(x), true));
    this.note = x.panel.text(T.note, 'mk-exp-small');
    this.view(x, 1);
  }
  private view(x: ExperienceCtx, i: number): void {
    if (i === 0) x.focus({ pos: [0.6, 12.2, 5.2], target: [0, EY, 0] });
    else if (i === 1) x.focus({ pos: [2.5, EY + 0.8, 11.2], target: [0, EY, 0] });
    else x.focus({ pos: [1.2, 1.3, 6.2], target: [0, EY + 0.4, 0] });
    x.setOrbitLimits(5.5, 13.5);
  }
  private toggleLines(): void {
    const h = this.hall;
    h.linesOn = !h.linesOn;
    this.linesBtn?.classList.toggle('mk-btn-primary', h.linesOn);
    sfx('blip', 0.6);
  }
  private follow(x: ExperienceCtx): void {
    const sats = this.hall.sats;
    if (!sats) return;
    // 카메라 쪽(보이는 쪽)에 있는 위성 하나를 고른다
    const cam = x.kit.camera.position;
    const v = new THREE.Vector3();
    let best = 0;
    let bd = -Infinity;
    sats.group.updateMatrixWorld(true);
    for (let i = 0; i < sats.count; i += 7) {
      if (sats.shellOf(i) !== 0) continue;
      sats.position(i, v, 0.35);
      v.applyMatrix4(sats.group.matrixWorld);
      const d = -v.distanceTo(cam);
      if (d > bd) {
        bd = d;
        best = i;
      }
    }
    sats.highlight(best);
    // 그 위성의 궤도 선
    if (this.hiLine) {
      this.hiLine.removeFromParent();
      this.hiLine.geometry.dispose();
      (this.hiLine.material as THREE.Material).dispose();
    }
    const pts: THREE.Vector3[] = [];
    const o = best * 4;
    for (let k = 0; k <= 160; k++) pts.push(orbitPoint(sats.orb[o]!, (k / 160) * Math.PI * 2, sats.orb[o + 2]!, sats.orb[o + 3]! * ER, new THREE.Vector3()));
    this.hiLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    sats.group.add(this.hiLine);
    if (this.note) this.note.querySelector('p')!.textContent = TEXT.earth.followNote;
    sfx('blip', 0.7);
  }
  update(): void {}
  exit(): void {
    this.hall.timeK = 1;
    this.hall.linesOn = false;
    this.hall.sats?.highlight(-1);
    if (this.hiLine) {
      this.hiLine.removeFromParent();
      this.hiLine.geometry.dispose();
      (this.hiLine.material as THREE.Material).dispose();
      this.hiLine = null;
    }
    this.linesBtn = null;
    this.note = null;
  }
}

// ───────── 벽 패널 도해 ─────────

function drawGlance(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const nums = TEXT.panels.glance.nums;
  const cw = w / 2;
  const ch = h / 2;
  nums.forEach(([big, small], i) => {
    const cx = x + (i % 2) * cw;
    const cy = y + Math.floor(i / 2) * ch;
    g.fillStyle = 'rgba(25,198,192,0.12)';
    g.beginPath();
    g.roundRect(cx + 8, cy + 8, cw - 16, ch - 16, 18);
    g.fill();
    g.textAlign = 'center';
    g.fillStyle = '#8ff5ff';
    // 큰 숫자는 칸 폭에 맞춰 줄인다(작은 글보다 늘 크게, 칸을 넘지 않게)
    let fs = Math.round(ch * 0.22);
    g.font = `900 ${fs}px ${FONT}`;
    while (fs > 12 && g.measureText(big).width > cw - 34) {
      fs -= 2;
      g.font = `900 ${fs}px ${FONT}`;
    }
    g.fillText(big, cx + cw / 2, cy + ch * 0.48);
    g.fillStyle = '#c9d3e2';
    g.font = `600 ${Math.round(ch * 0.12)}px ${FONT}`;
    g.fillText(small, cx + cw / 2, cy + ch * 0.74);
  });
  g.textAlign = 'left';
}

function drawPath(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const steps = TEXT.panels.path.steps;
  const n = steps.length;
  const step = w / n;
  const cy = y + h * 0.42;
  const colors = ['#7fe8ff', '#ffffff', '#ff4fd8', '#ffffff', '#ffcf5a', '#ffcf5a'];
  g.lineWidth = 5;
  for (let i = 0; i < n - 1; i++) {
    const x0 = x + step * (i + 0.5) + 28;
    const x1 = x + step * (i + 1.5) - 28;
    g.strokeStyle = i === 1 || i === 2 ? '#ff4fd8' : i >= 3 ? (i === 4 ? '#ffcf5a' : '#7fe8ff') : '#7fe8ff';
    g.setLineDash(i === 4 ? [10, 8] : []);
    g.beginPath();
    g.moveTo(x0, cy);
    g.lineTo(x1, cy);
    g.stroke();
    g.beginPath();
    g.moveTo(x1, cy);
    g.lineTo(x1 - 12, cy - 9);
    g.lineTo(x1 - 12, cy + 9);
    g.closePath();
    g.fillStyle = g.strokeStyle;
    g.fill();
  }
  g.setLineDash([]);
  steps.forEach((s, i) => {
    const cx = x + step * (i + 0.5);
    g.fillStyle = colors[i]!;
    g.beginPath();
    g.arc(cx, cy, 20, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#e6eef8';
    g.font = `700 26px ${FONT}`;
    g.textAlign = 'center';
    g.fillText(s, cx, cy + 58);
  });
  g.textAlign = 'left';
}

function drawLow(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  // 실제 비례: 지구 반지름 r 일 때 저궤도 r × 1.086, 정지궤도 r × 6.65
  const r = Math.min(h * 0.13, w * 0.05);
  const cx = x + r * 1.6;
  const cy = y + h * 0.55;
  const geo = r * (1 + 36000 / 6371);
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.strokeStyle = '#ffd36a';
  g.lineWidth = 3;
  g.setLineDash([10, 8]);
  g.beginPath();
  g.arc(cx, cy, geo, -0.5, 0.5);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = '#ffd36a';
  g.beginPath();
  g.arc(cx + geo * Math.cos(0.1), cy + geo * Math.sin(0.1), 9, 0, Math.PI * 2);
  g.fill();
  g.font = `700 26px ${FONT}`;
  g.fillText(TEXT.panels.low.geo, cx + geo + 22, cy + 8);
  const gr = g.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 2, cx, cy, r);
  gr.addColorStop(0, '#5fa8ff');
  gr.addColorStop(1, '#123a7a');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#8ff5ff';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(cx, cy, r * (1 + 550 / 6371), 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#8ff5ff';
  g.fillText(TEXT.panels.low.leo, cx - r, cy + r * 1.75);
  g.restore();
}

// ───────── 관 ─────────

class StarlinkHall implements Hall {
  readonly id = 'starlink' as const;
  readonly name = TEXT.name;
  readonly color = getHall('starlink')!.color;
  sats: Constellation | null = null;
  timeK = 1;
  linesOn = false;
  private kit: HallKit | null = null;
  private earth: Earth | null = null;
  private spin = 0;
  private lineK = 0;
  private dust: Particles | null = null;
  private sunGlow: THREE.Sprite | null = null;
  private ticks: ((dt: number, t: number) => void)[] = [];

  build(kit: HallKit): void {
    this.kit = kit;
    const entry = getHall('starlink')!;
    kit.room({
      shape: 'round',
      radius: R,
      height: H,
      color: entry.color,
      color2: entry.color2,
      dome: DOME,
      sky: 'space',
      skyBrightness: 0.6,
      reflect: 0.32,
      pillarEvery: 4.2,
      tile: 1.6,
      doors: [{ to: 'lobby', label: TEXT.door.label, kicker: TEXT.door.kicker, color: 0xbfd6ff, angle: DOOR_A }]
    });
    kit.shadowBudget = 2;
    const tex = earthTextures();

    // ── 가운데: 투사기 받침 + 머리 위 지구 + 위성 별자리 ──
    const base = new THREE.Group();
    const step = (r: number, h: number, y: number): void => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.05, h, 96), darkMetal({ color: 0x151920, rough: 0.25 }));
      m.position.y = y + h / 2;
      m.receiveShadow = true;
      base.add(m);
      const edge = new THREE.Mesh(new THREE.TorusGeometry(r + 0.01, 0.02, 6, 160), emissive(CYAN, 3.4));
      edge.rotation.x = Math.PI / 2;
      edge.position.y = y + h - 0.01;
      base.add(edge);
    };
    step(3.3, 0.2, 0);
    step(2.5, 0.22, 0.2);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.8, 0.5, 64), darkMetal({ color: 0x1c2129, rough: 0.2 }));
    col.position.y = 0.42 + 0.25;
    base.add(col);
    for (let i = 0; i < 3; i++) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.6 + i * 0.08, 0.012, 6, 64), emissive(CYAN2, 2.5));
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.52 + i * 0.13;
      base.add(band);
    }
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.5, 48), emissive(0xbffcff, 4.5));
    lens.rotation.x = -Math.PI / 2;
    lens.position.y = 0.926;
    base.add(lens);
    const beam = lightCone(EY - ER - 0.93 + 0.35, 1.7, CYAN2, 0.32, 0.5);
    beam.rotation.x = Math.PI;
    beam.position.y = 0.93;
    beam.layers.set(LAYER_NO_REFLECT);
    base.add(beam);
    kit.station({
      id: 'earth-dome',
      title: TEXT.earth.title,
      pos: [0, 0],
      object: base,
      pedestal: 'none',
      size: 3.3,
      collide: 3.55,
      reach: 6.4,
      bubbleY: 2.4,
      spot: false,
      verb: TEXT.earth.verb,
      view: { pos: [2.5, EY + 0.8, 11.2], target: [0, EY, 0] },
      experience: new EarthExp(this)
    });
    const floorGlow = lightPool(5.2, CYAN, 0.35);
    floorGlow.position.y = 0.014;
    kit.root.add(floorGlow);

    const earth = new Earth(ER, tex, { seg: 128, night: 1.7, atmo: 1.1 });
    earth.group.position.set(0, EY, 0);
    earth.group.rotation.z = 0.41; // 자전축 기울기
    earth.group.rotation.x = 0.12;
    earth.setSun(SUN);
    earth.group.name = 'starlink:earth';
    kit.root.add(earth.group);
    this.earth = earth;
    const sats = new Constellation(ER, { size: 0.05, minPx: 2.2, maxPx: 7, period: 26, lines: true });
    sats.setSun(SUN);
    earth.group.add(sats.group);
    this.sats = sats;
    // 해 쪽 표시(돔 안 빛 덩이)
    const sunPos = SUN.clone().multiplyScalar(12.5).add(new THREE.Vector3(0, EY, 0));
    this.sunGlow = glowSprite(0xffe2a8, 3.2, 0.85);
    this.sunGlow.position.copy(sunPos);
    kit.root.add(this.sunGlow);
    const core = glowSprite(0xfff6e0, 0.9, 1);
    core.position.copy(sunPos);
    kit.root.add(core);
    const sunLbl = textSprite(TEXT.sun, 0.32, { size: 56, weight: 800, color: '#ffe7b8', glow: '#ffb347' });
    sunLbl.position.copy(sunPos).add(new THREE.Vector3(0, -1.0, 0));
    kit.root.add(sunLbl);

    // ── 둘레 전시대 ──
    const at = (k: number, rr = 10.8): { x: number; z: number; yaw: number } => {
      const a = ringAngle(k);
      const x = Math.cos(a) * rr;
      const z = Math.sin(a) * rr;
      return { x, z, yaw: Math.atan2(-x, -z) };
    };
    const local = (x: number, z: number, yaw: number, top: number): Local => {
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      return (r, u, f) => [x + r * c + f * s, top + u, z - r * s + f * c];
    };

    // k0 위성 모형
    {
      const p = at(0);
      const ex = new SatelliteExhibit();
      ex.object.rotation.y = p.yaw;
      kit.station({ id: 'satellite-model', title: TEXT.sat.title, pos: [p.x, p.z], object: ex.object, size: 1.0, height: 0.7, verb: TEXT.sat.verb, experience: new SatelliteExp(ex, local(p.x, p.z, p.yaw, 0.7)), bubbleY: 2.6 });
      this.ticks.push((dt, t) => ex.update(dt, t));
    }
    // k1 연결해 보기
    {
      const p = at(1);
      const m = new ConnectModel(tex, SUN);
      m.object.rotation.y = p.yaw;
      kit.station({ id: 'connect-trail', title: TEXT.connect.title, pos: [p.x, p.z], object: m.object, size: 0.95, height: 0.7, verb: TEXT.connect.verb, experience: new ConnectExp(kit, tex), bubbleY: 2.55 });
      this.ticks.push((dt, t) => m.update(dt, t, kit.renderer));
    }
    // k2 높이와 지연
    {
      const p = at(2);
      const m = latencyModel(tex, SUN);
      m.object.rotation.y = p.yaw;
      kit.station({ id: 'height-latency', title: TEXT.latency.title, pos: [p.x, p.z], object: m.object, size: 0.8, height: 0.7, verb: TEXT.latency.verb, experience: new LatencyExp(kit, tex), bubbleY: 3.4 });
      this.ticks.push((dt, t) => m.tick(t, dt));
    }
    // k3 위상 배열 안테나
    {
      const p = at(3);
      const m = new PhasedModel();
      m.object.rotation.y = p.yaw;
      kit.station({ id: 'phased-array', title: TEXT.phased.title, pos: [p.x, p.z], object: m.object, size: 1.0, height: 0.7, verb: TEXT.phased.verb, experience: new PhasedExp(kit), bubbleY: 2.7 });
      this.ticks.push((dt, t) => m.update(dt, t));
    }
    // k4 휴대폰 직접 연결
    {
      const p = at(4);
      const ex = new PhoneExhibit();
      ex.object.rotation.y = p.yaw;
      kit.station({ id: 'phone-direct', title: TEXT.phone.title, pos: [p.x, p.z], object: ex.object, size: 1.0, height: 0.6, verb: TEXT.phone.verb, experience: new PhoneExp(ex, local(p.x, p.z, p.yaw, 0.6)), bubbleY: 3.0 });
      this.ticks.push((dt, t) => ex.update(dt, t));
    }
    // k5 스타십 위성 내보내기
    {
      const p = at(5);
      const ex = new DeployExhibit();
      ex.object.rotation.y = p.yaw;
      kit.station({ id: 'starship-deploy', title: TEXT.deploy.title, pos: [p.x, p.z], object: ex.object, size: 1.05, height: 0.6, verb: TEXT.deploy.verb, experience: new DeployExp(ex, local(p.x, p.z, p.yaw, 0.6)), bubbleY: 2.4 });
      this.ticks.push((dt) => ex.update(dt));
    }
    // k6 재진입
    {
      const p = at(6);
      const ex = new ReentryExhibit(tex, SUN);
      ex.object.rotation.y = p.yaw;
      kit.station({ id: 'sat-reentry', title: TEXT.reentry.title, pos: [p.x, p.z], object: ex.object, size: 1.15, height: 0.7, verb: TEXT.reentry.verb, experience: new ReentryExp(ex, local(p.x, p.z, p.yaw, 0.7)), bubbleY: 2.2 });
      this.ticks.push((dt, t) => ex.update(dt, t));
    }
    // k7 퀴즈
    {
      const p = at(7);
      const q = new THREE.Group();
      const kiosk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.1, 32), darkMetal({ color: 0x1c2129, rough: 0.25 }));
      kiosk.position.y = 0.55;
      q.add(kiosk);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.025, 10, 64), emissive(CYAN2, 3.5));
      ring.position.y = 1.65;
      q.add(ring);
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.01, 8, 64), emissive(CYAN, 2.5));
      ring2.position.y = 1.65;
      q.add(ring2);
      const mark = textPlane(TEXT.quiz.mark, 0.6, { size: 160, weight: 900, color: '#ffffff', glow: '#19c6c0' });
      mark.position.y = 1.65;
      q.add(mark);
      const up = lightCone(0.5, 0.45, CYAN2, 0.25, 0.14);
      up.rotation.x = Math.PI;
      up.position.y = 1.1;
      q.add(up);
      q.rotation.y = p.yaw;
      kit.station({ id: 'quiz', title: TEXT.quiz.title, pos: [p.x, p.z], object: q, size: 0.7, height: 0.35, quiz: TEXT.quiz.items, bubbleY: 2.5 });
      this.ticks.push((_dt, t) => {
        ring.rotation.y = t * 0.8;
        ring2.rotation.x = Math.PI / 2 + Math.sin(t * 0.7) * 0.4;
        mark.rotation.y = Math.sin(t * 0.9) * 0.35;
      });
    }

    // ── 벽 패널 3장 ──
    const wallPanel = (a0: number, spec: Omit<Parameters<HallKit['panel']>[0], 'pos'>): void => {
      // 벽 빛기둥(24개, room 의 pillarEvery 4.2) 사이 가운데로 맞춰 패널이 기둥을 가리지 않게
      const st = (Math.PI * 2) / Math.round((2 * Math.PI * R) / 4.2);
      const a = (Math.round(a0 / st - 0.5) + 0.5) * st;
      const rr = R - 0.18;
      const x = Math.cos(a) * rr;
      const z = Math.sin(a) * rr;
      kit.panel({ ...spec, pos: [x, z], rotY: Math.atan2(-x, -z) });
    };
    const P = TEXT.panels;
    wallPanel((ringAngle(1) + ringAngle(2)) / 2, { title: P.path.title, kicker: P.path.kicker, body: P.path.body, color: CYAN, width: 2.9, ratio: 0.62, y: 2.35, draw: drawPath, drawAt: 'bottom' });
    wallPanel((ringAngle(3) + ringAngle(4)) / 2, { title: P.glance.title, kicker: P.glance.kicker, body: P.glance.body, color: CYAN, width: 3.2, ratio: 0.56, y: 2.6, draw: drawGlance });
    wallPanel((ringAngle(5) + ringAngle(6)) / 2, { title: P.low.title, kicker: P.low.kicker, body: P.low.body, color: CYAN, width: 2.9, ratio: 0.66, y: 2.35, draw: drawLow, drawAt: 'bottom' });

    // ── 떠다니는 빛 먼지 ──
    this.dust = new Particles({ count: 140, kind: 'glow', color: 0x9cf6ff, life: [6, 11], size: [0.05, 0.03], rate: 16, velocity: [0, 0.1, 0], spread: 0.08, gravity: 0, drag: 0.05, radius: 11, opacity: 0.7 });
    this.dust.position.set(0, 1.6, 0);
    kit.root.add(this.dust);
    this.dust.burst(100, 0.3);

    // 들어설 때 머리 위 지구가 화면에 다 들어오게 시선을 올린다(걷기 시작하면 기본 시점으로)
    kit.spawn(0, R - 4.2, Math.PI, { pitch: -0.05, dist: 5.2, lift: 0.6 });
  }

  update(dt: number, t: number): void {
    const kit = this.kit;
    if (!kit) return;
    if (this.earth?.group.visible !== false && this.earth) {
      this.spin += dt * 0.022 * this.timeK;
      this.earth.setSpin(this.spin, dt * this.timeK);
    }
    if (this.sats) {
      this.sats.timeScale = this.timeK;
      this.sats.update(dt, kit.renderer);
      this.lineK += ((this.linesOn ? 1 : 0) - this.lineK) * Math.min(1, dt * 4);
      if (this.sats.lines) (this.sats.lines.material as THREE.LineBasicMaterial).opacity = 0.07 + this.lineK * 0.22;
    }
    for (const f of this.ticks) f(dt, t);
    this.dust?.update(dt);
    if (this.sunGlow) (this.sunGlow.material as THREE.SpriteMaterial).opacity = 0.75 + Math.sin(t * 1.3) * 0.1;
  }

  dispose(): void {
    this.ticks = [];
    this.sats = null;
    this.earth = null;
    this.dust = null;
    this.sunGlow = null;
    this.kit = null;
  }
}

export default function createHall(): Hall {
  return new StarlinkHall();
}
