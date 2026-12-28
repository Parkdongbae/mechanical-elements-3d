// ★ 전용 장면 — 작업대 위의 웨이퍼(칩 아홉 개)와, 그 칩 하나를 잘라 크게 본 단면. 단면은 아래에서 위로 실리콘 → 산화막 → 감광액이 쌓이고, 그 위로 마스크가 들어온다.
// 모든 모습은 draw(look) 하나로 정한다(단계 수 n, 지금 하는 단계 cur 와 그 진행 k). 깎은 뒤 남은 감광액은 이름표 없이 사라진다.

import * as THREE from 'three';
import { Board, clamp01, smooth, tagSheet, type Ctx, B_COLOR } from '../common';
import { X_WAFER as X } from '../data';
import { FONT } from '../../../../../musk/kit/text';
import { COL, box, cylX, cylY, join, paint, wireG } from '../mech';
import { Boxes, Dots } from '../props';
import { CELLS, DEVELOP, DUSTY, ETCH, EXPOSE, GOAL, OXIDE, RESIST, WIDE, lit, washed, type Recipe } from './sim';

export const ORIGIN = new THREE.Vector3(0, 0, 90);
/** 작업대 윗면 */
export const TY = 0.86;
const CW = 0.1;
/** 단면 가운데 x · 앞뒤 두께 */
const SX = 0.62;
const D = 0.62;
const Y0 = 0.12;
const SI = 0.3;
const OX = 0.09;
const RE = 0.11;
const cx = (i: number): number => SX + (i - (CELLS - 1) / 2) * CW;
/** 웨이퍼 */
const WX = -1.55;
const WY = 0.62;
const TILT = -0.35;

export interface Look {
  /** 마친 단계 수(0~5)와 지금 하는 단계(없으면 −1), 그 진행 0~1 */
  n: number;
  cur: number;
  k: number;
  /** 「그다음엔?」 마친 수와 지금 하는 것 */
  m: number;
  mcur: number;
  mk: number;
  recipe: Recipe;
  air: boolean;
  /** 떠다니는 먼지 정도 0~1 */
  dirt: number;
  /** 먼지가 떨어지는 진행 0~1(떨어진 적 없으면 0) */
  fall: number;
  bad: boolean;
  finished: boolean;
}

export class WaferScene {
  readonly group = new THREE.Group();
  private w = new THREE.Group();
  private ox: Boxes;
  private re: Boxes;
  private dop: Boxes;
  private met: Boxes;
  private beam: Boxes;
  private mask: THREE.Group;
  private drops: Dots;
  private dust: THREE.Mesh;
  private motes: Dots;
  private air: Boxes;
  private chips: Boxes;
  private marks: Boxes;
  private disc: THREE.Group;
  private probe: THREE.Mesh;
  private pack: THREE.Mesh;
  private tags: Record<'ox' | 're' | 'mask' | 'dust' | 'met' | 'dop', THREE.Mesh>;
  private screen: Board;
  private word = 0;

  constructor(private c: Ctx) {
    const g = this.group;
    g.position.copy(ORIGIN);
    g.visible = false;
    g.name = 'chip:waferScene';
    // 방: 옅은 벽과 바닥
    const wm = new THREE.MeshBasicMaterial({ color: c.bright ? 0xdfe8f3 : 0x22304a, toneMapped: false });
    const wall = (w: number, x: number, z: number, ry: number): void => {
      const o = new THREE.Mesh(new THREE.PlaneGeometry(w, 7), wm);
      o.position.set(x, 3.5, z);
      o.rotation.y = ry;
      g.add(o);
    };
    wall(18, 0, -2.6, 0);
    wall(14, -9, 4, Math.PI / 2);
    wall(14, 9, 4, -Math.PI / 2);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: c.bright ? 0xaeb9c8 : 0x4a5568, roughness: 0.95 }));
    floor.position.set(0, 0, 4);
    g.add(floor, new THREE.HemisphereLight(0xffffff, 0x7c8798, c.bright ? 2.6 : 1.7));
    const key = new THREE.SpotLight(0xf6f9ff, c.bright ? 170 : 120, 0, 0.8, 0.6, 2);
    key.position.set(-1.4, 4.6, 3.4);
    key.target.position.set(0, TY, 0);
    if (c.kit.quality === 'high') {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.bias = -0.0004;
      key.shadow.normalBias = 0.02;
    }
    g.add(key, key.target);
    // 작업대
    this.mesh([paint(box(4.9, 0.06, 1.7, 0, TY - 0.03, 0), COL.white), paint(box(4.96, 0.03, 1.76, 0, TY - 0.075, 0), COL.steel), ...[-2.3, 2.3].flatMap((x) => [-0.7, 0.7].map((z) => paint(box(0.08, TY - 0.09, 0.08, x, (TY - 0.09) / 2, z), COL.steel)))], g);
    this.w.position.y = TY;
    g.add(this.w);
    const w = this.w;

    // ── 단면: 받침(앞에 목표 띠) · 실리콘 ──
    const len = CELLS * CW;
    const goal: THREE.BufferGeometry[] = [paint(box(len + 0.1, Y0, D + 0.1, SX, Y0 / 2, 0), COL.black)];
    for (let i = 0; i < CELLS; i++) goal.push(paint(box(CW * 0.96, 0.05, 0.012, cx(i), 0.075, D / 2 + 0.052), GOAL[i] ? COL.gold : 0x46505e));
    goal.push(paint(box(len, SI, D, SX, Y0 + SI / 2, 0), COL.si));
    this.mesh(goal, w);
    this.ox = new Boxes(w, CELLS, COL.oxide);
    this.re = new Boxes(w, CELLS, COL.resist);
    this.dop = new Boxes(w, CELLS, COL.n);
    this.met = new Boxes(w, CELLS + 2, COL.alu);
    this.beam = new Boxes(w, CELLS, 0xb9a4ff, { opacity: 0.4, basic: true });
    // 마스크: 유리판 + 빛을 막는 칸
    this.mask = new THREE.Group();
    w.add(this.mask);
    const plate: THREE.BufferGeometry[] = [];
    for (let i = 0; i < CELLS; i++) if (!GOAL[i]) plate.push(paint(box(CW * 1.001, 0.014, D, cx(i), -0.012, 0), COL.black));
    plate.push(...[-1, 1].map((s) => paint(box(0.05, 0.07, D + 0.08, SX + s * (len / 2 + 0.03), 0.01, 0), COL.steel)));
    this.mesh(plate, this.mask);
    const glass = new THREE.Mesh(box(len, 0.03, D, SX, 0.012, 0), c.M.glass);
    this.mask.add(glass);
    this.drops = new Dots(w, 70, 0.016, 0xffffff);
    this.dust = this.mesh([paint(new THREE.IcosahedronGeometry(0.085, 1).scale(1.15, 0.8, 1), 0x8a5a3a), paint(new THREE.IcosahedronGeometry(0.045, 0).translate(0.07, 0.03, 0.03), 0xa06c48)], w);
    this.motes = new Dots(w, 46, 0.012, 0xc87a4a);
    this.air = new Boxes(w, 40, 0x6fb6ff, { opacity: 0.5, basic: true });
    // 검사 바늘 둘
    const pin = (x: number): THREE.BufferGeometry[] => [paint(cylY(0.03, 0.34, x, 0.3, 0, 16), COL.steel), paint(new THREE.ConeGeometry(0.03, 0.13, 16).rotateX(Math.PI).translate(x, 0.065, 0), COL.brass)];
    this.probe = this.mesh([...pin(cx(5)), ...pin(cx(18)), paint(box(1.6, 0.06, 0.12, SX, 0.49, 0), COL.navy)], w);

    // ── 웨이퍼: 원판과 칩 아홉 개, 받침대 ──
    this.mesh([paint(box(0.62, 0.05, 0.5, WX, 0.025, -0.02), COL.dark), ...[-0.2, 0.2].map((x) => paint(cylY(0.016, 0.62, 0, 0, 0, 10).rotateX(TILT).translate(WX + x, 0.32, -0.2), COL.steel)), paint(cylX(0.02, 0.5, WX, 0.09, 0.12, 12), COL.steel)], w);
    this.disc = new THREE.Group();
    this.disc.position.set(WX, WY, -0.05);
    this.disc.rotation.x = TILT;
    w.add(this.disc);
    this.mesh([paint(new THREE.CylinderGeometry(0.54, 0.54, 0.02, 64).rotateX(Math.PI / 2), 0x8c98ac)], this.disc);
    this.chips = new Boxes(this.disc, 9, COL.si);
    this.marks = new Boxes(this.disc, 36, COL.white, { basic: true });
    // 완성된 칩(감싼 모습)
    const pk: THREE.BufferGeometry[] = [paint(box(0.3, 0.07, 0.3, 0, 0.06, 0), COL.black), paint(cylY(0.018, 0.004, -0.11, 0.097, -0.11, 16), COL.steel)];
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) pk.push(paint(box(0.06, 0.014, 0.022, s * 0.17, 0.045, -0.1 + i * 0.05), COL.alu), paint(box(0.014, 0.045, 0.022, s * 0.195, 0.022, -0.1 + i * 0.05), COL.alu));
    this.pack = this.mesh(pk, w);
    this.pack.position.set(-0.95, 0, 0.55);
    // 단면으로 이어지는 확대선
    this.mesh(wireG([[WX + 0.12, WY + 0.02, 0.06], [SX - len / 2 - 0.03, Y0 + SI + 0.3, 0]], 0.004, COL.gold).concat(wireG([[WX + 0.12, WY - 0.2, 0.0], [SX - len / 2 - 0.03, Y0, 0]], 0.004, COL.gold)), w);

    // ── 이름표 ──
    const L = X.labels;
    // 층 이름표는 층의 앞면 왼쪽 끝(창이 나지 않는 칸)에 붙인다
    const xl = cx(1);
    const zl = D / 2 + 0.015;
    const tag = (list: [string, number, number, number][], h = 0.062): THREE.Mesh => {
      const m = tagSheet(list.map(([text, x, y, z]) => ({ text, pos: [x, y, z] as [number, number, number], color: B_COLOR })), h);
      w.add(m);
      return m;
    };
    tag([
      [L.si, xl, Y0 + SI / 2, zl],
      [L.goal, SX, 0.045, D / 2 + 0.34],
      [L.cut, SX, 1.36, -0.4],
      [L.wafer, WX + 0.05, 1.22, -0.2]
    ]);
    this.tags = {
      ox: tag([[L.oxide, xl, Y0 + SI + OX / 2, zl]]),
      re: tag([[L.resist, xl, Y0 + SI + OX + RE / 2, zl]]),
      mask: tag([[L.mask, SX - 0.9, 1.06, D / 2], [L.light, SX + 0.2, 1.22, D / 2]]),
      dust: tag([[L.dust, cx(18.5) + 0.28, Y0 + SI + OX + RE + 0.14, D / 2]]),
      met: tag([[L.metal, SX - 0.55, Y0 + SI + OX + 0.17, D / 2]]),
      dop: tag([[L.doped, SX - 0.05, Y0 + SI - 0.12, D / 2 + 0.03]])
    };
    this.screen = new Board(420, 150, 0.56, 0.2, (q, a, b) => {
      q.fillStyle = '#0f1c33';
      q.fillRect(0, 0, a, b);
      q.fillStyle = ['#a9b8d0', '#ffd45a', '#7fe0a0', '#ff8f78'][this.word]!;
      q.textAlign = 'center';
      q.textBaseline = 'middle';
      q.font = `800 54px ${FONT}`;
      q.fillText(X.screen[this.word]!, a / 2, b / 2);
    });
    this.screen.mesh.position.set(-0.95, 0.3, 0.28);
    this.screen.mesh.rotation.x = -0.25;
    w.add(this.screen.mesh);
    this.mesh([paint(box(0.6, 0.24, 0.03, 0, 0, -0.02).rotateX(-0.25).translate(-0.95, 0.3, 0.28), COL.dark), paint(box(0.05, 0.2, 0.05, -0.95, 0.1, 0.24), COL.dark), paint(box(0.3, 0.02, 0.18, -0.95, 0.01, 0.24), COL.dark)], w);
  }

  private mesh(list: THREE.BufferGeometry[], parent: THREE.Object3D): THREE.Mesh {
    const m = new THREE.Mesh(join(list), this.c.M.vc);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  draw(o: Look, t: number): void {
    const s = o.cur;
    const k = o.k;
    const top = Y0 + SI;
    const wash = washed(o.recipe);
    const light = lit(o.recipe);
    // 산화막: 자라고(막 입히기), 덮이지 않은 곳이 깎인다(깎기)
    const grow = o.n > OXIDE ? 1 : s === OXIDE ? smooth(0.15, 0.95, k) : 0;
    const etch = o.n > ETCH ? 1 : s === ETCH ? smooth(0.08, 0.62, k) : 0;
    // 감광액: 가운데에서 바깥으로 퍼지고, 현상에서 씻기고, 깎은 뒤에는 사라진다
    const spread = o.n > RESIST ? 1 : s === RESIST ? k : 0;
    const shown = o.n > EXPOSE ? 1 : s === EXPOSE ? smooth(0.35, 0.78, k) : 0;
    const dev = o.n > DEVELOP ? 1 : s === DEVELOP ? smooth(0.2, 0.9, k) : 0;
    const gone = o.n > ETCH ? 1 : s === ETCH ? smooth(0.7, 1, k) : 0;
    const dop = o.m > 0 ? 1 : o.mcur === 0 ? smooth(0.35, 0.95, o.mk) : 0;
    const met = o.m > 1 ? 1 : o.mcur === 1 ? smooth(0.1, 0.95, o.mk) : 0;
    const col = new THREE.Color();
    const a = new THREE.Color(COL.resist);
    const b = new THREE.Color(0xffc9a0);
    for (let i = 0; i < CELLS; i++) {
      const x = cx(i);
      const h = OX * grow * (1 - etch * wash[i]!);
      this.ox.put(i, x, top, 0, CW * 1.001, h, D);
      const far = Math.abs(i - (CELLS - 1) / 2) / (CELLS / 2);
      const cover = spread >= 1 ? 1 : smooth(far * 0.7, far * 0.7 + 0.3, spread);
      const r = RE * cover * (1 - dev * wash[i]!) * (1 - gone);
      col.copy(a).lerp(b, light[i]! * shown * 0.85);
      this.re.put(i, x, top + OX * grow, 0, CW * 1.001, r, D, col.getHex());
      this.dop.put(i, x, top - 0.09, 0, CW * 1.001, wash[i]! > 0.5 && dop ? 0.0905 : 0, D + 0.004, col.setHex(COL.si).lerp(new THREE.Color(0x3f8cf0), dop).getHex());
      // 금속: 창을 메우고, 창끼리 이어 준다
      this.met.put(i, x, top, 0, CW * 1.001, wash[i]! > 0.5 ? (OX + 0.001) * smooth(0, 0.5, met) : 0, D * 0.6);
    }
    const line = smooth(0.45, 1, met);
    this.met.put(CELLS, (cx(3) + cx(10)) / 2, top + OX, 0, 8 * CW * line, line ? 0.04 : 0, D * 0.6);
    this.met.put(CELLS + 1, (cx(13) + cx(20)) / 2, top + OX, 0, 8 * CW * line, line ? 0.04 : 0, D * 0.6);
    for (const q of [this.ox, this.re, this.dop]) q.show(CELLS);
    this.met.show(CELLS + 2);

    // 마스크와 빛
    const inn = s === EXPOSE ? smooth(0, 0.28, k) * (1 - smooth(0.84, 1, k)) : 0;
    this.mask.position.set((1 - inn) * 0.4, 0.95 + (1 - inn) * 0.55, 0);
    this.mask.visible = inn > 0.02;
    const shine = s === EXPOSE && k > 0.3 && k < 0.82;
    for (let i = 0; i < CELLS; i++) {
      const block = o.recipe.dust && DUSTY.includes(i);
      const y = block ? top + OX + RE + 0.13 : top + OX + RE;
      this.beam.put(i, cx(i), y, 0, CW * 0.86, shine && GOAL[i] ? 0.94 - y : 0, D * 0.9, o.recipe.wave >= 4 ? 0xb9a4ff : 0xffb070);
    }
    this.beam.show(CELLS);

    // 내려오는 알갱이: 산소(막 입히기) · 감광액 방울 · 현상액 · 깎는 기체 · 불순물
    const kind = s === OXIDE ? 0xff8a5a : s === RESIST ? COL.resist : s === DEVELOP ? 0x6fc4ff : s === ETCH ? 0x9be070 : o.mcur === 0 ? 0x4a96ff : 0;
    const kk = s >= 0 ? k : o.mk;
    const alive = kind && kk > 0.02 && kk < (s === ETCH ? 0.64 : 0.92);
    for (let i = 0; i < 70; i++) {
      const q = (i * 0.618 + t * 1.3) % 1;
      const cell = s === RESIST ? (CELLS - 1) / 2 + ((i % 5) - 2) * 0.2 : (i * 7) % CELLS;
      const ci = Math.round(cell);
      const floorY = top + OX * grow * (1 - etch * wash[ci]!) + (s === RESIST ? 0 : RE * spread * (1 - dev * wash[ci]!) * (1 - gone));
      const y = 1.02 - (1.02 - floorY) * q;
      this.drops.put(i, cx(cell), y, -D / 2 + 0.06 + ((i * 11) % 13) * (D / 14), alive ? (s === RESIST ? 1.6 : 1) : 0, kind || 0xffffff);
    }
    this.drops.show(70);

    // 먼지 한 알
    const f = o.fall;
    this.dust.visible = f > 0 && o.recipe.dust && !gone;
    const rest = top + OX + RE * spread + 0.055;
    this.dust.position.set(cx(18.5), 1.3 - (1.3 - rest) * smooth(0, 1, f), 0.12);
    this.dust.rotation.set(f * 3, f * 4, 0);
    this.tags.dust.visible = this.dust.visible && f >= 1;
    // 떠다니는 먼지와 흐르는 공기
    for (let i = 0; i < 46; i++) {
      const x = -0.55 + ((i * 0.618) % 1) * 2.5;
      const y = o.air ? 1.3 - ((i * 0.37 + t * 0.5) % 1) * 1.15 : 0.75 + 0.5 * Math.sin(t * 0.25 + i * 1.9);
      this.motes.put(i, x + Math.sin(t * 0.3 + i) * 0.05, y, -0.5 + ((i * 0.41) % 1) * 1.05, i < o.dirt * 46 ? 1 : 0);
    }
    this.motes.show(46);
    for (let i = 0; i < 40; i++) this.air.put(i, -2.2 + ((i * 0.618) % 1) * 4.3, 1.4 - ((i * 0.29 + t * 0.6) % 1) * 1.35, -0.62 + ((i * 0.41) % 1) * 0.2, 0.007, o.air ? 0.14 : 0, 0.007);
    this.air.show(40);

    // 웨이퍼의 칩 아홉 개: 가운데 칩이 단면으로 본 칩
    const base = new THREE.Color(COL.si).lerp(new THREE.Color(COL.oxide), grow * 0.75).lerp(new THREE.Color(COL.resist), spread * (1 - gone) * 0.75);
    const drawn = Math.max(dev, 0);
    const take = o.m > 2 ? 1 : o.mcur === 2 ? smooth(0.62, 0.9, o.mk) : 0;
    const wrongAll = o.bad && !o.recipe.dust;
    for (let i = 0; i < 9; i++) {
      const x = ((i % 3) - 1) * 0.25;
      const y = -0.115 + (1 - Math.floor(i / 3)) * 0.25;
      const mine = i === 4;
      const broken = o.bad && (wrongAll || mine);
      const checked = o.m > 2 || (o.mcur === 2 && o.mk > 0.1 + i * 0.05);
      const cc = broken ? 0xe0503a : checked ? 0x55b878 : base.getHex();
      const lift = mine ? take : 0;
      this.chips.put(i, x, y, 0.012, 0.225, lift >= 1 ? 0 : 0.225, 0.012 + (lift > 0 ? 0.001 : 0), cc);
      for (let j = 0; j < 4; j++) {
        const wide = j === 0 || j === 3;
        this.marks.put(i * 4 + j, x - 0.075 + j * 0.05, y + 0.03, 0.0205, wide ? 0.034 : 0.012, drawn > 0.4 && lift < 1 ? 0.165 : 0, 0.004, broken ? 0x5a1a12 : met ? 0xf0f4f8 : dop ? 0x3f8cf0 : 0x2a3650);
      }
    }
    this.chips.show(9);
    this.marks.show(36);

    // 검사 바늘, 감싼 칩
    const pr = o.mcur === 2 ? smooth(0, 0.18, o.mk) * (1 - smooth(0.55, 0.7, o.mk)) : 0;
    this.probe.visible = pr > 0.01;
    this.probe.position.y = top + OX + 0.04 + (1 - pr) * 0.35;
    this.pack.visible = take > 0;
    this.pack.scale.setScalar(Math.max(0.001, take));
    const word = o.bad ? 3 : o.m > 2 || (o.mcur === 2 && o.mk > 0.6) ? 2 : o.mcur === 2 ? 1 : 0;
    if (word !== this.word) {
      this.word = word;
      this.screen.redraw();
    }
    this.tags.ox.visible = grow > 0.95 && !(etch > 0.3 && wash[1]! > 0.5);
    this.tags.re.visible = spread >= 1 && gone < 0.3 && !(dev > 0.3 && wash[1]! > 0.5);
    this.tags.mask.visible = inn > 0.7;
    this.tags.dop.visible = dop > 0.8 && clamp01(wash[WIDE[0]!]!) > 0.5;
    this.tags.met.visible = met > 0.8;
  }
}
