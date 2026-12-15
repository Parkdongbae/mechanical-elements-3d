// 로비(PRD 4-0): 둥근 큰 홀, 별 하늘 돔, 가운데 연표 조형물(바닥 연표 띠 + 떠 있는 지구 + 도는 로켓·위성),
// 둘레 문 7개(관 주제색) + 미니어처, 출구, 안내 로봇, 입구 안내판. 본보기 체험 = 「연표 살펴보기」(연도 막대).

import * as THREE from 'three';
import type { Experience, ExperienceCtx, Hall } from './types';
import type { HallKit } from './kit/hallkit';
import { HALLS, LOBBY_COLOR } from './registry';
import { TIMELINE, LOBBY_TEXT, QUOTES, WALL_QUOTES } from './lobbyData';
import { quoteWall, type QuoteWall } from './lobbyQuotes';
import { buildTimelineUI, type TimelineUI } from './lobbyPanel';
import { earth, miniFor, miniRocket, miniSatellite, type Mini } from './kit/minis';
import { darkMetal, emissive, gloss } from './kit/mats';
import { FONT, css, panelMesh } from './kit/text';
import { Flame, FlowDots, Particles, glowSprite, lightCone, lightPool } from './kit/fx';
import { LAYER_NO_REFLECT } from './kit/env';
import { BRIGHT } from './kit/theme';
import type { Door, DoorSpec } from './kit/room';
import { sfx } from './kit/audio';

const R = 16;
const H = 7.5;
const RING_IN = 4.3;
const RING_OUT = 5.5;
const EXIT_ANGLE = Math.PI / 2; // +z(남쪽) = 입구/출구

function doorAngle(i: number): number {
  return EXIT_ANGLE + ((i + 1) / 8) * Math.PI * 2;
}

/** 연표 사건의 띠 위 각도: 플레이어가 들어와 보는 쪽(남쪽)에서 시작해 오른쪽(시계 반대 → 감소)으로 */
export function eventAngle(i: number): number {
  const a0 = EXIT_ANGLE + 0.32;
  const span = Math.PI * 2 - 0.64;
  return a0 - (i / (TIMELINE.length - 1)) * span;
}

/** 바닥 연표 띠 텍스처(2048 px = 지름 2 × RING_OUT + 여백) */
function timelineTexture(half: number, bright: boolean): THREE.CanvasTexture {
  const S = 2048;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const k = S / 2 / half; // px / m
  const C = S / 2;
  const col = css(LOBBY_COLOR);
  // 띠 바탕
  g.beginPath();
  g.arc(C, C, RING_OUT * k, 0, Math.PI * 2);
  g.arc(C, C, RING_IN * k, 0, Math.PI * 2, true);
  const gr = g.createRadialGradient(C, C, RING_IN * k, C, C, RING_OUT * k);
  // 밝은 전시장: 옅은 하늘색 띠 + 진한 글자(흰 글자·빛 번짐은 밝은 바닥에 묻힌다)
  gr.addColorStop(0, bright ? 'rgba(70,120,210,0.30)' : 'rgba(40,90,180,0.40)');
  gr.addColorStop(0.5, bright ? 'rgba(120,160,225,0.16)' : 'rgba(20,40,90,0.20)');
  gr.addColorStop(1, bright ? 'rgba(70,120,210,0.30)' : 'rgba(40,90,180,0.40)');
  g.fillStyle = gr;
  g.fill();
  // 가장자리 빛 선
  g.strokeStyle = col;
  g.shadowColor = col;
  g.shadowBlur = 18;
  for (const r of [RING_IN, RING_OUT]) {
    g.lineWidth = 6;
    g.beginPath();
    g.arc(C, C, r * k, 0, Math.PI * 2);
    g.stroke();
  }
  g.lineWidth = 2;
  g.beginPath();
  g.arc(C, C, (RING_IN + 0.32) * k, 0, Math.PI * 2);
  g.stroke();
  g.shadowBlur = 0;
  // 사건 사이를 잇는 진행 호(연표 방향)
  const a0 = eventAngle(0);
  const a1 = eventAngle(TIMELINE.length - 1);
  g.strokeStyle = bright ? 'rgba(40,70,130,0.7)' : 'rgba(255,255,255,0.75)';
  g.lineWidth = 5;
  g.beginPath();
  g.arc(C, C, (RING_IN + 0.32) * k, a1, a0);
  g.stroke();
  // 사건 눈금·연도·이름
  TIMELINE.forEach((ev, i) => {
    const a = eventAngle(i);
    const hall = HALLS.find((h) => h.id === ev.hall);
    const hc = hall ? css(hall.color) : '#cfd8e6';
    g.save();
    g.translate(C + Math.cos(a) * (RING_IN + 0.32) * k, C + Math.sin(a) * (RING_IN + 0.32) * k);
    g.fillStyle = hc;
    g.shadowColor = hc;
    g.shadowBlur = 20;
    g.beginPath();
    g.arc(0, 0, 13, 0, Math.PI * 2);
    g.fill();
    g.restore();
    g.save();
    g.translate(C + Math.cos(a) * (RING_IN + 0.72) * k, C + Math.sin(a) * (RING_IN + 0.72) * k);
    g.rotate(a - Math.PI / 2);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = bright ? BRIGHT.ink : '#ffffff';
    g.shadowColor = hc;
    g.shadowBlur = bright ? 0 : 14;
    g.font = `900 54px ${FONT}`;
    g.fillText(ev.year, 0, 0);
    g.shadowBlur = 0;
    g.font = `700 30px ${FONT}`;
    g.fillStyle = bright ? BRIGHT.inkSoft : '#d6e2f5';
    g.fillText(ev.title, 0, 0.42 * k);
    g.restore();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 공중에 뜬 작은 안내 로봇(둥근 몸, 검은 얼굴판, 빛나는 눈 — 특정 제품 모양 아님) */
function guideRobot(): Mini {
  const g = new THREE.Group();
  const hover = new THREE.Group();
  g.add(hover);
  const white = gloss(0xf2f5f8, 0.18);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.3, 40, 30), white);
  body.scale.set(1, 1.08, 1);
  body.position.y = 1.0;
  body.castShadow = true;
  hover.add(body);
  const face = new THREE.Mesh(
    new THREE.SphereGeometry(0.302, 40, 20, Math.PI * 0.18, Math.PI * 0.64, Math.PI * 0.3, Math.PI * 0.3),
    new THREE.MeshPhysicalMaterial({ color: 0x06080c, metalness: 0.5, roughness: 0.06, clearcoat: 1 })
  );
  face.scale.copy(body.scale);
  face.position.copy(body.position);
  hover.add(face);
  const eyes: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.035, 4, 10), emissive(0x5fe3ff, 5));
    e.position.set(sx * 0.08, 1.07, 0.29);
    e.rotation.x = -0.15;
    hover.add(e);
    eyes.push(e);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.012, 8, 48), emissive(LOBBY_COLOR, 3));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.86;
  hover.add(ring);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 8), darkMetal());
  antenna.position.y = 1.39;
  hover.add(antenna);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), emissive(0xffb347, 6));
  tip.position.y = 1.48;
  hover.add(tip);
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.12, 6, 12), white);
    arm.position.set(sx * 0.33, 0.93, 0.02);
    arm.rotation.z = sx * 0.35;
    hover.add(arm);
  }
  const thruster = glowSprite(0x6ea8ff, 0.7, 0.55);
  thruster.position.y = 0.66;
  hover.add(thruster);
  const pool = lightPool(0.7, 0x6ea8ff, 0.5);
  g.add(pool);
  return {
    object: g,
    tick(t) {
      hover.position.y = Math.sin(t * 1.6) * 0.06;
      hover.rotation.z = Math.sin(t * 0.9) * 0.04;
      const blink = (t % 4.2) < 0.12 ? 0.15 : 1;
      for (const e of eyes) e.scale.y = blink;
      (pool.material as THREE.MeshBasicMaterial).opacity = 0.42 + Math.sin(t * 1.6) * 0.08;
    }
  };
}

// ───────── 본보기 체험: 연표 살펴보기 ─────────

class TimelineExperience implements Experience {
  private group = new THREE.Group();
  private beam: THREE.Mesh | null = null;
  private marker = new THREE.Group();
  private path: FlowDots | null = null;
  private x: ExperienceCtx | null = null;
  private idx = 0;
  private qi = 0;
  private tab = 0;
  private ui: TimelineUI | null = null;
  private glowDoor: Door | null = null;
  private doorPulse: THREE.Mesh | null = null;

  constructor(private lobby: Lobby) {}

  enter(x: ExperienceCtx): void {
    this.x = x;
    x.panel.el.classList.add('mk-tl-exp');
    x.panel.title(LOBBY_TEXT.timelineTitle, LOBBY_TEXT.kicker);
    this.ui = buildTimelineUI(x.panel.body, {
      tab: (t) => this.setTab(t),
      year: (v) => this.select(v),
      prev: () => this.select(Math.max(0, this.idx - 1)),
      next: () => this.select(Math.min(TIMELINE.length - 1, this.idx + 1)),
      toQuote: (q) => {
        this.setTab(1);
        this.selectQuote(q);
      },
      qprev: () => this.selectQuote((this.qi + QUOTES.length - 1) % QUOTES.length),
      qnext: () => this.selectQuote((this.qi + 1) % QUOTES.length),
      qpick: (q) => this.selectQuote(q),
      toEvent: (i) => {
        this.setTab(0);
        this.select(i);
      }
    });
    // 3D: 띠 위 표시 + 빛기둥
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.03, 8, 40), emissive(0xffffff, 5));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.03;
    this.marker.add(ring);
    this.beam = lightCone(3.2, 0.32, 0xffffff, 0.5, 0.32);
    this.beam.rotation.x = Math.PI;
    this.beam.position.y = 0.02;
    this.marker.add(this.beam);
    this.group.add(this.marker);
    x.kit.root.add(this.group);
    x.setOrbitLimits(6, 16);
    this.select(this.idx, true);
    this.paintQuote();
    if (this.tab === 1) this.setTab(1, true);
    else this.ui.showTab(0);
  }

  private setTab(t: number, first = false): void {
    if (!this.ui) return;
    if (t === this.tab && !first) return;
    this.tab = t;
    this.ui.showTab(t);
    sfx('blip', 0.5);
    if (t === 0) this.select(this.idx, false, true);
    else this.selectQuote(this.qi, first, true);
  }

  private paintQuote(): void {
    const q = this.qi;
    const onWall = this.lobby.quoteWall?.slots.some((s) => s.quote === q) ?? false;
    this.ui?.setQuote(q, onWall);
  }

  /** 명언 고르기: 벽에 걸린 말이면 카메라가 그 패널을 비춘다 */
  private selectQuote(q: number, first = false, force = false): void {
    const x = this.x;
    if (!x || !this.ui) return;
    if (q !== this.qi) sfx('blip', 0.7);
    else if (!force) return;
    this.qi = q;
    this.paintQuote();
    const slot = this.lobby.quoteWall?.slots.find((s) => s.quote === q);
    if (slot) {
      const a = slot.angle;
      const rx = -Math.sin(a);
      const rz = Math.cos(a);
      // 넓은 화면: 패널을 왼쪽으로(오른쪽은 조작 칸). 좁은 화면(칸이 아래): 가운데, 패널이 화면 위쪽에 오게 조금 더 멀리
      const narrow = x.layer.clientWidth < 760;
      const k = narrow ? 0 : 0.9;
      const back = narrow ? 8.4 : 9.2;
      const tx = Math.cos(a) * slot.r + rx * k;
      const tz = Math.sin(a) * slot.r + rz * k;
      x.focus({ pos: [Math.cos(a) * back + rx * k, slot.y - (narrow ? 1.6 : 0.75), Math.sin(a) * back + rz * k], target: [tx, slot.y - (narrow ? 0.9 : 0), tz] }, first ? 1.1 : 0.9);
    }
  }

  private select(i: number, first = false, force = false): void {
    const x = this.x;
    if (!x) return;
    if (i === this.idx && !first && !force) return;
    // 카메라: 고른 사건 쪽 바깥에서 띠와 지구를 함께 내려다본다
    const ca = eventAngle(i) + 0.42;
    const ta = eventAngle(i);
    x.focus({ pos: [Math.cos(ca) * 11, 6.4, Math.sin(ca) * 11], target: [Math.cos(ta) * 2.4, 1.1, Math.sin(ta) * 2.4] }, first ? 1.1 : 0.8);
    if (i !== this.idx) sfx('blip', 0.7);
    this.idx = i;
    const ev = TIMELINE[i]!;
    const hall = HALLS.find((h) => h.id === ev.hall);
    this.ui?.setEvent(i, hall ? LOBBY_TEXT.timelineGo(hall.name) : LOBBY_TEXT.timelineNoHall, hall?.color ?? LOBBY_COLOR);
    const a = eventAngle(i);
    const rm = RING_IN + 0.32;
    this.marker.position.set(Math.cos(a) * rm, 0, Math.sin(a) * rm);
    const c = hall?.color ?? 0xffffff;
    ((this.marker.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial).emissive.set(c);
    ((this.beam!.material as THREE.ShaderMaterial).uniforms.uColor!.value as THREE.Color).set(c);
    // 이어지는 관의 문까지 빛 점 길
    if (this.path) {
      this.group.remove(this.path);
      this.path.geometry.dispose();
      (this.path.material as THREE.Material).dispose();
      this.path = null;
    }
    if (this.doorPulse) {
      this.doorPulse.removeFromParent();
      this.doorPulse = null;
    }
    this.glowDoor = hall ? (this.lobby.doors.find((d) => d.spec.to === hall.id) ?? null) : null;
    if (this.glowDoor) {
      const f = this.glowDoor.front;
      const from = new THREE.Vector3(this.marker.position.x, 0.06, this.marker.position.z);
      const to = new THREE.Vector3(f.x, 0.06, f.z);
      const mid = from.clone().add(to).multiplyScalar(0.5);
      const out = mid.clone().setY(0).normalize().multiplyScalar(Math.max(mid.length(), RING_OUT + 1.5));
      out.y = 0.06;
      const curve = new THREE.CatmullRomCurve3([from, out, to]);
      this.path = new FlowDots(curve, { count: 46, color: c, size: 0.16, speed: 3 });
      this.group.add(this.path);
      const pulse = lightPool(2.2, c, 0.9);
      pulse.position.set(f.x, 0.02, f.z);
      this.group.add(pulse);
      this.doorPulse = pulse;
    }
  }

  update(dt: number, t: number): void {
    this.path?.update(dt);
    this.marker.rotation.y = t;
    if (this.doorPulse) (this.doorPulse.material as THREE.MeshBasicMaterial).opacity = 0.5 + 0.4 * Math.sin(t * 5);
  }

  exit(): void {
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
    });
    this.group.removeFromParent();
    this.group = new THREE.Group();
    this.marker = new THREE.Group();
    this.path = null;
    this.doorPulse = null;
    this.ui = null;
    this.x = null;
  }
}

// ───────── 안내 로봇 체험(말 걸기) ─────────

class GuideExperience implements Experience {
  constructor(private lobby: Lobby, private robot: THREE.Object3D) {}
  enter(x: ExperienceCtx): void {
    x.panel.title(LOBBY_TEXT.robotName, LOBBY_TEXT.kicker);
    x.panel.text(LOBBY_TEXT.robotHello);
    const list = document.createElement('div');
    list.className = 'mk-exp-halls';
    for (const h of HALLS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.style.setProperty('--mk-hc', css(h.color));
      b.innerHTML = `<strong></strong><small></small>`;
      b.querySelector('strong')!.textContent = h.name;
      b.querySelector('small')!.textContent = h.blurb;
      b.addEventListener('click', () => {
        this.lobby.guideTo(h.id);
        x.kit.toast(LOBBY_TEXT.robotGuide(h.name), 'info', 3200);
        x.close();
      });
      list.appendChild(b);
    }
    x.panel.body.appendChild(list);
    x.panel.text(LOBBY_TEXT.robotControls, 'mk-exp-small');
    const p = this.robot.position;
    const pp = x.kit.playerPos();
    const dx = pp.x - p.x;
    const dz = pp.z - p.z;
    const d = Math.hypot(dx, dz) || 1;
    x.focus({ pos: [p.x + (dx / d) * 2.2, 1.55, p.z + (dz / d) * 2.2], target: [p.x, 1.05, p.z] }, 0.9);
    x.setOrbitLimits(1.4, 4);
    this.robot.lookAt(pp.x, this.robot.position.y, pp.z);
  }
  update(): void {}
  exit(): void {}
}

// ───────── 로비 ─────────

export class Lobby implements Hall {
  readonly id = 'lobby' as const;
  readonly name = LOBBY_TEXT.name;
  readonly color = LOBBY_COLOR;
  doors: Door[] = [];
  /** 둥근 벽 문 사이의 「머스크가 한 말」 패널(연표 전시대의 명언 탭이 카메라로 비춘다) */
  quoteWall: QuoteWall | null = null;
  private minis: Mini[] = [];
  private kit: HallKit | null = null;
  private orbiters: { obj: THREE.Object3D; r: number; speed: number; phase: number; tilt: THREE.Quaternion; spin?: boolean }[] = [];
  private flame: Flame | null = null;
  private dust: Particles | null = null;
  private guide: { dots: FlowDots; until: number } | null = null;
  private t = 0;

  build(kit: HallKit): void {
    this.kit = kit;
    const doors: DoorSpec[] = HALLS.map((h, i) => ({ to: h.id, label: h.short, kicker: `${i + 1}관`, color: h.color, angle: doorAngle(i), width: 2.6, height: 3.8 }));
    doors.push({ to: 'home', label: LOBBY_TEXT.exitLabel, kicker: LOBBY_TEXT.exitKicker, color: 0xcfd8e6, angle: EXIT_ANGLE, width: 2.4, height: 3.4, verb: '홈으로 나가기' });
    const room = kit.room({ shape: 'round', radius: R, height: H, color: LOBBY_COLOR, color2: 0xbfd6ff, dome: 5.5, pillarEvery: 3.6, doors, sky: 'space', skyBrightness: 0.75, reflect: 0.6, tile: 1.6 });
    this.doors = room.doors;
    kit.shadowBudget = 2;

    // ── 가운데 연표 조형물 ──
    const sculpt = new THREE.Group();
    // 2단 둥근 단
    const step = (r: number, h: number, y: number): void => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.04, h, 96), darkMetal({ color: 0x161a21, rough: 0.25 }));
      m.position.y = y + h / 2;
      m.receiveShadow = m.castShadow = true;
      sculpt.add(m);
      const edge = new THREE.Mesh(new THREE.TorusGeometry(r + 0.01, 0.018, 6, 128), emissive(LOBBY_COLOR, 3.5));
      edge.rotation.x = Math.PI / 2;
      edge.position.y = y + h - 0.01;
      sculpt.add(edge);
    };
    step(3.4, 0.18, 0);
    step(2.5, 0.18, 0.18);
    // 투사기 기둥 + 빛 고리
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 0.7, 48), darkMetal({ color: 0x1d222a, rough: 0.2 }));
    col.position.y = 0.36 + 0.35;
    col.castShadow = true;
    sculpt.add(col);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.4, 48), emissive(0x9cc8ff, 4));
    lens.rotation.x = -Math.PI / 2;
    lens.position.y = 1.065;
    sculpt.add(lens);
    const up = lightCone(1.3, 0.45, 0x8fc2ff, 0.35, 1.4);
    up.rotation.x = Math.PI;
    up.position.y = 1.07;
    up.layers.set(LAYER_NO_REFLECT);
    if (!kit.bright) sculpt.add(up);
    // 지구
    const EY = 3.3;
    const globe = earth(1.45);
    globe.object.position.y = EY;
    globe.object.rotation.z = 0.41; // 자전축 기울기
    sculpt.add(globe.object);
    this.minis.push(globe);
    // 궤도 고리 2개 + 로켓·위성
    const orbitMat = emissive(0x8fc2ff, 1.6);
    const tilts = [new THREE.Euler(0.35, 0, 0.2), new THREE.Euler(-0.5, 0.6, -0.25)];
    tilts.forEach((e, k) => {
      const q = new THREE.Quaternion().setFromEuler(e);
      const rr = k === 0 ? 2.25 : 2.7;
      const ringM = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.008, 6, 160), orbitMat);
      ringM.rotation.x = Math.PI / 2;
      const holder = new THREE.Group();
      holder.quaternion.copy(q);
      holder.position.y = EY;
      holder.add(ringM);
      sculpt.add(holder);
    });
    const rocket = miniRocket();
    rocket.object.scale.setScalar(0.38);
    const rocketHolder = new THREE.Group();
    rocketHolder.add(rocket.object);
    rocket.object.rotation.z = -Math.PI / 2; // 궤도 방향으로 눕힘
    rocket.object.position.set(0, 0, 0);
    this.flame = new Flame({ length: 0.5, radius: 0.025, core: 0xd8ecff, outer: 0x4f8dff, diamonds: 4 });
    this.flame.rotation.z = -Math.PI / 2;
    this.flame.position.set(-0.03, 0, 0);
    rocketHolder.add(this.flame);
    sculpt.add(rocketHolder);
    this.orbiters.push({ obj: rocketHolder, r: 2.25, speed: 0.32, phase: 0, tilt: new THREE.Quaternion().setFromEuler(tilts[0]!) });
    for (let i = 0; i < 4; i++) {
      const s = miniSatellite();
      s.object.scale.setScalar(0.28);
      s.object.children.forEach((c) => {
        if (c.position.y > 0.4 && c.position.y < 0.5) c.visible = false; // 받침 막대 숨김
      });
      const holder = new THREE.Group();
      holder.add(s.object);
      s.object.position.y = -0.25;
      sculpt.add(holder);
      this.minis.push(s);
      this.orbiters.push({ obj: holder, r: 2.7, speed: 0.22, phase: (i / 4) * Math.PI * 2, tilt: new THREE.Quaternion().setFromEuler(tilts[1]!), spin: true });
    }
    // 바닥 연표 띠
    const half = RING_OUT + 0.3;
    const tl = new THREE.Mesh(
      new THREE.PlaneGeometry(half * 2, half * 2),
      new THREE.MeshBasicMaterial({ map: timelineTexture(half, kit.bright), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
    );
    tl.rotation.x = -Math.PI / 2;
    tl.position.y = 0.012;
    tl.renderOrder = 2;
    tl.userData.noAO = true;
    kit.root.add(tl);

    kit.station({
      id: 'timeline',
      title: LOBBY_TEXT.timelineTitle,
      pos: [0, 0],
      object: sculpt,
      pedestal: 'none',
      size: 3.4,
      collide: 3.5,
      reach: 6.6,
      bubbleY: 2.2,
      spot: false,
      verb: '연표 살펴보기',
      experience: new TimelineExperience(this)
    });
    // 지구를 비추는 조명(그림자 1개만)
    kit.spot({ target: [0, EY, 0], from: [5, H + 2.5, 6], intensity: 260, angle: 0.3, shadow: false, cone: true, coneOpacity: 0.07 });
    kit.spot({ target: [0, EY, 0], from: [-6, H + 2, -4], intensity: 140, angle: 0.3, color: 0xbad4ff, cone: false });
    kit.spot({ target: [0, 0.4, 0], from: [0.5, H + 3, 0.5], intensity: 420, angle: 0.55, shadow: true, cone: false });

    // ── 문 옆 미니어처 ──
    HALLS.forEach((h, i) => {
      const a = doorAngle(i) - 0.235;
      const rr = R - 1.25;
      const x = Math.cos(a) * rr;
      const z = Math.sin(a) * rr;
      const ped = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.85, 48), darkMetal({ color: 0x1a1e25, rough: 0.25 }));
      base.position.y = 0.425;
      base.castShadow = base.receiveShadow = true;
      ped.add(base);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.012, 6, 64), emissive(h.color, 4));
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.845;
      ped.add(rim);
      const foot = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.012, 6, 64), emissive(h.color, 3));
      foot.rotation.x = Math.PI / 2;
      foot.position.y = 0.04;
      ped.add(foot);
      const m = miniFor(h.icon, h.color);
      const s = h.icon === 'rocket' ? 0.9 : h.icon === 'satellite' ? 0.8 : 0.95;
      m.object.scale.multiplyScalar(s);
      m.object.position.y = 0.86;
      m.object.rotation.y = -a + Math.PI / 2 + 0.6;
      ped.add(m.object);
      ped.position.set(x, 0, z);
      kit.root.add(ped);
      this.minis.push(m);
      kit.collider.addCircle(x, z, 0.72);
      const pool = lightPool(1.3, h.color, 0.35);
      pool.position.set(x, 0.013, z);
      kit.root.add(pool);
      if (kit.quality === 'high') kit.spot({ target: [x, 1.2, z], from: [x * 0.86, H - 0.2, z * 0.86], color: 0xfff4e6, intensity: 55, angle: 0.24, cone: true, coneOpacity: 0.07 });
    });

    // ── 문 사이 벽: 머스크가 한 말 ──
    const gaps = Array.from({ length: 8 }, (_, j) => EXIT_ANGLE + Math.PI / 8 + (j * Math.PI) / 4);
    this.quoteWall = quoteWall(gaps, WALL_QUOTES, R - 0.2, kit.bright);
    kit.root.add(this.quoteWall.object);

    // ── 입구 안내판 ──
    const kiosk = new THREE.Group();
    const board = panelMesh({ title: LOBBY_TEXT.sign.title, body: LOBBY_TEXT.sign.body, kicker: LOBBY_TEXT.sign.kicker, color: LOBBY_COLOR, width: 2.0, ratio: 0.66 });
    board.position.y = 1.55;
    kiosk.add(board);
    for (const sx of [-0.75, 0.75]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.06), darkMetal());
      leg.position.set(sx, 0.45, -0.03);
      kiosk.add(leg);
    }
    const kx = -4.6;
    const kz = R - 5.2;
    kiosk.position.set(kx, 0, kz);
    kiosk.rotation.y = 0.55;
    kit.root.add(kiosk);
    kit.collider.addBox(kx, kz, 1.05, 0.15, kiosk.rotation.y);

    // ── 안내 로봇 ──
    const robot = guideRobot();
    this.minis.push(robot);
    robot.object.rotation.y = Math.PI * 0.85;
    kit.spot({ target: [3.6, 1.0, R - 5.6], from: [2.6, H - 0.4, R - 3.6], intensity: 70, angle: 0.22, cone: true, coneOpacity: 0.06 });
    kit.talk({ id: 'guide', title: LOBBY_TEXT.robotName, pos: [3.6, R - 5.6], object: robot.object, collide: 0.45, reach: 2.4, experience: new GuideExperience(this, robot.object), bubbleY: 1.95 });

    // ── 떠다니는 빛 먼지 ──
    this.dust = new Particles({ count: 160, kind: 'glow', color: 0x9cc4ff, life: [6, 11], size: [0.05, 0.03], rate: 18, velocity: [0, 0.12, 0], spread: 0.08, gravity: 0, drag: 0.05, radius: 11, opacity: 0.8 });
    this.dust.position.set(0, 1.5, 0);
    kit.root.add(this.dust);
    this.dust.burst(120, 0.3);
    // 가산 빛 먼지는 밝은 전시장에서 보이지 않고 그리기만 한다
    this.dust.visible = !kit.bright;

    kit.spawn(0, R - 4.3, Math.PI);
  }

  /** 안내 로봇: 플레이어 → 관 문까지 빛 점 길(12초) */
  guideTo(id: string): void {
    const kit = this.kit;
    const door = this.doors.find((d) => d.spec.to === id);
    if (!kit || !door) return;
    this.clearGuide();
    const p = kit.playerPos();
    const from = new THREE.Vector3(p.x, 0.08, p.z);
    const to = new THREE.Vector3(door.front.x, 0.08, door.front.z);
    // 가운데 조형물을 돌아가는 길
    const pts = [from];
    const mid = from.clone().add(to).multiplyScalar(0.5);
    if (mid.length() < RING_OUT + 1) {
      const side = mid.lengthSq() < 0.01 ? new THREE.Vector3(-(to.z - from.z), 0, to.x - from.x).normalize() : mid.clone().normalize();
      pts.push(side.multiplyScalar(RING_OUT + 1.6).setY(0.08));
    }
    pts.push(to);
    const hall = HALLS.find((h) => h.id === id);
    const dots = new FlowDots(new THREE.CatmullRomCurve3(pts), { count: 70, color: hall?.color ?? 0xffffff, size: 0.2, speed: 3.2 });
    kit.root.add(dots);
    this.guide = { dots, until: this.t + 14 };
  }

  private clearGuide(): void {
    if (!this.guide) return;
    this.guide.dots.removeFromParent();
    this.guide.dots.geometry.dispose();
    (this.guide.dots.material as THREE.Material).dispose();
    this.guide = null;
  }

  update(dt: number, t: number): void {
    this.t = t;
    for (const m of this.minis) m.tick?.(t, dt);
    for (const o of this.orbiters) {
      const a = o.phase + t * o.speed;
      const v = new THREE.Vector3(Math.cos(a) * o.r, 0, -Math.sin(a) * o.r).applyQuaternion(o.tilt);
      o.obj.position.set(v.x, 3.3 + v.y, v.z);
      // 진행 방향을 보게
      const tan = new THREE.Vector3(-Math.sin(a), 0, -Math.cos(a)).applyQuaternion(o.tilt);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(o.tilt);
      const m = new THREE.Matrix4().makeBasis(tan, up, tan.clone().cross(up));
      o.obj.quaternion.setFromRotationMatrix(m);
      if (o.spin) o.obj.rotateX(Math.sin(t + o.phase) * 0.2);
    }
    this.flame?.update(dt, t);
    this.dust?.update(dt);
    if (this.guide) {
      this.guide.dots.update(dt);
      if (t > this.guide.until) this.clearGuide();
    }
  }

  dispose(): void {
    this.clearGuide();
    this.minis = [];
    this.orbiters = [];
    this.quoteWall = null;
    this.kit = null;
  }
}

export function createLobby(): Hall {
  return new Lobby();
}
