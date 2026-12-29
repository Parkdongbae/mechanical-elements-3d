// 166 마이크 — 옆모습. 소리(파란 세로 막)가 왼쪽에서 와 진동판을 x로 흔들면 뒤에 붙은 코일이
// N(위)·S(아래) 극 사이에서 같이 움직이고 전기 신호(주황 점)가 증폭기로 나간다. 몸통 앞을 잘라 내 속을 보인다.
// 설계표 166.md · 식 k166.ts. 소리 없음(받는 소리는 화면의 파란 막).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { mesh } from '../../models/parts/geom';
import { boxGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k166';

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

export default function buildD166(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matBody = paint(0x3c4650, { roughness: 0.5, metalness: 0.15 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matPlate = paint(0x2c343c, { roughness: 0.45, metalness: 0.2 });
  const matCopper = paint(0xb0622e, { roughness: 0.5, metalness: 0.15 });
  const matRed = paint(0xd8362f, { roughness: 0.5, metalness: 0.1 });
  const matBlue = paint(0x2f7fd8, { roughness: 0.5, metalness: 0.1 });
  const matYoke = paint(0x6a7076, { roughness: 0.5, metalness: 0.2 });
  const matWire = paint(0x2c343c, { roughness: 0.5, metalness: 0.1 });

  // ───────────── 고정 부품 ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.4, 0.4, 0.21, 0.3, -0.02, 0.14), matBase), 'base');
  const bodyTop = named(mesh(boxGeo(0.02, 0.2, 0.474, 0.514, 0.02, 0.14), matBody), 'bodyTop');
  const bodyBottom = named(mesh(boxGeo(0.02, 0.2, 0.3, 0.34, 0.02, 0.14), matBody), 'bodyBottom');
  const bodyBack = named(mesh(boxGeo(0.16, 0.2, 0.3, 0.514, 0.02, 0.14), matBody), 'bodyBack');
  const railTop = named(mesh(boxGeo(-0.14, 0.17, 0.458, 0.474, 0.04, 0.12), matSteel), 'railTop');
  const railBottom = named(mesh(boxGeo(-0.14, 0.17, 0.322, 0.342, 0.04, 0.12), matSteel), 'railBottom');
  const magnetN = named(mesh(boxGeo(-0.092, -0.048, 0.42, 0.452, 0.05, 0.11), matRed), 'magnetN');
  const magnetS = named(mesh(boxGeo(-0.092, -0.048, 0.348, 0.38, 0.05, 0.11), matBlue), 'magnetS');
  const yokeUp = named(mesh(boxGeo(-0.05, 0.17, 0.42, 0.452, 0.05, 0.11), matYoke), 'yokeUp');
  const yokeLo = named(mesh(boxGeo(-0.05, 0.17, 0.348, 0.38, 0.05, 0.11), matYoke), 'yokeLo');
  const wireCoil = named(mesh(boxGeo(-0.099, 0.17, 0.394, 0.406, 0.074, 0.086), matWire), 'wireCoil');
  const wireOut = named(mesh(boxGeo(0.2, 0.3, 0.394, 0.406, 0.074, 0.086), matWire), 'wireOut');
  const amp = named(mesh(boxGeo(0.3, 0.4, 0.3, 0.44, 0.08, 0.12), matBody), 'amp');
  fixedG.add(
    base, bodyTop, bodyBottom, bodyBack, railTop, railBottom, magnetN, magnetS, yokeUp, yokeLo,
    wireCoil, wireOut, amp
  );
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 진동판 + 코일(한 몸, 레일 사이를 x로 떨림) ─────────────
  const diaG = named(new THREE.Group(), 'diaG');
  const diaphragm = named(mesh(boxGeo(-0.117, -0.105, 0.34, 0.46, 0.045, 0.115), matPlate), 'diaphragm');
  const coil = named(mesh(boxGeo(-0.107, -0.07, 0.385, 0.415, 0.06, 0.1), matCopper), 'coil');
  diaG.add(diaphragm, coil);
  setMM(diaG, { kind: 'lever' });
  g.add(diaG);

  // ───────────── 소리 막 셋(왼쪽 끝에서 생겨 진동판 앞까지 오른쪽으로 흐른다) ─────────────
  const bars: THREE.Mesh[] = [];
  const waveG = named(new THREE.Group(), 'waveG');
  for (let i = 0; i < 3; i++) {
    const h = K.BAR_H[i]!;
    const bar = named(mesh(boxGeo(-0.005, 0.005, -h / 2, h / 2, 0.065, 0.075), glow(0x4a8fd8, 1)), `soundBar${i}`);
    bar.visible = false;
    bars.push(bar);
    waveG.add(bar);
  }
  setMM(waveG, { kind: 'arrow' });
  g.add(waveG);

  // ───────────── 신호 점 넷(코일 → 몸통 속 전선 → 출력 전선 → 증폭기) ─────────────
  const dotG = named(new THREE.Group(), 'dotG');
  const dots: THREE.Mesh[] = [];
  for (let i = 0; i < K.DOT_N; i++) {
    const d = named(mesh(new THREE.SphereGeometry(0.008, 10, 8), glow(0xe08a2f, 1)), `dot${i}`);
    d.visible = false;
    dots.push(d);
    dotG.add(d);
  }
  setMM(dotG, { kind: 'arrow' });
  g.add(dotG);

  // ───────────── 지시선 끝 표식 ─────────────
  const tWave = addTip('t_wave', bars[1]!, 0, K.BAR_H[1]! / 2, 0);
  const tDiaphragm = addTip('t_diaphragm', diaphragm, -0.111, 0.45, 0.116);
  const tCoil = addTip('t_coil', coil, -0.085, 0.405, 0.101);
  const tN = addTip('t_n', magnetN, -0.07, 0.436, 0.111);
  const tS = addTip('t_s', magnetS, -0.07, 0.364, 0.111);
  const tWire = addTip('t_wire', wireOut, 0.25, 0.4, 0.087);
  const tAmp = addTip('t_amp', amp, 0.35, 0.435, 0.121);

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
    { st: 0, text: '소리', target: tWave, k: 0.5, x: -0.35, y: 0.52, z: 0.3 },
    { st: 0, text: '진동판', target: tDiaphragm, k: 0.5, x: -0.12, y: 0.56, z: 0.3 },
    { st: 0, text: '증폭기', target: tAmp, k: 0.5, x: 0.36, y: 0.52, z: 0.3 },
    { st: 1, text: '코일', target: tCoil, k: 0.3, x: 0.035, y: 0.33, z: 0.3 },
    { st: 1, text: 'N 극', target: tN, k: 0.3, x: -0.12, y: 0.5, z: 0.3 },
    { st: 1, text: 'S 극', target: tS, k: 0.3, x: -0.12, y: 0.29, z: 0.3 },
    { st: 2, text: '출력 전선', target: tWire, k: 0.3, x: 0.225, y: 0.34, z: 0.3 },
    { st: 2, text: '증폭기', target: tAmp, k: 0.3, x: 0.375, y: 0.468, z: 0.3 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader166');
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
  let sndV = 50;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  interface Blend {
    e: number;
    t0: number;
  }
  let blend: Blend | null = null;
  let curE = 0;

  const apply = (): void => {
    let e: number;
    if (manual) {
      e = sndV / 100;
    } else if (blend === null) {
      e = K.env(tm);
    } else {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) {
        blend = null;
        e = K.env(tm);
      } else {
        e = K.env(tm) + (blend.e - K.env(tm)) * (1 - k);
      }
    }
    curE = e;

    diaG.position.x = K.vibX(e, tm);
    const st = K.state166(tm, e);
    const on = st.on;
    for (let i = 0; i < bars.length; i++) {
      const bar = bars[i]!;
      bar.visible = on;
      if (on) bar.position.set(st.barX[i]!, K.BAR_Y, 0);
    }
    for (let i = 0; i < dots.length; i++) {
      const d = dots[i]!;
      d.visible = on;
      if (on) d.position.set(st.dotX[i]!, K.DOT_Y, K.DOT_Z);
    }

    for (let i = 0; i < TAGS.length; i++) {
      wraps[i]!.visible = TAGS[i]!.st === stage && (TAGS[i]!.text !== '소리' || on);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const e = curE;
    const c = K.mod(tm, K.T);
    const out: MovementNote[] = [];
    out.push({ label: '소리 세기', value: `${(e * 100).toFixed(0)}%` });
    out.push({ label: '떨림', value: `${(K.AMP * e * Math.sin(2 * Math.PI * K.FREQ * tm)).toFixed(3)}칸` });
    out.push({ label: '신호', value: K.signalOn(e) ? '나감' : '없음' });
    const phase = manual
      ? '소리 조절 중'
      : c < 1.2
        ? '커지는 중'
        : c < 2
          ? '큰 소리'
          : c < 3.2
            ? '작아지는 중'
            : '쉼';
    out.push({ label: '단계', value: phase });
    const principle = [
      '소리가 진동판을 흔들어요.',
      '진동판에 붙은 코일이 자석 사이에서 움직여요.',
      '움직인 코일에 전기 신호가 생겨 증폭기로 나가요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '파란 세로 막은 소리(공기 압력)이에요.' });
    out.push({ label: '메모', value: '몸통 앞부분을 잘라 내 속을 보였고, 오른쪽 상자는 마이크 밖의 증폭기예요.' });
    out.push({ label: '메모', value: '실물의 떨림은 아주 작고 빠르지만 보기 쉽게 크고 천천히 그렸고, 가장자리가 고정된 진동판이 통째로 레일 사이에서 미끄러지는 것으로 그렸어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '소리가 진동판을 흔들어요.', view: { pos: [0, 0.4, 1.1], target: [0, 0.4, 0] } },
      { id: 'vib', label: '떨림', hint: '진동판에 붙은 코일이 자석 사이에서 움직여요.', view: { pos: [-0.07, 0.4, 0.5], target: [-0.07, 0.4, 0] } },
      { id: 'signal', label: '신호', hint: '움직인 코일에 전기 신호가 생겨 증폭기로 나가요.', view: { pos: [0.29, 0.4, 0.45], target: [0.29, 0.4, 0] } }
    ],
    setStage,
    controls: [{ id: 'sound', label: '소리', min: 0, max: 100, step: 5, value: 50, unit: '%' }],
    presets: [
      { label: '조용', values: { sound: 0 } },
      { label: '보통', values: { sound: 50 } },
      { label: '크게', values: { sound: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'sound') return;
      manual = true;
      blend = null;
      sndV = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { e: sndV / 100, t0: tm };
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
    view: { pos: [0, 0.4, 1.1], target: [0, 0.4, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
