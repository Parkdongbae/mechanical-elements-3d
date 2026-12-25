// ★ 손으로 돌리는 발전기 — 기계 모형(Machine)과 전용 장면(벽돌 작업실).
// 짜임(왼쪽 → 오른쪽): 손잡이 + 큰 톱니바퀴(이 36) → 작은 톱니바퀴(이 12, 세 배 빠르게 거꾸로) → 같은 축의 막대자석이 코일의 쇠심 앞에서 돈다 → 코일 → 전선 둘 → 전구 셋.
// 자석의 두 끝(붉은 쪽·푸른 쪽)이 번갈아 쇠심 앞을 지나는 동안에만 코일에 전기가 생긴다. 노란 점은 전기 에너지가 가는 쪽(전선 속 알갱이가 아니다).
// 방의 마당에도 같은 기계를 세운다(움직이지 않는 몸은 정적 묶음으로 넘긴다).

import * as THREE from 'three';
import { type Ctx, Board, TagBag, tag, ELEC, C_COLOR, HEAT, LIGHT, MOVE } from '../common';
import { GEN, STATIONS } from '../data';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { FlowDots, LampSet, type Pt, boxG, cylG, gearG, mergeGeos, rodG, tubeG } from '../kit';
import type { GenOut } from './sim';

/** 장면 자리(방 바깥, 남쪽 멀리) */
export const ORIGIN = new THREE.Vector3(0, 0, 110);
/** 작업대 윗면·축 높이 */
export const TOP = 0.8;
export const AY = 1.6;
const BX = -1.95;
const RB = 0.6;
const RS = 0.2;
const SX = BX + RB + RS;
/** 자석이 도는 앞뒤 자리, 자석 반지름 */
const MZ = 0.3;
const MR = 0.34;
/** 쇠심이 시작하는 x, 코일 가운데 x */
const CORE = SX + MR + 0.035;
const COIL = CORE + 0.42;
const LAMP_X = [1.0, 1.6, 2.2];
const L = STATIONS['fire-gen'].labels;

export class Machine {
  readonly group = new THREE.Group();
  /** 움직이지 않는 몸(방에서는 정적 묶음으로 옮긴다) */
  readonly fixed = new THREE.Group();
  private crank = new THREE.Group();
  private small = new THREE.Group();
  private mags: THREE.Group[] = [];
  private coils: THREE.Mesh[] = [];
  private coilG = new THREE.Group();
  private lamps: LampSet;
  private glow: THREE.Sprite[] = [];
  private dots: FlowDots;
  private dotTo = -1;
  private ang = 0;
  explode = 0;
  private exK = 0;

  constructor(c: Ctx, shadow: boolean, sprites: boolean) {
    const M = c.M;
    const P = c.P;
    const g = this.group;
    const put = (to: THREE.Object3D, geos: THREE.BufferGeometry[], mat: THREE.Material): THREE.Mesh => {
      const m = new THREE.Mesh(mergeGeos(geos), mat);
      m.castShadow = m.receiveShadow = shadow;
      to.add(m);
      return m;
    };
    g.add(this.fixed);
    // ── 작업대와 받침 ──
    const F = this.fixed;
    put(F, [boxG(5.4, 0.08, 1.1, 0.12, TOP - 0.04, 0.1), ...[-2.4, 2.64].flatMap((x) => [-0.32, 0.52].map((z) => boxG(0.1, TOP - 0.08, 0.1, x, (TOP - 0.08) / 2, z))), boxG(5.0, 0.08, 0.06, 0.12, 0.3, 0.52)], M.wood);
    put(
      F,
      [
        // 큰 톱니바퀴·작은 톱니바퀴 축을 받치는 기둥(뒤쪽)
        boxG(0.12, AY - TOP + 0.08, 0.08, BX, (AY + TOP) / 2 + 0.04, -0.2),
        boxG(0.1, AY - TOP + 0.08, 0.08, SX, (AY + TOP) / 2 + 0.04, -0.2),
        boxG(0.36, 0.05, 0.24, BX, TOP + 0.025, -0.2),
        boxG(0.3, 0.05, 0.24, SX, TOP + 0.025, -0.2),
        cylG(0.09, 0.12, 'z', BX, AY, -0.2, 18),
        cylG(0.08, 0.12, 'z', SX, AY, -0.2, 18)
      ],
      M.iron
    );
    // 전구 받침 판과 소켓
    put(F, [boxG(1.75, 0.05, 0.5, 1.6, TOP + 0.025, MZ - 0.1)], M.woodDark);
    put(F, LAMP_X.flatMap((x) => [cylG(0.085, 0.05, 'y', x, TOP + 0.075, MZ - 0.1, 20), cylG(0.06, 0.12, 'y', x, TOP + 0.16, MZ - 0.1, 20)]), M.brass);
    // 전선 둘: 코일의 두 끝 → 전구 받침(위 전선·아래 전선이 전구마다 나란히 이어진다)
    const ry = TOP + 0.065;
    put(
      F,
      [
        tubeG([[COIL - 0.3, AY - 0.2, MZ], [COIL - 0.28, TOP + 0.3, MZ + 0.08], [COIL - 0.1, ry, MZ + 0.12], [0.9, ry, MZ + 0.12], [LAMP_X[2]! + 0.05, ry, MZ + 0.12]], 0.017, 70, 0.3),
        tubeG([[COIL + 0.3, AY - 0.2, MZ], [COIL + 0.32, TOP + 0.3, MZ - 0.1], [COIL + 0.45, ry, MZ - 0.28], [0.9, ry, MZ - 0.3], [LAMP_X[2]! + 0.05, ry, MZ - 0.3]], 0.017, 70, 0.3),
        ...LAMP_X.flatMap((x) => [rodG([x, ry, MZ + 0.12], [x, TOP + 0.13, MZ - 0.05], 0.013), rodG([x, ry, MZ - 0.3], [x, TOP + 0.13, MZ - 0.15], 0.013)])
      ],
      M.copper
    );
    // 유리알
    const globe = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 24, 18), M.glass, 3);
    const dm = new THREE.Object3D();
    LAMP_X.forEach((x, i) => {
      dm.position.set(x, TOP + 0.37, MZ - 0.1);
      dm.updateMatrix();
      globe.setMatrixAt(i, dm.matrix);
    });
    globe.renderOrder = 4;
    g.add(globe);
    // 빛나는 줄(필라멘트)
    this.lamps = new LampSet(
      LAMP_X.map((x) => [x, TOP + 0.36, MZ - 0.1] as Pt),
      mergeGeos([rodG([-0.05, -0.14, 0], [-0.045, 0.02, 0], 0.006), rodG([0.05, -0.14, 0], [0.045, 0.02, 0], 0.006), new THREE.TorusGeometry(0.045, 0.011, 8, 20, Math.PI).translate(0, 0.02, 0)]),
      0x4a4640,
      0xfff0b8
    );
    g.add(this.lamps.mesh);
    if (sprites) {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 128;
      const q = cv.getContext('2d')!;
      const gr = q.createRadialGradient(64, 64, 2, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,240,190,1)');
      gr.addColorStop(0.25, 'rgba(255,214,110,.6)');
      gr.addColorStop(1, 'rgba(255,190,70,0)');
      q.fillStyle = gr;
      q.fillRect(0, 0, 128, 128);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      for (const x of LAMP_X) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, toneMapped: false }));
        s.position.set(x, TOP + 0.38, MZ - 0.05);
        s.scale.setScalar(1.0);
        s.renderOrder = 5;
        this.glow.push(s);
        g.add(s);
      }
    }
    // ── 손잡이 + 큰 톱니바퀴 ──
    this.crank.position.set(BX, AY, 0);
    put(this.crank, [gearG(36, RB, 0.09)], M.brass);
    put(this.crank, [cylG(0.045, 0.42, 'z', 0, 0, 0.02, 16), boxG(0.42, 0.07, 0.04, 0.17, 0, 0.2), cylG(0.07, 0.06, 'z', 0, 0, 0.2, 18)], M.steelDark);
    put(this.crank, [cylG(0.04, 0.26, 'z', 0.34, 0, 0.34, 16), new THREE.SphereGeometry(0.05, 14, 10).translate(0.34, 0, 0.47)], M.woodDark);
    // ── 작은 톱니바퀴 + 자석 ──
    this.small.position.set(SX, AY, 0);
    put(this.small, [gearG(12, RS, 0.11)], M.steel);
    put(this.small, [cylG(0.03, 0.66, 'z', 0, 0, 0.08, 14), cylG(0.075, 0.12, 'z', 0, 0, MZ, 18)], M.steelDark);
    const red = P.get('ef:magN', () => new THREE.MeshStandardMaterial({ color: 0xd23b34, roughness: 0.45, metalness: 0.15 }));
    const blue = P.get('ef:magS', () => new THREE.MeshStandardMaterial({ color: 0x2f62c8, roughness: 0.45, metalness: 0.15 }));
    for (const [h, d] of [
      [0.1, 0.07],
      [0.21, 0.14]
    ] as const) {
      const m = new THREE.Group();
      put(m, [boxG(MR - 0.03, h, d, (MR + 0.03) / 2, 0, MZ)], red);
      put(m, [boxG(MR - 0.03, h, d, -(MR + 0.03) / 2, 0, MZ)], blue);
      this.small.add(m);
      this.mags.push(m);
    }
    // ── 코일: 쇠심 + 감개 + 구리선(적게 6번 / 많이 두 겹 28번) ──
    this.coilG.position.set(COIL, AY, MZ);
    put(this.coilG, [cylG(0.075, 0.86, 'x', 0, 0, 0, 20)], M.steelDark);
    put(this.coilG, [cylG(0.23, 0.035, 'x', -0.33, 0, 0, 28), cylG(0.23, 0.035, 'x', 0.33, 0, 0, 28), cylG(0.095, 0.66, 'x', 0, 0, 0, 20), boxG(0.06, AY - TOP - 0.2, 0.2, -0.33, -(AY - TOP + 0.2) / 2, 0), boxG(0.06, AY - TOP - 0.2, 0.2, 0.33, -(AY - TOP + 0.2) / 2, 0)], M.wood);
    const ringG = (x: number, r: number): THREE.BufferGeometry => {
      const t = new THREE.TorusGeometry(r, 0.02, 8, 30);
      t.rotateY(Math.PI / 2);
      t.translate(x, 0, 0);
      return t;
    };
    const few: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) few.push(ringG(-0.25 + i * 0.1, 0.115));
    const many: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 14; i++) many.push(ringG(-0.28 + i * 0.043, 0.115), ringG(-0.28 + i * 0.043, 0.165));
    const lead = (): THREE.BufferGeometry[] => [rodG([-0.3, 0, 0.1], [-0.3, -0.21, 0], 0.017), rodG([0.3, 0, 0.1], [0.3, -0.21, 0], 0.017)];
    this.coils.push(put(this.coilG, [...few, ...lead()], M.copper), put(this.coilG, [...many, ...lead()], M.copper));
    g.add(this.crank, this.small, this.coilG);
    // 에너지 점
    this.dots = new FlowDots(this.path(0), 22, 0.026, M.elec);
    this.dotTo = 0;
    g.add(this.dots.mesh);
    this.setParts(0, 0);
    this.update(0, 0, 0, 0);
  }

  /** 코일 → 앞 전선 → 마지막으로 켜진 전구 */
  private path(last: number): Pt[] {
    const ry = TOP + 0.09;
    return [
      // 앞 전선(코일 왼쪽 끝에서 나온 가닥)을 그대로 따라간다
      [COIL - 0.28, AY - 0.2, MZ + 0.03],
      [COIL - 0.26, TOP + 0.3, MZ + 0.11],
      [COIL - 0.1, ry, MZ + 0.14],
      [LAMP_X[last]!, ry, MZ + 0.14],
      [LAMP_X[last]!, TOP + 0.24, MZ - 0.02]
    ];
  }

  setParts(coil: number, magnet: number): void {
    this.coils.forEach((m, i) => (m.visible = i === coil));
    this.mags.forEach((m, i) => (m.visible = i === magnet));
  }

  /** speed 손잡이 빠르기(칸), bright 전구 밝기 0~1, n 켜는 전구 수 */
  update(dt: number, speed: number, bright: number, n: number): void {
    this.exK += (this.explode - this.exK) * (1 - Math.exp(-8 * dt));
    const e = this.exK;
    this.ang += speed * 1.15 * dt;
    this.crank.rotation.z = -this.ang;
    // 이 36 : 12 — 작은 쪽이 세 배 빠르게, 거꾸로 돈다. 반 이만큼 돌려 두어 이와 이 사이가 맞물린다
    this.small.rotation.z = this.ang * 3 + Math.PI / 12;
    this.crank.position.set(BX - 0.25 * e, AY + 0.1 * e, 0.45 * e);
    this.small.position.set(SX, AY + 0.55 * e, 0.12 * e);
    this.coilG.position.set(COIL + 0.2 * e, AY, MZ);
    for (let i = 0; i < 3; i++) {
      const k = i < n ? bright : 0;
      // 모자라면 어둡게(밝기는 전기보다 더 빨리 떨어진다)
      const v = Math.round(k * k * 40) / 40;
      this.lamps.set(i, v);
      const s = this.glow[i];
      if (s) {
        (s.material as THREE.SpriteMaterial).opacity = v * 0.85;
        s.scale.setScalar(0.5 + v * 0.75);
      }
    }
    if (n > 0 && n - 1 !== this.dotTo) {
      this.dotTo = n - 1;
      this.dots.setPath(this.path(n - 1));
    }
    this.dots.update(dt, bright > 0.02 && e < 0.05 && n > 0 ? 0.25 + bright * 0.75 : 0, 0.6 + 0.4 * bright);
  }
}

export interface GenScene {
  group: THREE.Group;
  machine: Machine;
  /** 뒤 판에 보일 것 */
  show(o: BoardState): void;
  lamp: THREE.PointLight;
  heavyTag(on: boolean): void;
}

export interface BoardState {
  out: GenOut;
  /** 0~3 */
  stage: number;
  easy: boolean;
  speed: number;
}

export function buildGenScene(c: Ctx): GenScene {
  const M = c.M;
  const g = new THREE.Group();
  g.name = 'fire:genScene';
  g.position.copy(ORIGIN);
  g.visible = false;
  const wallM = new THREE.MeshStandardMaterial({ color: 0x6b4334, roughness: 0.95 });
  const brick = c.P.get('ef:wallBrick', () => wallM) as THREE.MeshStandardMaterial;
  const bm = new THREE.MeshStandardMaterial({ map: brick.map, color: c.bright ? 0x9a8a80 : 0xb8a69a, roughness: 0.95 });
  const wall = (w: number, h: number, x: number, z: number, ry: number): void => {
    const geo = new THREE.PlaneGeometry(w, h);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) * w) / 2.6, (uv.getY(k) * h) / 1.7);
    const m = new THREE.Mesh(geo, bm);
    m.position.set(x, h / 2, z);
    m.rotation.y = ry;
    g.add(m);
  };
  wall(18, 7, 0, -2.0, 0);
  wall(20, 7, -9, 8, Math.PI / 2);
  wall(20, 7, 9, 8, -Math.PI / 2);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 20), M.stoneDark);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 8);
  floor.receiveShadow = true;
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(18, 20), M.woodDark);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, 6.98, 8);
  g.add(floor, ceil);
  g.add(new THREE.HemisphereLight(0xffffff, 0x8a7668, c.bright ? 1.5 : 1.05));
  const key = new THREE.SpotLight(0xfff2e0, 190, 0, 0.75, 0.5, 2);
  key.position.set(-1.6, 6.0, 5.2);
  key.target.position.set(0, 1.2, 0);
  if (c.kit.quality === 'high') {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
  }
  g.add(key, key.target);
  const lamp = new THREE.PointLight(0xffd890, 0, 7, 2);
  lamp.position.set(1.6, TOP + 0.75, 0.6);
  g.add(lamp);

  const machine = new Machine(c, true, true);
  g.add(machine.group);

  // ── 이름표 ──
  const bag = new TagBag(0.085);
  const add = (t: string, x: number, y: number, z: number, color: number): void => bag.add(t, [x, y, z], { color });
  add(L.crank!, BX - 0.52, AY + 0.78, 0.3, MOVE);
  add(L.gear!, BX + 0.2, TOP + 0.07, 0.62, MOVE);
  add(L.magnet!, SX + 0.02, AY + 0.52, 0.36, 0xd23b34);
  add(L.coil!, COIL + 0.02, AY + 0.42, 0.36, 0xc8763a);
  add(L.wire!, 0.42, TOP + 0.22, 0.55, C_COLOR);
  add(L.bulb!, 1.6, TOP + 0.74, 0.3, C_COLOR);
  bag.flush(g, 'fire:genTags');
  const heavy = tag(GEN.heavy, 0.085, HEAT);
  heavy.position.set(BX - 0.1, AY + 1.0, 0.3);
  heavy.visible = false;
  g.add(heavy);

  // ── 뒤 판: 움직임 → 전기 → 빛과 열, 막대 ──
  let st: BoardState | null = null;
  const chain = [L.crank!, L.magnet!, L.coil!, L.wire!, L.bulb!];
  const board = new Board(1400, 430, 3.9, 1.2, (q, w, h) => {
    q.fillStyle = '#241c17';
    roundRect(q, 0, 0, w, h, 26);
    q.fill();
    q.textBaseline = 'middle';
    q.textAlign = 'center';
    const on = !!st && st.out.power > 0.05;
    const turn = !!st && st.speed > 0.05;
    const cw = 236;
    chain.forEach((t, i) => {
      const x = 26 + i * (cw + 42);
      const live = i < 2 ? turn : on;
      q.fillStyle = live ? (i < 2 ? '#2f6b34' : '#8a6410') : '#3a312b';
      roundRect(q, x, 26, cw, 84, 16);
      q.fill();
      q.fillStyle = live ? '#ffffff' : '#a99c90';
      q.font = `900 42px ${FONT}`;
      q.fillText(t, x + cw / 2, 70);
      if (i < 4) {
        q.fillStyle = (i === 0 ? turn : on) ? '#ffd54a' : '#6a5f55';
        q.font = `900 40px ${FONT}`;
        q.fillText('→', x + cw + 21, 70);
      }
    });
    if (!st) return;
    const o = st.out;
    const X0 = 330;
    const cell = 1020 / 12;
    const row = (y: number, label: string, parts: [number, string][], num: string): void => {
      q.textAlign = 'left';
      q.fillStyle = '#f2e9de';
      q.font = `800 38px ${FONT}`;
      q.fillText(label, 34, y + 34);
      q.fillStyle = 'rgba(255,255,255,.08)';
      roundRect(q, X0, y, 12 * cell, 68, 12);
      q.fill();
      let x = X0;
      for (const [v, col] of parts) {
        if (v <= 0.01) continue;
        q.fillStyle = col;
        q.fillRect(x, y, v * cell, 68);
        x += v * cell;
      }
      q.strokeStyle = 'rgba(0,0,0,.35)';
      q.lineWidth = 3;
      for (let i = 1; i < 12; i++) {
        q.beginPath();
        q.moveTo(X0 + i * cell, y + 6);
        q.lineTo(X0 + i * cell, y + 62);
        q.stroke();
      }
      if (num) {
        // 막대가 끝까지 차면 숫자가 밝은 막대 위에 놓이므로 어두운 글자로
        const nx = Math.min(X0 + 12 * cell - 70, x + 14);
        q.fillStyle = nx < x ? '#1a1410' : '#ffffff';
        q.font = `900 40px ${FONT}`;
        q.fillText(num, nx, y + 36);
      }
    };
    const r1 = (v: number): string => String(Math.round(v * 10) / 10);
    if (st.stage === 3) {
      row(150, GEN.work, [[o.power, css(MOVE)]], st.easy ? r1(o.power) : '');
      row(246, GEN.sum, [[o.light, css(LIGHT)], [o.heat, css(HEAT)]], st.easy ? r1(o.light + o.heat) : '');
      q.font = `800 32px ${FONT}`;
      q.textAlign = 'left';
      q.fillStyle = css(LIGHT);
      q.fillText('■ 빛', X0, 366);
      q.fillStyle = '#ff7a5c';
      q.fillText('■ 열', X0 + 130, 366);
    } else if (st.easy) {
      row(160, GEN.power, [[o.power, css(ELEC)]], r1(o.power));
      row(272, GEN.need, [[o.need, '#b9a894']], r1(o.need));
    } else {
      q.textAlign = 'center';
      q.fillStyle = '#e8dccd';
      q.font = `800 42px ${FONT}`;
      q.fillText(GEN.flow, w / 2, 250);
    }
  });
  board.mesh.position.set(0.05, 3.15, -1.2);
  g.add(board.mesh);
  const frame = new THREE.Mesh(mergeGeos([boxG(4.0, 1.3, 0.05, 0.05, 3.15, -1.24), rodG([-1.4, 0, -1.25], [-1.4, 2.6, -1.25], 0.035), rodG([1.5, 0, -1.25], [1.5, 2.6, -1.25], 0.035)]), M.woodDark);
  frame.castShadow = true;
  g.add(frame);
  let key0 = '';
  return {
    group: g,
    machine,
    lamp,
    heavyTag(on) {
      heavy.visible = on;
    },
    show(o) {
      const k = [o.stage, o.easy, o.speed > 0.05, o.out.need, Math.round(o.out.power * 5)].join('|');
      if (k === key0) return;
      key0 = k;
      st = o;
      board.redraw();
    }
  };
}
