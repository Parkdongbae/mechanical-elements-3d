// ★ 손으로 돌리는 발전기 모형(마당 겉모습과 전용 장면이 함께 쓴다) + 전용 장면.
// 짜임: 가로 축(x) 왼쪽 끝에 손잡이, 가운데에 위(엔극)·아래(에스극) 자석 사이의 코일, 오른쪽에 전기를 이어 주는 자리(나뉜 고리 + 닿는 조각 둘).
// 닿는 조각 A → 판의 부품 → 떼고 이을 수 있는 도선 → 닿는 조각 B → 코일 → A 로 한 바퀴가 닫힌다.
// 방향: 손잡이 쪽에서 축을 보아 시계 방향(rotation.x +) 으로 돌리면 전류가 A 로 나온다. 전지의 + 를 A 에 이으면 전류가 거꾸로 들어가 같은 시계 방향으로 돈다.
//   (위 자석이 엔극이라 자기장은 아래쪽, 코일 위쪽 변의 전류가 −x 로 흐를 때 그 변이 받는 힘은 +z — 시계 방향.)

import * as THREE from 'three';
import { type Ctx, type P3, BeadPool, Flow, tagSheet, batteryParts, boxG, cylG, rodG, wireG, mergeGeos, rigid, ease, canvasTex, COPPER, C_COLOR } from '../common';
import { STATIONS } from '../data';
import { mergeStatic } from '../../../../../musk/kit/merge';
import { collapseStatics } from '../../../../comm/halls/mergePanels';

export const ORIGIN = new THREE.Vector3(0, 0, 110);
/** 책상 윗면 높이(전용 장면) */
export const DESK = 1.0;

const MX = -0.42;
const AY = 0.36;
const CL = 0.2;
const CR = 0.14;
const CX = MX + 0.33;
const TA: P3 = [0.36, 0.07, 0.16];
const TB: P3 = [1.06, 0.07, 0.16];
const G0 = 0.62;
const G1 = 0.3;
const BZ = -0.3;

const cylX = (r: number, len: number, x: number, y = 0, z = 0, seg = 20): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2).translate(x, y, z);

export type Load = 'led' | 'bulb' | 'battery';

export class Rig {
  readonly group = new THREE.Group();
  readonly fixed = new THREE.Group();
  readonly flow: Flow;
  private rotor = new THREE.Group();
  private link = new THREE.Group();
  private mods: Record<Load, THREE.Group>;
  private bat: THREE.Group;
  private lens: THREE.MeshStandardMaterial;
  private halo: THREE.MeshBasicMaterial;
  private fil: THREE.MeshStandardMaterial;
  private bulbHalo: THREE.MeshBasicMaterial;
  private linkK = 0;
  private batK = 0;
  private phase = 99;
  load: Load = 'led';
  /** 누적 각(rad) */
  angle = 0;
  joined = true;
  /** 전지가 받침에 끼워져 있는지(떼면 위로 들려 닿는 조각에서 떨어진다) */
  linked = true;
  private liftK = 0;
  batDir = 1;
  led = 0;
  bulb = 0;

  constructor(c: Ctx, pool: BeadPool, beadR: number) {
    const M = c.M;
    const put = (g: THREE.BufferGeometry, m: THREE.Material): void => {
      this.fixed.add(new THREE.Mesh(g, m));
    };
    // 바탕 판
    put(boxG(0.98, 0.04, 0.56, MX, 0.02, -0.02), M.wood);
    put(boxG(0.98, 0.04, 0.4, 0.71, 0.02, 0.12), M.wood);
    // 자석 틀(뒤쪽 기둥) + 위 자석(빨강) + 아래 자석(파랑)
    put(mergeGeos([boxG(0.4, 0.68, 0.06, MX, 0.38, -0.24), boxG(0.4, 0.06, 0.3, MX, 0.69, -0.1), boxG(0.4, 0.03, 0.3, MX, 0.055, -0.1)]), M.iron);
    put(boxG(0.38, 0.11, 0.24, MX, 0.605, -0.0), M.red);
    put(boxG(0.38, 0.11, 0.24, MX, 0.125, -0.0), M.blue);
    // 축 받침 둘
    for (const x of [MX - 0.27, MX + 0.23]) put(mergeGeos([boxG(0.035, AY - 0.02, 0.08, x, (AY - 0.02) / 2 + 0.02, 0), cylX(0.038, 0.04, x, AY)]), M.brass);
    // 전기를 이어 주는 자리: 닿는 조각 둘(위 = A, 아래 = B)과 받침
    put(mergeGeos([boxG(0.05, 0.012, 0.03, CX, AY + 0.041, 0), boxG(0.05, 0.012, 0.03, CX, AY - 0.041, 0)]), M.copper);
    put(mergeGeos([boxG(0.03, 0.42, 0.03, CX, 0.23, -0.12), boxG(0.03, 0.02, 0.12, CX, AY + 0.06, -0.07), boxG(0.03, 0.02, 0.12, CX, AY - 0.06, -0.07)]), M.wood);
    // 도선: A → 판 왼쪽 단자 / 판 오른쪽 단자 → 뒤 → (떼는 마디) → B
    const wA: P3[] = [[CX, AY + 0.047, 0.0], [CX + 0.06, AY + 0.09, 0.03], [CX + 0.14, 0.12, 0.12], [0.24, 0.05, 0.16], TA];
    const wT: P3[] = [TB, [1.13, 0.05, 0.16], [1.13, 0.03, BZ], [G0, 0.05, BZ]];
    const wB: P3[] = [[G1, 0.05, BZ], [0.1, 0.03, BZ], [CX + 0.05, 0.1, -0.05], [CX, AY - 0.047, 0.0]];
    put(mergeGeos([wA, wT, wB].map((w) => wireG(w, 0.011))), M.wire);
    put(mergeGeos([cylG(0.022, 0.026, 0.055, G0, 0, BZ, 14), cylG(0.022, 0.026, 0.055, G1, 0, BZ, 14), cylG(0.02, 0.022, 0.035, TA[0], 0.04, TA[2], 14), cylG(0.02, 0.022, 0.035, TB[0], 0.04, TB[2], 14)]), M.brass);
    this.link.position.set(G1, 0.057, BZ);
    this.link.add(new THREE.Mesh(wireG([[0, 0, 0], [G0 - G1, 0, 0]], 0.014), M.red));
    // 돌아가는 것: 축 + 코일 + 나뉜 고리 + 손잡이
    this.rotor.position.set(0, AY, 0);
    const wind: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 4; i++) {
      const r = CR - i * 0.013;
      const l = CL - i * 0.013;
      const pts: P3[] = [[MX + l, -r, 0], [MX - l, -r, 0], [MX - l, r, 0], [MX + l, r, 0]];
      for (let j = 0; j < 4; j++) wind.push(rodG(pts[j]!, pts[(j + 1) % 4]!, 0.0065, 7));
    }
    wind.push(rodG([MX + CL - 0.04, 0.1, 0], [CX - 0.02, 0.026, 0], 0.006, 7), rodG([MX + CL - 0.04, -0.1, 0], [CX - 0.02, -0.026, 0], 0.006, 7));
    const half = (a: number): THREE.BufferGeometry => new THREE.CylinderGeometry(0.034, 0.034, 0.055, 18, 1, false, a, Math.PI - 0.24).rotateZ(Math.PI / 2).translate(CX, 0, 0);
    this.rotor.add(
      rigid([
        [cylX(0.012, 0.98, MX - 0.05), M.steel],
        [mergeGeos(wind), M.copper],
        [boxG(CL * 2 - 0.06, 0.05, 0.03, MX, 0, 0), M.woodDark],
        [mergeGeos([half(-Math.PI / 2 + 0.12), half(Math.PI / 2 + 0.12)]), M.copper],
        [mergeGeos([boxG(0.022, 0.25, 0.034, MX - 0.52, 0.105, 0), cylX(0.026, 0.03, MX - 0.52)]), M.brass],
        [mergeGeos([cylX(0.022, 0.13, MX - 0.595, 0.21), new THREE.SphereGeometry(0.024, 14, 10).translate(MX - 0.66, 0.21, 0)]), M.woodDark]
      ])
    );
    // 판 위의 부품 셋(하나만 보인다)
    const yv = 0.085;
    const led = new THREE.Group();
    led.add(
      rigid([
        [mergeGeos([wireG([[TA[0], yv, 0.16], [0.5, yv, 0.16], [0.545, 0.12, 0.16], [0.545, 0.2, 0.16]], 0.008), wireG([[0.595, 0.2, 0.16], [0.595, 0.12, 0.16], [0.64, yv, 0.16], [0.72, yv, 0.16]], 0.008), wireG([[0.96, yv, 0.16], [TB[0], yv, 0.16]], 0.008)]), M.steel],
        [cylX(0.03, 0.22, 0.84, yv, 0.16), M.cream],
        [mergeGeos([-0.06, -0.02, 0.02, 0.06].map((d) => cylX(0.0315, 0.014, 0.84 + d, yv, 0.16))), M.dark]
      ])
    );
    this.lens = new THREE.MeshStandardMaterial({ color: c.bright ? 0xb03028 : 0x7a201a, emissive: 0xff2a18, emissiveIntensity: 0, roughness: 0.25, transparent: true, opacity: 0.92 });
    led.add(new THREE.Mesh(mergeGeos([cylG(0.05, 0.05, 0.08, 0.57, 0.2, 0.16, 24), new THREE.SphereGeometry(0.05, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).translate(0.57, 0.28, 0.16), cylG(0.058, 0.058, 0.014, 0.57, 0.195, 0.16, 24)]), this.lens));
    this.halo = new THREE.MeshBasicMaterial({ color: 0xff4a30, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    led.add(new THREE.Mesh(new THREE.SphereGeometry(0.105, 24, 16).translate(0.57, 0.265, 0.16), this.halo));

    const bulb = new THREE.Group();
    bulb.add(
      rigid([
        [mergeGeos([wireG([[TA[0], yv, 0.16], [0.62, yv, 0.16], [0.68, 0.12, 0.16]], 0.008), wireG([[0.74, 0.12, 0.16], [0.8, yv, 0.16], [TB[0], yv, 0.16]], 0.008), rodG([0.69, 0.2, 0.16], [0.675, 0.3, 0.16], 0.005, 6), rodG([0.73, 0.2, 0.16], [0.745, 0.3, 0.16], 0.005, 6)]), M.steel],
        [mergeGeos([cylG(0.085, 0.1, 0.05, 0.71, 0.04, 0.16, 24)]), M.woodDark],
        [cylG(0.048, 0.048, 0.12, 0.71, 0.09, 0.16, 20), M.brass]
      ])
    );
    this.fil = new THREE.MeshStandardMaterial({ color: 0x33271a, emissive: 0xffb040, emissiveIntensity: 0 });
    bulb.add(new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.006, 8, 24, Math.PI).translate(0.71, 0.3, 0.16), this.fil));
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.105, 28, 20).translate(0.71, 0.3, 0.16), M.glass);
    this.bulbHalo = new THREE.MeshBasicMaterial({ color: c.bright ? 0xff9c0a : 0xffc860, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    bulb.add(new THREE.Mesh(new THREE.SphereGeometry(0.099, 24, 16).translate(0.71, 0.3, 0.16), this.bulbHalo), gl);

    const battery = new THREE.Group();
    battery.add(rigid([[mergeGeos([wireG([[TA[0], yv, 0.16], [0.44, 0.13, 0.16]], 0.008), wireG([[0.98, 0.13, 0.16], [TB[0], yv, 0.16]], 0.008), boxG(0.01, 0.09, 0.05, 0.445, 0.13, 0.16), boxG(0.01, 0.09, 0.05, 0.975, 0.13, 0.16)]), M.steel], [boxG(0.56, 0.035, 0.13, 0.71, 0.055, 0.16), M.woodDark]]));
    // 전지 두 칸(3 V) — 1.5 V 때는 한 칸을 구리 막대로 바꾼다
    this.bat = new THREE.Group();
    this.bat.position.set(0.71, 0.13, 0.16);
    const cellL = rigid(batteryParts(M, 1, -0.13, 0, 0, 0.26, 0.05));
    const cellR = rigid(batteryParts(M, 1, 0.13, 0, 0, 0.26, 0.05));
    const bar = rigid([[boxG(0.26, 0.016, 0.03, 0.13, 0, 0), M.copper]]);
    this.bat.add(cellL, cellR, bar);
    battery.add(this.bat);
    this.mods = { led, bulb, battery };
    this.group.add(this.rotor, this.link, led, bulb, battery);
    this.pathHead = [...wA];
    this.pathTail = [...wT, ...wB];
    this.flow = new Flow(pool, 64, this.path(0), null, beadR).gap([G0, 0.05, BZ], [G1, 0.05, BZ], () => !this.joined).gap([0.43, 0.13, 0.16], [0.99, 0.187, 0.16], () => this.load === 'battery' && !this.linked);
    this.cells(2);
  }

  private pathHead: P3[];
  private pathTail: P3[];

  cells(n: 1 | 2): void {
    this.bat.children[1]!.visible = n === 2;
    this.bat.children[2]!.visible = n === 1;
  }

  /** 도는 길: A → 부품 → 떼는 마디 → B → 코일 아래쪽 변 → 왼쪽 → 위쪽 변 → A. th = 위쪽 변이 선 자리(−90° ~ 90°) */
  private path(th: number): P3[] {
    const y = 0.085;
    const mid: Record<Load, P3[]> = {
      led: [[0.5, y, 0.16], [0.545, 0.12, 0.16], [0.545, 0.22, 0.16], [0.595, 0.22, 0.16], [0.595, 0.12, 0.16], [0.64, y, 0.16], [0.72, 0.12, 0.16], [0.96, 0.12, 0.16]],
      bulb: [[0.62, y, 0.16], [0.69, 0.2, 0.16], [0.675, 0.3, 0.16], [0.71, 0.335, 0.16], [0.745, 0.3, 0.16], [0.73, 0.2, 0.16], [0.8, y, 0.16]],
      battery: [[0.44, 0.13, 0.16], [0.46, 0.187, 0.16], [0.96, 0.187, 0.16], [0.98, 0.13, 0.16]]
    };
    const s = Math.sin(th);
    const k = Math.cos(th);
    const at = (x: number, r: number): P3 => [x, AY + r * k, r * s];
    return [...this.pathHead, ...mid[this.load], ...this.pathTail, at(CX - 0.02, -0.026), at(MX + CL - 0.02, -0.12), at(MX - CL, -0.12), at(MX - CL, 0.12), at(MX + CL - 0.02, 0.12), at(CX - 0.02, 0.026)];
  }

  setLoad(l: Load): void {
    this.load = l;
    this.phase = 99;
  }

  update(dt: number): void {
    this.rotor.rotation.x = this.angle;
    for (const k of ['led', 'bulb', 'battery'] as const) this.mods[k].visible = this.load === k;
    this.lens.emissiveIntensity = this.led * 4.5;
    this.halo.opacity = this.led * 0.2;
    this.fil.emissiveIntensity = this.bulb * 9;
    this.bulbHalo.opacity = Math.max(0, this.bulb - 0.04) * 0.75;
    this.linkK = ease(this.linkK, this.joined ? 0 : 1, dt, 9);
    this.link.rotation.z = this.linkK * 0.8;
    // 전지의 + 가 왼쪽(A 쪽)이면 1
    this.batK = ease(this.batK, this.batDir > 0 ? Math.PI : 0, dt, 8);
    this.bat.rotation.y = this.batK;
    this.liftK = ease(this.liftK, this.linked ? 0 : 1, dt, 9);
    this.bat.position.y = 0.13 + this.liftK * 0.15;
    let th = this.angle % Math.PI;
    if (th > Math.PI / 2) th -= Math.PI;
    if (th < -Math.PI / 2) th += Math.PI;
    if (Math.abs(th - this.phase) > 0.02) {
      this.phase = th;
      this.flow.setPath(this.path(th));
    }
    this.flow.update(dt);
  }
}

export interface CrankScene {
  group: THREE.Group;
  rig: Rig;
}

/** 전용 장면: 책상 + 뒷벽 + 모형 + 이름표 + 조명 셋 */
export function buildCrankScene(c: Ctx): CrankScene {
  const group = new THREE.Group();
  group.name = 'spark:crankScene';
  group.position.copy(ORIGIN);
  group.visible = false;
  c.kit.root.add(group);
  const M = c.M;
  const st = new THREE.Group();
  group.add(st);
  const put = (g: THREE.BufferGeometry, m: THREE.Material): void => {
    st.add(new THREE.Mesh(g, m));
  };
  put(boxG(5.2, 0.08, 2.2, 0.2, DESK - 0.04, 0), M.woodDark);
  for (const x of [-2.1, 2.5]) for (const z of [-0.9, 0.9]) put(boxG(0.12, DESK - 0.08, 0.12, x, (DESK - 0.08) / 2, z), M.woodDark);
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 12).translate(0.2, 4, -4.2),
    new THREE.MeshBasicMaterial({
      map: canvasTex(512, 256, (g) => {
        const gr = g.createRadialGradient(256, 120, 20, 256, 128, 300);
        gr.addColorStop(0, c.bright ? '#e9dcc2' : '#4a3d2a');
        gr.addColorStop(1, c.bright ? '#b99f74' : '#1a150e');
        g.fillStyle = gr;
        g.fillRect(0, 0, 512, 256);
      }),
      fog: false,
      toneMapped: false
    })
  );
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 16).rotateX(-Math.PI / 2).translate(0.2, 0, 3), new THREE.MeshStandardMaterial({ color: c.bright ? 0xb08a5a : 0x3a2c1c, roughness: 0.8 }));
  group.add(wall, floor);
  const pool = new BeadPool(group, c.bright, 70);
  const rig = new Rig(c, pool, 0.0145);
  // 알갱이는 장면 좌표(책상 위)에 놓인다
  pool.mesh.position.y = DESK;
  rig.group.position.y = DESK;
  rig.fixed.position.y = DESK;
  st.add(rig.fixed);
  group.add(rig.group);
  mergeStatic(st);
  collapseStatics(st);
  const L = STATIONS['spark-crank'].labels;
  const y = DESK;
  const tags = tagSheet(
    [
      { text: L.magnet!, pos: [MX, y + 0.8, 0.06], color: C_COLOR },
      { text: L.coil!, pos: [MX - 0.02, y + 0.235, 0.16], color: COPPER },
      { text: L.handle!, pos: [MX - 0.62, y + 0.68, 0.02], color: C_COLOR },
      { text: L.brush!, pos: [CX + 0.16, y + 0.56, 0.03], color: COPPER },
      { text: L.wire!, pos: [0.46, y + 0.17, BZ + 0.02], color: COPPER }
    ],
    0.036
  );
  group.add(tags);
  const key = new THREE.SpotLight(0xfff0d8, c.bright ? 90 : 60, 0, 0.6, 0.6, 2);
  key.position.set(-1.6, 4.4, 3.2);
  key.target.position.set(0.1, DESK, 0);
  if (c.kit.quality === 'high') {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
  }
  const fill = new THREE.HemisphereLight(0xfff6e6, 0x8a6a44, c.bright ? 1.5 : 0.8);
  group.add(key, key.target, fill);
  for (const o of [st, rig.group]) o.traverse((m) => {
    if ((m as THREE.Mesh).isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  return { group, rig };
}
