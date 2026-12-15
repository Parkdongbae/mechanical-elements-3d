// 전시대: 마른 도크 — 앞면이 유리인 도크 모형. 받침목 위에 다 지은 배, 오른쪽 끝에 문(케이슨)과 바다.
// 체험: 물 높이 슬라이더 → 배가 밀어낸 물의 무게(부력)가 커지다가 배의 무게와 같아지면 받침목에서 떠오른다.
// 힘 화살표 셋(배의 무게 ↓, 부력 ↑, 받침목이 받치는 힘 ↑)과 흘수(잠긴 깊이). 물이 바다 높이와 같아지면 문을 열고 예인선이 끌어낸다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { type Ctx, boxPlinth, tagSheet, rootLabel, tag, smooth, RUST } from '../common';
import { TEXT } from '../data';
import { buildTanker } from '../hull';
import { sfx } from '../../../../musk/kit/audio';
import { emissive } from '../../../../musk/kit/mats';
import { mergeStatic } from '../../../../musk/kit/merge';

const TH = 0.7;
const SL = 2.0;
const DOCK_L = 2.55; // 도크 안 길이(x)
const SEA_L = 1.55; // 문 밖 바다
const DOCK_W = 0.66;
const WALL_H = 0.5;
const BLOCK_H = 0.05;
const SEA = 0.4; // 바다 높이(도크 바닥 기준)

export interface DockDisplay {
  update(dt: number, t: number): void;
}

function arrow(mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 10), mat);
  shaft.position.y = 0.5;
  shaft.name = 'shaft';
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.07, 12), mat);
  head.name = 'head';
  g.add(shaft, head);
  return g;
}
function setArrow(a: THREE.Group, len: number, up: boolean): void {
  const L = Math.max(0.001, len);
  a.visible = len > 0.01;
  const shaft = a.getObjectByName('shaft')!;
  const head = a.getObjectByName('head')!;
  shaft.scale.y = L;
  shaft.position.y = (up ? 1 : -1) * (L / 2);
  head.position.y = (up ? 1 : -1) * (L + 0.035);
  head.rotation.z = up ? 0 : Math.PI;
}

export function buildDock(c: Ctx, pos: [number, number]): DockDisplay {
  const [px, pz] = pos;
  const kit = c.kit;
  const P = c.P;
  const HW = (DOCK_L + SEA_L) / 2 + 0.25;
  boxPlinth(c, px, pz, HW, 0.75, TH);
  const root = new THREE.Group();
  // 도크 바닥 왼쪽 끝 = x0
  const x0 = -HW + 0.2;
  root.position.set(px, TH, pz);
  kit.root.add(root);
  const concrete = P.get('sh:concrete', () => new THREE.MeshStandardMaterial({ color: 0xa8aaa6, roughness: 0.8 }));
  const floorM = P.get('sh:dockFloor', () => new THREE.MeshStandardMaterial({ color: 0x6d6f6c, roughness: 0.9 }));
  const stat = new THREE.Group();
  root.add(stat);
  // 도크: 바닥, 뒤벽, 왼쪽 벽, 앞 유리(얇은 판)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(DOCK_L, 0.04, DOCK_W), floorM);
  floor.position.set(x0 + DOCK_L / 2, 0.02, 0);
  stat.add(floor);
  const back = new THREE.Mesh(new THREE.BoxGeometry(DOCK_L + 0.08, WALL_H + 0.04, 0.06), concrete);
  back.position.set(x0 + DOCK_L / 2, (WALL_H + 0.04) / 2, -DOCK_W / 2 - 0.03);
  stat.add(back);
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.06, WALL_H + 0.04, DOCK_W + 0.12), concrete);
  left.position.set(x0 - 0.03, (WALL_H + 0.04) / 2, 0);
  stat.add(left);
  // 도크 둘레 윗면(앞 유리 위 테 포함)
  const lip = new THREE.Mesh(new THREE.BoxGeometry(DOCK_L + 0.08, 0.03, 0.05), concrete);
  lip.position.set(x0 + DOCK_L / 2, WALL_H + 0.025, DOCK_W / 2 + 0.03);
  stat.add(lip);
  const glassM = P.get('sh:glass', () => new THREE.MeshPhysicalMaterial({ color: 0xdfefff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.12, depthWrite: false }));
  const glass = new THREE.Mesh(new THREE.BoxGeometry(DOCK_L, WALL_H, 0.01), glassM);
  glass.position.set(x0 + DOCK_L / 2, WALL_H / 2 + 0.01, DOCK_W / 2 + 0.012);
  root.add(glass);
  // 바다(문 밖): 바닥 + 바닷물 덩어리
  const seaX0 = x0 + DOCK_L + 0.06;
  const seaFloor = new THREE.Mesh(new THREE.BoxGeometry(SEA_L, 0.04, DOCK_W + 0.5), floorM);
  seaFloor.position.set(seaX0 + SEA_L / 2, 0.02, 0);
  stat.add(seaFloor);
  const waterM = P.get('sh:dockWater', () => new THREE.MeshStandardMaterial({ color: 0x2c86c9, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.45, depthWrite: false }));
  const seaW = new THREE.Mesh(new THREE.BoxGeometry(SEA_L - 0.01, SEA - 0.04, DOCK_W + 0.48), waterM);
  seaW.position.set(seaX0 + SEA_L / 2, 0.04 + (SEA - 0.04) / 2, 0);
  seaW.renderOrder = 2;
  root.add(seaW);
  // 도크 물(높이에 따라)
  const dockW = new THREE.Mesh(new THREE.BoxGeometry(DOCK_L - 0.01, 1, DOCK_W - 0.01), waterM);
  dockW.renderOrder = 2;
  root.add(dockW);
  // 문(케이슨): 도크 끝, 위로 들어 올려 연다
  const gate = new THREE.Mesh(new THREE.BoxGeometry(0.06, WALL_H, DOCK_W + 0.1), P.get('sh:gate', () => new THREE.MeshStandardMaterial({ color: 0x4a5560, roughness: 0.5, metalness: 0.6 })));
  gate.position.set(x0 + DOCK_L + 0.03, WALL_H / 2 + 0.02, 0);
  root.add(gate);
  // 받침목
  const kb = P.get('sh:keelBlock', () => new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.8 }));
  const shipX = x0 + 0.2;
  for (let i = 0; i < 7; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, BLOCK_H, 0.09), kb);
    b.position.set(shipX + 0.3 + i * 0.24, 0.04 + BLOCK_H / 2, 0);
    stat.add(b);
  }
  // 배
  const tk = buildTanker({ L: SL, key: c.P, lite: true });
  const d = tk.d;
  mergeStatic(tk.body);
  const ship = tk.group;
  ship.position.set(shipX, 0.04 + BLOCK_H, 0);
  root.add(ship);
  // 예인선(작은 배, 바다 쪽)
  const tug = new THREE.Group();
  const tugHull = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.16, 4, 10), P.get('sh:tug', () => new THREE.MeshStandardMaterial({ color: 0xc8452c, roughness: 0.5 })));
  tugHull.rotation.z = Math.PI / 2;
  tugHull.scale.set(1, 1, 0.8);
  tug.add(tugHull);
  const tugCab = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.07), tk.mats.white);
  tugCab.position.set(-0.02, 0.06, 0);
  tug.add(tugCab);
  tug.position.set(seaX0 + SEA_L - 0.3, SEA + 0.02, 0.12);
  root.add(tug);
  const towLine = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 1, 4), tk.mats.funnel);
  towLine.rotation.z = Math.PI / 2;
  root.add(towLine);
  // 물 높이 눈금(도크 왼쪽 벽 안쪽)
  const gauge = new THREE.Mesh(new THREE.BoxGeometry(0.012, SEA, 0.03), P.get('sh:gauge', () => new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.6 })));
  gauge.position.set(x0 + 0.012, 0.04 + SEA / 2, DOCK_W / 2 - 0.05);
  stat.add(gauge);
  // 힘 화살표(배 가운데 위)
  const aW = arrow(P.get('sh:arrowW', () => emissive(0xff6a3d, 2.4)));
  const aB = arrow(P.get('sh:arrowB', () => emissive(0x4fc3ff, 2.6)));
  const aK = arrow(P.get('sh:arrowK', () => emissive(0xffd27a, 2.4)));
  root.add(aW, aB, aK);
  // 화살표 이름표(화살표와 함께 움직임)
  const tW = tag(TEXT.dock.weight, 0.045, 0xff6a3d);
  tW.position.set(0.22, 0.08, 0);
  aW.add(tW);
  const tB = tag(TEXT.dock.buoy, 0.045, 0x4fc3ff);
  tB.position.set(-0.2, 0.1, 0);
  aB.add(tB);
  rootLabel(c, root,
    tagSheet(
      [
        { text: TEXT.simple, pos: [-HW + 0.75, 0.04, 0.68], pitch: 1.15, color: RUST }
      ],
      0.05
    )
  );

  // 움직이지 않는 부분은 관 전체 statics 로 옮겨 다른 전시의 같은 재질과 함께 합친다(그리기 호출 줄이기)
  root.updateMatrixWorld(true);
  c.statics.attach(stat);
  // ── 물리(모형): 무게 W = 1, 떠 있을 때 흘수 T0. 잠긴 깊이 s 의 부력 = s / T0 (상자 근사)
  const T0 = d.D * 0.42;
  const st = { level: 0, levelT: 0, keelY: 0.04 + BLOCK_H, gate: 0, gateT: 0, out: 0, outT: 0, buoy: 0, react: 1 };
  const floorY = 0.04;
  const exp = new DockExperience({
    setLevel: (k) => (st.levelT = k),
    canOpen: () => st.level > 0.985 && st.levelT > 0.985,
    open: () => {
      st.gateT = 1;
      st.outT = 1;
    },
    reset: () => {
      st.levelT = 0;
      st.gateT = 0;
      st.outT = 0;
    },
    read: () => ({ buoy: st.buoy, react: st.react, draft: Math.max(0, Math.min(1, (floorY + st.level * SEA - st.keelY) / d.D)), floating: st.react < 0.001 })
  });
  kit.station({
    id: 'dry-dock',
    title: TEXT.dock.title,
    pos: [px, pz + 1.0],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 2.4,
    bubbleY: TH + 1.0,
    verb: TEXT.dock.verb,
    experience: exp,
    view: { pos: [px + 0.8, TH + 2.0, pz + 6.4], target: [px + 0.8, TH + 0.2, pz] }
  });
  let idle = 0;
  return {
    update(dt: number): void {
      if (!exp.active) {
        // 쉬는 동안: 천천히 물을 채웠다 빼기
        idle += dt;
        const ph = (idle % 24) / 24;
        st.levelT = ph < 0.45 ? smooth(0.05, 0.45, ph) : ph < 0.6 ? 1 : 1 - smooth(0.6, 0.95, ph);
        st.gateT = 0;
        st.outT = 0;
      }
      st.level += (st.levelT - st.level) * Math.min(1, dt * 2.2);
      st.gate += (st.gateT - st.gate) * Math.min(1, dt * 1.5);
      if (st.gate > 0.9) st.out += (st.outT - st.out) * Math.min(1, dt * 0.45);
      else st.out += (0 - st.out) * Math.min(1, dt * 1.2);
      const waterY = floorY + st.level * SEA;
      const rest = floorY + BLOCK_H;
      // 부력: 받침목 위에 있을 때 잠긴 깊이(물 높이 - 용골)
      const sub = Math.max(0, waterY - rest);
      if (sub < T0) {
        st.keelY = rest;
        st.buoy = sub / T0;
        st.react = 1 - st.buoy;
      } else {
        st.keelY = waterY - T0;
        st.buoy = 1;
        st.react = 0;
      }
      ship.position.y = st.keelY;
      ship.position.x = shipX + st.out * (SEA_L + 0.1);
      dockW.visible = st.level > 0.003;
      const wh = Math.max(0.001, waterY - floorY);
      dockW.scale.y = wh;
      dockW.position.set(x0 + DOCK_L / 2, floorY + wh / 2, 0);
      gate.position.y = WALL_H / 2 + 0.02 + st.gate * (WALL_H + 0.05);
      // 예인선: 문이 열리면 배 앞에서 끈다
      const bow = ship.position.x + SL * 1.06;
      tug.position.x = Math.max(bow + 0.25, seaX0 + SEA_L * 0.35 + st.out * 0.4);
      tug.position.x = Math.min(tug.position.x, seaX0 + SEA_L - 0.12);
      tug.position.z = st.gate > 0.5 ? 0 : 0.12;
      towLine.visible = st.gate > 0.5;
      const tl = Math.max(0.01, tug.position.x - 0.1 - bow);
      towLine.scale.y = tl;
      towLine.position.set(bow + tl / 2, SEA + 0.02, 0);
      // 화살표: 배 무게는 무게중심에서 아래로, 부력·받치는 힘은 위로
      const mx = ship.position.x + SL * 0.5;
      const top = st.keelY + d.D + 0.05;
      aW.position.set(mx + 0.3, top + 0.42, 0.2);
      setArrow(aW, 0.36, false);
      aB.position.set(mx - 0.3, top + 0.06, 0.2);
      setArrow(aB, 0.36 * st.buoy, true);
      aK.position.set(mx, st.keelY - 0.002, 0.2);
      setArrow(aK, 0.36 * st.react * 0.5, true);
      aK.visible = st.react > 0.02 && st.out < 0.01;
      exp.tick();
    }
  };
}

class DockExperience implements Experience {
  active = false;
  private mB: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private mK: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private mD: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private status: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private gateBtn: HTMLButtonElement | null = null;
  private slider: ReturnType<ExperienceCtx['panel']['slider']> | null = null;
  private lastFloat: boolean | null = null;
  constructor(
    private io: {
      setLevel(k: number): void;
      canOpen(): boolean;
      open(): void;
      reset(): void;
      read(): { buoy: number; react: number; draft: number; floating: boolean };
    }
  ) {}
  enter(x: ExperienceCtx): void {
    const T = TEXT.dock;
    this.active = true;
    this.io.reset();
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    this.status = x.panel.card();
    this.slider = x.panel.slider({ label: T.slider, min: 0, max: 100, value: 0, ends: T.ends, format: (v) => `${v}%`, onInput: (v) => this.io.setLevel(v / 100) });
    this.mB = x.panel.meter(T.buoy);
    this.mK = x.panel.meter(T.blocks);
    this.mD = x.panel.meter(T.draft);
    this.gateBtn = x.panel.button(T.gate, () => {
      if (!this.io.canOpen()) {
        sfx('wrong');
        x.kit.toast(T.gateWait, 'warn');
        return;
      }
      sfx('whoosh');
      this.io.open();
      this.status?.set('→', T.gateOpen, '');
    }, true);
    x.panel.button(T.reset, () => {
      this.io.reset();
      this.slider?.set(0);
      this.lastFloat = null;
    });
    x.panel.text([T.principle, T.know, TEXT.simple], 'mk-exp-note');
    this.lastFloat = null;
  }
  tick(): void {
    if (!this.active || !this.mB) return;
    const T = TEXT.dock;
    const r = this.io.read();
    this.mB!.set(r.buoy, `${Math.round(r.buoy * 100)}%`);
    this.mK!.set(r.react, `${Math.round(r.react * 100)}%`);
    this.mD!.set(r.draft, T.draftFmt(r.draft));
    this.gateBtn?.classList.toggle('mk-btn-primary', this.io.canOpen());
    if (r.floating !== this.lastFloat) {
      this.lastFloat = r.floating;
      this.status?.set(r.floating ? '↑' : '↓', r.floating ? T.floating : T.resting, '');
      if (r.floating) sfx('ok');
    }
  }
  update(): void {}
  exit(): void {
    this.active = false;
    this.mB = this.mK = this.mD = null;
    this.io.reset();
  }
}
