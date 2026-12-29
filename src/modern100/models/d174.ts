// 174 연료량 뜨개 — 옆모습(탱크 단면). 연료가 빠지면 뜨개가 가라앉고 팔이 기울어
// 문지르개가 저항 판 위를 내려간다. 연료가 채워지면 뜨개가 뜨고 팔이 올라간다.
// 설계표 174.md · 식 k174.ts. 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { mesh } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k174';

const DEG = Math.PI / 180;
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

export default function buildD174(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matBody = paint(0x3c4650, { roughness: 0.5, metalness: 0.15 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matBoard = paint(0x6a7076, { roughness: 0.5, metalness: 0.2 });
  const matWiper = paint(0xd8a24a, { roughness: 0.4, metalness: 0.1 });
  const matFuel = glow(0xffd24a, 0.9);

  // ───────────── 고정 부품 ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.4, 0.4, 0.18, 0.25, -0.02, 0.16), matBase), 'base');
  const tankBack = named(mesh(boxGeo(-0.35, 0.35, 0.25, 0.62, 0.02, 0.05), matBody), 'tankBack');
  const tankSideL = named(mesh(boxGeo(-0.35, -0.32, 0.25, 0.62, 0.02, 0.14), matBody), 'tankSideL');
  const tankSideR = named(mesh(boxGeo(0.32, 0.35, 0.25, 0.62, 0.02, 0.14), matBody), 'tankSideR');
  const tankFloor = named(mesh(boxGeo(-0.32, 0.32, 0.25, 0.3, 0.02, 0.14), matBody), 'tankFloor');
  const board = named(
    mesh(boxGeo(-K.BOARD.len / 2, K.BOARD.len / 2, -0.0065, 0.0065, -0.0065, 0.0065), matBoard),
    'board'
  );
  board.position.set(K.BOARD.x, K.BOARD.y, K.BOARD.z);
  board.rotation.z = K.BOARD.angDeg * DEG;
  const pivotBoss = named(mesh(boxGeo(-0.025, 0.025, 0.555, 0.605, 0.048, 0.075), matSteel), 'pivotBoss');
  const pivotPin = named(mesh(cylGeo('z', 0.008, 0.073, 0.127, 0, 0.58), matSteel), 'pivotPin');
  fixedG.add(base, tankBack, tankSideL, tankSideR, tankFloor, board, pivotBoss, pivotPin);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 연료 기둥(얇은 판 — 아래가 바닥 판에 붙고 scale.y 로 높이가 변한다) ─────────────
  const fuelBody = named(mesh(boxGeo(-0.32, 0.32, 0, 0.24, 0.067, 0.077), matFuel), 'fuelBody');
  fuelBody.position.set(0, K.FUEL0, 0);
  setMM(fuelBody, { kind: 'lever' });
  g.add(fuelBody);

  // ───────────── 뜨개 묶음(축 (0, 0.58) 두레 −a 회전) ─────────────
  const floatG = named(new THREE.Group(), 'floatG');
  floatG.position.set(0, 0.58, 0);
  const arm = named(mesh(boxGeo(0, 0.246, -0.015, 0.015, 0.123, 0.163), matSteel), 'arm');
  const float = named(mesh(cylGeo('z', 0.028, 0.113, 0.203, 0.27, 0), matSteel), 'float');
  const wiper = named(mesh(boxGeo(0.12, 0.15, -0.018, 0.018, 0.057, 0.125), matWiper), 'wiper');
  floatG.add(arm, float, wiper);
  setMM(floatG, { kind: 'lever' });
  g.add(floatG);

  // ───────────── 지시선 끝 표식 ─────────────
  const tFuel = addTip('t_fuel', fuelBody, 0.25, 0.22, 0.072);
  const tFloat = addTip('t_float', float, 0.27, 0.015, 0.16);
  const tTank = addTip('t_tank', tankBack, -0.3, 0.55, 0.035);
  const tArm = addTip('t_arm', arm, 0.18, 0, 0.143);
  const tBoard = addTip('t_board', board, 0.08, 0, 0);
  const tWiper = addTip('t_wiper', wiper, 0.135, 0, 0.09);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D | null;
    k: number;
    x: number;
    y: number;
    z: number;
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '연료', target: tFuel, k: 0.5, x: 0.45, y: 0.46, z: 0.3 },
    { st: 0, text: '뜨개', target: tFloat, k: 0.5, x: 0.45, y: 0.58, z: 0.3 },
    { st: 0, text: '탱크', target: tTank, k: 0.5, x: -0.45, y: 0.6, z: 0.3 },
    { st: 1, text: '팔', target: tArm, k: 0.5, x: 0.05, y: 0.6, z: 0.3 },
    { st: 1, text: '저항 판', target: tBoard, k: 0.5, x: 0.03, y: 0.43, z: 0.3 },
    { st: 2, text: '문지르개', target: tWiper, k: 0.5, x: 0.09, y: 0.63, z: 0.3 },
    { st: 2, text: '저항 판', target: tBoard, k: 0.5, x: 0.1, y: 0.53, z: 0.3 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader174');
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
    tagRoot.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let fuelV = 100;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  interface Blend {
    f: number;
    t0: number;
  }
  let blend: Blend | null = null;
  let curF = 1;

  const apply = (): void => {
    let f: number;
    if (manual) {
      f = fuelV / 100;
    } else if (blend === null) {
      f = K.fuel(tm);
    } else {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) {
        blend = null;
        f = K.fuel(tm);
      } else {
        f = K.fuel(tm) + (blend.f - K.fuel(tm)) * (1 - k);
      }
    }
    curF = f;
    fuelBody.scale.y = Math.max(0.001, f);
    floatG.rotation.z = -K.armA(f);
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
    out.push({ label: '연료', value: `${(curF * 100).toFixed(0)}%` });
    out.push({ label: '표면', value: `${K.surf(curF).toFixed(2)}칸` });
    out.push({ label: '팔 각', value: `${(K.armA(curF) / DEG).toFixed(1)}°` });
    const phase = manual
      ? '연료 조절 중'
      : c < 2.5
        ? '빠지는 중'
        : c < 3.5
          ? '빈 채'
          : c < K.T - 1e-9
            ? '채우는 중'
            : '가득';
    out.push({ label: '단계', value: phase });
    const principle = [
      '연료가 빠지면 뜨개가 가라앉아요.',
      '뜨개 팔이 기울면서 문지르개가 저항 판 위를 내려가요.',
      '문지르개 자리가 곧 남은 연료의 신호예요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '연료는 노란 기둥 하나로 줄였어요(기름 전체는 생략).' });
    out.push({ label: '메모', value: '저항 판은 실제의 코일 대신 단순 판 하나로 그렸어요. 연료가 찼을 때는 판 아래쪽이 연료 기둥 뒤에 가려져요.' });
    out.push({ label: '메모', value: '뜨개는 실제보다 크게 그렸어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '연료가 빠지면 뜨개가 가라앉아요.', view: { pos: [0, 0.42, 1.4], target: [0, 0.42, 0] } },
      { id: 'float', label: '뜨개', hint: '뜨개 팔이 기울면서 문지르개가 저항 판 위를 내려가요.', view: { pos: [0.1, 0.5, 0.55], target: [0.1, 0.5, 0] } },
      { id: 'signal', label: '신호', hint: '문지르개 자리가 곧 남은 연료의 신호예요.', view: { pos: [0.09, 0.53, 0.5], target: [0.09, 0.51, 0] } }
    ],
    setStage,
    controls: [{ id: 'fuel', label: '연료', min: 0, max: 100, step: 5, value: 100, unit: '%' }],
    presets: [
      { label: '빈 채', values: { fuel: 0 } },
      { label: '반', values: { fuel: 50 } },
      { label: '가득', values: { fuel: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'fuel') return;
      manual = true;
      blend = null;
      fuelV = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { f: fuelV / 100, t0: tm };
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
    view: { pos: [0, 0.42, 1.4], target: [0, 0.42, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
