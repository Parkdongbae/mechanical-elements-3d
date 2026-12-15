// 전시대 cell-factory: 컨베이어 대신 셀(작업 칸)과 로봇·무인 운반차로 차를 만드는 공장 미니어처(+ 울산 EV 전용공장 방식).
// 무인 운반차가 차체를 셀에서 셀로 나른다. 지금 일하는 칸은 덮개가 열린다. 글은 값 표 C28~C33·_fixes.md 의 문장 범위(디지털 트윈은 「회사가 밝혔어요」까지).
// 실제 공장의 공정·배치가 아니라 「셀 방식」을 보이는 단순한 모형이다.

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { Bag, vcMat } from './bag';
import { buildSuv, type SuvModel } from './suv';
import { tag, disposeTree, PH, smooth01 } from './common';
import { NOW, KICKER } from './data';

export const FA_W = 6.2;
export const FA_D = 3.6;

const CELL_X = [-2.1, -0.7, 0.7, 2.1];
const CELL_Z = -0.75;
const LANE_Z = 0.78;
const BODY_S = 0.25;
const ROOF_Y = PH + 1.14;
const LIFT = 0.95;
const AGV_H = 0.13;

export interface FactoryDisplay {
  object: THREE.Group;
  experience: Experience;
  update(dt: number, t: number): void;
  dispose(): void;
}

interface Sim {
  mode: 0 | 1;
  /** 직접 고른 셀(없으면 -1) */
  pick: number;
  /** 지금 서비스 중인 셀 */
  active: number;
  /** 열린 정도(셀마다 0~1) */
  open: number[];
  t: number;
}

export function buildFactory(_kit: HallKit): FactoryDisplay {
  const g = new THREE.Group();

  // 바닥 표시(운반차 길·셀 자리)
  const floor = new Bag();
  // 높이를 서로 다르게(윗면·아랫면이 같은 평면에 겹치지 않게): 길 윗면 +0.008, 길 표시 +0.0095, 셀 판 +0.011
  floor.box(FA_W - 0.5, 0.006, 0.7, 0, PH + 0.002, LANE_Z, 0x4a5563);
  for (let i = 0; i < 16; i++) floor.box(0.2, 0.002, 0.03, -2.85 + i * 0.38, PH + 0.0075, LANE_Z, 0xffd34d);
  for (const x of CELL_X) floor.box(1.2, 0.0095, 1.2, x, PH + 0.0015, CELL_Z, 0xcfd6de);
  const floorMesh = floor.mesh(vcMat(0.7, 0.05))!;
  g.add(floorMesh);

  // 셀 뼈대 4개(네 기둥 + 윗테) — 셀 방식 모드
  const fr = new Bag();
  for (const x of CELL_X) {
    for (const [dx, dz] of [[-0.58, -0.58], [0.58, -0.58], [-0.58, 0.58], [0.58, 0.58]] as const) fr.box(0.05, ROOF_Y - PH, 0.05, x + dx, PH, CELL_Z + dz, 0x5b6676);
    fr.box(1.21, 0.04, 0.05, x, ROOF_Y - 0.02, CELL_Z - 0.58, 0x5b6676);
    fr.box(1.21, 0.04, 0.05, x, ROOF_Y - 0.02, CELL_Z + 0.58, 0x5b6676);
    fr.box(0.05, 0.04, 1.21, x - 0.58, ROOF_Y - 0.02, CELL_Z, 0x5b6676);
    fr.box(0.05, 0.04, 1.21, x + 0.58, ROOF_Y - 0.02, CELL_Z, 0x5b6676);
    fr.cyl(0.11, 0.13, 0.12, x, PH, CELL_Z - 0.3, 0x2d343d, 16);
  }
  const frameMesh = fr.mesh(vcMat(0.5, 0.3))!;
  g.add(frameMesh);

  // 덮개(지붕 + 뒤·양옆 벽) 16 장: 인스턴스 한 개
  const cover = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshPhysicalMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0.2, roughness: 0.1, metalness: 0, depthWrite: false, side: THREE.DoubleSide }),
    16
  );
  cover.renderOrder = 2;
  cover.frustumCulled = false;
  g.add(cover);

  // 팔(셀마다 하나, 위아래 두 마디 한 덩어리): 원점 = 받침 위
  const armGeo = (() => {
    const b = new Bag();
    b.cyl(0.075, 0.09, 0.3, 0, 0, 0, 0xff8a3d, 14);
    b.sphere(0.085, 0, 0.32, 0, 0x3a424d, 1, 1, 1, 12);
    b.boxC(0.1, 0.1, 0.46, 0, 0.5, 0.18, 0xffa24d, -0.6, 0, 0);
    b.sphere(0.07, 0, 0.67, 0.36, 0x3a424d, 1, 1, 1, 12);
    b.boxC(0.08, 0.08, 0.3, 0, 0.58, 0.5, 0xffb870, 0.55, 0, 0);
    b.cylC(0.035, 0.1, 'y', 0, 0.45, 0.62, 0x20d0ff, 12);
    return b.mesh(vcMat(0.4, 0.4))!.geometry;
  })();
  const armMat = vcMat(0.4, 0.4);
  const arms = CELL_X.map((x) => {
    const m = new THREE.Mesh(armGeo, armMat);
    m.position.set(x, PH + 0.12, CELL_Z - 0.3);
    g.add(m);
    return m;
  });

  // 무인 운반차 + 차체(줄인 전기 SUV 껍데기)
  const agvBag = new Bag();
  agvBag.box(0.78, AGV_H - 0.04, 0.5, 0, 0.04, 0, 0xffa24d);
  agvBag.box(0.82, 0.02, 0.54, 0, AGV_H - 0.02, 0, 0x2b2f36);
  for (const [dx, dz] of [[-0.33, -0.22], [0.33, -0.22], [-0.33, 0.22], [0.33, 0.22]] as const) agvBag.cylC(0.04, 0.05, 'z', dx, 0.04, dz * 1.2, 0x15171a, 10);
  agvBag.cyl(0.03, 0.03, 0.06, 0.34, AGV_H, 0.0, 0x20d0ff, 8);
  const agvMesh = agvBag.mesh(vcMat(0.45, 0.3))!;
  const carrier = new THREE.Group();
  carrier.add(agvMesh);
  g.add(carrier);

  const body: SuvModel = buildSuv('ev', 0xe6ebf0);
  body.group.scale.setScalar(BODY_S);
  body.group.position.set(0, AGV_H, 0);
  body.group.rotation.y = Math.PI / 2;
  // 껍데기만(유리·램프·좌석·바퀴 숨김)
  body.meshes[1]!.visible = false;
  body.meshes[3]!.visible = false;
  body.meshes[4]!.visible = false;
  body.meshes[5]!.visible = false;
  carrier.add(body.group);

  // 울산 방식: 천장 레일 + 천장 로봇(차체를 들어 올려 옮긴다) + 협동로봇 12대(자리만)
  const RY = PH + 1.78;
  const rails = new Bag();
  rails.box(FA_W - 0.4, 0.06, 0.06, 0, RY, -0.12, 0x5b6676);
  rails.box(FA_W - 0.4, 0.06, 0.06, 0, RY, 0.62, 0x5b6676);
  for (const x of [-2.8, 0, 2.8]) for (const z of [-0.12, 0.62]) rails.box(0.05, RY - PH, 0.05, x, PH, z, 0x4a5260);
  const railMesh = rails.mesh(vcMat(0.5, 0.3))!;
  g.add(railMesh);
  const trolleyBag = new Bag();
  trolleyBag.box(0.5, 0.1, 0.84, 0, 0.0, 0, 0x2d343d);
  trolleyBag.box(0.3, 0.16, 0.3, 0, 0.1, 0, 0xffa24d);
  const trolley = trolleyBag.mesh(vcMat(0.45, 0.4))!;
  g.add(trolley);
  // 줄(길이 1 의 원기둥 네 개를 한 덩어리로, y 로 늘인다)
  const cb = new Bag();
  for (const [dx, dz] of [[-0.22, -0.2], [0.22, -0.2], [-0.22, 0.2], [0.22, 0.2]] as const) cb.cyl(0.008, 0.008, 1, dx, -1, dz, 0x8a93a0, 5);
  const cables = cb.mesh(vcMat(0.5, 0.5))!;
  g.add(cables);
  const plateBag = new Bag();
  plateBag.box(0.7, 0.04, 0.5, 0, 0, 0, 0x2d343d);
  const plate = plateBag.mesh(vcMat(0.45, 0.4))!;
  g.add(plate);
  const cobots = new Bag();
  for (let i = 0; i < 12; i++) {
    const side = i < 6 ? -1 : 1;
    const x = -2.3 + (i % 6) * 0.92;
    const z = side < 0 ? -1.3 : 0.2;
    cobots.cyl(0.05, 0.065, 0.2, x, PH, z, 0x2d343d, 10);
    cobots.sphere(0.05, x, PH + 0.22, z, 0x3a424d, 1, 1, 1, 8);
    cobots.boxC(0.05, 0.05, 0.3, x, PH + 0.36, z + (side < 0 ? 0.13 : -0.13), 0x20d0ff, -0.55 * (side < 0 ? 1 : -1), 0, 0);
  }
  const cobotMesh = cobots.mesh(vcMat(0.45, 0.35))!;
  g.add(cobotMesh);
  const ulsanOnly = [railMesh, trolley, cables, plate, cobotMesh];
  const cellOnly = [frameMesh, cover, ...arms, agvMesh];

  const sim: Sim = { mode: 0, pick: -1, active: 0, open: [0, 0, 0, 0], t: 0 };
  const m4 = new THREE.Matrix4();
  const qI = new THREE.Quaternion();
  const sv = new THREE.Vector3();
  const pv = new THREE.Vector3();

  const setCovers = (): void => {
    let n = 0;
    CELL_X.forEach((x, c) => {
      const lift = sim.open[c]! * LIFT;
      const parts: [number, number, number, number, number, number][] = [
        [x, ROOF_Y + lift, CELL_Z, 1.2, 0.03, 1.2], // 지붕
        // 벽 아래 끝은 받침 윗면·셀 바닥 판보다 조금 위(같은 평면에 겹치지 않게)
        [x, (PH + 0.014 + ROOF_Y) / 2 + lift, CELL_Z - 0.6, 1.2, ROOF_Y - PH - 0.014, 0.03], // 뒤
        [x - 0.6, (PH + 0.014 + ROOF_Y) / 2 + lift, CELL_Z, 0.03, ROOF_Y - PH - 0.014, 1.2], // 왼
        [x + 0.6, (PH + 0.014 + ROOF_Y) / 2 + lift, CELL_Z, 0.03, ROOF_Y - PH - 0.014, 1.2] // 오른
      ];
      for (const p of parts) {
        pv.set(p[0], p[1], p[2]);
        sv.set(p[3], p[4], p[5]);
        m4.compose(pv, qI, sv);
        cover.setMatrixAt(n++, m4);
      }
    });
    cover.instanceMatrix.needsUpdate = true;
  };
  setCovers();

  // 셀 방식 일정: 정류장마다 [길에서 도착 → 칸으로 들어감 → 일함 → 길로 나옴]
  const PER = 4.6;
  const DOCK = 1.0;
  const WORK = 1.4;
  const routePos = (t: number): { x: number; z: number; cell: number; work: number } => {
    const total = 4 * PER + 2.2;
    const u = t % total;
    if (u >= 4 * PER) {
      const e = (u - 4 * PER) / 2.2;
      return { x: CELL_X[3]! + e * (3.4 - CELL_X[3]!), z: LANE_Z, cell: -1, work: 0 };
    }
    const k = Math.min(3, Math.floor(u / PER));
    const lu = u - k * PER;
    const x0 = k === 0 ? -3.0 : CELL_X[k - 1]!;
    const x1 = CELL_X[k]!;
    const zIn = CELL_Z + 0.1;
    if (lu < 1.4) return { x: x0 + (x1 - x0) * smooth01(lu / 1.4), z: LANE_Z, cell: -1, work: 0 };
    if (lu < 1.4 + DOCK) return { x: x1, z: LANE_Z + (zIn - LANE_Z) * smooth01((lu - 1.4) / DOCK), cell: k, work: 0 };
    if (lu < 1.4 + DOCK + WORK) return { x: x1, z: zIn, cell: k, work: (lu - 1.4 - DOCK) / WORK };
    return { x: x1, z: zIn + (LANE_Z - zIn) * smooth01((lu - 1.4 - DOCK - WORK) / DOCK), cell: k, work: 1 };
  };

  const step = (dt: number): void => {
    sim.t += dt;
    const t = sim.t;
    const cellMode = sim.mode === 0;
    cellOnly.forEach((o) => (o.visible = cellMode));
    ulsanOnly.forEach((o) => (o.visible = !cellMode));
    if (cellMode) {
      const p = routePos(t);
      carrier.position.set(p.x, PH + 0.006, p.z);
      body.group.position.set(0, AGV_H, 0);
      arms.forEach((a, i) => {
        const on = p.cell === i && p.z < LANE_Z - 0.2;
        a.rotation.y = on ? Math.sin(t * 3.2) * 0.8 : -0.25;
        a.position.y = PH + 0.12 + (on ? Math.abs(Math.sin(t * 3.2)) * 0.012 : 0);
      });
      sim.active = p.cell;
      for (let c = 0; c < 4; c++) {
        const busy = p.cell === c && p.z < LANE_Z - 0.15;
        const want = sim.pick === c || (sim.pick < 0 && busy) ? 1 : 0;
        sim.open[c] = sim.open[c]! + (want - sim.open[c]!) * Math.min(1, dt * 5);
      }
    } else {
      // 울산 방식: 천장 로봇이 차체를 들어 올려 옮기고, 자리에서 내려 앉힌다(협동로봇이 부품을 단다)
      const T = 15;
      const u = (t % T) / T;
      const x = -2.6 + u * 5.2;
      const low = 0.5 + 0.5 * Math.cos(u * Math.PI * 2 * 3);
      trolley.position.set(x, RY - 0.1, 0.25);
      const hang = 1.07 - 0.5 * low;
      const plateY = RY - 0.1 - hang;
      cables.position.set(x, RY - 0.1, 0.25);
      cables.scale.y = hang;
      plate.position.set(x, plateY, 0.25);
      carrier.position.set(x, plateY - AGV_H - 0.03, 0.25);
      body.group.position.set(0, AGV_H, 0);
      sim.active = -1;
      for (let c = 0; c < 4; c++) sim.open[c] = sim.open[c]! * 0.8;
    }
    agvMesh.visible = cellMode;
    setCovers();
  };
  step(0);

  const exp = new FactoryExperience(g, sim);
  return {
    object: g,
    experience: exp,
    update: step,
    dispose() {
      body.dispose();
      armGeo.dispose();
      armMat.dispose();
      cover.geometry.dispose();
      (cover.material as THREE.Material).dispose();
      cover.dispose();
    }
  };
}

class FactoryExperience implements Experience {
  private tags = new THREE.Group();
  private x: ExperienceCtx | null = null;
  private card: { set(big: string, title: string, note?: string): void } | null = null;

  constructor(
    private obj: THREE.Group,
    private sim: Sim
  ) {}

  enter(x: ExperienceCtx): void {
    this.x = x;
    this.sim.mode = 0;
    this.sim.pick = -1;
    x.panel.title(NOW.factory.title, KICKER);
    this.obj.add(this.tags);
    this.render();
  }

  private render(): void {
    const x = this.x!;
    const F = NOW.factory;
    x.panel.clear();
    x.panel.text(F.intro);
    x.panel.choices([...F.modes], (i) => this.setMode(i as 0 | 1), this.sim.mode);
    this.clearTags();
    if (this.sim.mode === 0) {
      x.panel.text(F.cellMode.text, 'mk-exp-note');
      x.panel.choices([...F.cellMode.cells], (i) => this.pick(i), Math.max(0, this.sim.pick));
      this.card = x.panel.card();
      this.pick(Math.max(0, this.sim.pick), false);
      x.panel.text(F.cellMode.example, 'mk-exp-note');
      x.panel.text(F.singapore.title, 'mk-exp-note');
      x.panel.text(F.singapore.text);
      x.panel.text(F.singapore.note, 'mk-exp-note');
      this.addTag(F.cellMode.agv, -1.2, PH + 0.5, LANE_Z + 0.55);
      this.addTag(F.cellMode.body, 0.9, PH + 0.7, LANE_Z + 0.55);
      this.addTag(F.cellMode.robot, CELL_X[1]!, PH + 1.0, CELL_Z - 0.3);
    } else {
      x.panel.text(F.ulsan.title, 'mk-exp-note');
      x.panel.text(F.ulsan.text);
      x.panel.text(F.ulsan.note, 'mk-exp-note');
      this.addTag(F.ulsan.tags.overhead, 0, PH + 2.2, 0.25);
      this.addTag(F.ulsan.tags.lift, 1.6, PH + 1.5, 0.25);
      this.addTag(F.ulsan.tags.cobot, -0.6, PH + 0.75, -1.3);
    }
    x.panel.text(F.compare, 'mk-exp-note');
    x.panel.text(F.scale, 'mk-exp-note');
    const wp = this.obj.localToWorld(new THREE.Vector3(0, 0, 0));
    x.focus({ pos: [wp.x - 0.9, 3.2, wp.z + 5.5], target: [wp.x, 0.6, wp.z - 0.2] }, 1.0);
    x.setOrbitLimits(3, 10);
  }

  private clearTags(): void {
    disposeTree(this.tags);
    this.tags.clear();
  }

  private addTag(text: string, px: number, py: number, pz: number): void {
    const s = tag(text, 0.15);
    s.position.set(px, py, pz);
    this.tags.add(s);
  }

  private setMode(i: 0 | 1): void {
    if (i === this.sim.mode) return;
    this.sim.mode = i;
    this.sim.pick = -1;
    sfx('blip', 0.6);
    this.render();
  }

  private pick(i: number, snd = true): void {
    this.sim.pick = i;
    const F = NOW.factory.cellMode;
    this.card?.set(`${i + 1}`, F.cells[i]!, F.jobs[i]!);
    if (snd) sfx('blip', 0.6);
  }

  update(): void {}

  exit(): void {
    this.sim.pick = -1;
    this.sim.mode = 0;
    this.tags.removeFromParent();
    this.clearTags();
    this.card = null;
    this.x = null;
  }
}
