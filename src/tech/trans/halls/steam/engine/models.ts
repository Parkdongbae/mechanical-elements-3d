// 증기 기관 모형 둘 — A 구역 전시대(뉴커먼 기관을 뜯어 봐요·와트 기관을 뜯어 봐요)와 ★ 기관실 장면이 함께 쓴다.
// 모두 「단순하게 그린 모형」(크기·비례는 실제와 다르다). 움직이는 부품만 따로 두고, 나머지는 재질별로 합친다(그리기 호출 줄이기).
//
// NewcomenModel(대기압 기관): 불 아궁이 위 보일러 → 증기 밸브 → 위가 열린 실린더(속이 보이게 반투명) → 피스톤 → 사슬 → 흔들보(아치 머리) → 펌프 막대 → 갱도 입구.
//   실린더 곁 찬물 통과 찬물 뿜는 관, 흔들보에 매단 못 막대. 피스톤 위 「공기의 압력」 화살표.
//   흔들보 끝이 아치 모양이라 사슬은 늘 곧게 매달린다(사슬 윗점 높이는 그대로, 길이만 바뀐다).
// WattModel(복동 회전 기관): 따로 선 보일러 → 나비 밸브(조속기가 여닫음) → 증기 관 → 위·아래 증기 밸브 → 닫힌 실린더(둘레 증기 싸개) →
//   위·아래 응축기 밸브 → 찬물 통 속 분리 응축기 + 공기 펌프 → 흔들보 + 평행 운동 장치(또는 사슬) →
//   (펌프 꼴) 펌프 막대 / (회전 꼴) 연결 막대 + 태양·행성 톱니바퀴(또는 크랭크) + 플라이휠 + 원심 조속기(벨트).
//   좌표(모형 단위 m, 크기 k 를 곱함): 실린더 x −0.6, 흔들보 축 [0.4, 2.15], 축(플라이휠) [1.4, 0.89].
// 이름표는 tagSheet 한 판(앞면 +z). mark(이름) 은 그 부품 둘레에 붉은 고리를 띄운다(틀린 순서·실패 까닭을 가리킬 때).

import * as THREE from 'three';
import { type Ctx, tagSheet, rod, placeRod, ST_COLOR, COOL } from '../common';
import { NEWCOMEN, WATT_BUILD } from '../data';
import type { ExplodePart } from '../../../../shared/explode';
import { mergeStatic } from '../../../../../musk/kit/merge';
import { collapseStatics } from '../../../../comm/halls/mergePanels';

/** collapseStatics 는 남길 것을 모르므로, 움직이는 직속 자식을 잠시 떼었다 붙인다 */
function collapseKeep(grp: THREE.Group, keep: THREE.Object3D[]): void {
  const off = keep.filter((o) => o.parent === grp);
  for (const o of off) grp.remove(o);
  collapseStatics(grp);
  for (const o of off) grp.add(o);
}

type V3 = [number, number, number];

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

/** 단위 길이(1) 막대 — placeRod 로 두 점 사이에 놓는다 */
function unitRod(r: number, mat: THREE.Material, seg = 8): THREE.Mesh {
  return new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, seg), mat);
}

/** 붉은 표시 고리(깜박임) */
class Marker {
  readonly mesh: THREE.Mesh;
  private on = false;
  constructor() {
    this.mesh = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 40), new THREE.MeshBasicMaterial({ color: 0xff4a3a, transparent: true, opacity: 0.9, depthTest: false }));
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
  }
  show(pos: V3 | null, r = 0.16): void {
    this.on = !!pos;
    this.mesh.visible = this.on;
    if (pos) {
      this.mesh.position.set(...pos);
      this.mesh.scale.setScalar(r);
    }
  }
  update(t: number): void {
    if (!this.on) return;
    (this.mesh.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.4 * Math.sin(t * 8);
  }
}

/** 공기 압력 화살표(아래를 가리킴) */
function airArrows(mat: THREE.Material, cx: number, y: number, r: number): THREE.Group {
  const g = new THREE.Group();
  for (const dx of [-r * 0.6, 0, r * 0.6]) {
    const shaft = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 6), mat, cx + dx, y + 0.12, 0);
    const head = mesh(new THREE.ConeGeometry(0.035, 0.07, 10), mat, cx + dx, y - 0.01, 0);
    head.rotation.x = Math.PI;
    g.add(shaft, head);
  }
  return g;
}

// ═════════════ 뉴커먼 기관 ═════════════

export type NewcomenPart = 'boiler' | 'valve' | 'jet' | 'cylinder' | 'piston' | 'chain' | 'beam' | 'rod' | 'plug';

export interface NewcomenState {
  /** 피스톤 자리 0(아래) ~ 1(위) */
  p: number;
  valve: boolean;
  jet: boolean;
  /** 피스톤 아래 증기 양 0 ~ 1 */
  steam: number;
  /** 공기가 피스톤을 누르는 중(화살표 밝게) */
  push: boolean;
  /** 퍼 올린 물 0 ~ 1 */
  water: number;
}

const NC = { cx: -0.65, pivot: [0, 2.3] as [number, number], R: 0.65, pBot: 1.1, travel: 0.42, cylBot: 1.0, cylTop: 1.62 };

export class NewcomenModel {
  readonly group = new THREE.Group();
  readonly labels: THREE.Mesh;
  private piston: THREE.Mesh;
  private chain: THREE.Mesh;
  private beam = new THREE.Group();
  private rodChain: THREE.Mesh;
  private pumpRod = new THREE.Group();
  private valveH = new THREE.Group();
  private jetH = new THREE.Group();
  private steam: THREE.Mesh;
  private steamMat: THREE.MeshStandardMaterial;
  private vac: THREE.Mesh;
  private spray: THREE.Mesh[] = [];
  private neckSteam: THREE.Mesh;
  private arrows: THREE.Group;
  private arrowMat: THREE.MeshStandardMaterial;
  private water: THREE.Mesh;
  private marker = new Marker();
  get beamGroup(): THREE.Group {
    return this.beam;
  }
  /** 분해 보기에 쓰는 부품 묶음 */
  parts!: Record<'boiler' | 'cylinder' | 'piston' | 'rod' | 'jet', THREE.Group>;
  private s: NewcomenState = { p: 0, valve: false, jet: false, steam: 0, push: false, water: 0 };

  constructor(c: Ctx, k = 1, o: { labels?: boolean; tagH?: number } = {}) {
    const M = c.M;
    const g = this.group;
    g.scale.setScalar(k);
    const stat = new THREE.Group();
    g.add(stat);
    const pB = new THREE.Group();
    const pC = new THREE.Group();
    const pP = new THREE.Group();
    const pR = new THREE.Group();
    // 찬물 통·찬물 뿜는 관은 실린더와 따로 떼어진다(분해 보기에서 실린더와 함께 날아가지 않게)
    const pJ = new THREE.Group();
    g.add(pB, pC, pP, pR, pJ);
    this.parts = { boiler: pB, cylinder: pC, piston: pP, rod: pR, jet: pJ };
    const { cx, pivot, R } = NC;
    // 아궁이(벽돌) + 불빛
    pB.add(mesh(new THREE.BoxGeometry(1.0, 0.34, 0.9), M.brick, cx, 0.17, 0));
    pB.add(mesh(new THREE.PlaneGeometry(0.44, 0.16), M.fire, cx, 0.15, 0.452));
    // 보일러(구리 통 + 둥근 지붕)
    pB.add(mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.45, 24), M.copper, cx, 0.565, 0));
    const dome = mesh(new THREE.SphereGeometry(0.42, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.copper, cx, 0.79, 0);
    dome.scale.y = 0.4;
    pB.add(dome);
    // 보일러와 실린더 사이 목(증기 밸브 자리)
    pB.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 12), M.iron, cx, 0.92, 0));
    this.neckSteam = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 10), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.6, transparent: true, opacity: 0, depthWrite: false }), cx, 0.92, 0.075);
    pB.add(this.neckSteam);
    // 증기 밸브 손잡이(돌아감)
    this.valveH.position.set(cx + 0.09, 0.93, 0.07);
    const vh = mesh(new THREE.BoxGeometry(0.2, 0.03, 0.03), M.red, 0.1, 0, 0);
    this.valveH.add(vh, mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 10), M.brassDark, 0, 0, 0));
    this.valveH.children[1]!.rotation.x = Math.PI / 2;
    pB.add(this.valveH);
    // 실린더(위가 열림, 속이 보이게 반투명) + 위·아래 테
    const shell = new THREE.MeshStandardMaterial({ color: 0x8d969b, metalness: 0.4, roughness: 0.35, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false });
    const cyl = mesh(new THREE.CylinderGeometry(0.21, 0.21, NC.cylTop - NC.cylBot, 28, 1, true), shell, cx, (NC.cylTop + NC.cylBot) / 2, 0);
    cyl.renderOrder = 2;
    pC.add(cyl);
    for (const y of [NC.cylBot, NC.cylTop]) {
      const ring = mesh(new THREE.TorusGeometry(0.215, 0.018, 6, 28), M.brass, cx, y, 0);
      ring.rotation.x = Math.PI / 2;
      pC.add(ring);
    }
    pC.add(mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 28), M.iron, cx, NC.cylBot - 0.005, 0));
    // 실린더 안 증기·진공
    this.steamMat = new THREE.MeshStandardMaterial({ color: 0xf6f7f8, emissive: 0xffffff, emissiveIntensity: 0.25, roughness: 1, transparent: true, opacity: 0, depthWrite: false });
    this.steam = mesh(new THREE.CylinderGeometry(0.195, 0.195, 1, 24), this.steamMat, cx, 0, 0);
    this.vac = mesh(new THREE.CylinderGeometry(0.195, 0.195, 1, 24), new THREE.MeshBasicMaterial({ color: 0x1b2a55, transparent: true, opacity: 0, depthWrite: false }), cx, 0, 0);
    pC.add(this.steam, this.vac);
    // 피스톤 + 사슬
    this.piston = mesh(new THREE.CylinderGeometry(0.195, 0.195, 0.06, 24), M.ironDark, cx, NC.pBot, 0);
    this.chain = unitRod(0.018, M.ironDark, 6);
    pP.add(this.piston, this.chain);
    // 흔들보 기둥(벽돌) + 받침
    stat.add(mesh(new THREE.BoxGeometry(0.3, pivot[1] - 0.06, 0.5), M.brickDark, pivot[0], (pivot[1] - 0.06) / 2, -0.05));
    stat.add(mesh(new THREE.BoxGeometry(0.2, 0.08, 0.3), M.iron, pivot[0], pivot[1] - 0.06, 0));
    // 흔들보(나무) + 아치 머리 둘 + 못 막대(흔들보에 매달림)
    this.beam.position.set(pivot[0], pivot[1], 0);
    this.beam.add(mesh(new THREE.BoxGeometry(1.5, 0.1, 0.12), M.wood, 0, 0.06, 0));
    for (const side of [-1, 1]) {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(R, 0.035, 6, 14, 0.7), M.ironDark);
      arc.rotation.z = side < 0 ? Math.PI - 0.35 : -0.35;
      this.beam.add(arc);
    }
    this.beam.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 12), M.iron, 0, 0, 0));
    this.beam.children[this.beam.children.length - 1]!.rotation.x = Math.PI / 2;
    const plug = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.8, 6), M.wood, -0.3, -0.4, 0.08);
    this.beam.add(plug);
    for (const y of [-0.55, -0.7]) this.beam.add(mesh(new THREE.BoxGeometry(0.05, 0.02, 0.03), M.brassDark, -0.3, y, 0.08));
    g.add(this.beam);
    // 펌프 쪽: 갱도 입구(돌) + 펌프 막대(사슬 + 막대) + 퍼 올린 물 통
    pR.add(mesh(new THREE.BoxGeometry(0.5, 0.3, 0.5), M.stone, R, 0.15, 0));
    pR.add(mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshBasicMaterial({ color: 0x050607 }), R, 0.302, 0));
    pR.children[pR.children.length - 1]!.rotation.x = -Math.PI / 2;
    this.rodChain = unitRod(0.016, M.ironDark, 6);
    pR.add(this.rodChain);
    this.pumpRod.add(mesh(new THREE.BoxGeometry(0.05, 1.8, 0.05), M.wood, 0, -0.9, 0), mesh(new THREE.BoxGeometry(0.12, 0.04, 0.08), M.iron, 0, 0, 0));
    pR.add(this.pumpRod);
    pR.add(mesh(new THREE.BoxGeometry(0.34, 0.2, 0.3), M.woodDark, R + 0.45, 0.1, 0.05));
    pR.add(rod([R + 0.12, 0.28, 0.05], [R + 0.36, 0.2, 0.05], 0.03, M.iron, 8));
    this.water = mesh(new THREE.BoxGeometry(0.3, 1, 0.26), M.water, R + 0.45, 0.02, 0.05);
    pR.add(this.water);
    // 찬물 통(높은 곳) + 찬물 뿜는 관 + 꼭지 손잡이
    const jx = cx - 0.38;
    pJ.add(mesh(new THREE.BoxGeometry(0.28, 0.2, 0.28), M.iron, jx, 2.05, 0));
    pJ.add(mesh(new THREE.BoxGeometry(0.24, 0.02, 0.24), M.water, jx, 2.15, 0));
    pJ.add(rod([jx, 1.95, 0], [jx, 1.04, 0], 0.022, M.copper, 8));
    pJ.add(rod([jx, 1.04, 0], [cx - 0.12, 1.04, 0], 0.022, M.copper, 8));
    pJ.add(rod([jx, 1.95, 0], [jx, 0.0, 0.0], 0.01, M.ironDark, 4));
    this.jetH.position.set(jx, 1.45, 0.03);
    this.jetH.add(mesh(new THREE.BoxGeometry(0.16, 0.025, 0.025), M.green, 0.08, 0, 0.02), mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 10), M.brassDark, 0, 0, 0));
    this.jetH.children[1]!.rotation.x = Math.PI / 2;
    pJ.add(this.jetH);
    const sprayMat = new THREE.MeshStandardMaterial({ color: 0x6fb6ff, emissive: COOL, emissiveIntensity: 0.6, transparent: true, opacity: 0.9 });
    for (let i = 0; i < 10; i++) {
      const d = mesh(new THREE.SphereGeometry(0.018, 6, 4), sprayMat, cx, NC.cylBot + 0.05, 0);
      d.visible = false;
      this.spray.push(d);
      pC.add(d);
    }
    // 공기의 압력 화살표
    this.arrowMat = new THREE.MeshStandardMaterial({ color: 0x9fd3ff, emissive: 0x9fd3ff, emissiveIntensity: 0.5, transparent: true, opacity: 0.35 });
    this.arrows = airArrows(this.arrowMat, cx, NC.cylTop + 0.12, 0.2);
    pC.add(this.arrows);
    g.add(this.marker.mesh);
    // 정적 부품 합치기
    stat.traverse((o) => o.updateMatrix());
    for (const [grp, keep] of [
      [stat, []],
      [pB, [this.neckSteam, this.valveH]],
      [pC, [this.steam, this.vac, this.arrows, cyl, ...this.spray]],
      [pJ, [this.jetH]],
      [pP, [this.piston, this.chain]],
      [pR, [this.rodChain, this.pumpRod, this.water]]
    ] as [THREE.Group, THREE.Object3D[]][]) {
      mergeStatic(grp, keep);
      collapseKeep(grp, keep);
    }
    mergeStatic(this.beam);
    
    // 이름표
    const L = NEWCOMEN.labels;
    this.labels = tagSheet(
      [
        { text: L.boiler, pos: [cx - 0.75, 0.6, 0.48] },
        { text: L.valve, pos: [cx + 0.55, 0.93, 0.3] },
        { text: L.cylinder, pos: [cx + 0.68, 1.35, 0.3] },
        { text: L.jet, pos: [jx - 0.4, 1.7, 0.2] },
        { text: L.beam, pos: [0.35, 2.62, 0.2] },
        { text: L.chain, pos: [cx + 0.27, 2.02, 0.12] },
        { text: L.rod, pos: [R + 0.45, 1.25, 0.2] }
      ].map((t) => ({ ...t, pos: t.pos as V3, color: ST_COLOR })),
      o.tagH ?? 0.07
    );
    this.labels.visible = o.labels ?? true;
    g.add(this.labels);
    this.apply();
  }

  showLabels(on: boolean): void {
    this.labels.visible = on;
  }

  set(s: Partial<NewcomenState>): void {
    Object.assign(this.s, s);
    this.apply();
  }
  get state(): NewcomenState {
    return this.s;
  }

  private apply(): void {
    const s = this.s;
    const { cx, pivot, R, pBot, travel } = NC;
    const py = pBot + travel * s.p;
    const mid = pBot + travel * 0.5;
    const off = py - mid;
    this.piston.position.y = py;
    // 흔들보: 피스톤이 오르면 실린더 쪽 끝이 오른다
    this.beam.rotation.z = -off / R;
    placeRod(this.chain, new THREE.Vector3(cx, py + 0.03, 0), new THREE.Vector3(cx, pivot[1], 0));
    // 펌프 쪽 막대는 반대로 움직인다(아치에 감긴 사슬 + 막대)
    const top = pivot[1] - 0.28 - off;
    placeRod(this.rodChain, new THREE.Vector3(R, top, 0), new THREE.Vector3(R, pivot[1], 0));
    this.pumpRod.position.set(R, top, 0);
    // 증기(피스톤 아래)·진공
    const h = Math.max(0.01, py - NC.cylBot - 0.03);
    for (const m of [this.steam, this.vac]) {
      m.scale.y = h;
      m.position.y = NC.cylBot + 0.005 + h / 2;
    }
    this.steamMat.opacity = 0.75 * s.steam;
    (this.vac.material as THREE.MeshBasicMaterial).opacity = s.valve ? 0 : 0.45 * (1 - s.steam);
    this.valveH.rotation.z = s.valve ? -Math.PI / 2 : 0;
    this.jetH.rotation.z = s.jet ? -Math.PI / 2 : 0;
    (this.neckSteam.material as THREE.MeshStandardMaterial).opacity = s.valve ? 0.7 : 0;
    this.arrowMat.opacity = s.push ? 0.95 : 0.35;
    this.arrowMat.emissiveIntensity = s.push ? 1.6 : 0.4;
    this.arrows.position.y = s.push ? -0.03 * Math.abs(Math.sin(performance.now() / 160)) : 0;
    this.water.scale.y = Math.max(0.01, 0.16 * s.water);
    this.water.position.y = 0.02 + this.water.scale.y / 2;
  }

  update(dt: number, t: number): void {
    const s = this.s;
    const py = NC.pBot + NC.travel * s.p;
    this.spray.forEach((d, i) => {
      d.visible = s.jet;
      if (!s.jet) return;
      const ph = (t * 1.8 + i / this.spray.length) % 1;
      const a = i * 2.4;
      d.position.set(NC.cx + Math.cos(a) * 0.12 * ph, NC.cylBot + 0.04 + ph * Math.max(0.05, py - NC.cylBot - 0.08), Math.sin(a) * 0.12 * ph);
    });
    if (s.push) this.arrows.position.y = -0.03 * Math.abs(Math.sin(t * 6));
    this.marker.update(t);
    void dt;
  }

  /** 부품 자리(모형 좌표) */
  partPos(p: NewcomenPart): V3 {
    const { cx, pivot, R } = NC;
    const py = NC.pBot + NC.travel * this.s.p;
    switch (p) {
      case 'boiler':
        return [cx, 0.6, 0];
      case 'valve':
        return [cx, 0.93, 0];
      case 'jet':
        return [cx - 0.38, 1.45, 0];
      case 'cylinder':
        return [cx, 1.3, 0];
      case 'piston':
        return [cx, py, 0];
      case 'chain':
        return [cx, (py + pivot[1]) / 2, 0];
      case 'beam':
        return [pivot[0], pivot[1], 0];
      case 'rod':
        return [R, 1.2, 0];
      case 'plug':
        return [-0.3, pivot[1] - 0.6, 0];
    }
  }

  mark(p: NewcomenPart | null): void {
    this.marker.show(p ? this.partPos(p) : null, p === 'cylinder' ? 0.3 : p === 'beam' ? 0.35 : 0.14);
    if (p) this.marker.mesh.rotation.set(p === 'cylinder' || p === 'piston' || p === 'valve' ? Math.PI / 2 : 0, 0, 0);
  }

  /** 분해 보기 부품(값 표 T1-064 순서: 보일러 → 실린더 → 피스톤 → 흔들보 → 펌프 막대) */
  explodeParts(): ExplodePart[] {
    const L = NEWCOMEN.labels;
    return [
      { obj: this.parts.boiler, dir: [-0.5, -0.05, 1], dist: 0.55, label: L.boiler, labelOffset: [0, 0.62, 0.25] },
      { obj: this.parts.cylinder, dir: [-0.15, 0.1, 1], dist: 0.55, label: L.cylinder },
      { obj: this.parts.jet, dir: [-1, 0.15, -0.2], dist: 0.45, label: L.jet },
      { obj: this.parts.piston, dir: [0, 0.5, 1], dist: 0.6, label: L.piston },
      { obj: this.beam, dir: [0, 1, 0.3], dist: 0.45, label: L.beam, labelOffset: [0.5, 0.2, 0.1] },
      { obj: this.parts.rod, dir: [1, 0, 0.7], dist: 0.5, label: L.rod }
    ];
  }
}


// ═════════════ 와트 기관 ═════════════

export type WattPart = 'boiler' | 'throttle' | 'su' | 'sl' | 'cu' | 'cl' | 'cylinder' | 'piston' | 'condenser' | 'airPump' | 'beam' | 'parallel' | 'chain' | 'sunPlanet' | 'crank' | 'flywheel' | 'governor';

export interface WattState {
  /** 피스톤 자리 0(아래) ~ 1(위) — 펌프 꼴에서 쓴다. 회전 꼴에서는 phi 로 정해진다 */
  p: number;
  /** 회전 꼴의 행성 톱니 공전 각(rad). φ = 0 이면 피스톤이 맨 아래 */
  phi: number;
  mode: 'pump' | 'rotary';
  link: 'parallel' | 'chain';
  conv: 'sun' | 'crank';
  fly: boolean;
  gov: boolean;
  su: boolean;
  sl: boolean;
  cu: boolean;
  cl: boolean;
  /** 피스톤 위·아래 증기 양(0 ~ 1) */
  top: number;
  bot: number;
  /** 실린더 온도 0(식음) ~ 1(뜨거움) */
  hot: number;
  /** 나비 밸브 열림 0 ~ 1 */
  throttle: number;
  /** 조속기 쇠공 벌어짐 0 ~ 1, 조속기 회전 각 */
  spread: number;
  govAngle: number;
}

const WT = { cx: -0.6, cylBot: 0.62, cylTop: 1.52, pBot: 0.82, travel: 0.48, pivot: [0.4, 2.15] as [number, number], arm: 1.0, shaft: [1.4, 0.89] as [number, number], orbit: 0.24, rodLen: 1.26 };

export class WattModel {
  readonly group = new THREE.Group();
  readonly labels: THREE.Mesh;
  readonly labelsRot: THREE.Mesh;
  readonly labelsGov: THREE.Mesh;
  private labelsOn = true;
  private beam = new THREE.Group();
  private piston: THREE.Mesh;
  private pRod: THREE.Mesh;
  private links: THREE.Mesh[] = [];
  private parallel = new THREE.Group();
  private chain: THREE.Mesh;
  private airRod: THREE.Mesh;
  private pumpSide = new THREE.Group();
  private pumpRod: THREE.Mesh;
  private rotary = new THREE.Group();
  private conRod: THREE.Mesh;
  private sun: THREE.Group;
  private planet: THREE.Mesh;
  private planetLink: THREE.Mesh;
  private crank: THREE.Group;
  private fly = new THREE.Group();
  private gov = new THREE.Group();
  private govHead = new THREE.Group();
  private govArms: THREE.Group[] = [];
  private govCollar: THREE.Mesh;
  private govRod: THREE.Mesh;
  private throttleDisc: THREE.Mesh;
  private valveMats: Record<'su' | 'sl' | 'cu' | 'cl', THREE.MeshStandardMaterial>;
  private topMat: THREE.MeshStandardMaterial;
  private botMat: THREE.MeshStandardMaterial;
  private topM: THREE.Mesh;
  private botM: THREE.Mesh;
  private jacketMat: THREE.MeshStandardMaterial;
  private marker = new Marker();
  /** 분해 보기에 쓰는 부품 묶음(흔들보·플라이휠·조속기는 this.beamGroup·flyGroup·govGroup) */
  parts!: Record<'cylinder' | 'condenser' | 'airPump' | 'parallel' | 'sunPlanet', THREE.Group>;
  get beamGroup(): THREE.Group {
    return this.beam;
  }
  get flyGroup(): THREE.Group {
    return this.fly;
  }
  get govGroup(): THREE.Group {
    return this.gov;
  }
  private s: WattState = { p: 0.5, phi: 0, mode: 'rotary', link: 'parallel', conv: 'sun', fly: true, gov: true, su: false, sl: false, cu: false, cl: false, top: 0.5, bot: 0.5, hot: 1, throttle: 0.6, spread: 0.3, govAngle: 0 };

  constructor(c: Ctx, k = 1, o: { labels?: boolean; tagH?: number } = {}) {
    const M = c.M;
    const g = this.group;
    g.scale.setScalar(k);
    const stat = new THREE.Group();
    g.add(stat);
    const wC = new THREE.Group();
    const wK = new THREE.Group();
    const wA = new THREE.Group();
    const wP = new THREE.Group();
    const wS = new THREE.Group();
    g.add(wC, wK, wA, wP);
    this.rotary.add(wS);
    this.parts = { cylinder: wC, condenser: wK, airPump: wA, parallel: wP, sunPlanet: wS };
    const { cx, pivot, shaft } = WT;
    // 보일러(따로 섬): 벽돌 아궁이 + 짐마차꼴 보일러 + 불빛
    const bx = -1.4;
    stat.add(mesh(new THREE.BoxGeometry(0.72, 0.3, 0.62), M.brick, bx, 0.15, 0));
    stat.add(mesh(new THREE.PlaneGeometry(0.34, 0.14), M.fire, bx, 0.14, 0.312));
    stat.add(mesh(new THREE.BoxGeometry(0.6, 0.28, 0.56), M.copper, bx, 0.44, 0));
    const roof = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.56, 18, 1, false, -Math.PI / 2, Math.PI), M.copper, bx, 0.58, 0);
    roof.rotation.x = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    stat.add(roof);
    // 증기 관: 보일러 → 위 → 나비 밸브 → 증기 상자 관
    const sx = cx - 0.36;
    stat.add(rod([bx, 0.85, 0], [bx, 1.78, 0], 0.035, M.iron));
    stat.add(rod([bx, 1.78, 0], [sx, 1.78, 0], 0.035, M.iron));
    stat.add(rod([sx, 1.78, 0], [sx, WT.cylBot + 0.06, 0], 0.035, M.iron));
    const tx = (bx + sx) / 2;
    const tRing = mesh(new THREE.TorusGeometry(0.06, 0.014, 6, 16), M.brassDark, tx, 1.78, 0);
    tRing.rotation.y = Math.PI / 2;
    stat.add(tRing);
    this.throttleDisc = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.008, 14), M.red, tx, 1.78, 0);
    g.add(this.throttleDisc);
    // 실린더(닫힌 통, 둘레 증기 싸개 — 반투명) + 덮개
    this.jacketMat = new THREE.MeshStandardMaterial({ color: 0xb06a3a, emissive: 0xff6a2a, emissiveIntensity: 0.25, metalness: 0.3, roughness: 0.4, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false });
    const jacket = mesh(new THREE.CylinderGeometry(0.27, 0.27, WT.cylTop - WT.cylBot, 28, 1, true), this.jacketMat, cx, (WT.cylTop + WT.cylBot) / 2, 0);
    jacket.renderOrder = 2;
    wC.add(jacket);
    for (const y of [WT.cylBot, WT.cylTop]) wC.add(mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.035, 28), M.iron, cx, y, 0));
    wC.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.08, 10), M.brass, cx, WT.cylTop + 0.05, 0));
    stat.add(mesh(new THREE.BoxGeometry(0.7, 0.06, 0.6), M.stone, cx, 0.03, 0));
    stat.add(mesh(new THREE.CylinderGeometry(0.2, 0.24, WT.cylBot - 0.06, 16), M.stone, cx, (WT.cylBot - 0.06) / 2 + 0.06, 0));
    // 피스톤 위·아래 증기
    this.topMat = new THREE.MeshStandardMaterial({ color: 0xf6f7f8, emissive: 0xffffff, emissiveIntensity: 0.25, transparent: true, opacity: 0.4, depthWrite: false });
    this.botMat = this.topMat.clone();
    this.topM = mesh(new THREE.CylinderGeometry(0.23, 0.23, 1, 24), this.topMat, cx, 0, 0);
    this.botM = mesh(new THREE.CylinderGeometry(0.23, 0.23, 1, 24), this.botMat, cx, 0, 0);
    wC.add(this.topM, this.botM);
    this.piston = mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.07, 24), M.ironDark, cx, WT.pBot, 0);
    this.pRod = unitRod(0.022, M.rail, 8);
    wC.add(this.piston, this.pRod);
    // 네 밸브(작은 상자 + 불빛 창: 열리면 초록)
    const vy = { u: WT.cylTop - 0.1, l: WT.cylBot + 0.1 };
    const mk = (): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: 0x223322, emissive: 0x39d97a, emissiveIntensity: 0, roughness: 0.4 });
    this.valveMats = { su: mk(), sl: mk(), cu: mk(), cl: mk() };
    const vpos: Record<'su' | 'sl' | 'cu' | 'cl', [number, number]> = { su: [cx - 0.36, vy.u], sl: [cx - 0.36, vy.l], cu: [cx + 0.36, vy.u], cl: [cx + 0.36, vy.l] };
    for (const key of ['su', 'sl', 'cu', 'cl'] as const) {
      const [x, y] = vpos[key];
      wC.add(mesh(new THREE.BoxGeometry(0.14, 0.12, 0.14), M.brass, x, y, 0));
      wC.add(rod([x, y, 0], [x > cx ? cx + 0.27 : cx - 0.27, y, 0], 0.028, M.brassDark, 8));
      wC.add(mesh(new THREE.BoxGeometry(0.08, 0.06, 0.01), this.valveMats[key], x, y, 0.075));
    }
    // 응축기 쪽 관 → 찬물 통 속 응축기
    const ex = cx + 0.36;
    wK.add(rod([ex, vy.u, 0], [ex, 0.36, 0], 0.032, M.iron));
    wK.add(rod([ex, 0.36, 0], [0.3, 0.36, -0.12], 0.032, M.iron));
    wK.add(mesh(new THREE.BoxGeometry(0.85, 0.5, 0.56), new THREE.MeshStandardMaterial({ color: 0x5a4a35, roughness: 0.8, transparent: true, opacity: 0.55, depthWrite: false }), 0.15, 0.25, 0));
    wK.add(mesh(new THREE.BoxGeometry(0.8, 0.02, 0.5), M.water, 0.15, 0.44, 0));
    wK.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.36, 16), M.copper, 0.3, 0.24, -0.08));
    wA.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.42, 14), M.iron, -0.02, 0.27, 0.08));
    wK.add(rod([0.3, 0.24, -0.08], [-0.02, 0.2, 0.08], 0.03, M.copper, 8));
    // 공기 펌프 막대(흔들보에 매달림)
    this.airRod = unitRod(0.015, M.rail, 6);
    wA.add(this.airRod);
    // 흔들보 기둥(무쇠) + 흔들보
    stat.add(mesh(new THREE.CylinderGeometry(0.07, 0.09, pivot[1] - 0.05, 14), M.castIron, pivot[0], (pivot[1] - 0.05) / 2, -0.38));
    stat.add(rod([pivot[0], pivot[1] - 0.04, -0.38], [pivot[0], pivot[1] - 0.04, 0], 0.04, M.castIron, 8));
    this.beam.position.set(pivot[0], pivot[1], 0);
    this.beam.add(mesh(new THREE.BoxGeometry(2.12, 0.12, 0.08), M.castIron, 0, 0, 0));
    const hub = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.14, 12), M.iron);
    hub.rotation.x = Math.PI / 2;
    this.beam.add(hub);
    g.add(this.beam);
    // 평행 운동 장치(막대 넷) / 사슬
    for (let i = 0; i < 4; i++) {
      const l = unitRod(0.013, M.brassDark, 6);
      this.links.push(l);
      this.parallel.add(l);
    }
    wP.add(this.parallel);
    wP.add(mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), M.iron, -0.1, 1.98, 0));
    wP.add(rod([-0.1, 1.98, 0], [pivot[0], pivot[1] - 0.04, -0.38], 0.02, M.castIron, 6));
    this.chain = unitRod(0.02, M.ironDark, 6);
    wP.add(this.chain);
    // 펌프 꼴: 오른쪽 끝 펌프 막대 + 갱도 입구
    this.pumpSide.add(mesh(new THREE.BoxGeometry(0.4, 0.25, 0.4), M.stone, pivot[0] + WT.arm, 0.125, 0));
    this.pumpRod = unitRod(0.025, M.wood, 6);
    this.pumpSide.add(this.pumpRod);
    g.add(this.pumpSide);
    // 회전 꼴: 연결 막대 + 태양·행성 톱니(또는 크랭크) + 축 받침
    this.conRod = unitRod(0.028, M.castIron, 8);
    wS.add(this.conRod);
    const gear = (r: number, mat: THREE.Material): THREE.Group => {
      const gg = new THREE.Group();
      const disc = mesh(new THREE.CylinderGeometry(r, r, 0.05, 24), mat);
      disc.rotation.x = Math.PI / 2;
      gg.add(disc);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const tooth = mesh(new THREE.BoxGeometry(0.03, 0.035, 0.05), mat, Math.cos(a) * (r + 0.012), Math.sin(a) * (r + 0.012), 0);
        tooth.rotation.z = a;
        gg.add(tooth);
      }
      return gg;
    };
    this.sun = gear(0.115, M.brass);
    this.sun.position.set(shaft[0], shaft[1], 0.1);
    wS.add(this.sun);
    this.planet = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.05, 24), M.brassDark);
    this.planet.rotation.x = Math.PI / 2;
    wS.add(this.planet);
    this.planetLink = unitRod(0.012, M.iron, 6);
    wS.add(this.planetLink);
    this.crank = new THREE.Group();
    this.crank.position.set(shaft[0], shaft[1], 0.1);
    this.crank.add(mesh(new THREE.BoxGeometry(0.06, WT.orbit + 0.08, 0.04), M.castIron, 0, WT.orbit / 2, 0));
    const pin = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 10), M.iron, 0, WT.orbit, 0);
    pin.rotation.x = Math.PI / 2;
    this.crank.add(pin);
    wS.add(this.crank);
    const axle = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 10), M.iron, shaft[0], shaft[1], -0.15);
    axle.rotation.x = Math.PI / 2;
    this.rotary.add(axle);
    for (const z of [-0.42, 0.18]) this.rotary.add(mesh(new THREE.BoxGeometry(0.12, shaft[1], 0.08), M.castIron, shaft[0] + (z > 0 ? 0.25 : 0), shaft[1] / 2, z));
    g.add(this.rotary);
    // 플라이휠(테 + 바퀴살 여섯)
    this.fly.position.set(shaft[0], shaft[1], -0.3);
    this.fly.add(mesh(new THREE.TorusGeometry(0.6, 0.055, 8, 40), M.castIron));
    for (let i = 0; i < 6; i++) {
      const sp = mesh(new THREE.BoxGeometry(0.03, 0.58, 0.03), M.castIron, 0, 0, 0);
      sp.rotation.z = (i / 6) * Math.PI;
      this.fly.add(sp);
    }
    this.fly.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 14), M.iron));
    this.fly.children[this.fly.children.length - 1]!.rotation.x = Math.PI / 2;
    this.rotary.add(this.fly);
    // 원심 조속기(축에서 벨트로 돌림) + 나비 밸브까지 막대
    const gx = 0.95;
    const gz = 0.3;
    this.gov.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.9, 8), M.rail, gx, 1.42, gz));
    this.gov.add(mesh(new THREE.BoxGeometry(0.2, 0.05, 0.16), M.castIron, gx, 0.98, gz));
    this.gov.add(mesh(new THREE.BoxGeometry(0.05, 0.98, 0.05), M.castIron, gx + 0.1, 0.49, gz));
    const pul = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 16), M.brass, gx, 1.06, gz);
    this.gov.add(pul);
    this.gov.add(rod([shaft[0], shaft[1], gz], [gx, 1.06, gz], 0.012, M.rubber, 4));
    this.govHead.position.set(gx, 1.86, gz);
    for (const s of [-1, 1]) {
      const arm = new THREE.Group();
      arm.add(mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.3, 6), M.iron, 0, -0.15, 0));
      arm.add(mesh(new THREE.SphereGeometry(0.06, 14, 10), M.brass, 0, -0.3, 0));
      arm.scale.x = s;
      this.govArms.push(arm);
      this.govHead.add(arm);
    }
    this.gov.add(this.govHead);
    this.govCollar = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 12), M.brassDark, gx, 1.6, gz);
    this.gov.add(this.govCollar);
    this.govRod = unitRod(0.01, M.iron, 4);
    this.gov.add(this.govRod);
    g.add(this.gov);
    g.add(this.marker.mesh);
    stat.traverse((o2) => o2.updateMatrix());
    for (const [grp, keep] of [
      [stat, [this.throttleDisc]],
      [wC, [jacket, this.topM, this.botM, this.piston, this.pRod, ...wC.children.filter((m) => (m as THREE.Mesh).material && Object.values(this.valveMats).includes((m as THREE.Mesh).material as THREE.MeshStandardMaterial))]],
      [wK, []],
      [wA, [this.airRod]],
      [wP, [this.parallel, this.chain]],
      [this.gov, [this.govHead, this.govCollar, this.govRod]]
    ] as [THREE.Group, THREE.Object3D[]][]) {
      mergeStatic(grp, keep);
      collapseKeep(grp, keep);
    }
    for (const grp of [this.beam, this.fly, this.sun, this.crank]) mergeStatic(grp);
    
    // 이름표
    const L = WATT_BUILD.labels;
    const sheet = (list: { text: string; pos: V3 }[]): THREE.Mesh => tagSheet(list.map((t) => ({ ...t, color: ST_COLOR })), o.tagH ?? 0.065);
    this.labels = sheet([
      { text: L.boiler, pos: [bx, 1.05, 0.35] },
      { text: L.cylinder, pos: [cx - 0.05, 1.02, 0.42] },
      { text: L.valve, pos: [cx - 0.66, 1.3, 0.2] },
      { text: L.condenser, pos: [0.3, 0.62, 0.35] },
      { text: L.airPump, pos: [-0.15, 0.1, 0.42] },
      { text: L.beam, pos: [0.9, 2.42, 0.1] },
      { text: L.parallel, pos: [-0.55, 2.42, 0.1] }
    ]);
    this.labelsRot = sheet([
      { text: L.sunPlanet, pos: [1.62, 0.42, 0.3] },
      { text: L.flywheel, pos: [2.0, 1.5, -0.3] }
    ]);
    this.labelsGov = sheet([{ text: L.governor, pos: [1.4, 1.8, 0.35] }]);
    this.labelsOn = o.labels ?? true;
    g.add(this.labels, this.labelsRot, this.labelsGov);
    this.apply();
  }

  showLabels(on: boolean): void {
    this.labelsOn = on;
    this.apply();
  }

  set(s: Partial<WattState>): void {
    Object.assign(this.s, s);
    this.apply();
  }
  get state(): WattState {
    return this.s;
  }

  /** 지금 피스톤 자리(회전 꼴이면 φ 로) */
  pistonP(): number {
    return this.s.mode === 'rotary' ? 0.5 - 0.5 * Math.cos(this.s.phi) : this.s.p;
  }

  private apply(): void {
    const s = this.s;
    const { cx, pivot, arm, shaft, orbit, rodLen } = WT;
    const p = this.pistonP();
    const py = WT.pBot + WT.travel * p;
    const leftOff = (p - 0.5) * WT.travel;
    // 흔들보: 피스톤 쪽(왼쪽) 끝이 leftOff 만큼 오른다
    const th = Math.asin(Math.max(-0.95, Math.min(0.95, leftOff / arm)));
    this.beam.rotation.z = -th;
    const L = new THREE.Vector3(pivot[0] - arm * Math.cos(th), pivot[1] + arm * Math.sin(th), 0);
    const Rt = new THREE.Vector3(pivot[0] + arm * Math.cos(th), pivot[1] - arm * Math.sin(th), 0);
    this.piston.position.y = py;
    const rodTop = new THREE.Vector3(cx, py + 1.12, 0);
    placeRod(this.pRod, new THREE.Vector3(cx, py, 0), rodTop);
    // 평행 운동 장치(막대 묶음) / 사슬
    this.parallel.visible = s.link === 'parallel';
    this.chain.visible = s.link === 'chain';
    if (s.link === 'parallel') {
      const Bm = new THREE.Vector3(pivot[0] - arm * 0.72 * Math.cos(th), pivot[1] + arm * 0.72 * Math.sin(th), 0);
      const P2 = new THREE.Vector3(Bm.x, rodTop.y, 0);
      placeRod(this.links[0]!, L, rodTop);
      placeRod(this.links[1]!, Bm, P2);
      placeRod(this.links[2]!, P2, rodTop);
      placeRod(this.links[3]!, P2, new THREE.Vector3(-0.1, 1.98, 0));
    } else {
      placeRod(this.chain, rodTop, L);
    }
    // 공기 펌프 막대(흔들보 왼쪽 팔 중간)
    const am = new THREE.Vector3(pivot[0] - 0.42 * Math.cos(th), pivot[1] + 0.42 * Math.sin(th), 0.08);
    placeRod(this.airRod, new THREE.Vector3(-0.02, 0.48 + leftOff * 0.42, 0.08), am);
    // 오른쪽: 펌프 막대 / 회전
    this.pumpSide.visible = s.mode === 'pump';
    this.rotary.visible = s.mode === 'rotary';
    if (s.mode === 'pump') {
      placeRod(this.pumpRod, new THREE.Vector3(Rt.x, 0.2, 0), Rt);
    } else {
      const phi = s.phi;
      // φ = 0: 행성(크랭크 핀)이 맨 위 → 오른쪽 끝이 위 → 피스톤 쪽은 맨 아래. 연결 막대 길이는 거의 rodLen 그대로
      const pin = new THREE.Vector3(shaft[0] + orbit * Math.sin(phi), shaft[1] + orbit * Math.cos(phi), 0.1);
      void rodLen;
      placeRod(this.conRod, pin, new THREE.Vector3(Rt.x, Rt.y, 0.05));
      const sunMode = s.conv === 'sun';
      this.sun.visible = sunMode;
      this.planet.visible = sunMode;
      this.planetLink.visible = sunMode;
      this.crank.visible = !sunMode;
      const wheel = sunMode ? 2 * phi : phi;
      this.sun.rotation.z = -wheel;
      this.planet.position.copy(pin);
      placeRod(this.planetLink, new THREE.Vector3(shaft[0], shaft[1], 0.14), new THREE.Vector3(pin.x, pin.y, 0.14));
      this.crank.rotation.z = -phi;
      this.fly.visible = s.fly;
      this.fly.rotation.z = -wheel;
    }
    this.labels.visible = this.labelsOn;
    this.labelsRot.visible = this.labelsOn && s.mode === 'rotary';
    this.labelsGov.visible = this.labelsOn && s.mode === 'rotary' && s.gov;
    // 밸브 불빛
    for (const key of ['su', 'sl', 'cu', 'cl'] as const) this.valveMats[key].emissiveIntensity = s[key] ? 2.2 : 0;
    // 피스톤 위·아래 증기
    const hTop = Math.max(0.01, WT.cylTop - py - 0.05);
    const hBot = Math.max(0.01, py - WT.cylBot - 0.05);
    this.topM.scale.y = hTop;
    this.topM.position.y = py + 0.035 + hTop / 2;
    this.botM.scale.y = hBot;
    this.botM.position.y = WT.cylBot + 0.017 + hBot / 2;
    const vac = (v: number, m: THREE.MeshStandardMaterial): void => {
      m.opacity = 0.12 + 0.6 * v;
      m.color.setHex(v < 0.3 ? 0x2a3a70 : 0xf6f7f8);
      m.emissive.setHex(v < 0.3 ? 0x101a40 : 0xffffff);
    };
    vac(s.top, this.topMat);
    vac(s.bot, this.botMat);
    this.jacketMat.emissiveIntensity = 0.05 + 0.5 * s.hot;
    this.jacketMat.color.setHex(s.hot > 0.5 ? 0xb06a3a : 0x5f7f9f);
    // 나비 밸브·조속기
    this.throttleDisc.rotation.set(0, 0, (1 - s.throttle) * (Math.PI / 2));
    this.gov.visible = s.mode === 'rotary' && s.gov;
    const a = 0.25 + 0.6 * s.spread;
    for (const armG of this.govArms) armG.rotation.z = a * Math.sign(armG.scale.x);
    this.govHead.rotation.y = s.govAngle;
    const collarY = 1.86 - 0.3 * Math.cos(a) * 0.9;
    this.govCollar.position.y = collarY;
    placeRod(this.govRod, new THREE.Vector3(0.95, collarY, 0.3), new THREE.Vector3((-1.4 + cx - 0.36) / 2, 1.86, 0.02));
  }

  update(_dt: number, t: number): void {
    this.marker.update(t);
  }

  partPos(p: WattPart): V3 {
    const { cx, pivot, shaft } = WT;
    const py = WT.pBot + WT.travel * this.pistonP();
    switch (p) {
      case 'boiler':
        return [-1.4, 0.5, 0];
      case 'throttle':
        return [(-1.4 + cx - 0.36) / 2, 1.78, 0];
      case 'su':
        return [cx - 0.36, WT.cylTop - 0.1, 0];
      case 'sl':
        return [cx - 0.36, WT.cylBot + 0.1, 0];
      case 'cu':
        return [cx + 0.36, WT.cylTop - 0.1, 0];
      case 'cl':
        return [cx + 0.36, WT.cylBot + 0.1, 0];
      case 'cylinder':
        return [cx, (WT.cylTop + WT.cylBot) / 2, 0];
      case 'piston':
        return [cx, py, 0];
      case 'condenser':
        return [0.3, 0.25, 0];
      case 'airPump':
        return [-0.02, 0.27, 0.08];
      case 'beam':
        return [pivot[0], pivot[1], 0];
      case 'parallel':
      case 'chain':
        return [cx + 0.1, pivot[1] - 0.1, 0];
      case 'sunPlanet':
      case 'crank':
        return [shaft[0], shaft[1], 0.1];
      case 'flywheel':
        return [shaft[0], shaft[1], -0.3];
      case 'governor':
        return [0.95, 1.7, 0.3];
    }
  }

  mark(p: WattPart | null): void {
    const big = p === 'cylinder' || p === 'flywheel' || p === 'beam' || p === 'condenser';
    this.marker.show(p ? this.partPos(p) : null, p === 'flywheel' ? 0.7 : big ? 0.35 : 0.15);
    if (p) this.marker.mesh.rotation.set(p === 'cylinder' || p === 'piston' ? Math.PI / 2 : 0, 0, 0);
  }

  /** 분해 보기 부품(steam.md: 조속기 → 플라이휠 → 태양·행성 톱니바퀴 → 평행 운동 장치 → 흔들보 → 공기 펌프 → 응축기 → 실린더) */
  explodeParts(): ExplodePart[] {
    const L = WATT_BUILD.labels;
    // 조속기 묶음에는 나비 밸브까지 가는 긴 막대가 있어 가운데가 쇠공에서 멀다 — 이름표를 쇠공 위(모형 좌표 0.95, 2.12, 0.3)에 둔다
    this.group.updateMatrixWorld(true);
    const inv = this.group.matrixWorld.clone().invert();
    /** 이름표를 모형 좌표 at 에 두는 labelOffset(부품 묶음 가운데에서 더하는 값) */
    const at = (obj: THREE.Object3D, a: [number, number, number]): [number, number, number] => {
      const b = new THREE.Box3().setFromObject(obj, true).applyMatrix4(inv);
      if (b.isEmpty()) return [0, 0.1, 0];
      const c = b.getCenter(new THREE.Vector3());
      return [a[0] - c.x, a[1] - c.y, a[2] - c.z];
    };
    const pp = this.partPos('parallel');
    return [
      { obj: this.gov, dir: [0, 0.6, 1], dist: 0.5, label: L.governor, labelOffset: at(this.gov, [0.95, 2.12, 0.3]) },
      { obj: this.fly, dir: [1, 0.2, -1], dist: 0.5, label: L.flywheel },
      { obj: this.parts.sunPlanet, dir: [1, -0.2, 1], dist: 0.45, label: L.sunPlanet },
      { obj: this.parts.parallel, dir: [-0.5, 1, 0.6], dist: 0.4, label: L.parallel, labelOffset: at(this.parts.parallel, [pp[0] - 0.25, pp[1] + 0.28, pp[2] + 0.15]) },
      { obj: this.beam, dir: [0, 1, 0], dist: 0.45, label: L.beam, labelOffset: [-0.55, 0.16, 0.1] },
      { obj: this.parts.airPump, dir: [0, 0, 1], dist: 0.5, label: L.airPump, labelOffset: [0, -0.15, 0.12] },
      { obj: this.parts.condenser, dir: [0.4, -0.1, 1], dist: 0.6, label: L.condenser },
      { obj: this.parts.cylinder, dir: [-0.4, 0, 1], dist: 0.5, label: L.cylinder }
    ];
  }
}

