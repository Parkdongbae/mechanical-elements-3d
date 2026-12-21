// 전시대 phone-fold-hinge: 접히는 전화의 크게 키운 여닫이 모형(왼쪽, 실물 비례)과 힌지 자리를 더 크게 키운 단면판(오른쪽).
// 슬라이더로 접고 펴면 두 쪽 지지판이 돌고, 단면판에서는 구동축 4개가 함께 돌며 화면 층이 물방울 꼴로 말려 들어간다.
// 「꺾어 접기」를 고르면 같은 화면이 한 점에서 꺾여 힘(빨강)이 한 곳에 몰리는 것을 견준다. 숫자(반지름·횟수·유리 두께)는 쓰지 않는다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import type { Ctx } from '../common';
import { canvasTex, person, smooth, tagSheet, type TagItem } from '../common';
import { NOW } from '../data';
import { FoldRig, heat, type FoldSpec } from './foldRig';
import { PH, SPOTS, clamp, type Disp } from './nowCommon';
import { FONT, roundRect } from '../../../../musk/kit/text';

const S = SPOTS.hinge;
/** 큰 전화기: 가운데 x, 피벗(접히는 줄) 높이 */
const PHONE_X = -1.55;
const PHONE_Y = PH + 0.0215;
/** 단면판: 가운데 x, 피벗 줄 높이, z */
const SEC_X = 1.2;
const SEC_Y = PH + 1.2;
const SEC_K = 1.18;
const SEC_Z = -0.25;

const PHONE_SPEC: FoldSpec = {
  W: 0.9,
  vh: 0.0212,
  filmT: 0.002,
  scrT: 0.0035,
  depth: 1.98,
  round: { p: 0.032, pivotV: 0, k: 0.018 },
  kink: { p: 0.032, pivotV: 0, k: 0.018 },
  tip: 0.8
};
const SEC_SPEC: FoldSpec = {
  W: 0.85,
  vh: 0.07,
  filmT: 0.025,
  scrT: 0.03,
  depth: 0.14,
  round: { p: 0.17, pivotV: 0, k: 0.3 },
  kink: { p: 0.012, pivotV: 0.07, k: 0.03 },
  tip: 0.8
};

/** 화면 그림(로고·글자 없이 색 칸만) */
function screenTex(): THREE.CanvasTexture {
  return canvasTex(1024, 1024, (g) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, 1024, 1024);
    const bg = g.createLinearGradient(8, 8, 1016, 1016);
    bg.addColorStop(0, '#12385e');
    bg.addColorStop(0.5, '#1f8aa8');
    bg.addColorStop(1, '#3fd0c4');
    g.fillStyle = bg;
    g.fillRect(10, 10, 1004, 1004);
    g.fillStyle = 'rgba(255,255,255,0.14)';
    g.beginPath();
    g.arc(300, 330, 230, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(760, 640, 300, 0, Math.PI * 2);
    g.fill();
    // 색 칸(앱 모양)
    const cols = ['#ff7a59', '#ffd166', '#06d6a0', '#7aa7ff', '#c77dff', '#f4f4f8', '#ff5d8f', '#8be9fd'];
    for (let r = 0; r < 4; r++)
      for (let k = 0; k < 8; k++) {
        g.fillStyle = cols[(r * 3 + k) % cols.length]!;
        roundRect(g, 70 + k * 112, 760 + r * 52 - (r > 1 ? 0 : 0), 80, 40, 12);
        g.fill();
      }
    g.fillStyle = 'rgba(255,255,255,0.9)';
    roundRect(g, 120, 120, 380, 90, 30);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.55)';
    roundRect(g, 120, 240, 780, 60, 24);
    g.fill();
  });
}

/** 단면판 위 화면 층(가늘고 긴 띠 — 가로로 흐르는 색) */
function stripTex(): THREE.CanvasTexture {
  return canvasTex(1024, 64, (g) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, 1024, 64);
    const bg = g.createLinearGradient(0, 0, 1024, 0);
    bg.addColorStop(0, '#2f8fff');
    bg.addColorStop(0.5, '#35e0d0');
    bg.addColorStop(1, '#8b7bff');
    g.fillStyle = bg;
    g.fillRect(6, 6, 1012, 52);
  });
}

function gearGeo(r: number, depth: number, teeth = 12): THREE.ExtrudeGeometry {
  const sh = new THREE.Shape();
  const ro = r * 1.1;
  const ri = r * 0.9;
  const n = teeth * 4;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const q = i % 4;
    const rad = q === 1 || q === 2 ? ro : ri;
    const x = Math.cos(a) * rad;
    const y = Math.sin(a) * rad;
    if (i === 0) sh.moveTo(x, y);
    else sh.lineTo(x, y);
  }
  sh.closePath();
  const hole = new THREE.Path();
  hole.absarc(r * 0.45, 0, r * 0.2, 0, Math.PI * 2, true);
  sh.holes.push(hole);
  const hub = new THREE.Path();
  hub.absarc(0, 0, r * 0.12, 0, Math.PI * 2, true);
  sh.holes.push(hub);
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 4 });
  g.translate(0, 0, -depth / 2);
  return g;
}

function boardTex(): THREE.CanvasTexture {
  const T = NOW.foldHinge;
  return canvasTex(1536, 1050, (g) => {
    g.textBaseline = 'alphabetic';
    const bg = g.createLinearGradient(0, 0, 0, 1050);
    bg.addColorStop(0, '#12202f');
    bg.addColorStop(1, '#0a121c');
    g.fillStyle = bg;
    roundRect(g, 0, 0, 1536, 1050, 40);
    g.fill();
    g.strokeStyle = 'rgba(120,200,255,0.12)';
    g.lineWidth = 2;
    for (let x = 60; x < 1536; x += 60) {
      g.beginPath();
      g.moveTo(x, 20);
      g.lineTo(x, 1030);
      g.stroke();
    }
    for (let y = 60; y < 1050; y += 60) {
      g.beginPath();
      g.moveTo(20, y);
      g.lineTo(1516, y);
      g.stroke();
    }
    g.fillStyle = '#9fd8ff';
    g.font = `800 40px ${FONT}`;
    g.textAlign = 'left';
    g.fillText(T.board.title, 56, 82);
    g.fillStyle = '#7f93a8';
    g.font = `700 28px ${FONT}`;
    g.fillText(T.board.scale, 56, 124);
    // 층 범례(왼쪽 아래)
    const items: [string, string][] = [
      ['#35e0d0', T.board.layers[0]!],
      ['#c9d0d8', T.board.layers[1]!],
      ['#7e8791', T.board.layers[2]!]
    ];
    items.forEach(([c, t], i) => {
      g.fillStyle = c;
      roundRect(g, 56, 920 + i * 40 - 28, 44, 24, 6);
      g.fill();
      g.fillStyle = '#d9e6f2';
      g.font = `700 28px ${FONT}`;
      g.fillText(t, 116, 920 + i * 40 - 6);
    });
    // 늘어남·줄어듦 범례(오른쪽 아래)
    g.fillStyle = '#ff5a4a';
    roundRect(g, 1000, 892, 44, 24, 6);
    g.fill();
    g.fillStyle = '#d9e6f2';
    g.fillText(T.legend[0]!, 1060, 914);
    g.fillStyle = '#4f8dff';
    roundRect(g, 1000, 932, 44, 24, 6);
    g.fill();
    g.fillStyle = '#d9e6f2';
    g.fillText(T.legend[1]!, 1060, 954);
  });
}

export const HINGE_W = S.hw * 2;
export const HINGE_D = S.hd * 2;

export function buildHinge(c: Ctx): Disp {
  const g = new THREE.Group();
  g.name = 'now-hinge';
  const root = new THREE.Group();
  g.add(root);
  const sx = S.x;
  const sz = S.z;

  // ── 재질(이 전시대 것) ──
  const mats = {
    plate: new THREE.MeshStandardMaterial({ color: 0x4a515b, metalness: 0.55, roughness: 0.38 }),
    film: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.42 }),
    display: new THREE.MeshBasicMaterial({ map: screenTex(), vertexColors: true, toneMapped: false })
  };
  const secMats = {
    plate: new THREE.MeshStandardMaterial({ color: 0x7e8791, metalness: 0.6, roughness: 0.34 }),
    film: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.42 }),
    display: new THREE.MeshBasicMaterial({ map: stripTex(), vertexColors: true, toneMapped: false })
  };

  // ── 큰 전화기(실물 비례) ──
  const phone = new FoldRig(PHONE_SPEC, mats);
  phone.group.position.set(PHONE_X, PHONE_Y, 0);
  root.add(phone.group);
  // 힌지 덮개(접히는 줄 아래, 단면 쪽 끝은 열어 둔다 — 속이 보이게)
  const cover = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.045, PHONE_SPEC.depth - 0.02), c.P.get('hinge:cover', () => new THREE.MeshStandardMaterial({ color: 0x23272d, metalness: 0.6, roughness: 0.4 })));
  cover.position.set(sx + PHONE_X, PHONE_Y - 0.0345, sz);
  c.statics.add(cover);

  // ── 확대 단면판 ──
  const sec = new FoldRig(SEC_SPEC, secMats, true);
  sec.group.position.set(SEC_X, SEC_Y, SEC_Z);
  sec.group.scale.setScalar(SEC_K);
  root.add(sec.group);
  // 판(뒤판)과 틀
  const board = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 2.31), new THREE.MeshBasicMaterial({ map: boardTex(), toneMapped: false }));
  board.position.set(SEC_X, SEC_Y + 0.14, SEC_Z - 0.1);
  root.add(board);
  const frameMat = c.P.get('hinge:frame', () => new THREE.MeshStandardMaterial({ color: 0x2b3038, metalness: 0.6, roughness: 0.4 }));
  const fw = 3.34;
  const fh = 2.35;
  for (const [w, h, x, y] of [
    [fw, 0.05, 0, fh / 2],
    [fw, 0.05, 0, -fh / 2],
    [0.05, fh, fw / 2, 0],
    [0.05, fh, -fw / 2, 0]
  ] as const) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.07), frameMat);
    m.position.set(sx + SEC_X + x, SEC_Y + 0.14 + y, sz + SEC_Z - 0.1);
    c.statics.add(m);
  }
  // 받침 다리 두 개
  for (const lx of [-1.3, 1.3]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, SEC_Y + 0.14 - fh / 2 - PH, 0.1), frameMat);
    leg.position.set(sx + SEC_X + lx, PH + (SEC_Y + 0.14 - fh / 2 - PH) / 2, sz + SEC_Z - 0.16);
    c.statics.add(leg);
  }
  // 구동축 4개(맞물린 톱니바퀴 — 접힘 각도에 따라 번갈아 돈다)
  const gp = 0.36;
  const gr = (gp * 2) / 3 / 2;
  const gearMat = c.P.get('hinge:gear', () => new THREE.MeshStandardMaterial({ color: 0xc9a050, metalness: 0.75, roughness: 0.32 }));
  const gears: THREE.Mesh[] = [];
  const gx = [-gp, -gp / 3, gp / 3, gp];
  gx.forEach((x, i) => {
    const m = new THREE.Mesh(gearGeo(gr, SEC_SPEC.depth), gearMat);
    m.position.set(x, -0.52, 0);
    m.rotation.z = i % 2 ? Math.PI / 12 : 0;
    sec.group.add(m);
    gears.push(m);
  });
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.42, 0.02), frameMat);
  back.position.set(sx + SEC_X, SEC_Y - 0.52 * SEC_K, sz + SEC_Z - 0.1);
  back.scale.setScalar(SEC_K);
  c.statics.add(back);

  // 크기를 가늠하는 사람 인형
  const man = person(c.M.mannequin, 1.7);
  // 단면 판 앞을 가리지 않게 전화기 모형 왼쪽 뒤에 세운다
  man.position.set(sx + PHONE_X - 0.95, PH, sz - 0.9);
  c.statics.add(man);

  // ── 확대 표시(고리 + 선) ──
  const ringMat = c.M.glow;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.008, 6, 40), ringMat);
  ring.position.set(sx + PHONE_X, PHONE_Y, sz + PHONE_SPEC.depth / 2 + 0.01);
  c.statics.add(ring);
  const lp: number[] = [];
  const rx = PHONE_X + 0.15;
  const ry = PHONE_Y;
  const rz = PHONE_SPEC.depth / 2 + 0.01;
  lp.push(rx, ry + 0.02, rz, SEC_X - 1.62, SEC_Y + 0.4, SEC_Z, rx, ry - 0.02, rz, SEC_X - 1.62, SEC_Y - 0.62, SEC_Z);
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(lp), 3));
  const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x19b7a8, transparent: true, opacity: 0.8 }));
  root.add(lines);

  // ── 이름표 ──
  const T = NOW.foldHinge;
  const tags: TagItem[] = [
    { text: T.scale, pos: [PHONE_X, PH + 0.28, 1.35], pitch: 0.0 },
    { text: T.tags.phone, pos: [PHONE_X, PH + 1.15, 0] },
    { text: T.tags.gears, pos: [SEC_X, SEC_Y - 0.85, SEC_Z + 0.3] },
    { text: T.tags.zoom, pos: [SEC_X - 0.9, SEC_Y + 1.42, SEC_Z - 0.04] }
  ];
  const tagM = tagSheet(tags, 0.1);
  tagM.position.set(0, 0, 0);
  root.add(tagM);

  // ── 움직임 ──
  const st = { f: 0, kink: 0, kinkTarget: 0 };
  const demo = { on: false, t: 0 };
  const apply = (): void => {
    phone.setState(st.f, 0);
    sec.setState(st.f, st.kink);
    const phi = sec.phi();
    gears.forEach((m, i) => {
      const dir = i % 2 === 0 ? -1 : 1;
      m.rotation.z = dir * phi + (i % 2 ? Math.PI / 12 : 0);
    });
  };
  apply();

  const exp = new HingeExperience(g, st, demo, apply, sec);
  return {
    object: g,
    experience: exp,
    update(dt) {
      const d = st.kinkTarget - st.kink;
      if (Math.abs(d) > 1e-3) {
        st.kink += d * Math.min(1, dt * 6);
        apply();
      }
      if (demo.on) {
        demo.t += dt;
        const k = smooth(0.3, 2.4, demo.t) * 1 - smooth(3.3, 5.4, demo.t) * 0.55;
        st.f = clamp(k, 0, 1);
        apply();
        exp.sync();
        if (demo.t > 6) {
          demo.on = false;
          exp.demoDone();
        }
      }
    },
    dispose() {
      phone.dispose();
      sec.dispose();
      void heat;
    }
  };
}

class HingeExperience implements Experience {
  private slider: { set(v: number): void } | null = null;
  private meter: { set(k: number, text?: string): void } | null = null;
  private note: HTMLElement | null = null;

  constructor(
    private obj: THREE.Group,
    private st: { f: number; kink: number; kinkTarget: number },
    private demo: { on: boolean; t: number },
    private apply: () => void,
    private sec: FoldRig
  ) {}

  /** 데모 중 슬라이더·계기 맞추기 */
  sync(): void {
    this.slider?.set(Math.round(this.st.f * 100));
    this.refresh();
  }
  demoDone(): void {
    this.refresh();
  }

  private refresh(): void {
    const e = this.sec.maxEps;
    const T = NOW.foldHinge;
    // 둥글게 말 때 0.15 안팎, 꺾으면 1 이상 → 계기 0~1
    const k = clamp(e / 0.9, 0, 1);
    this.meter?.set(k, k < 0.05 ? T.meterNone : k < 0.5 ? T.meterSpread : T.meterPoint);
    if (this.note) this.note.textContent = this.st.kinkTarget > 0.5 ? T.noteKink : T.noteRound;
  }

  enter(x: ExperienceCtx): void {
    const T = NOW.foldHinge;
    x.panel.title(T.title, T.kicker);
    x.panel.text([T.desc[0]!]);
    this.slider = x.panel.slider({
      label: T.slider,
      min: 0,
      max: 100,
      step: 1,
      value: Math.round(this.st.f * 100),
      ends: [T.ends[0]!, T.ends[1]!],
      format: (v) => `${v}%`,
      onInput: (v) => {
        this.demo.on = false;
        this.st.f = v / 100;
        this.apply();
        this.refresh();
      }
    });
    x.panel.choices(
      [T.modes[0]!, T.modes[1]!],
      (i) => {
        this.st.kinkTarget = i;
        sfx('blip', 0.5);
      },
      this.st.kinkTarget > 0.5 ? 1 : 0
    );
    this.meter = x.panel.meter(T.meter);
    this.note = x.panel.text('', 'mk-exp-note');
    x.panel.text([T.desc[1]!]);
    x.panel.button(T.demo, () => {
      this.st.f = 0;
      this.demo.on = true;
      this.demo.t = 0;
      this.apply();
      sfx('whoosh', 0.4);
    });
    x.panel.text([T.desc[2]!], 'mk-exp-note');
    x.panel.text(T.scale, 'mk-exp-note');
    this.refresh();
    const w = this.obj.localToWorld(new THREE.Vector3(0.6, 0, 0));
    x.focus({ pos: [w.x - 0.2, PH + 3.7, w.z + 3.7], target: [w.x + 0.1, PH + 0.8, w.z - 0.6] }, 1.1);
    x.setOrbitLimits(3, 10);
    // 들어서면 한 번 접어 보여 준다
    this.demo.on = true;
    this.demo.t = 0;
    this.st.f = 0;
    this.apply();
  }

  update(): void {}

  exit(): void {
    this.demo.on = false;
    this.st.f = 0;
    this.st.kinkTarget = 0;
    this.st.kink = 0;
    this.apply();
    this.slider = null;
    this.meter = null;
    this.note = null;
  }
}
