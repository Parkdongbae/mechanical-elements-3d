// 정주영 박물관 로비(PRD 3-0): 둥근 홀, 가운데 「한반도 산업 지도」 조형물 + 바닥 원형 연표 띠,
// 둘레 문 6개(관 주제색) + 문 옆 미니어처, 북쪽 벽 「현대 회사 나무」, 문 사이 벽의 「정주영이 한 말」,
// 출구, 안내 로봇, 안내판·조작법 안내판. 인물상·초상·로고 없음.
// 체험: 지도 앞 「연표 / 정주영이 한 말」 두 탭 창(공용 부품 kit/timeline), 회사 나무(회사 → 관 문에 불).

import * as THREE from 'three';
import type { Experience, ExperienceCtx, Hall } from '../musk/types';
import type { HallKit } from '../musk/kit/hallkit';
import type { HallEntry } from '../musk/registry';
import type { Door, DoorSpec } from '../musk/kit/room';
import type { Mini } from '../musk/kit/minis';
import { buildTimelineUI, type TimelineContent, type TimelineUI } from '../musk/kit/timeline';
import { QUOTE_GOLD, quoteWall, type QuoteWall } from '../musk/kit/quoteWall';
import { darkMetal, emissive, gloss } from '../musk/kit/mats';
import { FONT, css, panelMesh } from '../musk/kit/text';
import { FlowDots, Particles, lightCone, lightPool } from '../musk/kit/fx';
import { LAYER_NO_REFLECT } from '../musk/kit/env';
import { BRIGHT } from '../musk/kit/theme';
import { sfx } from '../musk/kit/audio';
import { CHUNG_HALLS, CHUNG_LOBBY_COLOR } from './registry';
import { LOBBY_TEXT, QUOTES, TEXT, TIMELINE, TREE, WALL_QUOTES } from './lobbyData';
import { buildKoreaMap, type KoreaMap } from './koreaMap';
import { buildCompanyTree, type CompanyTree } from './companyTree';

const R = 16;
const H = 7.5;
const RING_IN = 4.3;
const RING_OUT = 5.5;
const EXIT_ANGLE = Math.PI / 2; // +z(남쪽) = 입구/출구
/** 문 자리(출구에서 45°씩, 북쪽 한 칸은 회사 나무) */
const DOOR_SLOTS = [1, 2, 3, 5, 6, 7];
const TREE_ANGLE = EXIT_ANGLE + Math.PI; // 북쪽
const MAP_R = 3.25;
const MAP_TOP = 1.0;

const hallColor = (id: string | null | undefined): number | undefined => CHUNG_HALLS.find((h) => h.id === id)?.color;

/**
 * 벽 명언 칸의 우리말 본문을 낱말(띄어쓰기) 단위로 미리 줄을 나눈다 — 키트의 줄바꿈은 한글을 글자마다 끊어
 * 「직원/들에게」처럼 낱말 가운데서 줄이 바뀌었다. 키트 칸의 글자 크기(58 px)·너비(768 px)로 재고, 줄마다 '\n' 을 넣는다
 * (키트는 '\n' 으로 먼저 나누므로 한 줄이 너비 안이면 더 끊지 않는다). 연표 창의 글(HTML)은 원래 문장을 그대로 쓴다.
 */
function wallQuoteLines(): typeof QUOTES {
  const g = document.createElement('canvas').getContext('2d');
  if (!g) return QUOTES;
  g.font = `900 58px ${FONT}`;
  const maxW = (1024 - 196 - 60) * 0.95;
  return QUOTES.map((q) => {
    const lines: string[] = [];
    let line = '';
    for (const w of q.ko.split(/\s+/)) {
      const test = line ? `${line} ${w}` : w;
      if (line && g.measureText(test).width > maxW) {
        lines.push(line);
        line = w;
      } else line = test;
    }
    if (line) lines.push(line);
    return { ...q, ko: lines.join('\n') };
  });
}

function doorAngle(i: number): number {
  return EXIT_ANGLE + (DOOR_SLOTS[i]! / 8) * Math.PI * 2;
}

/** 연표 사건의 띠 위 각도: 들어와서 보는 쪽(남쪽)에서 시작해 시계 반대로 */
export function eventAngle(i: number): number {
  const a0 = EXIT_ANGLE + 0.3;
  const span = Math.PI * 2 - 0.6;
  return a0 - (i / (TIMELINE.length - 1)) * span;
}

const CONTENT: TimelineContent = {
  timeline: TIMELINE,
  quotes: QUOTES,
  text: LOBBY_TEXT,
  quoteColor: (q) => hallColor(q.hall) ?? QUOTE_GOLD
};

/** 바닥 연표 띠 텍스처 */
function timelineTexture(half: number, bright: boolean): THREE.CanvasTexture {
  const S = 2048;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const k = S / 2 / half; // px / m
  const C = S / 2;
  const col = css(CHUNG_LOBBY_COLOR);
  g.beginPath();
  g.arc(C, C, RING_OUT * k, 0, Math.PI * 2);
  g.arc(C, C, RING_IN * k, 0, Math.PI * 2, true);
  const gr = g.createRadialGradient(C, C, RING_IN * k, C, C, RING_OUT * k);
  gr.addColorStop(0, bright ? 'rgba(200,140,40,0.30)' : 'rgba(170,110,30,0.42)');
  gr.addColorStop(0.5, bright ? 'rgba(230,190,120,0.16)' : 'rgba(70,45,15,0.22)');
  gr.addColorStop(1, bright ? 'rgba(200,140,40,0.30)' : 'rgba(170,110,30,0.42)');
  g.fillStyle = gr;
  g.fill();
  g.strokeStyle = col;
  g.shadowColor = col;
  g.shadowBlur = 18;
  for (const r of [RING_IN, RING_OUT]) {
    g.lineWidth = 6;
    g.beginPath();
    g.arc(C, C, r * k, 0, Math.PI * 2);
    g.stroke();
  }
  g.shadowBlur = 0;
  const rm = RING_IN + 0.3;
  const a0 = eventAngle(0);
  const a1 = eventAngle(TIMELINE.length - 1);
  g.strokeStyle = bright ? 'rgba(90,60,20,0.7)' : 'rgba(255,240,220,0.75)';
  g.lineWidth = 5;
  g.beginPath();
  g.arc(C, C, rm * k, a1, a0);
  g.stroke();
  // 10년마다 작은 눈금 대신 사건 점·연도·짧은 이름
  TIMELINE.forEach((ev, i) => {
    const a = eventAngle(i);
    const hc = css(hallColor(ev.hall) ?? (bright ? 0x8a6a3a : 0xe8dcc8));
    g.save();
    g.translate(C + Math.cos(a) * rm * k, C + Math.sin(a) * rm * k);
    g.fillStyle = hc;
    g.shadowColor = hc;
    g.shadowBlur = bright ? 0 : 18;
    g.beginPath();
    g.arc(0, 0, 12, 0, Math.PI * 2);
    g.fill();
    g.restore();
    g.save();
    g.translate(C + Math.cos(a) * (RING_IN + 0.66) * k, C + Math.sin(a) * (RING_IN + 0.66) * k);
    g.rotate(a - Math.PI / 2);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = bright ? BRIGHT.ink : '#ffffff';
    g.shadowColor = hc;
    g.shadowBlur = bright ? 0 : 12;
    g.font = `900 46px ${FONT}`;
    g.fillText(ev.year, 0, 0);
    g.shadowBlur = 0;
    g.font = `700 25px ${FONT}`;
    g.fillStyle = bright ? BRIGHT.inkSoft : '#e6dccb';
    g.fillText(ev.floor, 0, 0.36 * k);
    g.restore();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 바퀴로 굴러다니는 작은 안내 로봇(둥근 머리 화면, 안전모 띠 — 특정 제품 모양 아님) */
function guideRobot(): Mini {
  const g = new THREE.Group();
  const sway = new THREE.Group();
  g.add(sway);
  const white = gloss(0xf3f1ec, 0.25);
  const yellow = gloss(0xf5c518, 0.3);
  const dark = darkMetal({ color: 0x1d2128 });
  // 받침(바퀴 셋을 감춘 낮은 원통) + 고무 띠
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.16, 40), dark);
  base.position.y = 0.11;
  g.add(base);
  const bumper = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.025, 8, 48), darkMetal({ color: 0x0f1114, rough: 0.8 }));
  bumper.rotation.x = Math.PI / 2;
  bumper.position.y = 0.07;
  g.add(bumper);
  // 몸통(아래가 넓은 통) + 노란 띠
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.24, 0.6, 40), white);
  body.position.y = 0.49;
  body.castShadow = true;
  sway.add(body);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.212, 0.222, 0.06, 40), yellow);
  stripe.position.y = 0.4;
  sway.add(stripe);
  // 가슴 화면(작은 빛 막대)
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.02), emissive(CHUNG_LOBBY_COLOR, 3));
  chest.position.set(0, 0.6, 0.19);
  chest.rotation.x = -0.12;
  sway.add(chest);
  // 목 + 머리(둥근 화면)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.08, 20), dark);
  neck.position.y = 0.83;
  sway.add(neck);
  const head = new THREE.Group();
  head.position.y = 1.0;
  sway.add(head);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.17, 36, 24), white);
  shell.scale.set(1.15, 0.9, 1);
  head.add(shell);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.172, 36, 20, Math.PI * 0.2, Math.PI * 0.6, Math.PI * 0.28, Math.PI * 0.44), new THREE.MeshPhysicalMaterial({ color: 0x07090d, metalness: 0.5, roughness: 0.06, clearcoat: 1 }));
  face.scale.copy(shell.scale);
  head.add(face);
  const eyes: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.02, 4, 10), emissive(0xffc45e, 5));
    e.position.set(sx * 0.06, 0.01, 0.16);
    e.rotation.z = Math.PI / 2;
    head.add(e);
    eyes.push(e);
  }
  // 안전모 챙 같은 노란 띠
  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.018, 8, 40, Math.PI * 1.2), yellow);
  brim.rotation.x = Math.PI / 2;
  brim.rotation.z = -Math.PI * 0.1 + Math.PI / 2 - Math.PI * 0.6;
  brim.scale.set(1.15, 1, 1);
  brim.position.y = 0.07;
  head.add(brim);
  // 팔
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.2, 6, 12), white);
    arm.position.set(sx * 0.24, 0.55, 0.02);
    arm.rotation.z = sx * 0.18;
    sway.add(arm);
  }
  const pool = lightPool(0.65, CHUNG_LOBBY_COLOR, 0.45);
  g.add(pool);
  return {
    object: g,
    tick(t) {
      sway.rotation.z = Math.sin(t * 1.1) * 0.025;
      head.rotation.y = Math.sin(t * 0.6) * 0.25;
      const blink = t % 3.8 < 0.12 ? 0.2 : 1;
      for (const e of eyes) e.scale.x = blink;
    }
  };
}

// ───────── 체험: 연표 살펴보기(두 탭) ─────────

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
  private doorPulse: THREE.Mesh | null = null;

  constructor(private lobby: ChungLobby) {}

  enter(x: ExperienceCtx): void {
    this.x = x;
    x.panel.el.classList.add('mk-tl-exp');
    x.panel.title(TEXT.timelineTitle, TEXT.museum);
    this.ui = buildTimelineUI(x.panel.body, CONTENT, {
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
    x.setOrbitLimits(5, 16);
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
      const narrow = x.layer.clientWidth < 760;
      const k = narrow ? 0 : 0.9;
      const back = narrow ? 8.4 : 9.2;
      const tx = Math.cos(a) * slot.r + rx * k;
      const tz = Math.sin(a) * slot.r + rz * k;
      x.focus({ pos: [Math.cos(a) * back + rx * k, slot.y - (narrow ? 1.6 : 0.75), Math.sin(a) * back + rz * k], target: [tx, slot.y - (narrow ? 0.9 : 0), tz] }, first ? 1.1 : 0.9);
    } else {
      // 벽에 없는 말: 지도와 바닥 연표를 내려다본다
      x.focus({ pos: [0, 6.2, 10.5], target: [0, 0.8, 0] }, first ? 1.1 : 0.9);
    }
  }

  private select(i: number, first = false, force = false): void {
    const x = this.x;
    if (!x) return;
    if (i === this.idx && !first && !force) return;
    const ca = eventAngle(i) + 0.38;
    const ta = eventAngle(i);
    x.focus({ pos: [Math.cos(ca) * 10.5, 5.4, Math.sin(ca) * 10.5], target: [Math.cos(ta) * 2.6, 0.9, Math.sin(ta) * 2.6] }, first ? 1.1 : 0.8);
    if (i !== this.idx) sfx('blip', 0.7);
    this.idx = i;
    const ev = TIMELINE[i]!;
    const hall = CHUNG_HALLS.find((h) => h.id === ev.hall);
    this.ui?.setEvent(i, hall ? TEXT.timelineGo(hall.name) : TEXT.timelineNoHall, hall?.color ?? CHUNG_LOBBY_COLOR);
    const a = eventAngle(i);
    const rm = RING_IN + 0.3;
    this.marker.position.set(Math.cos(a) * rm, 0, Math.sin(a) * rm);
    const c = hall?.color ?? 0xffffff;
    ((this.marker.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial).emissive.set(c);
    ((this.beam!.material as THREE.ShaderMaterial).uniforms.uColor!.value as THREE.Color).set(c);
    this.clearPath();
    const door = hall ? (this.lobby.doors.find((d) => d.spec.to === hall.id) ?? null) : null;
    if (door) {
      const r = this.lobby.lightDoor(this.group, door, new THREE.Vector3(this.marker.position.x, 0.06, this.marker.position.z), c);
      this.path = r.path;
      this.doorPulse = r.pulse;
    }
  }

  private clearPath(): void {
    if (this.path) {
      this.group.remove(this.path);
      this.path.geometry.dispose();
      (this.path.material as THREE.Material).dispose();
      this.path = null;
    }
    if (this.doorPulse) {
      this.doorPulse.removeFromParent();
      this.doorPulse.geometry.dispose();
      (this.doorPulse.material as THREE.Material).dispose();
      this.doorPulse = null;
    }
  }

  update(dt: number, t: number): void {
    this.path?.update(dt);
    this.marker.rotation.y = t;
    if (this.doorPulse) (this.doorPulse.material as THREE.MeshBasicMaterial).opacity = 0.5 + 0.4 * Math.sin(t * 5);
  }

  exit(): void {
    this.clearPath();
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
    });
    this.group.removeFromParent();
    this.group = new THREE.Group();
    this.marker = new THREE.Group();
    this.ui = null;
    this.x = null;
  }
}

// ───────── 체험: 현대 회사 나무 ─────────

class TreeExperience implements Experience {
  private group = new THREE.Group();
  private path: FlowDots | null = null;
  private pulse: THREE.Mesh | null = null;
  private x: ExperienceCtx | null = null;

  constructor(private lobby: ChungLobby) {}

  enter(x: ExperienceCtx): void {
    this.x = x;
    x.kit.root.add(this.group);
    x.panel.title(TREE.expTitle, TEXT.museum);
    x.panel.text(TREE.expIntro);
    const go = document.createElement('p');
    go.className = 'mk-tl-go';
    const list = document.createElement('div');
    list.className = 'mk-exp-halls mk-tree-list';
    for (const gr of TREE.groups) {
      const head = document.createElement('p');
      head.className = 'mk-tree-group';
      head.style.setProperty('--mk-hc', css(gr.color));
      head.textContent = gr.group;
      list.appendChild(head);
      for (const c of gr.companies) {
        const hall = c.hall ? CHUNG_HALLS.find((h) => h.id === c.hall) : undefined;
        const b = document.createElement('button');
        b.type = 'button';
        b.style.setProperty('--mk-hc', css(hall?.color ?? gr.color));
        b.innerHTML = '<strong></strong><small></small>';
        b.querySelector('strong')!.textContent = c.name;
        b.querySelector('small')!.textContent = [c.detail ?? c.year, hall?.name].filter(Boolean).join(' · ');
        b.addEventListener('click', () => {
          sfx('blip', 0.7);
          list.querySelectorAll('button').forEach((o) => o.classList.toggle('is-on', o === b));
          go.textContent = hall ? TREE.expGo(hall.name) : TREE.expNoHall;
          this.light(hall);
        });
        list.appendChild(b);
      }
    }
    x.panel.body.appendChild(list);
    x.panel.body.appendChild(go);
    this.view();
    x.setOrbitLimits(3, 12);
  }

  private view(): void {
    const x = this.x;
    const t = this.lobby.tree;
    if (!x || !t) return;
    const a = t.angle;
    const narrow = x.layer.clientWidth < 760;
    const back = narrow ? 4.2 : 6.8;
    const rx = -Math.sin(a);
    const rz = Math.cos(a);
    const k = 0;
    x.focus({ pos: [Math.cos(a) * back + rx * k, t.y - (narrow ? 0.9 : 0.4), Math.sin(a) * back + rz * k], target: [Math.cos(a) * t.r + rx * k, t.y - (narrow ? 0.6 : 0.1), Math.sin(a) * t.r + rz * k] }, 1.0);
  }

  private light(hall: HallEntry | undefined): void {
    this.clear();
    const t = this.lobby.tree;
    if (!hall || !t) return;
    const door = this.lobby.doors.find((d) => d.spec.to === hall.id);
    if (!door) return;
    const from = new THREE.Vector3(Math.cos(t.angle) * (t.r - 1.2), 0.06, Math.sin(t.angle) * (t.r - 1.2));
    const r = this.lobby.lightDoor(this.group, door, from, hall.color);
    this.path = r.path;
    this.pulse = r.pulse;
  }

  private clear(): void {
    if (this.path) {
      this.path.removeFromParent();
      this.path.geometry.dispose();
      (this.path.material as THREE.Material).dispose();
      this.path = null;
    }
    if (this.pulse) {
      this.pulse.removeFromParent();
      this.pulse.geometry.dispose();
      (this.pulse.material as THREE.Material).dispose();
      this.pulse = null;
    }
  }

  update(dt: number, t: number): void {
    this.path?.update(dt);
    if (this.pulse) (this.pulse.material as THREE.MeshBasicMaterial).opacity = 0.5 + 0.4 * Math.sin(t * 5);
  }

  exit(): void {
    this.clear();
    this.group.removeFromParent();
    this.group = new THREE.Group();
    this.x = null;
  }
}

// ───────── 체험: 안내 로봇(말 걸기) ─────────

class GuideExperience implements Experience {
  constructor(
    private lobby: ChungLobby,
    private robot: THREE.Object3D
  ) {}
  enter(x: ExperienceCtx): void {
    x.panel.title(TEXT.robotName, TEXT.museum);
    x.panel.text(TEXT.robotHello);
    const list = document.createElement('div');
    list.className = 'mk-exp-halls';
    for (const h of CHUNG_HALLS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.style.setProperty('--mk-hc', css(h.color));
      b.innerHTML = `<strong></strong><small></small>`;
      b.querySelector('strong')!.textContent = h.name;
      b.querySelector('small')!.textContent = h.blurb;
      b.addEventListener('click', () => {
        this.lobby.guideTo(h.id);
        x.kit.toast(TEXT.robotGuide(h.name), 'info', 3200);
        x.close();
      });
      list.appendChild(b);
    }
    x.panel.body.appendChild(list);
    x.panel.text(TEXT.robotControls, 'mk-exp-small');
    const p = this.robot.position;
    const pp = x.kit.playerPos();
    const dx = pp.x - p.x;
    const dz = pp.z - p.z;
    const d = Math.hypot(dx, dz) || 1;
    x.focus({ pos: [p.x + (dx / d) * 2.3, 1.45, p.z + (dz / d) * 2.3], target: [p.x, 0.85, p.z] }, 0.9);
    x.setOrbitLimits(1.4, 4);
    this.robot.lookAt(pp.x, this.robot.position.y, pp.z);
  }
  update(): void {}
  exit(): void {}
}

// ───────── 로비 ─────────

export class ChungLobby implements Hall {
  readonly id = 'lobby' as const;
  readonly name = TEXT.name;
  readonly color = CHUNG_LOBBY_COLOR;
  doors: Door[] = [];
  quoteWall: QuoteWall | null = null;
  tree: CompanyTree | null = null;
  private minis: Mini[] = [];
  private map: KoreaMap | null = null;
  private kit: HallKit | null = null;
  private dust: Particles | null = null;
  private halo: THREE.Mesh | null = null;
  private guide: { dots: FlowDots; until: number } | null = null;
  private t = 0;

  build(kit: HallKit): void {
    this.kit = kit;
    const doors: DoorSpec[] = CHUNG_HALLS.map((h, i) => ({ to: h.id, label: h.short, kicker: `${i + 1}관`, color: h.color, angle: doorAngle(i), width: 2.6, height: 3.8 }));
    doors.push({ to: 'home', label: TEXT.exitLabel, kicker: TEXT.exitKicker, color: 0xe8dcc8, angle: EXIT_ANGLE, width: 2.4, height: 3.4, verb: '홈으로 나가기' });
    const room = kit.room({ shape: 'round', radius: R, height: H, color: CHUNG_LOBBY_COLOR, color2: 0xffe2b0, dome: 5.5, pillarEvery: 3.6, doors, reflect: 0.55, tile: 1.6 });
    this.doors = room.doors;
    kit.shadowBudget = 2;

    // ── 가운데: 한반도 산업 지도 ──
    const map = buildKoreaMap({ R: MAP_R, top: MAP_TOP, bright: kit.bright, color: CHUNG_LOBBY_COLOR, text: TEXT.map });
    this.map = map;
    kit.station({
      id: 'timeline',
      title: TEXT.timelineTitle,
      pos: [0, 0],
      object: map.object,
      pedestal: 'none',
      size: MAP_R,
      collide: MAP_R + 0.45,
      reach: MAP_R + 2.5,
      bubbleY: 2.0,
      spot: false,
      verb: '연표 살펴보기',
      experience: new TimelineExperience(this)
    });
    // 지도 위 매단 빛 고리(조형물이 멀리서도 보이게)
    const haloY = H + 0.9;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.05, 10, 128), emissive(CHUNG_LOBBY_COLOR, kit.bright ? 1.6 : 3.4));
    halo.rotation.x = Math.PI / 2;
    halo.position.y = haloY;
    kit.root.add(halo);
    this.halo = halo;
    const halo2 = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.11, 10, 128), kit.bright ? new THREE.MeshStandardMaterial({ color: 0x3a3f48, metalness: 0.7, roughness: 0.35 }) : darkMetal({ color: 0x14171c }));
    halo2.rotation.x = Math.PI / 2;
    halo2.position.y = haloY + 0.1;
    kit.root.add(halo2);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.3;
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, H + 5.5 - haloY - 0.4, 6), darkMetal());
      wire.position.set(Math.cos(a) * 2.7, (haloY + H + 5.5) / 2 - 0.1, Math.sin(a) * 2.7);
      kit.root.add(wire);
    }
    if (!kit.bright) {
      const cone = lightCone(haloY - MAP_TOP, 3.1, 0xffd9a0, 0.06, 2.65);
      cone.position.y = haloY - 0.05;
      cone.layers.set(LAYER_NO_REFLECT);
      kit.root.add(cone);
    }
    kit.spot({ target: [0, MAP_TOP, 0], from: [3.5, H + 2.5, 5], intensity: 300, angle: 0.42, shadow: true, cone: false });
    kit.spot({ target: [0, MAP_TOP, 0], from: [-5, H + 2, -3.5], intensity: 140, angle: 0.4, color: 0xffe8c8, cone: false });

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

    // ── 문 옆 미니어처 ──
    CHUNG_HALLS.forEach((h, i) => {
      const a = doorAngle(i) - 0.235;
      const rr = R - 1.25;
      const x = Math.cos(a) * rr;
      const z = Math.sin(a) * rr;
      const ped = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.85, 48), kit.bright ? new THREE.MeshStandardMaterial({ color: BRIGHT.plinth, roughness: 0.5 }) : darkMetal({ color: 0x1a1e25, rough: 0.25 }));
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
      const m = h.mini!(h.color);
      const box = new THREE.Box3().setFromObject(m.object);
      const span = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
      m.object.scale.multiplyScalar(Math.min(1.1, 1.12 / span));
      m.object.position.y = 0.85;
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

    // ── 북쪽 벽: 현대 회사 나무 ──
    const tree = buildCompanyTree({ R, angle: TREE_ANGLE, width: 7.6, y: 3.05, halls: CHUNG_HALLS, lobbyColor: CHUNG_LOBBY_COLOR, bright: kit.bright });
    this.tree = tree;
    const tz = Math.sin(TREE_ANGLE) * (R - 3.6);
    const tx = Math.cos(TREE_ANGLE) * (R - 3.6);
    const treeHolder = new THREE.Group();
    treeHolder.add(tree.object);
    tree.object.position.x -= tx;
    tree.object.position.z -= tz;
    kit.station({
      id: 'tree',
      title: TREE.title,
      pos: [tx, tz],
      object: treeHolder,
      pedestal: 'none',
      size: 0.8,
      collide: 0,
      reach: 2.6,
      bubbleY: 1.9,
      spot: false,
      verb: TREE.verb,
      experience: new TreeExperience(this)
    });
    for (const dx of [-2.6, 0, 2.6]) {
      const a = TREE_ANGLE + dx / (R - 0.5);
      const fx = Math.cos(a) * (R - 0.6);
      const fz = Math.sin(a) * (R - 0.6);
      kit.spot({ target: [fx, tree.y, fz], from: [Math.cos(a) * (R - 4.5), H - 0.2, Math.sin(a) * (R - 4.5)], intensity: 45, angle: 0.42, color: 0xfff1dc, cone: false });
    }

    // ── 문 사이 벽: 정주영이 한 말(회사 나무 양옆 칸은 비운다) ──
    const gaps = Array.from({ length: 8 }, (_, j) => EXIT_ANGLE + Math.PI / 8 + (j * Math.PI) / 4).filter((a) => {
      const d = Math.abs(Math.atan2(Math.sin(a - TREE_ANGLE), Math.cos(a - TREE_ANGLE)));
      return d > Math.PI / 4;
    });
    this.quoteWall = quoteWall(gaps, WALL_QUOTES, R - 0.2, kit.bright, wallQuoteLines(), LOBBY_TEXT, CONTENT.quoteColor);
    kit.root.add(this.quoteWall.object);

    // ── 입구 안내판 두 개(박물관 소개 · 조작법) ──
    const kiosk = (spec: { kicker: string; title: string; body: string }, x: number, z: number, rot: number): void => {
      const k = new THREE.Group();
      const board = panelMesh({ title: spec.title, body: spec.body, kicker: spec.kicker, color: CHUNG_LOBBY_COLOR, width: 2.0, ratio: 0.66 });
      board.position.y = 1.55;
      k.add(board);
      for (const sx of [-0.75, 0.75]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.06), darkMetal());
        leg.position.set(sx, 0.45, -0.03);
        k.add(leg);
      }
      k.position.set(x, 0, z);
      k.rotation.y = rot;
      kit.root.add(k);
      kit.collider.addBox(x, z, 1.05, 0.15, rot);
    };
    // 소개 안내판은 입구 왼쪽 앞, 문 사이 벽 글(112.5°)을 보는 카메라 시선 밖에 둔다
    kiosk(TEXT.sign, -3.0, R - 8.4, 0.6);
    kiosk(TEXT.controls, -7.3, R - 7.4, 0.85);

    // ── 안내 로봇 ──
    const robot = guideRobot();
    this.minis.push(robot);
    robot.object.rotation.y = Math.PI * 0.85;
    kit.spot({ target: [3.6, 0.9, R - 5.6], from: [2.6, H - 0.4, R - 3.6], intensity: 70, angle: 0.22, cone: true, coneOpacity: 0.06 });
    kit.talk({ id: 'guide', title: TEXT.robotName, pos: [3.6, R - 5.6], object: robot.object, collide: 0.45, reach: 2.4, experience: new GuideExperience(this, robot.object), bubbleY: 1.7 });

    // ── 떠다니는 빛 먼지(어두운 전시장만) ──
    this.dust = new Particles({ count: 120, kind: 'glow', color: 0xffd9a0, life: [6, 11], size: [0.05, 0.03], rate: 14, velocity: [0, 0.1, 0], spread: 0.08, gravity: 0, drag: 0.05, radius: 11, opacity: 0.7 });
    this.dust.position.set(0, 1.5, 0);
    kit.root.add(this.dust);
    this.dust.burst(90, 0.3);
    this.dust.visible = !kit.bright;

    kit.spawn(0, R - 4.3, Math.PI);
  }

  /** from(바닥) → 문 앞까지 빛 점 길 + 문 앞 빛 웅덩이. 만든 것은 group 아래에 */
  lightDoor(group: THREE.Group, door: Door, from: THREE.Vector3, color: number): { path: FlowDots; pulse: THREE.Mesh } {
    const f = door.front;
    const to = new THREE.Vector3(f.x, 0.06, f.z);
    const mid = from.clone().add(to).multiplyScalar(0.5);
    const out = mid.clone().setY(0);
    if (out.lengthSq() < 0.01) out.set(-(to.z - from.z), 0, to.x - from.x);
    out.normalize().multiplyScalar(Math.max(mid.length(), RING_OUT + 1.5));
    out.y = 0.06;
    const path = new FlowDots(new THREE.CatmullRomCurve3([from, out, to]), { count: 46, color, size: 0.16, speed: 3 });
    group.add(path);
    const pulse = lightPool(2.2, color, 0.9);
    pulse.position.set(f.x, 0.02, f.z);
    group.add(pulse);
    return { path, pulse };
  }

  /** 안내 로봇: 플레이어 → 관 문까지 빛 점 길(14초) */
  guideTo(id: string): void {
    const kit = this.kit;
    const door = this.doors.find((d) => d.spec.to === id);
    if (!kit || !door) return;
    this.clearGuide();
    const p = kit.playerPos();
    const from = new THREE.Vector3(p.x, 0.08, p.z);
    const to = new THREE.Vector3(door.front.x, 0.08, door.front.z);
    const pts = [from];
    const mid = from.clone().add(to).multiplyScalar(0.5);
    if (mid.length() < RING_OUT + 1) {
      const side = mid.lengthSq() < 0.01 ? new THREE.Vector3(-(to.z - from.z), 0, to.x - from.x).normalize() : mid.clone().normalize();
      pts.push(side.multiplyScalar(RING_OUT + 1.6).setY(0.08));
    }
    pts.push(to);
    const hall = CHUNG_HALLS.find((h) => h.id === id);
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
    this.map?.tick(t);
    this.dust?.update(dt);
    if (this.halo) ((this.halo.material as THREE.MeshStandardMaterial).emissiveIntensity = (this.kit?.bright ? 1.6 : 3.4) * (0.9 + Math.sin(t * 0.8) * 0.1));
    if (this.guide) {
      this.guide.dots.update(dt);
      if (t > this.guide.until) this.clearGuide();
    }
  }

  dispose(): void {
    this.clearGuide();
    this.minis = [];
    this.quoteWall = null;
    this.tree = null;
    this.map = null;
    this.halo = null;
    this.kit = null;
  }
}

export function createChungLobby(): Hall {
  return new ChungLobby();
}

