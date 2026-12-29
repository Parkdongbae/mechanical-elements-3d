// 194 주사기 밀대 펌프 — 옆모습(x 오른쪽 = 바늘, y 높이, z 카메라 쪽). 설계표 194.md · 식 k194.ts. 소리 없음.
// 모터가 나사(빨간 산 표시)를 돌리면 앞나사가 밀대 봉을 아주 천천히 밀고, 물기둥이 줄며 약방울이 약병으로 떨어진다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { DEG, boxGeo, cylGeo, named } from '../kit/k001b';
import { mesh } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k194';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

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

export default function buildD194(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matBody = paint(0x3c4650, { roughness: 0.45, metalness: 0.15 });
  const matLiquid = paint(0x4a8fd8, { roughness: 0.25, metalness: 0.05 });

  // ───────────── 고정 부품(받침대 · 기둥 · 모터 · 실린더 · 바늘 · 약병) ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const stand = named(mesh(boxGeo(-0.42, 0.3, 0.18, 0.24, -0.16, 0.16), matBase), 'stand');
  const post = named(mesh(boxGeo(-0.38, -0.3, 0.24, 0.66, -0.03, 0.03), matSteel), 'post');
  const motor = named(mesh(boxGeo(-0.32, -0.24, 0.46, 0.58, -0.03, 0.03), matBody), 'motor');
  const motorDot = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.01, 12), glow(0xe0392e, 0.9));
  motorDot.rotation.z = Math.PI / 2;
  motorDot.position.set(-0.28, 0.52, 0.031);
  motor.add(motorDot);
  // 실린더(투명 회색 — 물기둥이 보이게)
  const barrel = named(mesh(cylGeo('x', 0.035, -0.1, 0.12, 0.55, 0), matPanelLike()), 'barrel');
  function matPanelLike(): THREE.Material {
    return paint(0x9aa8b4, { roughness: 0.25, metalness: 0.1 });
  }
  const flangeR = named(mesh(new THREE.TorusGeometry(0.045, 0.006, 8, 24), matSteel), 'flangeR');
  flangeR.position.set(0.12, 0.55, 0);
  flangeR.rotation.y = Math.PI / 2;
  const needle = named(mesh(cylGeo('x', 0.004, 0.12, 0.19, 0.55, 0), matSteel), 'needle');
  const vial = named(mesh(cylGeo('y', 0.045, 0.24, 0.36, 0.2, 0), matSteel), 'vial');
  fixedG.add(stand, post, motor, barrel, flangeR, needle, vial);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 나사(모터 오른쪽, 축 두레 rotation.x = −θ) + 나사산 ─────────────
  const screwG = named(new THREE.Group(), 'screw');
  screwG.position.set(0, 0.52, 0);
  setMM(screwG, { kind: 'wheel', axis: 'x' });
  screwG.add(mesh(cylGeo('x', 0.012, -0.22, 0, 0, 0), matSteel));
  const thread = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.2, 10, 1, true), glow(0xe0392e, 0.85));
  thread.rotation.z = Math.PI / 2;
  screwG.add(thread);
  g.add(screwG);

  // ───────────── 앞나사 · 밀대 봉 · 밀대 판 · 물기둥(매 프레임 x) ─────────────
  const nut = named(mesh(boxGeo(-0.02, 0.02, 0.47, 0.57, -0.02, 0.02), matBody), 'nut');
  const rod = named(mesh(cylGeo('x', 0.008, -0.06, 0, 0.55, 0), matSteel), 'rod');
  const seal = named(mesh(cylGeo('x', 0.033, -0.01, 0.01, 0.55, 0), matJambLike()), 'seal');
  function matJambLike(): THREE.Material {
    return paint(0x6a7885, { roughness: 0.45, metalness: 0.2 });
  }
  const liquid = named(mesh(cylGeo('x', 0.03, -0.2, 0, 0.55, 0), matLiquidLike()), 'liquid');
  function matLiquidLike(): THREE.Material {
    return paint(0x4a8fd8, { roughness: 0.25, metalness: 0.05 });
  }
  g.add(nut, rod, seal, liquid);

  // ───────────── 약방울(진행 중 바늘 끝에서 낙하) ─────────────
  const drop = named(mesh(new THREE.SphereGeometry(0.012, 12, 10), matLiquid), 'drop');
  g.add(drop);

  // ───────────── 지시선 끝 표식 ─────────────
  const tSyringe = addTip('t_syringe', barrel, -0.05, 0.586, 0);
  const tScrew = addTip('t_screw', screwG, -0.15, 0.014, 0);
  const tVial = addTip('t_vial', vial, 0.2, 0.3, 0.046);
  const tNut = addTip('t_nut', nut, 0, 0.051, 0.021);
  const tMotor = addTip('t_motor', motor, -0.28, 0.52, 0.031);
  const tDrop = addTip('t_drop', drop, 0, 0.013, 0);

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
    { st: 0, text: '주사기', target: tSyringe, k: 0.5, x: -0.34, y: 0.68, z: 0.3 },
    { st: 0, text: '나사', target: tScrew, k: 0.5, x: -0.38, y: 0.42, z: 0.3 },
    { st: 0, text: '약병', target: tVial, k: 0.5, x: 0.3, y: 0.3, z: 0.3 },
    { st: 1, text: '나사', target: tScrew, k: 0.5, x: -0.38, y: 0.44, z: 0.3 },
    { st: 1, text: '앞나사', target: tNut, k: 0.5, x: -0.36, y: 0.62, z: 0.3 },
    { st: 1, text: '모터', target: tMotor, k: 0.5, x: -0.4, y: 0.56, z: 0.3 },
    { st: 2, text: '바늘', target: needle, k: 0.5, x: -0.05, y: 0.62, z: 0.3 },
    { st: 2, text: '약방울', target: tDrop, k: 0.5, x: 0.32, y: 0.45, z: 0.3 },
    { st: 2, text: '약병', target: tVial, k: 0.5, x: 0.34, y: 0.3, z: 0.3 },
  ];
  const noLeader = named(new THREE.Group(), 'noLeader194');
  g.add(noLeader);
  const wraps: THREE.Group[] = [];
  for (const td of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${td.st}_${td.text}`;
    const sp = tag(td.text, v3(0, 0, 0));
    w.add(leaderTo(sp, td.target ?? noLeader));
    w.scale.set(td.k, td.k, 1);
    w.position.set(td.x, td.y, td.z);
    g.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let turnV = 50;   // 슬라이더 값(0 정지 ~ 100 빠르게, 50 = 자동과 같은 속도)

  const apply = (dt: number): void => {
    tm += dt * (turnV / 50);
    const s = K.sOf(tm);
    const tx = K.tipX(s);
    const nx = K.nutX(s);
    screwG.rotation.x = -K.thDeg(s) * DEG;
    nut.position.x = nx;
    rod.position.x = tx;
    rod.scale.x = Math.max(0.02, (tx - nx) / 0.06);
    seal.position.x = tx;
    liquid.position.x = tx;
    liquid.scale.x = Math.max(0.02, (0.12 - tx) / 0.2);
    // 약방울: 진행 중 0.8초 주기로 낙하
    const cycling = s > 0.001 && s < 0.999;
    drop.visible = cycling;
    if (cycling) {
      const f = (tm % 0.8) / 0.8;
      drop.position.set(0.195, 0.5 - 0.14 * f, 0);
    }
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply(0);
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const s = K.sOf(tm);
    const phase = K.phaseOf(tm);
    const out: MovementNote[] = [];
    out.push({ label: '밀대 진행', value: `${Math.round(s * 100)}%` });
    out.push({ label: '나사 각', value: `${Math.round(K.thDeg(s))}°` });
    out.push({ label: '약방울', value: `${K.drops(s)}방울` });
    out.push({ label: '단계', value: phase });
    const principle = [
      '모터가 나사를 돌면 밀대가 천천히 밀려요.',
      '나사 한 바퀴에 밀대는 조금씩만 앞으로 가요.',
      '바늘 끝에서 약방울이 떨어져 약병에 들어가요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '다 쓴 주사기를 빠르게 되감아 반복해요(실제는 새 주사기로 바꿔요).' });
    out.push({ label: '메모', value: '나사의 나사산을 한 줄로 줄였어요.' });
    out.push({ label: '메모', value: '약병과 약방울을 하나로 줄였어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '모터가 나사를 돌면 밀대가 천천히 밀려요.', view: { pos: [0, 0.62, 1.6], target: [-0.05, 0.5, 0] } },
      { id: 'screw', label: '나사와 앞나사', hint: '나사 한 바퀴에 밀대는 조금씩만 앞으로 가요.', view: { pos: [-0.25, 0.72, 0.75], target: [-0.15, 0.52, 0] } },
      { id: 'drop', label: '배출', hint: '바늘 끝에서 약방울이 떨어져 약병에 들어가요.', view: { pos: [0.3, 0.62, 0.85], target: [0.18, 0.45, 0] } }
    ],
    setStage,
    controls: [{ id: 'turn', label: '회전', min: 0, max: 100, step: 25, value: 50, unit: '%' }],
    presets: [
      { label: '정지', values: { turn: 0 } },
      { label: '빠르게', values: { turn: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'turn') return;
      turnV = K.clamp(v, 0, 100);
      apply(0);
    },
    resetControls(): void {
      turnV = 50;
      apply(0);
    },
    isManual: () => turnV !== 50,
    notes,
    update(dt: number, speed: number): void {
      apply(dt * speed);
    },
    view: { pos: [0, 0.62, 1.6], target: [-0.05, 0.5, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
