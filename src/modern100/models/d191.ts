// 191 감아 올리는 가게 문 — 정면(x 오른쪽, y 높이, z 카메라 쪽). 설계표 191.md · 식 k191.ts. 소리 없음.
// 통 속 용수철이 문 무게를 덜어, 살 여덟으로 된 문이 통(x축, rotation.x = θ)에 감겨 올라간다.
// 살은 벽 앞면(z 0.012)의 자리에서 문 아래 끝이 지나면 통 뒤로 감긴 것으로 숨긴다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { DEG, boxGeo, cylGeo, named } from '../kit/k001b';
import { mesh } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k191';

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

export default function buildD191(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matWall = paint(0x8a95a0, { roughness: 0.5, metalness: 0.1 });
  const matBody = paint(0x3c4650, { roughness: 0.45, metalness: 0.15 });
  const matJamb = paint(0x6a7885, { roughness: 0.45, metalness: 0.2 });
  const matPanel = paint(0xcfd8de, { roughness: 0.3, metalness: 0.35 });

  // ───────────── 고정 부품(노트판 · 가게 벽 · 상인방 · 용수철 끝 나선 · 모터) ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.45, 0.45, 0.18, 0.24, -0.18, 0.18), matBase), 'base');
  const wallL = named(mesh(boxGeo(-0.45, -0.22, 0.24, 0.95, -0.1, 0.1), matWall), 'wallL');
  const wallR = named(mesh(boxGeo(0.22, 0.45, 0.24, 0.95, -0.1, 0.1), matWall), 'wallR');
  const header = named(mesh(boxGeo(-0.45, 0.45, 0.68, 0.76, -0.008, 0.008), matWall), 'header');
  const springEnd = named(
    mesh(new THREE.TorusGeometry(0.032, 0.004, 8, 32, Math.PI * 1.5), glow(0xffd24a, 0.9)),
    'springEnd'
  );
  springEnd.position.set(0.223, 0.83, 0);
  springEnd.rotation.y = Math.PI / 2;
  const motor = named(mesh(boxGeo(0.22, 0.34, 0.79, 0.87, -0.05, 0.005), matBody), 'motor');
  fixedG.add(base, wallL, wallR, header, springEnd, motor);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 통(축 두레 rotation.x = θ) ─────────────
  const barrelG = named(new THREE.Group(), 'barrel');
  barrelG.position.set(0, 0.83, 0);
  setMM(barrelG, { kind: 'wheel', axis: 'x' });
  barrelG.add(mesh(cylGeo('x', 0.05, -0.22, 0.22, 0, 0), matBody));
  barrelG.add(mesh(boxGeo(-0.22, 0.22, 0.038, 0.042, -0.004, 0.004), glow(0xe0392e, 0.9)));
  g.add(barrelG);

  // ───────────── 문 살 8 + 아래 레일 ─────────────
  const slats: THREE.Mesh[] = [];
  for (let i = 0; i < K.SLAT_N; i++) {
    const s = named(mesh(boxGeo(-0.21, 0.21, -0.0275, 0.0275, -0.012, 0.012), matPanel), `slat${i}`);
    s.position.y = K.slatY(i, 0);
    g.add(s);
    slats.push(s);
  }
  const rail = named(mesh(boxGeo(-0.21, 0.21, -0.015, 0.015, -0.014, 0.014), matJamb), 'rail');
  g.add(rail);

  // ───────────── 지시선 끝 표식 ─────────────
  const tDoor = addTip('t_door', slats[3]!, 0.18, 0, 0.013);
  const tBarrel = addTip('t_barrel', fixedG, 0.1, 0.87, 0.052);
  const tSpring = addTip('t_spring', springEnd, 0, 0, 0.006);
  const tMotor = addTip('t_motor', motor, 0.29, 0.83, 0.006);
  const tFrame = addTip('t_frame', header, -0.18, 0.72, 0.061);
  const tRail = addTip('t_rail', rail, 0.15, 0, 0.015);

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
    { st: 0, text: '감아 올리는 문', target: tDoor, k: 0.5, x: -0.34, y: 0.5, z: 0.3 },
    { st: 0, text: '용수철 통', target: tBarrel, k: 0.5, x: 0.34, y: 0.86, z: 0.3 },
    { st: 0, text: '문틀', target: tFrame, k: 0.5, x: -0.3, y: 0.86, z: 0.3 },
    { st: 1, text: '용수철 통', target: tBarrel, k: 0.5, x: 0.34, y: 0.86, z: 0.3 },
    { st: 1, text: '용수철 끝', target: tSpring, k: 0.5, x: 0.44, y: 0.78, z: 0.3 },
    { st: 1, text: '모터', target: tMotor, k: 0.5, x: 0.44, y: 0.92, z: 0.3 },
    { st: 2, text: '문 살', target: tDoor, k: 0.5, x: -0.36, y: 0.42, z: 0.3 },
    { st: 2, text: '아래 레일', target: tRail, k: 0.5, x: 0.36, y: 0.34, z: 0.3 },
    { st: 2, text: '문틀', target: tFrame, k: 0.5, x: -0.3, y: 0.86, z: 0.3 },
  ];
  const noLeader = named(new THREE.Group(), 'noLeader191');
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
  let auto = true;    // 처음 = 자동 시연(열림↔닫힘), resetControls로 돌아옴
  let liftV = 50;     // 슬라이더 값(0 닫힘 ~ 100 열림)
  let sCur = 0;       // 열림 정도(0~1)

  const apply = (): void => {
    sCur = auto ? K.sOf(K.thOf(tm)) : K.sOfControl(liftV);
    const th = sCur * K.SPEED;
    barrelG.rotation.x = th * DEG;
    for (let i = 0; i < K.SLAT_N; i++) {
      const y = K.slatY(i, sCur);
      slats[i]!.position.y = y;
      const zp = -0.02 - i * 0.02;
      const f = Math.min(1, Math.max(0, (y - 0.6) / 0.08));
      slats[i]!.position.z = 0.012 + (zp - 0.012) * f;
    }
    rail.visible = sCur < 0.999;
    rail.position.y = K.bottomY(sCur) - 0.025;
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const phase = auto
      ? K.phaseOf(tm)
      : sCur > 0.98
        ? '열림'
        : sCur < 0.02
          ? '닫힘'
          : '고정';
    const out: MovementNote[] = [];
    out.push({ label: '문', value: phase });
    out.push({ label: '열림 정도', value: `${Math.round(sCur * 100)}%` });
    out.push({ label: '통 각', value: `${Math.round(sCur * K.SPEED)}°` });
    out.push({ label: '단계', value: phase });
    const principle = [
      '통이 돌면 문이 감겨 올라가요.',
      '통 속 용수철이 문 무게를 덜어 줘요.',
      '살이 이어진 문이 하나로 감겨 올라가요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '살이 위로 이동하며 상인방 뒤로 들어가는 것으로 그렸어요(실제는 통에 감겨요).' });
    out.push({ label: '메모', value: '통 속 용수철은 통 끝의 나선 표시로만 보여요.' });
    out.push({ label: '메모', value: '모터를 상자 하나로 줄였어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '통이 돌면 문이 감겨 올라가요.', view: { pos: [0, 0.62, 1.7], target: [0, 0.55, 0] } },
      { id: 'drum', label: '통과 용수철', hint: '통 속 용수철이 문 무게를 덜어 줘요.', view: { pos: [0.1, 0.95, 0.75], target: [0.05, 0.83, 0] } },
      { id: 'slats', label: '문 살', hint: '살이 이어진 문이 하나로 감겨 올라가요.', view: { pos: [0, 0.5, 0.95], target: [0, 0.45, 0] } }
    ],
    setStage,
    controls: [{ id: 'lift', label: '문', min: 0, max: 100, step: 25, value: 50, unit: '%' }],
    presets: [
      { label: '닫힘', values: { lift: 0 } },
      { label: '열림', values: { lift: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'lift') return;
      auto = false;
      liftV = K.clamp(v, 0, 100);
      apply();
    },
    resetControls(): void {
      auto = true;
      liftV = 50;
      apply();
    },
    isManual: () => !auto,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0, 0.62, 1.7], target: [0, 0.55, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
