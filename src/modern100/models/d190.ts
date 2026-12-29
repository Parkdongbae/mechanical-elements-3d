// 190 승강기의 두 짝 문 — 정면(x 오른쪽, y 높이, z 카메라 쪽). 설계표 190.md · 식 k190.ts. 소리 없음.
// 벨트 고리의 위 줄에 왼문, 아래 줄에 오른문이 물려 있어, 풀리가 돌면 위·아래 줄이 반대로 흘러
// 두 문이 동시에 반대 방향으로 미끄러진다. 문은 벽 앞면(z 0.015)을 미끄러진다(실제는 문주머니).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { DEG, boxGeo, cylGeo, named } from '../kit/k001b';
import { extrude, mesh, stadiumShape } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k190';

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

export default function buildD190(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matWall = paint(0x8a95a0, { roughness: 0.5, metalness: 0.1 });
  const matJamb = paint(0x6a7885, { roughness: 0.45, metalness: 0.2 });
  const matPanel = paint(0xcfd8de, { roughness: 0.3, metalness: 0.35 });
  const matDrum = paint(0x3c4650, { roughness: 0.45, metalness: 0.15 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });

  // ───────────── 고정 부품(층 바닥 · 벽 · 상인방 · 문틀 · 벨트 · 모터) ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.42, 0.42, 0.18, 0.24, -0.18, 0.18), matBase), 'base');
  const wallL = named(mesh(boxGeo(-0.38, -0.15, 0.24, 0.78, -0.01, 0.01), matWall), 'wallL');
  const wallR = named(mesh(boxGeo(0.15, 0.38, 0.24, 0.78, -0.01, 0.01), matWall), 'wallR');
  const header = named(mesh(boxGeo(-0.38, 0.38, 0.7, 0.78, -0.01, 0.01), matWall), 'header');
  const jambL = named(mesh(boxGeo(-0.17, -0.145, 0.24, 0.7, -0.02, 0.02), matJamb), 'jambL');
  const jambR = named(mesh(boxGeo(0.145, 0.17, 0.24, 0.7, -0.02, 0.02), matJamb), 'jambR');
  const belt = named(mesh(extrude(stadiumShape(-0.26, 0.85, 0.26, 0.85, 0.028), 0.01), matDrum), 'belt');
  const motor = named(mesh(boxGeo(-0.34, -0.24, 0.84, 0.92, -0.06, -0.01), matDrum), 'motor');
  fixedG.add(base, wallL, wallR, header, jambL, jambR, belt, motor);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 풀리 2(축 두레 rotation.z = +θ) ─────────────
  const mkPulley = (name: string, px: number): THREE.Group => {
    const pg = named(new THREE.Group(), name);
    pg.position.set(px, 0.85, 0);
    setMM(pg, { kind: 'wheel', axis: 'z' });
    pg.add(mesh(cylGeo('z', 0.028, -0.008, 0.008, 0, 0), matSteel));
    pg.add(mesh(boxGeo(0.014, 0.026, -0.004, 0.004, 0.009, 0.011), glow(0xe0392e, 0.9)));
    g.add(pg);
    return pg;
  };
  const pulleyL = mkPulley('pulleyL', -0.26);
  const pulleyR = mkPulley('pulleyR', 0.26);

  // ───────────── 두 짝 문(벽 앞면을 미끄러짐) + 걸림쇠 ─────────────
  const panelL = named(mesh(boxGeo(-0.075, 0.075, 0.24, 0.7, 0.015, 0.035), matPanel), 'panelL');
  panelL.add(mesh(boxGeo(0.069, 0.075, 0.24, 0.7, 0.016, 0.036), matJamb));
  const panelR = named(mesh(boxGeo(-0.075, 0.075, 0.24, 0.7, 0.015, 0.035), matPanel), 'panelR');
  panelR.add(mesh(boxGeo(-0.075, -0.069, 0.24, 0.7, 0.016, 0.036), matJamb));
  g.add(panelL, panelR);
  const hangerL = named(new THREE.Group(), 'hangerL');
  hangerL.add(mesh(boxGeo(-0.02, 0.02, 0.868, 0.888, -0.008, 0.008), matJamb));
  hangerL.add(mesh(boxGeo(-0.008, 0.008, 0.7, 0.868, 0.017, 0.033), matJamb));
  g.add(hangerL);
  const hangerR = named(new THREE.Group(), 'hangerR');
  hangerR.add(mesh(boxGeo(-0.02, 0.02, 0.812, 0.832, -0.008, 0.008), matJamb));
  hangerR.add(mesh(boxGeo(-0.008, 0.008, 0.7, 0.812, 0.017, 0.033), matJamb));
  g.add(hangerR);

  // ───────────── 지시선 끝 표식 ─────────────
  const tPanelR = addTip('t_panelR', panelR, 0.075, 0.46, 0.036);
  const tPanelL = addTip('t_panelL', panelL, -0.075, 0.46, 0.036);
  const tBelt = addTip('t_belt', belt, 0, 0.878, 0.006);
  const tMotor = addTip('t_motor', motor, -0.29, 0.88, -0.011);
  const tPulley = addTip('t_pulley', fixedG, 0.26, 0.878, 0.012);
  const tJamb = addTip('t_jamb', jambR, 0.157, 0.47, 0.021);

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
    { st: 0, text: '엘리베이터 문', target: tPanelR, k: 0.5, x: 0.3, y: 0.5, z: 0.3 },
    { st: 0, text: '벨트', target: tBelt, k: 0.5, x: -0.3, y: 0.92, z: 0.3 },
    { st: 0, text: '모터', target: tMotor, k: 0.5, x: -0.3, y: 0.8, z: 0.3 },
    { st: 1, text: '풀리', target: tPulley, k: 0.5, x: 0.3, y: 0.92, z: 0.3 },
    { st: 1, text: '벨트', target: tBelt, k: 0.5, x: -0.3, y: 0.92, z: 0.3 },
    { st: 1, text: '모터', target: tMotor, k: 0.5, x: -0.3, y: 0.8, z: 0.3 },
    { st: 2, text: '왼쪽 문', target: tPanelL, k: 0.5, x: -0.36, y: 0.45, z: 0.3 },
    { st: 2, text: '오른쪽 문', target: tPanelR, k: 0.5, x: 0.36, y: 0.45, z: 0.3 },
    { st: 2, text: '문틀', target: tJamb, k: 0.5, x: 0.36, y: 0.3, z: 0.3 },
  ];
  const noLeader = named(new THREE.Group(), 'noLeader190');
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
  let doorV = 50;     // 슬라이더 값(0 닫힘 ~ 100 열림)
  let sCur = 0;       // 열림 정도(0~1)

  const apply = (): void => {
    sCur = auto ? K.sOf(K.thOf(tm)) : K.sOfControl(doorV);
    const th = sCur * 180;
    pulleyL.rotation.z = th * DEG;
    pulleyR.rotation.z = th * DEG;
    panelL.position.x = K.panelLX(sCur);
    panelR.position.x = K.panelRX(sCur);
    hangerL.position.x = K.panelLX(sCur);
    hangerR.position.x = K.panelRX(sCur);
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
    out.push({ label: '벨트 각', value: `${Math.round(sCur * 180)}°` });
    out.push({ label: '단계', value: phase });
    const principle = [
      '벨트가 돌면 두 짝 문이 동시에 열려요.',
      '위 줄과 아래 줄이 서로 반대로 흘러요.',
      '왼문은 왼쪽으로, 오른문은 오른쪽으로 미끄러져요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '문이 벽 앞면을 미끄러지듯 열려요(실제는 문주머니로 들어가요).' });
    out.push({ label: '메모', value: '벨트 반 바퀴로 문을 다 열어요.' });
    out.push({ label: '메모', value: '모터를 상자 하나로 줄였어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '벨트가 돌면 두 짝 문이 동시에 열려요.', view: { pos: [0, 0.6, 1.9], target: [0, 0.5, 0] } },
      { id: 'belt', label: '벨트와 풀리', hint: '위 줄과 아래 줄이 서로 반대로 흘러요.', view: { pos: [0, 0.92, 0.75], target: [0, 0.85, 0] } },
      { id: 'open', label: '열리고 닫힘', hint: '왼문은 왼쪽으로, 오른문은 오른쪽으로 미끄러져요.', view: { pos: [0, 0.5, 0.95], target: [0, 0.46, 0] } }
    ],
    setStage,
    controls: [{ id: 'door', label: '문', min: 0, max: 100, step: 25, value: 50, unit: '%' }],
    presets: [
      { label: '닫기', values: { door: 0 } },
      { label: '열기', values: { door: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'door') return;
      auto = false;
      doorV = K.clamp(v, 0, 100);
      apply();
    },
    resetControls(): void {
      auto = true;
      doorV = 50;
      apply();
    },
    isManual: () => !auto,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0, 0.6, 1.9], target: [0, 0.5, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
