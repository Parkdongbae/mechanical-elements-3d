// 전시대: 유조선 단면 — 반으로 가른 대형 유조선이 물통 위에 떠 있다(화물 탱크 칸막이·이중 선체·기관실·프로펠러·키·선교).
// 체험: 탱크를 채우거나 비우면 배의 무게와 무게중심이 바뀌어 물에 잠긴 깊이와 앞뒤 기울기가 바뀐다(부력 = 무게).
// 앞쪽 낮은 받침에 같은 비율로 줄인 운동장·버스·사람(크기 비교).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { type Ctx, boxPlinth, light, tagSheet, person, RUST } from '../common';
import { buildTanker, sectionPolygon, sectionPlate, hullGeometry, waterGeometry, type HullDims } from '../hull';
import { TEXT } from '../data';
import { mergeStatic } from '../../../../musk/kit/merge';
import { sfx } from '../../../../musk/kit/audio';

/** 탱크 경계(u): 0 = 기관실 앞 칸막이 … 5 = 선수 쪽 칸막이 */
const TANK_U = [0.2, 0.328, 0.456, 0.584, 0.712, 0.84];
const L = 8.4;
const PL_H = 0.62;

interface Tank {
  mesh: THREE.Mesh;
  /** 0~1 지금 채움 */
  fill: number;
  target: number;
  /** 탱크 가운데 u */
  u: number;
  /** 바닥 높이·채움 가능한 높이 */
  y0: number;
  h: number;
}

export interface SectionDisplay {
  update(dt: number, t: number): void;
}

export function buildSection(c: Ctx, pos: [number, number]): SectionDisplay {
  const kit = c.kit;
  const [px, pz] = pos;
  const tk = buildTanker({ L, half: true, key: c.P });
  const d = tk.d;
  // 물통 크기(물 좌표: 원점 = 받침 윗면의 물통 왼쪽 앞, z ≤ 0)
  const box = { x0: -0.5, x1: L + 0.95, z0: -(d.B / 2 + 0.38), wl: d.D * 0.98 };
  const root = new THREE.Group();
  root.position.set(px - L / 2 - 0.2, PL_H, pz + 0.35);
  kit.root.add(root);
  boxPlinth(c, px, pz, L / 2 + 0.9, 0.9, PL_H);

  // ── 속 구조(배와 함께 움직임)
  const inside = new THREE.Group();
  tk.body.add(inside);
  const P = c.P;
  const innerMat = P.get('sh:tankInner', () => new THREE.MeshStandardMaterial({ color: 0xb7bcc0, roughness: 0.7, metalness: 0.2, side: THREE.DoubleSide }));
  const bulkMat = P.get('sh:bulk', () => new THREE.MeshStandardMaterial({ color: 0xa56a4c, roughness: 0.65, metalness: 0.2, side: THREE.DoubleSide }));
  const engMat = P.get('sh:engine', () => new THREE.MeshStandardMaterial({ color: 0x4f7a6a, roughness: 0.45, metalness: 0.5 }));
  const inset = d.B * 0.055;
  const kin = d.D * 0.09;
  // 이중 선체 안벽(화물 구역)
  inside.add(new THREE.Mesh(hullGeometry(d, { side: 'port', u0: TANK_U[0]!, u1: TANK_U[5]!, inset, kin, segU: 30, segT: 12 }), innerMat));
  // 칸막이(겉 단면 전체)
  for (const u of TANK_U) {
    const x = u * L;
    inside.add(new THREE.Mesh(sectionPlate(sectionPolygon(d, u), x), bulkMat));
  }
  // 기관실 바닥판, 기관(6기통 덩어리), 축
  const eng = new THREE.Group();
  const block = new THREE.Mesh(new THREE.BoxGeometry(L * 0.07, d.D * 0.42, d.B * 0.2), engMat);
  block.position.set(L * 0.14, d.D * 0.42, -d.B * 0.16);
  eng.add(block);
  for (let i = 0; i < 6; i++) {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(d.D * 0.035, d.D * 0.035, d.D * 0.12, 12), engMat);
    cyl.position.set(L * 0.112 + i * L * 0.011, d.D * 0.69, -d.B * 0.16);
    eng.add(cyl);
  }
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(d.D * 0.022, d.D * 0.022, L * 0.1, 10), tk.mats.steel);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.set(L * 0.07, d.D * 0.24, -d.B * 0.02);
  eng.add(shaft);
  const flat = new THREE.Mesh(new THREE.BoxGeometry(L * 0.12, d.D * 0.02, d.B * 0.36), tk.mats.steel);
  flat.position.set(L * 0.14, d.D * 0.2, -d.B * 0.2);
  eng.add(flat);
  inside.add(eng);
  // 화물 탱크 기름(채움에 따라 높이가 바뀜)
  const oilMat = P.get('sh:oil', () => new THREE.MeshPhysicalMaterial({ color: 0x5a3712, roughness: 0.12, metalness: 0.1, clearcoat: 1, emissive: 0x2a1404, emissiveIntensity: 0.6 }));
  const tanks: Tank[] = [];
  for (let i = 0; i < 5; i++) {
    // data 의 0번 = 선수 쪽(1번 탱크)
    const a = TANK_U[4 - i]!;
    const b = TANK_U[5 - i]!;
    const um = (a + b) / 2;
    const poly = sectionPolygon(d, um, inset + 0.008, kin + 0.006).map(([z, y]) => [z, y] as [number, number]);
    // 위쪽 끝: 갑판 아래 3 cm
    const topY = d.D - 0.03;
    const sh = new THREE.Shape(poly.map(([z, y]) => new THREE.Vector2(z, Math.min(y, topY))));
    const len = (b - a) * L - 0.02;
    const g = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false, curveSegments: 4 });
    g.rotateY(-Math.PI / 2);
    // ExtrudeGeometry 는 +z 로 뽑는다 → rotateY(-π/2) 뒤 -x 로 뻗으므로 끝(b)에서 시작
    g.translate(b * L - 0.01, -(kin + 0.006), 0);
    const mesh = new THREE.Mesh(g, oilMat);
    mesh.position.y = kin + 0.006;
    inside.add(mesh);
    tanks.push({ mesh, fill: 1, target: 1, u: um, y0: kin + 0.006, h: topY - kin });
  }
  // 이름표(배와 함께)
  const T = TEXT.tanker.labels;
  const lab = tagSheet(
    [
      { text: T.tank, pos: [0.52 * L, d.D * 0.55, 0.05] },
      { text: T.bulk, pos: [TANK_U[3]! * L, d.D * 1.12, 0.05] },
      { text: T.double, pos: [0.45 * L, d.D * 0.04, 0.12] },
      { text: T.engine, pos: [0.13 * L, d.D * 0.85, 0.08] },
      { text: T.bridge, pos: [0.08 * L, d.D * 1.85, 0.12] },
      { text: T.prop, pos: [0.0 * L, d.D * 0.02, 0.3] },
      { text: T.rudder, pos: [-0.06 * L, d.D * 0.55, 0.2] },
      { text: T.bulb, pos: [1.02 * L, d.D * 0.02, 0.25] },
      { text: T.pipe, pos: [0.7 * L, d.D * 1.16, 0.05] }
    ],
    0.075
  );
  tk.group.add(lab);
  mergeStatic(tk.body, tanks.map((t) => t.mesh)); // 기름은 움직이므로 합치지 않는다
  root.add(tk.group);

  // ── 물
  const waterMat = P.get('sh:water', () => new THREE.MeshStandardMaterial({ color: 0x1f6fae, roughness: 0.08, metalness: 0.1, transparent: true, opacity: c.bright ? 0.26 : 0.3, side: THREE.DoubleSide, depthWrite: false }));
  const water = new THREE.Mesh(new THREE.BufferGeometry(), waterMat);
  water.renderOrder = 2;
  root.add(water);
  // 물통 테두리(유리 모서리 기둥)
  const frameM = c.M.frame;
  for (const [x, z] of [
    [box.x0, box.z0],
    [box.x1, box.z0],
    [box.x0, 0],
    [box.x1, 0]
  ] as const) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, box.wl + 0.06, 0.04), frameM);
    post.position.set(root.position.x + x, PL_H + (box.wl + 0.06) / 2, root.position.z + z);
    c.statics.add(post);
  }

  // ── 크기 비교(앞쪽 낮은 받침): 같은 비율(배 모형 : 실제 ≈ 1 : 40)
  const S = 1 / 40;
  const cx = px - 1.2;
  const cz = pz + 3.6;
  const CH = 0.32;
  boxPlinth(c, cx, cz, 1.75, 1.05, CH);
  const field = new THREE.Group();
  const fw = 105 * S;
  const fd = 68 * S;
  const grass = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.012, fd), P.get('sh:grass', () => new THREE.MeshStandardMaterial({ color: 0x3f8a3a, roughness: 0.9 })));
  grass.position.y = 0.006;
  field.add(grass);
  const lineM = P.get('sh:line', () => new THREE.MeshBasicMaterial({ color: 0xf4f4ee }));
  const ln = (w: number, dd: number, x: number, z: number): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.004, dd), lineM);
    m.position.set(x, 0.014, z);
    field.add(m);
  };
  ln(fw - 0.06, 0.012, 0, fd / 2 - 0.03);
  ln(fw - 0.06, 0.012, 0, -fd / 2 + 0.03);
  ln(0.012, fd - 0.06, fw / 2 - 0.03, 0);
  ln(0.012, fd - 0.06, -fw / 2 + 0.03, 0);
  ln(0.012, fd - 0.06, 0, 0);
  const circle = new THREE.Mesh(new THREE.TorusGeometry(9.15 * S, 0.006, 4, 40), lineM);
  circle.rotation.x = Math.PI / 2;
  circle.position.y = 0.014;
  field.add(circle);
  field.position.set(cx - 0.35, CH, cz);
  c.statics.add(field);
  // 버스(12 m)
  const bus = new THREE.Group();
  const busBody = new THREE.Mesh(new THREE.BoxGeometry(12 * S, 3.1 * S, 2.5 * S), P.get('sh:bus', () => new THREE.MeshStandardMaterial({ color: 0x2f8f5b, roughness: 0.5 })));
  busBody.position.y = (3.1 * S) / 2 + 0.006;
  bus.add(busBody);
  bus.position.set(cx + 1.35, CH, cz - 0.35);
  c.statics.add(bus);
  // 사람(1.7 m)
  const man = person(P.get('sh:person', () => new THREE.MeshStandardMaterial({ color: 0xffb347, roughness: 0.6 })), 1.7 * S);
  man.position.set(cx + 1.35, CH, cz + 0.25);
  c.statics.add(man);
  // 사람 둘레 표시 고리(너무 작아서)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.005, 6, 32), c.M.glowRust);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(cx + 1.35, CH + 0.01, cz + 0.25);
  c.statics.add(ring);
  const cmpLab = tagSheet(
    [
      { text: TEXT.tanker.compare.field, pos: [cx - 0.35, CH + 0.22, cz + fd / 2 + 0.02] },
      { text: TEXT.tanker.compare.bus, pos: [cx + 1.35, CH + 0.22, cz - 0.3] },
      { text: TEXT.tanker.compare.person, pos: [cx + 1.35, CH + 0.16, cz + 0.42] },
      { text: TEXT.tanker.compareNote, pos: [cx, CH + 0.01, cz + 1.0], pitch: 1.15, color: RUST },
      { text: TEXT.simple, pos: [px + L / 2 - 0.2, PL_H + 0.01, pz + 0.85], pitch: 1.15, color: RUST }
    ],
    0.07
  );
  kit.root.add(cmpLab);

  // ── 조명
  light(c, [px - 1.5, 11, pz + 7], [px - 1.2, 0.8, pz + 1.2], { intensity: 140, angle: 0.52, shadow: true, lens: 'warm', color: 0xffe2bd });

  // ── 뜨기: 무게 = 부력(물에 잠긴 부피). 단순 셈: 흘수는 무게에 비례, 기울기는 무게중심이 가운데서 벗어난 만큼
  const state = { draft: 0, trim: 0, sy: 0, sx: 0.0 };
  const W_LIGHT = 0.25; // 빈 배 무게(가득 실은 무게의 비율)
  const CG_FULL = (W_LIGHT * 0.38 + ((1 - W_LIGHT) / 5) * tanks.reduce((a, t) => a + t.u, 0)) / 1;
  const target = (): { draft: number; trim: number } => {
    let w = W_LIGHT;
    let m = W_LIGHT * 0.38; // 빈 배 무게중심은 기관실 쪽(뒤)
    for (const t of tanks) {
      const wi = t.fill * ((1 - W_LIGHT) / 5);
      w += wi;
      m += wi * t.u;
    }
    const cg = m / w;
    const draft = d.T * w; // 가운데 흘수
    const trim = (cg - CG_FULL) * 2.2 * w; // rad: 가득 실었을 때 수평, 무게중심이 앞이면 선수가 내려감
    return { draft, trim };
  };
  const t0 = target();
  state.draft = t0.draft;
  state.trim = t0.trim;
  let dirty = true;
  const place = (): void => {
    // 배 가운데(x = L/2)의 용골이 물 높이 - 흘수에 오게, 선미 원점 기준으로 돌린다
    const tr = state.trim;
    const mid = L / 2;
    const sy = box.wl - state.draft + Math.sin(tr) * mid;
    const sx = 0.15 - (Math.cos(tr) - 1) * mid;
    tk.group.position.set(sx, sy, 0);
    tk.group.rotation.z = -tr;
    state.sx = sx;
    state.sy = sy;
    water.geometry.dispose();
    water.geometry = waterGeometry(d, box, { sx, sy, trim: tr }, true);
  };
  place();

  const exp = new TankerExperience(tanks, () => {
    dirty = true;
  }, () => ({ draft: state.draft / d.D, trim: (state.trim * 180) / Math.PI }));
  kit.station({
    id: 'tanker-section',
    title: TEXT.tanker.title,
    pos: [px, pz + 1.0],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 3.2,
    bubbleY: PL_H + d.D * 2.2,
    verb: TEXT.tanker.verb,
    experience: exp,
    view: { pos: [px + 2.2, 4.6, pz + 12.6], target: [px + 2.2, 0.9, pz] }
  });
  return {
    update(dt: number, t: number): void {
      tk.prop.rotation.x += dt * 1.4;
      let moving = false;
      for (const tn of tanks) {
        if (Math.abs(tn.fill - tn.target) > 1e-3) {
          tn.fill += Math.sign(tn.target - tn.fill) * Math.min(Math.abs(tn.target - tn.fill), dt * 0.55);
          moving = true;
        }
        tn.mesh.scale.y = Math.max(0.002, tn.fill);
        tn.mesh.visible = tn.fill > 0.004;
      }
      if (moving) dirty = true;
      const tg = target();
      const k = 1 - Math.exp(-dt * 1.6);
      const bob = Math.sin(t * 0.8) * 0.002;
      if (dirty || Math.abs(tg.draft - state.draft) > 1e-4 || Math.abs(tg.trim - state.trim) > 1e-5) {
        state.draft += (tg.draft - state.draft) * k;
        state.trim += (tg.trim - state.trim) * k;
        dirty = Math.abs(tg.draft - state.draft) > 1e-4 || Math.abs(tg.trim - state.trim) > 1e-5;
        place();
      }
      tk.group.position.y = state.sy + bob;
      exp.tick();
    }
  };
}

class TankerExperience implements Experience {
  private x: ExperienceCtx | null = null;
  private btns: HTMLButtonElement[] = [];
  private mDraft: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private mTrim: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private saved: number[] = [];
  constructor(
    private tanks: Tank[],
    private changed: () => void,
    private read: () => { draft: number; trim: number }
  ) {}
  enter(x: ExperienceCtx): void {
    this.x = x;
    const T = TEXT.tanker;
    this.saved = this.tanks.map((t) => t.target);
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    this.btns = T.tanks.map((name, i) =>
      x.panel.button(name, () => {
        const tk = this.tanks[i]!;
        tk.target = tk.target > 0.5 ? 0 : 1;
        sfx(tk.target > 0.5 ? 'ok' : 'blip');
        this.paint();
        this.changed();
      })
    );
    x.panel.button(T.allFull, () => {
      for (const t of this.tanks) t.target = 1;
      sfx('ok');
      this.paint();
      this.changed();
    }, true);
    x.panel.button(T.allEmpty, () => {
      for (const t of this.tanks) t.target = 0;
      sfx('blip');
      this.paint();
      this.changed();
    });
    this.mDraft = x.panel.meter(T.draft);
    this.mTrim = x.panel.meter(T.trim);
    x.panel.text([T.principle, T.know, TEXT.simple], 'mk-exp-note');
    this.paint();
  }
  private paint(): void {
    this.btns.forEach((b, i) => {
      const on = this.tanks[i]!.target > 0.5;
      b.classList.toggle('mk-btn-primary', on);
      b.textContent = `${TEXT.tanker.tanks[i]} · ${on ? TEXT.tanker.full : TEXT.tanker.empty}`;
    });
  }
  tick(): void {
    if (!this.x || !this.mDraft || !this.mTrim) return;
    const r = this.read();
    this.mDraft.set(r.draft, TEXT.dock.draftFmt(r.draft));
    this.mTrim.set(0.5 + r.trim / 6, TEXT.tanker.trimFmt(r.trim));
  }
  update(): void {}
  exit(): void {
    // 원래대로(모두 가득)
    this.tanks.forEach((t, i) => (t.target = this.saved[i] ?? 1));
    this.changed();
    this.x = null;
    this.mDraft = this.mTrim = null;
  }
}

export type { HullDims };
