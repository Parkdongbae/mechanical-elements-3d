// 184 뱀 로봇 — 위에서 내려다보는 자리(x 오른쪽 = 앞). 설계표 184.md · 식 k184.ts. 소리 없음.
// 마디 여덟이 45°씩 늦게 굽혀(위상 −45°·i) 파도 꼭짓점이 머리→꼬리로 달려간다.
// 마디는 노트판 위를 좌우로 미끄러지고(제자리 시연), 이음쇠가 이웃 마디를 잇는다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { boxGeo, cylGeo, named, rboxGeo } from '../kit/k001b';
import { mesh } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k184';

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

export default function buildD184(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matBody = paint(0x3c4650, { roughness: 0.45, metalness: 0.1 });

  // ───────────── 고정 부품(노트판 · 방향 화살표) ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.45, 0.45, 0.18, 0.25, -0.32, 0.32), matBase), 'base');
  fixedG.add(base);
  const mkArrow = (name: string, x: number, dir: number, mat: THREE.Material): THREE.Group => {
    const a = named(new THREE.Group(), name);
    a.add(mesh(boxGeo(-0.05, 0.05, -0.008, 0.008, -0.008, 0.008), mat));
    const tip = mesh(new THREE.ConeGeometry(0.018, 0.05, 12), mat);
    tip.rotation.z = dir * -Math.PI / 2;
    tip.position.x = dir * 0.075;
    a.add(tip);
    a.position.set(x, 0.3, 0);
    fixedG.add(a);
    return a;
  };
  const arrowF = mkArrow('arrowF', 0.42, 1, glow(0xffd24a, 0.9));   // 앞으로(+x)
  const arrowW = mkArrow('arrowW', -0.42, -1, matSteel);            // 물결(−x)
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 마디 여덟(쉼 z 0, 매 프레임 z = A·sin) ─────────────
  const segs: THREE.Mesh[] = [];
  const segTips: THREE.Mesh[] = [];
  for (let i = 0; i < K.N; i++) {
    const isHead = i === 0;
    const m = named(mesh(rboxGeo(-0.035, 0.035, -0.06, 0.06, -0.045, 0.045, 0.012), isHead ? matSteel : matBody), `seg${i}`);
    m.position.set(K.segX(i), 0.31, 0);
    if (isHead) {
      const eyeL = named(mesh(boxGeo(0.03, 0.042, 0.016, 0.028, -0.028, -0.016), matDark0()), `eyeL`);
      const eyeR = named(mesh(boxGeo(0.03, 0.042, 0.016, 0.028, 0.016, 0.028), matDark0()), `eyeR`);
      m.add(eyeL, eyeR);
    }
    g.add(m);
    segs.push(m);
    if (i === 4) segTips[0] = addTip('t_seg', m, 0, 0.062, 0.046);
    else if (i === 3) segTips[1] = addTip('t_seg3', m, 0, 0.062, 0.046);
  }
  function matDark0(): THREE.Material {
    return paint(0x2f2f38, { roughness: 0.6, metalness: 0.05 });
  }

  // ───────────── 이음쇠 일곱(이웃 마디 사이, 매 프레임 두 점) ─────────────
  const links: THREE.Mesh[] = [];
  for (let i = 0; i < K.N - 1; i++) {
    const l = named(mesh(boxGeo(-0.5, 0.5, -0.01, 0.01, -0.01, 0.01), matSteel), `link${i}`);
    g.add(l);
    links.push(l);
  }

  // ───────────── 파도 꼭짓점 표식(꼭짓점 마디 위) ─────────────
  const crest = named(mesh(cylGeo('y', 0.012, 0.37, 0.4), glow(0xffd24a, 0.9)), 'crestDot');
  g.add(crest);

  // ───────────── 지시선 끝 표식 ─────────────
  const tHead = addTip('t_head', segs[0]!, -0.02, 0.062, -0.046);
  const tLink = addTip('t_link', links[3]!, 0, 0, 0.011);
  const tCrest = addTip('t_crest', crest, 0, 0.385, 0);
  const tArrowW = addTip('t_arrowW', arrowW, 0, 0.01, 0);
  const tArrowF = addTip('t_arrowF', arrowF, 0, 0.01, 0);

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
    { st: 0, text: '뱀 로봇', target: tHead, k: 0.5, x: -0.42, y: 0.62, z: 0.3 },
    { st: 0, text: '물결', target: tArrowW, k: 0.5, x: 0.45, y: 0.4, z: 0.3 },
    { st: 0, text: '마디', target: segTips[0]!, k: 0.5, x: 0.05, y: 0.62, z: 0.3 },
    { st: 1, text: '마디', target: segTips[1]!, k: 0.5, x: 0.1, y: 0.6, z: 0.3 },
    { st: 1, text: '이음쇠', target: tLink, k: 0.5, x: -0.15, y: 0.48, z: 0.3 },
    { st: 2, text: '물결 자리', target: tCrest, k: 0.5, x: -0.2, y: 0.55, z: 0.3 },
    { st: 2, text: '앞으로', target: tArrowF, k: 0.5, x: 0.45, y: 0.32, z: 0.3 },
  ];
  const noLeader = named(new THREE.Group(), 'noLeader184');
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
  let waveV = 50;

  const apply = (): void => {
    const u = K.uOf(tm);
    const p = K.state184(u, (K.A_MAX * waveV) / 100);
    for (let i = 0; i < K.N; i++) segs[i]!.position.z = p.zs[i]!;
    for (let i = 0; i < K.N - 1; i++) {
      const ax = K.segX(i), az = p.zs[i]!;
      const bx = K.segX(i + 1), bz = p.zs[i + 1]!;
      links[i]!.position.set((ax + bx) / 2, 0.31, (az + bz) / 2);
      links[i]!.rotation.y = -Math.atan2(bz - az, bx - ax);
      links[i]!.scale.x = Math.max(0.06, Math.hypot(bx - ax, bz - az));
    }
    crest.position.set(p.crestX, 0, p.crestZ);
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const u = K.uOf(tm);
    const amp = (K.A_MAX * waveV) / 100;
    const p = K.state184(u, amp);
    const out: MovementNote[] = [];
    out.push({ label: '물결', value: `${amp.toFixed(3)}칸` });
    out.push({ label: '마디 지연', value: `${K.DELAY}°` });
    out.push({ label: '꼭짓점', value: `마디 ${(p.crestI + 1).toFixed(1)}` });
    out.push({ label: '방향', value: '앞으로' });
    const principle = [
      '마디가 차례로 굽혀 파도가 꼬리로 가요.',
      '다음 마디는 조금 늦게 굽혀요.',
      '파도가 뒤로 가면 몸은 앞으로 가요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '제자리에서 물결만 보여요(실제는 물결을 뒤로 보내 앞으로 기어가요).' });
    out.push({ label: '메모', value: '마디를 상자 여덟으로 줄여 그렸어요.' });
    out.push({ label: '메모', value: '바퀴를 생략했어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '마디가 차례로 굽혀 파도가 꼬리로 가요.', view: { pos: [0, 1.5, 1.1], target: [0, 0.3, 0] } },
      { id: 'seg', label: '마디', hint: '다음 마디는 조금 늦게 굽혀요.', view: { pos: [0.15, 0.9, 0.6], target: [0.05, 0.3, 0] } },
      { id: 'wave', label: '물결', hint: '파도가 뒤로 가면 몸은 앞으로 가요.', view: { pos: [0, 1.2, 0.7], target: [0, 0.3, 0] } }
    ],
    setStage,
    controls: [{ id: 'wave', label: '물결', min: 0, max: 100, step: 10, value: 50, unit: '%' }],
    presets: [
      { label: '잔잔', values: { wave: 0 } },
      { label: '보통', values: { wave: 50 } },
      { label: '큰 물결', values: { wave: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'wave') return;
      waveV = K.clamp(v, 0, 100);
      apply();
    },
    resetControls(): void {
      waveV = 50;
      apply();
    },
    isManual: () => false,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0, 1.5, 1.1], target: [0, 0.3, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
