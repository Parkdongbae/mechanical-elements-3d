// 167 디스크 읽는 렌즈 머리 — 옆모습. 모터가 돌린 리드 나사가 이동대를 원판의 안팎으로 옮기고,
// 멈춘 구간에서 렌즈가 오르내리며 레이저로 초점을 맞춘다. 설계표 167.md · 식 k167.ts. 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { mesh } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k167';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 지시선 끝의 보이지 않는 작은 삼각형(d107 과 같은 방법) */
function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const t = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  t.position.set(x, y, z);
  parent.add(t);
  return t;
}

export default function buildD167(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matDark = paint(0x3c4650, { roughness: 0.5, metalness: 0.15 });
  const matBrass = paint(0xd8a24a, { roughness: 0.4, metalness: 0.1 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matCarriage = paint(0x2c343c, { roughness: 0.45, metalness: 0.2 });
  const matCopper = paint(0xb0622e, { roughness: 0.5, metalness: 0.15 });
  const matGlass = paint(0x6a7076, { roughness: 0.2, metalness: 0.3 });
  const matDisc = paint(0xb8c5ce, { roughness: 0.3, metalness: 0.4 });
  const matBeam = glow(0xd8362f, 1);

  // ───────────── 고정 부품 ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.5, 0.5, 0.21, 0.3, -0.02, 0.16), matBase), 'base');
  // 검증: 모터·기둥을 z 0.12 까지 깊게 — 막대(z 0.1~0.115)가 둘에 실제로 박혀 떠 있지 않게
  const motor = named(mesh(boxGeo(-0.5, -0.42, 0.3, 0.4, -0.005, 0.12), matDark), 'motor');
  const rodM = named(mesh(cylGeo('x', 0.0075, -0.42, 0.41), matSteel), 'rod');
  rodM.position.set(0, 0.3375, 0.1075);
  const post = named(mesh(boxGeo(0.4, 0.44, 0.3, 0.51, 0.03, 0.12), matSteel), 'post');
  const disc = named(mesh(boxGeo(-0.2, 0.64, 0.51, 0.52, -0.05, 0.17), matDisc), 'disc');
  fixedG.add(base, motor, rodM, post, disc);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 리드 나사(x축 두레 회전, 표식 점은 딸) ─────────────
  const screwG = named(new THREE.Group(), 'screwG');
  screwG.position.set(0, 0.34, 0.02);
  const screw = named(mesh(cylGeo('x', 0.01, -0.42, 0.42), matBrass), 'screw');
  const mark = named(mesh(new THREE.SphereGeometry(0.006, 10, 8), paint(0xfff2b0, { roughness: 0.4 })), 'screwMark');
  mark.position.set(-0.25, 0, 0.013);
  screwG.add(screw, mark);
  setMM(screwG, { kind: 'lever' });
  g.add(screwG);

  // ───────────── 이동대 묶음(원점 x −0.1, 자식은 로컬) ─────────────
  const carriage = named(new THREE.Group(), 'carriage');
  carriage.position.set(0, 0, 0);
  const cTie = named(mesh(boxGeo(-0.06, 0.06, 0.3, 0.315, -0.005, 0.13), matCarriage), 'cTie');
  const cLeg1 = named(mesh(boxGeo(-0.06, 0.06, 0.3, 0.38, -0.005, 0.005), matCarriage), 'cLeg1');
  const cLeg2 = named(mesh(boxGeo(-0.06, 0.06, 0.3, 0.38, 0.035, 0.065), matCarriage), 'cLeg2');
  const cLeg3 = named(mesh(boxGeo(-0.06, 0.06, 0.3, 0.38, 0.12, 0.13), matCarriage), 'cLeg3');
  const cTop = named(mesh(boxGeo(-0.06, 0.06, 0.355, 0.38, -0.005, 0.13), matCarriage), 'cTop');
  const barrel = named(mesh(cylGeo('y', 0.035, 0.38, 0.42, 0, 0.06), matCopper), 'barrel');
  carriage.add(cTie, cLeg1, cLeg2, cLeg3, cTop, barrel);
  setMM(carriage, { kind: 'lever' });
  g.add(carriage);

  // ───────────── 렌즈 + 레이저(이동대 딸, y만 오르내림 — 묶음 단위 안) ─────────────
  const lensG = named(new THREE.Group(), 'lensG');
  const lens = named(mesh(cylGeo('y', 0.022, 0.34, 0.46, 0, 0.06), matGlass), 'lens');
  const beam = named(mesh(boxGeo(-0.004, 0.004, 0.46, 0.49, 0.056, 0.064), matBeam), 'beam');
  lensG.add(lens, beam);
  carriage.add(lensG);

  // ───────────── 지시선 끝 표식 ─────────────
  // 검증: 리드 나사 끝표는 도는 표식 점의 딸이 아니라 고정 자리(나사 앞면) — 끝표가 빙글 도는 결함 고침
  const tips = named(new THREE.Group(), 'tips167');
  g.add(tips);
  const tScrew = addTip('t_screw', tips, -0.25, 0.34, 0.031);
  const tCarriage = addTip('t_carriage', cTop, 0.04, 0.37, 0.12);
  const tDisc = addTip('t_disc', disc, 0.3, 0.515, 0.1);
  const tMotor = addTip('t_motor', motor, -0.46, 0.35, 0.04);
  // 검증: 막대 끝표 x 0.2 → 0.32(이동대가 갈 수 있는 오른쪽 끝 0.20 보다 바깥 — 끝표가 이동대 뒤에 가리지 않게)
  const tRod = addTip('t_rod', rodM, 0.32, 0, 0);
  const tLens = addTip('t_lens', lens, 0, 0.445, 0.06);
  const tBeam = addTip('t_beam', beam, 0, 0.48, 0.06);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D | null;
    k: number;
    x: number;
    y: number;
    z: number;
    onCarriage: boolean;
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '리드 나사', target: tScrew, k: 0.5, x: -0.2, y: 0.25, z: 0.3, onCarriage: false },
    { st: 0, text: '이동대', target: tCarriage, k: 0.5, x: 0.05, y: 0.56, z: 0.3, onCarriage: true },
    { st: 0, text: '원판', target: tDisc, k: 0.5, x: 0.33, y: 0.68, z: 0.3, onCarriage: true },
    { st: 1, text: '모터', target: tMotor, k: 0.5, x: -0.45, y: 0.5, z: 0.3, onCarriage: false },
    // 검증: 안내 막대 이름표를 왼쪽·아래로(pos 100 에서 오른쪽 프레임에 잘리던 것) · 레이저 이름표를 오른쪽으로(렌즈 이름표와 지시선이 겹치던 것)
    { st: 1, text: '안내 막대', target: tRod, k: 0.5, x: 0.3, y: 0.25, z: 0.3, onCarriage: true },
    { st: 2, text: '렌즈', target: tLens, k: 0.5, x: -0.22, y: 0.5, z: 0.3, onCarriage: true },
    { st: 2, text: '레이저 불빛', target: tBeam, k: 0.5, x: 0.22, y: 0.6, z: 0.3, onCarriage: true }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader167');
  g.add(noLeader);
  const wraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    const target = d.target ?? noLeader;
    w.add(leaderTo(sp, target));
    w.scale.set(d.k, d.k, 1);
    w.position.set(d.x, d.y, d.z);
    (d.onCarriage ? carriage : tagRoot).add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let posV = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  interface Blend {
    x: number;
    t0: number;
  }
  let blend: Blend | null = null;
  let curX = K.X0;
  let curH = 0;

  const apply = (): void => {
    let x: number;
    let h: number;
    if (manual) {
      x = K.X0 + K.TRAVEL * (posV / 100);
      h = 0;
    } else if (blend === null) {
      x = K.carriageX(tm);
      h = K.lensH(tm);
    } else {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) {
        blend = null;
        x = K.carriageX(tm);
        h = K.lensH(tm);
      } else {
        x = K.carriageX(tm) + (blend.x - K.carriageX(tm)) * (1 - k);
        h = K.lensH(tm) * k;
      }
    }
    curX = x;
    curH = h;
    carriage.position.x = x - K.X0;
    // 검증: 오른나사 — rotation.x 가 양수이면 나사가 +x 로 나아가므로, 축이 고정된 나사에서 이동대는 −x 로 간다.
    // 이동대가 +x 로 가려면 나사는 음수로 돌아야 한다.
    screwG.rotation.x = -2 * Math.PI * K.screwTurns(x);
    lensG.position.y = h;

    for (let i = 0; i < TAGS.length; i++) {
      wraps[i]!.visible = TAGS[i]!.st === stage;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const c = K.mod(tm, K.T);
    const out: MovementNote[] = [];
    out.push({ label: '머리 자리', value: `${(curX - K.X0).toFixed(2)}칸` });
    out.push({ label: '나사 회전', value: `${K.screwTurns(curX).toFixed(1)}바퀴` });
    out.push({ label: '초점', value: `${(curH * 1000).toFixed(0)}` });
    const phase = manual
      ? curX - K.X0 < 0.01
        ? '쉼'
        : '옮기는 중'
      : c < 2.5
        ? '옮기는 중'
        : c < 4
          ? '초점 맞춤'
          : c < 6 - 1e-9
            ? '돌아오는 중'
            : '쉼';
    out.push({ label: '단계', value: phase });
    const principle = [
      '모터가 나사를 돌리면 머리가 옮겨져요.',
      '나사가 돌면 이동대가 곧게 미끄러져요.',
      '렌즈가 오르내리며 원판에 초점을 맞춰요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '나사 산은 그리지 않고 나사에 박힌 노란 점이 도는 것으로 보였어요.' });
    out.push({ label: '메모', value: '초점 맞춤 때 렌즈가 오르내리는 폭은 크게 그렸고, 렌즈를 움직이는 코일은 그리지 않았어요.' });
    out.push({ label: '메모', value: '원판은 한 장의 판으로 그렸고 도는 것은 그리지 않았어요. 디스크의 레이저는 눈에 안 보이는 빛이라 빨간 줄로 그렸어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '모터가 나사를 돌리면 머리가 옮겨져요.', view: { pos: [0.07, 0.42, 1.6], target: [0.07, 0.42, 0] } },
      { id: 'screw', label: '나사', hint: '나사가 돌면 이동대가 곧게 미끄러져요.', view: { pos: [-0.12, 0.37, 0.48], target: [-0.08, 0.35, 0] } },
      { id: 'focus', label: '초점', hint: '렌즈가 오르내리며 원판에 초점을 맞춰요.', view: { pos: [0.12, 0.47, 0.42], target: [0.1, 0.46, 0] } }
    ],
    setStage,
    controls: [{ id: 'pos', label: '위치', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '안쪽', values: { pos: 0 } },
      { label: '가운데', values: { pos: 50 } },
      { label: '바깥', values: { pos: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'pos') return;
      manual = true;
      blend = null;
      posV = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { x: K.X0 + K.TRAVEL * (posV / 100), t0: tm };
        manual = false;
      }
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.07, 0.42, 1.6], target: [0.07, 0.42, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
