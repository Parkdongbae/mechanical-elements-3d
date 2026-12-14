// B-1 배터리 셀과 팩: 셀 네 종류(실제의 6배, 서로 같은 비율) → 모듈 → 팩 → 차 바닥.
// 무대(6.6×3.4 m) 왼쪽에 셀 받침, 오른쪽에 실제 크기 모델 3 의 반투명 차체와 바닥 팩 조립.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../types';
import type { HallKit } from '../../../kit/hallkit';
import { TEXT } from '../data';
import { buildCar, mergeByMaterial } from '../cars';
import { darkMetal, emissive } from '../../../kit/mats';
import { FONT } from '../../../kit/text';
import { lightPool } from '../../../kit/fx';
import { sfx } from '../../../kit/audio';
import { approach, bakeToOne, cellMesh, sm, type Exhibit } from './common';

const K = 6; // 셀 확대 배율
const STAGE_W = 6.6;
const STAGE_D = 3.4;
const STAGE_H = 0.2;

export function cellsExhibit(kit: HallKit): Exhibit {
  const root = new THREE.Group();
  const color = kit.color;
  // 무대
  const stage = new THREE.Mesh(new THREE.BoxGeometry(STAGE_W, STAGE_H, STAGE_D), darkMetal({ color: 0x181b21, rough: 0.3 }));
  stage.position.y = STAGE_H / 2;
  root.add(stage);
  const edgeM = emissive(color, 3);
  for (const [w, d, x, z] of [
    [STAGE_W, 0.025, 0, STAGE_D / 2],
    [STAGE_W, 0.025, 0, -STAGE_D / 2],
    [0.025, STAGE_D, STAGE_W / 2, 0],
    [0.025, STAGE_D, -STAGE_W / 2, 0]
  ] as const) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), edgeM);
    e.position.set(x, STAGE_H - 0.03, z);
    root.add(e);
  }
  const top = new THREE.Mesh(new THREE.PlaneGeometry(STAGE_W - 0.04, STAGE_D - 0.04), new THREE.MeshPhysicalMaterial({ color: 0x0c0e12, metalness: 0.4, roughness: 0.16, clearcoat: 1 }));
  top.rotation.x = -Math.PI / 2;
  top.position.y = STAGE_H + 0.002;
  root.add(top);

  // ── 셀 받침(왼쪽 앞) ──
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.55, 0.7), darkMetal({ color: 0x1e2229, rough: 0.25 }));
  const PX = -2.55;
  const PZ = 0.75;
  plinth.position.set(PX, STAGE_H + 0.275, PZ);
  root.add(plinth);
  const ptop = STAGE_H + 0.55;
  const metal = new THREE.MeshStandardMaterial({ color: 0xcfd4da, metalness: 1, roughness: 0.25 });
  const sleeves = [0x2f9e5b, 0x2f6fd6, 0x1c1d22, 0x4a5568].map((c) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.2, roughness: 0.35 }));
  const cells: THREE.Object3D[] = [];
  // 18650, 2170, 4680 (지름·길이 mm) — 실제 비례 그대로 K 배
  const dims: [number, number][] = [
    [18, 65],
    [21, 70],
    [46, 80]
  ];
  const xs = [-0.45, -0.28, -0.04, 0.36];
  dims.forEach(([d, h], i) => {
    const c = cellMesh((d / 1000) * K, (h / 1000) * K, sleeves[i]!, metal);
    c.position.set(PX + xs[i]!, ptop, PZ);
    root.add(c);
    cells.push(c);
  });
  // LFP 각형(납작한 상자)
  const lfp = new THREE.Group();
  const lb = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 0.11), sleeves[3]!);
  lb.position.y = 0.21;
  lfp.add(lb);
  for (const sx of [-1, 1]) {
    const term = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.04), metal);
    term.position.set(sx * 0.075, 0.43, 0);
    lfp.add(term);
  }
  lfp.position.set(PX + xs[3]!, ptop, PZ);
  root.add(lfp);
  cells.push(lfp);
  // 이름 네 개를 한 장에(받침 앞면, 셀 바로 아래)
  {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 80;
    const g = c.getContext('2d')!;
    g.font = `800 40px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    TEXT.cells.cellNames.forEach((n, i) => g.fillText(n, ((xs[i]! + 0.575) / 1.15) * 1024, 40));
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.09), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    lab.position.set(PX, STAGE_H + 0.42, PZ + 0.352);
    root.add(lab);
  }
  const sel = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.13, 40), emissive(0x5fd7ff, 4));
  sel.rotation.x = -Math.PI / 2;
  sel.position.set(PX + xs[0]!, ptop + 0.004, PZ);
  root.add(sel);

  // ── 조립(오른쪽): 실제 크기 모델 3 차체(반투명) + 바닥 팩 ──
  const asm = new THREE.Group();
  asm.position.set(0.95, STAGE_H, -0.1);
  asm.rotation.y = Math.PI / 2; // 차 앞 = +x
  root.add(asm);
  const car = buildCar('model3', { color: 0xb8c4d6 });
  for (const m of car.body) {
    m.transparent = true;
    m.opacity = m === car.body[0] ? 0.22 : 0.12;
    m.depthWrite = false;
    m.side = THREE.FrontSide; // 반투명 양면은 두 번 그린다 — 유령 차체는 바깥면만
  }
  mergeByMaterial(car.group, [car.interior]);
  car.group.traverse((o) => (o.castShadow = false));
  const d = car.dims;
  const carHigh = 1.55;
  car.group.position.y = carHigh;
  asm.add(car.group);
  // 팩 크기(차 좌표)
  const zF = d.zf - d.R * 0.95;
  const zB = d.zr[0]! + d.R * 0.95;
  const packW = (d.wx - d.tw / 2 - 0.12) * 2;
  const packL = zF - zB;
  const packY = d.floorY + 0.015;
  const nMod = 4;
  const modW = packW / nMod;
  const cols = 5;
  const rows = 34;
  const cellR = Math.min(modW / cols, packL / rows) * 0.42;
  const cellH = 0.07;
  const cellGeo = new THREE.CylinderGeometry(cellR, cellR, cellH, 8);
  cellGeo.translate(0, cellH / 2, 0);
  const cellMat = new THREE.MeshStandardMaterial({ color: 0x3e6fd0, metalness: 0.5, roughness: 0.35, emissive: 0x0b2a66, emissiveIntensity: 0.5 });
  const inst = new THREE.InstancedMesh(cellGeo, cellMat, nMod * cols * rows);
  inst.frustumCulled = false;
  asm.add(inst);
  // 모듈 받침판 4개(한 번에 그리기)
  const trayMat = new THREE.MeshStandardMaterial({ color: 0x1b2230, metalness: 0.6, roughness: 0.4 });
  const plates = new THREE.InstancedMesh(new THREE.BoxGeometry(modW - 0.02, 0.02, packL - 0.02), trayMat, nMod);
  plates.frustumCulled = false;
  asm.add(plates);
  // 팩 바깥 틀(팩 단계부터)
  const frame = new THREE.Mesh(new THREE.BoxGeometry(packW + 0.06, 0.1, packL + 0.06), new THREE.MeshStandardMaterial({ color: 0x2a3442, metalness: 0.7, roughness: 0.35, transparent: true, opacity: 0.0 }));
  frame.position.set(0, packY + 0.035, (zF + zB) / 2);
  asm.add(frame);
  const glow = lightPool(1.6, 0x5fd7ff, 0.0);
  glow.position.set(0, 0.01, (zF + zB) / 2);
  asm.add(glow);
  // 정비소 2기둥 리프트: 차체는 공중에 떠 있지 않고 기둥의 팔 위에 얹혀 있다가 팔과 함께 내려온다
  const postM = darkMetal({ color: 0x2b3038, rough: 0.35 });
  const armM = new THREE.MeshStandardMaterial({ color: 0xd8a21c, metalness: 0.45, roughness: 0.45 });
  const padM = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.8 });
  const postX = d.W / 2 + 0.2;
  const postH = carHigh + d.floorY + 0.45;
  const postZ = (zF + zB) / 2;
  const lift = new THREE.Group();
  const posts = new THREE.Group();
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, postH, 0.24), postM);
    post.position.set(sx * postX, postH / 2, postZ);
    posts.add(post);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.42), postM);
    foot.position.set(sx * postX, 0.015, postZ);
    posts.add(foot);
    // 기둥을 타고 오르내리는 받침 + 차 바닥(문턱) 밑으로 뻗은 팔 두 개
    const carriage = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.3), armM);
    carriage.position.set(sx * (postX - 0.01), d.floorY - 0.12, postZ);
    lift.add(carriage);
    const inner = packW / 2 + 0.06;
    for (const zz of [zF - 0.22, zB + 0.22]) {
      const dx = sx * postX - sx * inner;
      const dz = zz - postZ;
      const len = Math.hypot(dx, dz);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, len), armM);
      arm.position.set((sx * postX + sx * inner) / 2, d.floorY - 0.05, (postZ + zz) / 2);
      arm.rotation.y = Math.atan2(dx, dz);
      lift.add(arm);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 12), padM);
      pad.position.set(sx * inner, d.floorY - 0.005, zz);
      lift.add(pad);
    }
  }
  asm.add(posts, lift);
  mergeByMaterial(posts);
  mergeByMaterial(lift);

  /** 모듈 i 의 자리: 단계에 따라 보이는 셀 수·위치 */
  const tmp = new THREE.Object3D();
  const modTarget = (i: number): THREE.Vector3 => new THREE.Vector3(-packW / 2 + modW * (i + 0.5), packY, (zF + zB) / 2);
  const modStart = (i: number): THREE.Vector3 => new THREE.Vector3((i < 2 ? -1 : 1) * (packW / 2 + 0.9 + (i % 2) * 0.5), packY + 0.35, (zF + zB) / 2);
  const state = { step: 3, k1: 1, k2: 1, k3: 1, sel: 0 };
  const layout = (): void => {
    let n = 0;
    const fill = sm(0, 1, state.k1); // 모듈 0 셀 채워짐
    for (let m = 0; m < nMod; m++) {
      const show = m === 0 ? state.k1 > 0.01 : state.k2 > 0.01;
      const k = m === 0 ? 1 : sm(0, 1, state.k2 * 1.2 - (m - 1) * 0.1);
      const p = modStart(m).lerp(modTarget(m), k);
      if (m === 0) p.copy(modTarget(0)).add(new THREE.Vector3(0, (1 - sm(0, 1, state.k1)) * 0.3, 0));
      tmp.position.set(p.x, p.y - 0.01, p.z);
      tmp.scale.setScalar(show ? 1 : 0.0001);
      tmp.updateMatrix();
      plates.setMatrixAt(m, tmp.matrix);
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          const idx = (r * cols + c) / (cols * rows);
          const vis = show && (m > 0 || idx < fill);
          tmp.position.set(p.x - modW / 2 + (c + 0.5) * (modW / cols), p.y, p.z - packL / 2 + (r + 0.5) * (packL / rows));
          tmp.scale.setScalar(vis ? 1 : 0.0001);
          tmp.updateMatrix();
          inst.setMatrixAt(n++, tmp.matrix);
        }
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    plates.instanceMatrix.needsUpdate = true;
    (frame.material as THREE.MeshStandardMaterial).opacity = 0.9 * sm(0.6, 1, state.k2);
    frame.visible = state.k2 > 0.5;
    car.group.position.y = carHigh * (1 - sm(0, 1, state.k3));
    lift.position.y = car.group.position.y;
    (glow.material as THREE.MeshBasicMaterial).opacity = 0.5 * sm(0, 1, state.k3);
  };
  layout();
  bakeToOne(root, [asm, sel, top]);

  // 걷는 동안에는 다 조립된 모습(차가 팩 위에 내려앉음). 체험을 열면 셀부터 다시 쌓는다
  let tgt = { k1: 1, k2: 1, k3: 1 };
  const setStep = (s: number): void => {
    state.step = s;
    tgt = { k1: s >= 1 ? 1 : 0, k2: s >= 2 ? 1 : 0, k3: s >= 3 ? 1 : 0 };
  };
  const pickCell = (i: number): void => {
    state.sel = i;
    sel.position.x = PX + xs[i]!;
    const s = i === 2 ? 0.17 : i === 3 ? 0.2 : 0.09;
    sel.scale.setScalar(s / 0.11);
  };
  pickCell(0);

  let stepCard: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  let cellCard: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  let seg: { set(i: number): void } | null = null;

  const experience = {
    enter(x: ExperienceCtx): void {
      x.panel.title(TEXT.cells.title, TEXT.techWall.kicker);
      x.panel.text(TEXT.cells.intro);
      x.panel.text(TEXT.cells.pick, 'mk-exp-small');
      cellCard = x.panel.card();
      x.panel.choices(TEXT.cells.cellNames, (i) => {
        pickCell(i);
        cellCard?.set(TEXT.cells.cellNames[i]!, '', TEXT.cells.cellNotes[i]);
        sfx('blip', 0.6);
      });
      cellCard.set(TEXT.cells.cellNames[0]!, '', TEXT.cells.cellNotes[0]);
      x.panel.text(TEXT.cells.scale, 'mk-exp-small');
      stepCard = x.panel.card();
      seg = x.panel.choices(TEXT.cells.steps, (i) => go(i), 0);
      const row = document.createElement('div');
      row.className = 'mk-exp-row';
      x.panel.body.appendChild(row);
      row.append(
        x.panel.button(TEXT.cells.reset, () => go(0)),
        x.panel.button(TEXT.cells.next, () => go(Math.min(3, state.step + 1)), true)
      );
      const go = (i: number): void => {
        setStep(i);
        seg?.set(i);
        stepCard?.set(`${i + 1} / 4`, TEXT.cells.steps[i]!, TEXT.cells.stepNotes[i]);
        sfx(i ? 'ok' : 'blip', 0.6);
      };
      go(0);
      const w = new THREE.Vector3();
      root.getWorldPosition(w);
      x.focus({ pos: [w.x + 4.6, 3.2, w.z + 4.4], target: [w.x - 0.2, 0.75, w.z] }, 1.0);
      x.setOrbitLimits(3, 10);
    },
    update(): void {},
    exit(): void {
      setStep(3);
      stepCard = cellCard = null;
      seg = null;
    }
  };

  return {
    object: root,
    experience,
    tick(dt: number, t: number): void {
      const before = state.k1 + state.k2 * 2 + state.k3 * 4;
      state.k1 = approach(state.k1, tgt.k1, 0.7, dt);
      state.k2 = approach(state.k2, tgt.k2, 0.6, dt);
      state.k3 = approach(state.k3, tgt.k3, 0.55, dt);
      if (state.k1 + state.k2 * 2 + state.k3 * 4 !== before) layout();
      sel.rotation.z = t;
    }
  };
}
