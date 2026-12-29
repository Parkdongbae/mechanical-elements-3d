// ★ 전용 장면 — 탁자 위의 작은 세상 셋: ① 공장에서 집까지(놓은 요소만 모습이 나타난다) ② 택배의 길 다섯 곳 ③ 물류 센터 안 다섯 장면과 운반 로봇 둘.
// 짐은 모두 z = 0 줄 위에서 움직인다: 탈것 → (기중기) → 창고 앞 자리 → (기중기) → 다음 탈것.

import * as THREE from 'three';
import { Board, clamp01, smooth, type Ctx } from '../common';
import { X_LOGI as X, fill } from '../data';
import { FONT } from '../../../../../musk/kit/text';
import { COL, box, cylX, cylY, cylZ, join, paint, rodG } from '../mech';
import { Crane, Dots, containerG, factoryG, houseG, hullG, personG, railWheelG, trackG, truckAxles, truckG, wheelG } from '../props';
import { tagSheet, C_COLOR } from '../common';
import { INFO, KEEP, LOAD, PACK, RIDE, TRAIN, TRUCK, type Phase } from './sim';

export const ORIGIN = new THREE.Vector3(0, 0, 90);
/** 탁자 윗면 */
export const TY = 0.86;
/** 곳: 공장 · 항구 · 건너편 항구 · 도시 터미널 · 집 */
const PLACE = [-2.05, -1.2, 0.15, 1.2, 2.05];
/** 구간마다 탈것이 떠나는 x · 닿는 x */
const LEG: [number, number][] = [[-1.76, -1.46], [-0.83, -0.21], [0.41, 0.94], [1.46, 1.74]];
const CL = 0.2;
const CH = 0.09;
const CW = 0.085;
const RT = 0.022;
/** 탈것 받침 윗면(탁자 윗면에서) */
const DECK = [0.02 + RT * 2.1, 0.075, 0.075, 0.02 + RT * 2.1];
const STORE = 0.05;
const HIGH = 0.36;
const WAYX = [-1.8, -0.9, 0, 0.9, 1.8];
const INX = [-1.8, -0.9, 0, 0.9, 1.8];

export interface Look {
  /** 0·1 = 공장에서 집까지, 2 = 택배의 길, 3 = 물류 센터 안 */
  level: number;
  put: readonly boolean[];
  container: boolean;
  land: number;
  /** 지금 차례와 그 안에서의 자리(0~1). null = 떠나기 전 */
  phase: Phase | null;
  k: number;
  /** 요소가 없어 멈췄다 */
  stop: string;
  home: boolean;
  hours: number;
  /** 이은 곳 수(택배의 길·물류 센터 안)와 마지막 이음이 움직인 정도 */
  n: number;
  step: number;
}

export class LogiScene {
  readonly group = new THREE.Group();
  private world = new THREE.Group();
  private way = new THREE.Group();
  private inside = new THREE.Group();
  private items: THREE.Group[];
  private rides: THREE.Group[];
  private cranes: Crane[] = [];
  private can: THREE.Mesh;
  private crates: THREE.Mesh[];
  private goods: THREE.Mesh[];
  private info: Dots;
  private board: Board;
  private shown = -1;
  private wayTags: THREE.Mesh[] = [];
  private inTags: THREE.Mesh[] = [];
  private wayTruck: THREE.Group;
  private wayDots: Dots;
  private parcel: THREE.Mesh;
  private product: THREE.Mesh;
  private picker: THREE.Mesh;
  private agv: THREE.Mesh;
  private amr: THREE.Mesh;
  private screen: THREE.MeshBasicMaterial;
  private needle: THREE.Mesh;

  constructor(private c: Ctx) {
    const g = this.group;
    g.position.copy(ORIGIN);
    g.visible = false;
    g.name = 'now:logiScene';
    // 방: 옅은 벽과 바닥, 탁자
    const wm = new THREE.MeshBasicMaterial({ color: c.bright ? 0xdcebe7 : 0x23403a, toneMapped: false });
    const wall = (w: number, x: number, z: number, ry: number): void => {
      const o = new THREE.Mesh(new THREE.PlaneGeometry(w, 7), wm);
      o.position.set(x, 3.5, z);
      o.rotation.y = ry;
      g.add(o);
    };
    wall(18, 0, -2.6, 0);
    wall(14, -9, 4, Math.PI / 2);
    wall(14, 9, 4, -Math.PI / 2);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: c.bright ? 0xa9bdb7 : 0x4d605a, roughness: 0.95 }));
    floor.position.set(0, 0, 4);
    g.add(floor);
    g.add(new THREE.HemisphereLight(0xffffff, 0x7c8f88, c.bright ? 2.6 : 1.7));
    const key = new THREE.SpotLight(0xfff6e8, c.bright ? 170 : 120, 0, 0.8, 0.6, 2);
    key.position.set(-1.4, 4.6, 3.4);
    key.target.position.set(0, TY, 0);
    if (c.kit.quality === 'high') {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.bias = -0.0004;
      key.shadow.normalBias = 0.02;
    }
    g.add(key, key.target);
    this.mesh([paint(box(5.0, 0.06, 1.7, 0, TY - 0.03, 0), COL.wood), paint(box(5.06, 0.03, 1.76, 0, TY - 0.075, 0), COL.woodDark), ...[-2.3, 2.3].flatMap((x) => [-0.7, 0.7].map((z) => paint(box(0.09, TY - 0.09, 0.09, x, (TY - 0.09) / 2, z), COL.woodDark)))], g);
    for (const q of [this.world, this.way, this.inside]) {
      q.position.y = TY;
      g.add(q);
    }

    // ── ① 공장에서 집까지 ──
    const w = this.world;
    const land = 0x9cc08c;
    const base: THREE.BufferGeometry[] = [
      paint(box(1.42, 0.02, 1.5, -1.74, 0.01, 0), land),
      paint(box(2.46, 0.02, 1.5, 1.22, 0.01, 0), land),
      paint(box(1.02, 0.006, 1.5, -0.52, 0.003, 0), 0x4a9fd4),
      ...[-1.035, 0.0].map((x) => paint(box(0.04, 0.05, 1.5, x, 0.025, 0), 0xb9b3a4)),
      // 길: 공장–항구, 도시 터미널–집
      paint(box(0.7, 0.004, 0.17, -1.62, 0.022, 0), 0x565e66),
      paint(box(0.7, 0.004, 0.17, 1.58, 0.022, 0), 0x565e66),
      ...factoryG(0.42, 0xd9cdb8, COL.red).map((q) => q.translate(PLACE[0]!, 0.02, -0.34)),
      ...houseG(0.24, COL.cream, COL.orange).map((q) => q.translate(PLACE[4]!, 0.02, -0.24)),
      ...personG(0.15, COL.violet).map((q) => q.translate(PLACE[4]! + 0.17, 0.02, 0.05))
    ];
    for (const [x, z] of [[-1.5, -0.6], [0.7, -0.6], [1.75, -0.55], [2.32, -0.5], [0.45, 0.6], [1.9, 0.6], [-2.2, 0.6]] as const) base.push(paint(cylY(0.012, 0.07, x, 0.05, z, 8), COL.woodDark), paint(new THREE.ConeGeometry(0.06, 0.15, 12).translate(x, 0.15, z), COL.green));
    this.mesh(base, w);
    const landRoad = this.mesh([paint(box(0.78, 0.004, 0.17, 0.68, 0.022, 0), 0x565e66)], w);
    const landRail = this.mesh(trackG(0.78, 0.07, 14, 0).map((q) => q.translate(0.68, 0.045, 0)), w);
    // 요소 다섯의 모습
    this.items = [0, 1, 2, 3, 4].map(() => {
      const q = new THREE.Group();
      w.add(q);
      return q;
    });
    // 포장: 공장 앞 포장대
    this.mesh([paint(box(0.22, 0.05, 0.13, PLACE[0]!, 0.045, 0.24), COL.teal), ...[-0.06, 0.03].map((x, i) => paint(box(0.06, 0.05 + i * 0.015, 0.06, PLACE[0]! + x, 0.095 + i * 0.0075, 0.24), COL.wood)), paint(cylX(0.022, 0.05, PLACE[0]! + 0.09, 0.092, 0.24), COL.gold)], this.items[PACK]!);
    // 하역: 갈아 싣는 곳마다 기중기
    for (const x of PLACE.slice(1, 4)) {
      const q = new Crane(c, this.items[LOAD]!, { x0: x - 0.42, x1: x + 0.45, y0: 0.02, h: 0.44, d: 0.36, w: CW, lens: [CL, 0.08], legs: [x - 0.11, x + 0.11] });
      this.cranes.push(q);
    }
    // 보관: 창고 건물과 짐 놓는 자리
    this.mesh(
      PLACE.slice(1, 4).flatMap((x) => [paint(box(0.44, 0.2, 0.26, x, 0.12, -0.46), COL.blue), paint(box(0.48, 0.02, 0.3, x, 0.23, -0.46), COL.navy), ...[-0.12, 0, 0.12].map((d) => paint(box(0.09, 0.12, 0.006, x + d, 0.08, -0.328), 0xdfe8f0)), paint(box(0.15, STORE - 0.02, 0.13, x, (STORE + 0.02) / 2, 0), COL.gold)]),
      this.items[KEEP]!
    );
    // 정보 처리: 곳마다 안테나, 길 전체를 따라가는 점
    this.mesh(PLACE.flatMap((x) => [paint(cylY(0.006, 0.5, x, 0.27, -0.66, 8), COL.steel), paint(new THREE.SphereGeometry(0.022, 14, 10).translate(x, 0.53, -0.66), COL.violet), paint(box(0.06, 0.02, 0.06, x, 0.03, -0.66), COL.dark)]), this.items[INFO]!);
    this.mesh([paint(rodG([PLACE[0]!, 0.53, -0.66], [PLACE[4]!, 0.53, -0.66], 0.003), COL.violet)], this.items[INFO]!);
    this.info = new Dots(this.items[INFO]!, 24, 0.013, 0xc9b4ff);
    // 수송: 구간마다 탈것(트럭 · 배 · 기차 · 트럭) + 먼 육지의 트럭
    const truck = (col: number): THREE.Group => {
      const q = new THREE.Group();
      this.mesh([...truckG(CL + 0.02, CW, RT, col), ...truckAxles(CL + 0.02, CW).flatMap((x) => [-1, 1].flatMap((s) => wheelG(RT, 0.014).map((e) => e.translate(x, RT, s * CW * 0.42))))], q);
      return q;
    };
    const ship = new THREE.Group();
    this.mesh([...hullG(0.36, 0.13, 0.018, 0.05, COL.navy, COL.red).map((q) => q.translate(0, 0.024, 0)), paint(box(0.05, 0.09, 0.1, -0.15, 0.115, 0), COL.white), paint(box(0.02, 0.05, 0.03, -0.17, 0.18, 0), COL.orange)], ship);
    const train = new THREE.Group();
    this.mesh(
      [
        paint(box(CL + 0.05, 0.012, CW * 0.8, 0, 0.069, 0), COL.steel),
        ...[-0.07, 0.07].flatMap((x) => [-1, 1].flatMap((s) => railWheelG(0.016, 0.008, x, s * 0.035, s).map((q) => q.translate(0, 0.061, 0)))),
        paint(box(0.13, 0.075, CW, 0.2, 0.105, 0), COL.teal),
        paint(box(0.03, 0.03, CW * 0.8, 0.25, 0.12, 0), 0xbfdcea),
        ...[0.16, 0.24].flatMap((x) => [-1, 1].flatMap((s) => railWheelG(0.016, 0.008, x, s * 0.035, s).map((q) => q.translate(0, 0.061, 0))))
      ],
      train
    );
    this.rides = [truck(COL.red), ship, train, truck(COL.green), truck(COL.gold)];
    for (const q of this.rides) this.items[RIDE]!.add(q);
    this.rides[2]!.userData.road = landRail;
    this.rides[4]!.userData.road = landRoad;
    // 짐: 컨테이너 하나 / 상자 셋 / 담지 않은 물건 셋
    this.can = this.mesh(containerG(CL, CH, CW, COL.orange), w);
    this.crates = [0, 1, 2].map((i) => this.mesh([paint(box(0.055, 0.06, 0.07, 0, 0.03, 0), [0xb98650, 0xa9743f, 0xc79a62][i]!), paint(box(0.057, 0.008, 0.072, 0, 0.03, 0), COL.woodDark)], w));
    this.goods = [this.mesh([paint(cylY(0.022, 0.06, 0, 0.03, 0, 16), COL.blue), paint(cylY(0.012, 0.014, 0, 0.066, 0, 12), COL.white)], w), this.mesh([paint(new THREE.SphereGeometry(0.028, 16, 12).translate(0, 0.028, 0), COL.red)], w), this.mesh([paint(box(0.05, 0.036, 0.04, 0, 0.018, 0), COL.gold)], w)];
    const L = X.labels;
    this.tags(w, [[L.factory, PLACE[0]! + 0.22, 0.055, 0.8], [L.port1, PLACE[1]!, 0.055, 0.8], [L.port2, PLACE[2]!, 0.055, 0.8], [L.city, PLACE[3]!, 0.055, 0.8], [L.home, PLACE[4]! - 0.12, 0.055, 0.8]], 0.062);
    this.tags(this.items[KEEP]!, [[L.store, PLACE[1]!, 0.3, -0.42]], 0.05);
    this.tags(this.items[INFO]!, [[L.info, PLACE[2]! + 0.4, 0.62, -0.64]], 0.05);
    this.board = new Board(1100, 130, 2.6, 0.307, (q, bw, bh) => {
      q.fillStyle = '#123a33';
      q.fillRect(0, 0, bw, bh);
      q.fillStyle = '#d9fff4';
      q.font = `900 56px ${FONT}`;
      q.textAlign = 'center';
      q.textBaseline = 'middle';
      q.fillText(fill(X.board, { 수: Math.max(0, this.shown) }), bw / 2, bh / 2 + 4);
    });
    this.board.mesh.position.set(0, 0.92, -0.8);
    w.add(this.board.mesh);
    this.mesh([paint(box(2.66, 0.36, 0.03, 0, 0.92, -0.822), COL.dark), ...[-1.1, 1.1].map((x) => paint(box(0.04, 0.76, 0.03, x, 0.38, -0.825), COL.steel))], w);

    // ── ② 택배의 길 ──
    const v = this.way;
    const wb: THREE.BufferGeometry[] = [paint(box(4.5, 0.02, 1.4, 0, 0.01, 0), land), paint(box(4.2, 0.004, 0.2, 0, 0.022, 0.18), 0x565e66), ...Array.from({ length: 13 }, (_, i) => paint(box(0.12, 0.003, 0.012, -1.95 + i * 0.32, 0.025, 0.18), COL.white))];
    wb.push(...houseG(0.34, COL.cream, COL.violet).map((q) => q.translate(WAYX[0]!, 0.02, -0.25)), paint(box(0.36, 0.05, 0.12, WAYX[0]!, 0.17, -0.06), COL.gold));
    for (const [i, s] of [[1, 0.62], [2, 0.5], [3, 0.36]] as const) {
      const x = WAYX[i]!;
      const h = s * 0.42;
      wb.push(paint(box(s, h, 0.4, x, 0.02 + h / 2, -0.28), [0, COL.blue, COL.teal, COL.orange][i]!), paint(box(s + 0.04, 0.02, 0.44, x, 0.03 + h, -0.28), COL.navy));
      const n = i === 1 ? 4 : i === 2 ? 3 : 2;
      for (let q = 0; q < n; q++) wb.push(paint(box((s / n) * 0.62, h * 0.5, 0.008, x - s / 2 + ((q + 0.5) * s) / n, 0.02 + h * 0.25, -0.078), 0xdfe8f0));
    }
    wb.push(...houseG(0.3, COL.cream, COL.orange).map((q) => q.translate(WAYX[4]!, 0.02, -0.22)), ...personG(0.17, COL.blue).map((q) => q.translate(WAYX[4]! + 0.22, 0.02, 0.0)));
    this.mesh(wb, v);
    this.wayTruck = truck(COL.red);
    // 옮기는 상자 셋(빈 차가 달리지 않게)
    this.mesh([-0.055, 0.005, 0.062].map((x, i) => paint(box(0.05, 0.045 + (i % 2) * 0.012, 0.065, x, RT * 2.1 + (0.045 + (i % 2) * 0.012) / 2, 0), [COL.wood, COL.gold, COL.wood][i]!)), this.wayTruck);
    v.add(this.wayTruck);
    this.wayDots = new Dots(v, 40, 0.014, 0xffd35a);
    this.wayTags = X.way.names.map((t, i) => this.tags(v, [[t, WAYX[i]!, i % 2 ? 0.5 : 0.62, -0.05]], 0.056));

    // ── ③ 물류 센터 안 ──
    const s = this.inside;
    const ib: THREE.BufferGeometry[] = [paint(box(4.6, 0.02, 1.5, 0, 0.01, 0), 0xd5dcd9)];
    // 주문 화면과 책상
    ib.push(paint(box(0.4, 0.02, 0.22, INX[0]!, 0.19, -0.3), COL.wood), ...[-0.17, 0.17].map((d) => paint(box(0.02, 0.17, 0.2, INX[0]! + d, 0.1, -0.3), COL.steel)), paint(box(0.3, 0.2, 0.015, INX[0]!, 0.33, -0.36), COL.black), paint(box(0.03, 0.06, 0.03, INX[0]!, 0.22, -0.36), COL.dark), ...personG(0.32, COL.teal).map((q) => q.translate(INX[0]! + 0.27, 0.02, -0.18)));
    // 선반
    for (const y of [0.12, 0.26, 0.4]) ib.push(paint(box(0.6, 0.014, 0.2, INX[1]!, y, -0.45), COL.steel));
    for (const x of [-0.29, 0.29]) for (const z of [-0.54, -0.36]) ib.push(paint(box(0.016, 0.5, 0.016, INX[1]! + x, 0.27, z), COL.navy));
    for (let i = 0; i < 12; i++) if (i !== 5) ib.push(paint(box(0.07 + (i % 3) * 0.012, 0.07 + (i % 2) * 0.02, 0.09, INX[1]! - 0.21 + (i % 4) * 0.14, [0.127, 0.267, 0.407][Math.floor(i / 4)]! + 0.035 + (i % 2) * 0.01, -0.45), [COL.wood, COL.gold, COL.blue, COL.green][(i * 3) % 4]!));
    // 포장대 · 저울 · 싣는 곳까지 이어지는 띠
    ib.push(paint(box(0.34, 0.12, 0.24, INX[2]!, 0.08, -0.3), COL.teal), ...[-0.1, 0.1].map((d) => paint(box(0.012, 0.2, 0.24, INX[2]! + d * 1.6, 0.24, -0.3), COL.steel)), paint(box(0.34, 0.012, 0.24, INX[2]!, 0.34, -0.3), COL.steel));
    ib.push(paint(box(0.56, 0.02, 0.18, 0.45, 0.13, -0.3), COL.black), paint(box(0.26, 0.1, 0.22, INX[3]!, 0.07, -0.3), COL.steel), paint(box(0.22, 0.016, 0.18, INX[3]!, 0.132, -0.3), COL.white), paint(cylZ(0.075, 0.02, INX[3]!, 0.36, -0.42, 32), COL.white), paint(cylY(0.008, 0.26, INX[3]!, 0.24, -0.43, 8), COL.dark), paint(box(0.5, 0.02, 0.18, 1.33, 0.13, -0.3), COL.black));
    for (const x of [0.25, 0.65, 1.15, 1.5]) ib.push(paint(box(0.02, 0.11, 0.16, x, 0.07, -0.3), COL.dark));
    ib.push(paint(box(0.05, 0.42, 0.5, 2.2, 0.23, -0.3), COL.blue), paint(box(0.06, 0.26, 0.3, 2.19, 0.15, -0.3), COL.dark), paint(box(0.34, 0.09, 0.3, 1.86, 0.065, -0.3), COL.gold));
    // 로봇 길: 바닥에 깔린 선(앞), 장애물 둘(뒤)
    ib.push(paint(box(3.4, 0.004, 0.02, 0, 0.022, 0.55), COL.navy));
    for (const x of [-0.6, 0.75]) ib.push(paint(cylY(0.05, 0.12, x, 0.08, 0.24, 18), COL.orange), paint(cylY(0.052, 0.02, x, 0.1, 0.24, 18), COL.white));
    this.mesh(ib, s);
    this.screen = new THREE.MeshBasicMaterial({ color: 0x24433c, toneMapped: false });
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.17), this.screen);
    sc.position.set(INX[0]!, 0.33, -0.351);
    s.add(sc);
    this.needle = this.mesh([paint(box(0.006, 0.056, 0.004, 0, 0.026, 0), COL.red), paint(cylZ(0.008, 0.006, 0, 0, 0, 12), COL.dark)], s);
    this.needle.position.set(INX[3]!, 0.36, -0.406);
    const robot = (col: number): THREE.BufferGeometry[] => [paint(box(0.2, 0.05, 0.15, 0, 0.04, 0), col), paint(box(0.16, 0.012, 0.12, 0, 0.071, 0), COL.steel), paint(box(0.012, 0.02, 0.1, 0.102, 0.045, 0), 0xffe25a), ...[-0.06, 0.06].flatMap((x) => [-0.07, 0.07].map((z) => paint(cylZ(0.018, 0.014, x, 0.018, z, 14), COL.black)))];
    this.picker = this.mesh(robot(COL.red), s);
    this.agv = this.mesh([...robot(COL.blue), paint(box(0.12, 0.07, 0.1, 0, 0.112, 0), COL.wood)], s);
    this.amr = this.mesh([...robot(COL.green), paint(cylY(0.026, 0.03, 0.06, 0.092, 0, 16), COL.black), paint(box(0.08, 0.06, 0.09, -0.04, 0.107, 0), COL.wood)], s);
    this.product = this.mesh([paint(box(0.075, 0.08, 0.08, 0, 0.04, 0), COL.gold)], s);
    this.parcel = this.mesh([paint(box(0.11, 0.09, 0.11, 0, 0.045, 0), COL.wood), paint(box(0.112, 0.092, 0.02, 0, 0.045, 0), 0xe6d3a8)], s);
    this.inTags = X.inside.names.map((t, i) => this.tags(s, [[t, INX[i]!, i % 2 ? 0.68 : 0.8, -0.2]], 0.054));
    this.tags(s, [[L.agv, -1.1, 0.045, 0.8], [L.amr, 1.0, 0.045, 0.8]], 0.05);
  }
  private mesh(list: THREE.BufferGeometry[], parent: THREE.Object3D): THREE.Mesh {
    const m = new THREE.Mesh(join(list), this.c.M.vc);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  private tags(parent: THREE.Object3D, list: [string, number, number, number][], h: number): THREE.Mesh {
    const m = tagSheet(list.map(([text, x, y, z]) => ({ text, pos: [x, y, z] as [number, number, number], color: C_COLOR })), h);
    parent.add(m);
    return m;
  }

  draw(o: Look, t: number): void {
    this.world.visible = o.level < 2;
    this.way.visible = o.level === 2;
    this.inside.visible = o.level === 3;
    if (o.level < 2) this.drawWorld(o, t);
    else if (o.level === 2) this.drawWay(o, t);
    else this.drawInside(o, t);
  }

  private drawWorld(o: Look, t: number): void {
    this.items.forEach((g, i) => (g.visible = !!o.put[i]));
    const land = o.land === TRUCK ? 4 : 2;
    const ph = o.phase;
    // 지나온 구간 수: 탈것은 닿은 곳에 서 있다
    const leg = !ph ? -1 : ph.at;
    const k = smooth(0, 1, o.k);
    const xs = LEG.map(([a, b], i) => {
      if (!ph || i > leg) return a;
      if (i < leg) return b;
      return ph.kind === 'ride' ? a + (b - a) * k : b;
    });
    this.rides.forEach((g, i) => {
      const l = i === 4 ? 2 : i;
      g.visible = i === 2 ? land === 2 && o.land === TRAIN : i === 4 ? land === 4 : true;
      g.position.set(xs[l]!, i === 1 ? 0.004 * Math.sin(t * 2) : i === 2 ? 0 : 0.02, 0);
      const road = g.userData.road as THREE.Object3D | undefined;
      if (road) road.visible = g.visible || (i === 4 && o.land < 0);
    });
    // 짐의 자리
    const packed = !!o.put[PACK];
    const units: THREE.Mesh[] = !packed ? this.goods : o.container ? [this.can] : this.crates;
    this.can.visible = packed && o.container;
    for (const m of this.crates) m.visible = packed && !o.container;
    for (const m of this.goods) m.visible = !packed;
    const h = !packed ? 0.06 : o.container ? CH : 0.06;
    const n = units.length;
    const off = (i: number): number => (n === 1 ? 0 : (i - 1) * 0.064);
    const deck = (l: number): number => DECK[l]!;
    const crane = ph && ph.kind !== 'ride' ? this.cranes[ph.at] : null;
    this.cranes.forEach((q, i) => {
      q.use(o.container && packed ? 0 : 1);
      if (q !== crane) q.set(PLACE[i + 1]!, HIGH);
    });
    units.forEach((m, i) => {
      m.rotation.set(0, 0, 0);
      const dx = off(i);
      if (!ph) {
        // 떠나기 전: 공장 앞
        m.position.set(PLACE[0]! + dx, 0.022, 0.03);
        return;
      }
      if (ph.kind === 'ride') {
        m.position.set(xs[ph.at]! + dx, deck(ph.at) + (ph.at === 1 ? 0.004 * Math.sin(t * 2) : 0), 0);
        return;
      }
      const sx = PLACE[ph.at + 1]!;
      const a = ph.kind === 'on' ? [sx + dx, STORE] : [LEG[ph.at]![1] + dx, deck(ph.at)];
      const b = ph.kind === 'on' ? [LEG[ph.at + 1]![0] + dx, deck(ph.at + 1)] : [sx + dx, o.put[KEEP] ? STORE : 0.02];
      if (ph.kind === 'wait') {
        m.position.set(b[0]!, b[1]!, 0);
        return;
      }
      const u = clamp01(o.k * n - i);
      const up = smooth(0, 0.35, u);
      const go = smooth(0.3, 0.7, u);
      const dn = smooth(0.65, 1, u);
      const y = u < 0.5 ? a[1]! + (HIGH - h - a[1]!) * up : HIGH - h + (b[1]! - HIGH + h) * dn;
      m.position.set(a[0]! + (b[0]! - a[0]!) * go, y, 0);
      if (o.stop === 'pack' && ph.kind === 'off') {
        // 담지 않은 물건은 옮기다 바닥에 흩어진다
        const q = smooth(0.35, 0.8, u);
        m.position.set(a[0]! + (sx - a[0]!) * go + q * (i - 1) * 0.13, y * (1 - q) + 0.022 * q, q * (0.16 + 0.07 * i));
        m.rotation.z = q * (1.2 + i);
      }
      if (crane && ((u > 0 && u < 1) || (u === 1 && i === n - 1))) crane.set(m.position.x, u < 1 && o.stop !== 'pack' ? m.position.y + h : HIGH);
    });
    if (o.home) {
      units.forEach((m, i) => m.position.set(PLACE[4]! - 0.06 + off(i), 0.022, 0.0));
    }
    let q = 0;
    if (o.put[INFO]) for (let i = 0; i < 12; i++) this.info.put(q++, PLACE[0]! + ((i / 12 + t * 0.12) % 1) * (PLACE[4]! - PLACE[0]!), 0.53, -0.655);
    this.info.show(q);
    const hr = Math.round(o.hours);
    if (hr !== this.shown) {
      this.shown = hr;
      this.board.redraw();
    }
  }

  private drawWay(o: Look, t: number): void {
    this.wayTags.forEach((m, i) => (m.visible = i < o.n));
    const i = Math.max(0, o.n - 1);
    const a = WAYX[Math.max(0, i - 1)]!;
    const b = WAYX[i]!;
    const x = a + (b - a) * smooth(0, 1, o.step);
    this.wayTruck.visible = o.n > 0;
    this.wayTruck.position.set(x, 0.02, 0.18);
    let q = 0;
    for (let e = 0; e + 1 < o.n; e++) for (let p = 0; p < 8; p++) this.wayDots.put(q++, WAYX[e]! + ((p / 8 + t * 0.3) % 1) * 0.9, 0.05, 0.36);
    this.wayDots.show(q);
  }

  private drawInside(o: Look, t: number): void {
    const n = o.n;
    const k = smooth(0, 1, o.step);
    this.inTags.forEach((m, i) => (m.visible = i < n));
    this.screen.color.setHex(n > 0 ? 0x4fe0b0 : 0x24433c);
    const S0: [number, number, number] = [INX[1]! + 0.0, 0.267, -0.45];
    const top = 0.077;
    // 로봇: 선반 앞에서 제품을 받아 포장대 앞으로
    const rx = n < 2 ? INX[1]! : n === 2 ? INX[1]! + (INX[2]! - 0.28 - INX[1]!) * smooth(0.35, 1, o.step) : INX[2]! - 0.28;
    this.picker.position.set(rx, 0.02, -0.18);
    this.product.visible = n < 3 || (n === 3 && k < 0.55);
    this.parcel.visible = n > 3 || (n === 3 && k >= 0.55);
    if (n < 2) this.product.position.set(...S0);
    else if (n === 2) {
      const d = smooth(0, 0.3, o.step);
      this.product.position.set(d < 1 ? S0[0] : rx, S0[1] + (top + 0.02 - S0[1]) * d, S0[2] + (-0.18 - S0[2]) * d);
    } else {
      const d = smooth(0, 0.5, o.step);
      this.product.position.set(rx + (INX[2]! - rx) * d, 0.097 + 0.043 * d + 0.05 * Math.sin(d * Math.PI), -0.18 - 0.12 * d);
    }
    const px = n <= 3 ? INX[2]! : n === 4 ? INX[2]! + (INX[3]! - INX[2]!) * k : INX[3]! + (INX[4]! - INX[3]!) * k;
    this.parcel.position.set(px, 0.14 - (n === 5 ? 0.03 * k : 0), -0.3);
    this.needle.rotation.z = n >= 4 ? -1.5 * (n === 4 ? smooth(0.85, 1, o.step) : 1 - smooth(0, 0.15, o.step)) : 0;
    // 운반 로봇 둘: 하나는 선을 따라, 하나는 장애물을 피해. 끝에서 돌아서 되돌아간다
    const go = (speed: number, ph: number): [number, number] => {
      const q = (t * speed + ph) % 2;
      const s = q < 1 ? q : 2 - q;
      return [-1.6 + 3.2 * s, q < 1 ? 1 : -1];
    };
    const [ax, ad] = go(0.13, 0);
    this.agv.position.set(ax, 0.02, 0.55);
    this.agv.rotation.y = ad > 0 ? 0 : Math.PI;
    const [bx, bd] = go(0.12, 0.6);
    const avoid = (x: number): number => 0.24 + [-0.6, 0.75].reduce((q, c) => q + 0.15 * Math.exp(-(((x - c) / 0.2) ** 2)), 0);
    const dz = (avoid(bx + 0.01) - avoid(bx - 0.01)) / 0.02;
    this.amr.position.set(bx, 0.02, avoid(bx));
    this.amr.rotation.y = -Math.atan(dz) + (bd > 0 ? 0 : Math.PI);
  }
}
