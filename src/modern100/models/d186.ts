// 186 유압 잭 — 옆모습(x 오른쪽 = 큰 실린더). 설계표 186.md · 식 k186.ts. 소리 없음.
// 레버로 작은 피스톤을 8번 누르면(출구 검출 밸브) 큰 피스톤이 0.111칸 오르고,
// 릴리스 손잡이가 돌면 기름이 돌아가 큰 피스톤이 내려온다. 레버 끝은 피스톤 봉 위에 항상 접촉.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { paint } from '../../models/materials';
import { DEG, boxGeo, cylGeo, named } from '../kit/k001b';
import { mesh } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k186';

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

export default function buildD186(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matDark = paint(0x3c4650, { roughness: 0.45, metalness: 0.15 });
  const matOil = paint(0x2f6fd8, { roughness: 0.35, metalness: 0 });

  // ───────────── 고정 부품(노트판 · 기름 통 · 실린더 · 파이프) ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.45, 0.35, 0.18, 0.25, -0.18, 0.18), matBase), 'base');
  const tank = named(mesh(boxGeo(-0.42, -0.2, 0.25, 0.4, -0.07, 0.07), matDark), 'tank');
  const leverPost = named(mesh(boxGeo(-0.4, -0.36, 0.4, 0.48, -0.02, 0.02), matSteel), 'leverPost');
  const pumpCyl = named(mesh(cylGeo('y', 0.02, 0.3, 0.4, -0.21, 0), matSteel), 'pumpCyl');
  const bigCyl = named(mesh(cylGeo('y', 0.06, 0.28, 0.5, 0.18, 0), matSteel), 'bigCyl');
  // 파이프: 작은 실린더 밑 → 큰 실린더 밑(수평)+올림
  const pipeH = named(mesh(boxGeo(-0.21, 0.18, 0.27, 0.29, -0.012, 0.012), matSteel), 'pipeH');
  const pipeVBig = named(mesh(boxGeo(0.16, 0.2, 0.25, 0.29, -0.012, 0.012), matSteel), 'pipeVBig');
  fixedG.add(base, tank, leverPost, pumpCyl, bigCyl, pipeH, pipeVBig);
  const oil = named(mesh(cylGeo('y', 0.052, 0.28, 0.3, 0.18, 0), matOil), 'oil');
  fixedG.add(oil);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 레버(받침 두레 rotation.z = α) ─────────────
  const leverG = named(new THREE.Group(), 'lever');
  leverG.position.set(-0.36, 0.46, 0);
  setMM(leverG, { kind: 'lever' });
  const leverBar = named(mesh(boxGeo(-0.015, 0.135, -0.012, 0.012, -0.012, 0.012), matSteel), 'leverBar');
  leverG.add(leverBar);
  g.add(leverG);

  // ───────────── 작은 피스톤 봉(레버 끝 아래, 매 프레임 y) ─────────────
  const pumpRod = named(mesh(cylGeo('y', 0.008, -0.05, 0, -0.21, 0), matDark), 'pumpRod');
  g.add(pumpRod);

  // ───────────── 큰 피스톤(판 + 봉 + 윗판, 매 프레임 y) ─────────────
  const bigPiston = named(new THREE.Group(), 'bigPiston');
  bigPiston.add(mesh(cylGeo('y', 0.055, 0.29, 0.32, 0.18, 0), matDark));
  bigPiston.add(mesh(cylGeo('y', 0.025, 0.32, 0.39, 0.18, 0), matSteel));
  bigPiston.add(mesh(cylGeo('y', 0.06, 0.39, 0.41, 0.18, 0), matDark));
  g.add(bigPiston);

  // ───────────── 검출 밸브 알 2 + 릴리스 손잡이 ─────────────
  const mkValve = (name: string, x: number): { ball: THREE.Mesh; cage: THREE.Group } => {
    const cage = named(new THREE.Group(), name);
    cage.add(mesh(boxGeo(x - 0.014, x + 0.014, 0.28, 0.29, -0.012, 0.012), matSteel));
    cage.add(mesh(boxGeo(x - 0.004, x + 0.004, 0.29, 0.33, -0.012, 0.012), matSteel));
    const ball = named(mesh(cylGeo('y', 0.016, -0.016, 0.016), matDark), name + 'Ball');
    ball.position.set(x, 0.3, 0);
    cage.add(ball);
    fixedG.add(cage);
    return { ball, cage };
  };
  const vIn = mkValve('valveIn', -0.18);
  const vOut = mkValve('valveOut', 0.02);
  const releaseKnob = named(mesh(cylGeo('y', 0.014, 0.25, 0.29, 0.16, 0.03), matDark), 'releaseKnob');
  fixedG.add(releaseKnob);

  // ───────────── 지시선 끝 표식 ─────────────
  const tLever = addTip('t_lever', leverBar, 0.12, 0.012, 0.012);
  const tPump = addTip('t_pump', pumpRod, -0.21, 0, 0.009);
  const tValve = addTip('t_valve', vOut.ball, 0, 0.016, 0.016);
  const tBig = addTip('t_big', bigPiston, 0.18, 0.41, 0.061);
  const tRel = addTip('t_rel', releaseKnob, 0.16, 0.27, 0.045);
  const tTank = addTip('t_tank', tank, -0.41, 0.26, 0.071);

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
    { st: 0, text: '레버', target: tLever, k: 0.5, x: -0.45, y: 0.6, z: 0.3 },
    { st: 0, text: '큰 피스톤', target: tBig, k: 0.5, x: 0.35, y: 0.6, z: 0.3 },
    { st: 0, text: '기름 통', target: tTank, k: 0.5, x: -0.42, y: 0.28, z: 0.3 },
    { st: 1, text: '레버', target: tLever, k: 0.5, x: -0.45, y: 0.62, z: 0.3 },
    { st: 1, text: '작은 피스톤', target: tPump, k: 0.5, x: -0.42, y: 0.36, z: 0.3 },
    { st: 1, text: '검출 밸브', target: tValve, k: 0.5, x: -0.12, y: 0.3, z: 0.3 },
    { st: 2, text: '큰 피스톤', target: tBig, k: 0.5, x: 0.38, y: 0.62, z: 0.3 },
    { st: 2, text: '릴리스', target: tRel, k: 0.5, x: 0.4, y: 0.32, z: 0.3 },
    { st: 2, text: '기름 통', target: tTank, k: 0.5, x: -0.42, y: 0.28, z: 0.3 },
  ];
  const noLeader = named(new THREE.Group(), 'noLeader186');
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

  const apply = (): void => {
    const p = K.state186(tm);
    leverG.rotation.z = p.thDeg * DEG;
    pumpRod.position.y = p.rodTop - 0.05; // 봉: 아래끝 rodTop−0.1 → 윗면 rodTop
    bigPiston.position.y = p.h;
    vOut.ball.position.y = p.phase === 'pump' && p.press > 0.5 ? 0.312 : 0.3;
    vIn.ball.position.y = p.phase === 'pump' && p.press < 0.5 ? 0.312 : 0.3;
    releaseKnob.rotation.y = p.phase === 'release' ? Math.PI / 2 : 0;
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const p = K.state186(tm);
    const out: MovementNote[] = [];
    out.push({ label: '빅 피스톤', value: `${p.h.toFixed(3)}칸` });
    out.push({ label: '레버', value: p.phase === 'pump' ? '누름' : '올림' });
    out.push({ label: '밸브', value: p.phase === 'pump' ? '출구' : '입구' });
    out.push({ label: '단계', value: p.phase === 'pump' ? '올림' : '내림' });
    const principle = [
      '레버를 누를 때마다 큰 피스톤이 조금씩 올라가요.',
      '작은 피스톤이 기름을 밀어 보내요.',
      '릴리스 밸브를 열면 내려와요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '큰 피스톤의 올라감을 실제보다 크게 그렸어요.' });
    out.push({ label: '메모', value: '검출 밸브를 공 하나로 줄여 그렸어요.' });
    out.push({ label: '메모', value: '릴리스 밸브 손잡이 회전을 간단히 그렸어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '레버를 누를 때마다 큰 피스톤이 조금씩 올라가요.', view: { pos: [0, 0.55, 1.4], target: [-0.1, 0.42, 0] } },
      { id: 'pump', label: '펌프', hint: '작은 피스톤이 기름을 밀어 보내요.', view: { pos: [-0.42, 0.6, 0.6], target: [-0.28, 0.4, 0] } },
      { id: 'jack', label: '유압', hint: '릴리스 밸브를 열면 내려와요.', view: { pos: [0.4, 0.6, 0.6], target: [0.18, 0.42, 0] } }
    ],
    setStage,
    controls: [],
    presets: [],
    isManual: () => false,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0, 0.55, 1.4], target: [-0.1, 0.42, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
