// 제철관 — 「돌고 도는 쇠」: 둥근 받침 위 순환 고리 미니어처. 폐차 → 고철 → 전기로 → 새 철근 → 새 건물, 달리는 작은 쇠 덩이가 지나가며 모습을 바꾼다.
// 일반 설명만(숫자 없음, 값 id 없음): 폐차의 고철이 전기로에서 녹아 다시 쇠가 돼요.

import * as THREE from 'three';
import type { CameraView, Experience, ExperienceCtx } from '../../../../musk/types';
import { FlowDots } from '../../../../musk/kit/fx';
import { sfx } from '../../../../musk/kit/audio';
import { mergeStatic } from '../../../../musk/kit/merge';
import { type Ctx, focusFit, roundPlinth, tagSheet, latheOf, rng, lerp, smooth, STEEL_COLOR2 } from '../common';
import { TEXT } from '../data';
import type { Part } from './index';

const RX = -4.6;
const RZ = 9.8;
const PLINTH_H = 0.55;
const RING_R = 1.85;
const N = 5;
const A0 = -Math.PI / 2 - 0.2; // 첫 번째(폐차) 자리 각도

const at = (k: number, r = RING_R): [number, number] => {
  const a = A0 + (k * Math.PI * 2) / N;
  return [RX + Math.cos(a) * r, RZ + Math.sin(a) * r];
};

export interface RecycleApi {
  setSpeed(v: number): void;
  setRun(on: boolean): void;
  isRun(): boolean;
  pick(i: number): void;
  speed(): number;
}

/** 단계별 작은 모형(원점 = 바닥 가운데, 높이 약 0.4 m) */
function model(c: Ctx, k: number): THREE.Group {
  const g = new THREE.Group();
  const M = c.M;
  const rust = c.P.get('st:rcRust', () => new THREE.MeshStandardMaterial({ color: 0x7a5a48, metalness: 0.4, roughness: 0.8 }));
  const gray = c.P.get('st:rcGray', () => new THREE.MeshStandardMaterial({ color: 0x8a919b, metalness: 0.6, roughness: 0.55 }));
  const dark = c.P.get('st:rcDark', () => new THREE.MeshStandardMaterial({ color: 0x1c1d20, roughness: 0.8 }));
  const orange = c.P.get('st:rcRebar', () => new THREE.MeshStandardMaterial({ color: 0xb4501f, metalness: 0.5, roughness: 0.55 }));
  const glow = c.P.get('st:rcGlow', () => new THREE.MeshStandardMaterial({ color: 0x120804, emissive: new THREE.Color(1, 0.4, 0.05), emissiveIntensity: 2.2 }));
  const conc = c.P.get('st:rcConc', () => new THREE.MeshStandardMaterial({ color: 0xaeb2b8, roughness: 0.9 }));
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    g.add(m);
    return m;
  };
  if (k === 0) {
    // 폐차: 옆모습(보닛·앞유리·지붕·트렁크)을 밀어 만든 작은 승용차 차체 + 옆 창 + 바퀴. 녹슬고 앞이 찌그러졌다
    const glassM = c.P.get('st:rcGlass', () => new THREE.MeshStandardMaterial({ color: 0x23303c, metalness: 0.3, roughness: 0.25 }));
    const hubM = c.P.get('st:rcHub', () => new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 0.7, roughness: 0.4 }));
    const prof: [number, number][] = [
      [-0.45, 0.07],
      [0.45, 0.07],
      [0.46, 0.15],
      [0.43, 0.19],
      [0.2, 0.215],
      [0.07, 0.325],
      [-0.17, 0.335],
      [-0.3, 0.225],
      [-0.44, 0.205]
    ];
    const body = new THREE.Shape(prof.map(([x, y]) => new THREE.Vector2(x, y)));
    const bodyGeo = new THREE.ExtrudeGeometry(body, { depth: 0.32, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 2, curveSegments: 4 });
    bodyGeo.translate(0, 0, -0.16);
    add(bodyGeo, rust, 0, 0, 0, 0, 0, -0.03);
    const win = new THREE.Shape(
      (
        [
          [0.06, 0.225],
          [0.005, 0.305],
          [-0.165, 0.312],
          [-0.265, 0.225]
        ] as [number, number][]
      ).map(([x, y]) => new THREE.Vector2(x, y))
    );
    const winGeo = new THREE.ExtrudeGeometry(win, { depth: 0.372, bevelEnabled: false });
    winGeo.translate(0, 0, -0.186);
    add(winGeo, glassM, 0, 0, 0, 0, 0, -0.03);
    // 바퀴(축이 z): 하나는 빠져 기울어 있다
    for (const [dx, dz, tilt] of [
      [-0.28, -0.2, 0],
      [-0.28, 0.2, 0],
      [0.28, -0.2, 0],
      [0.31, 0.22, 0.35]
    ] as const) {
      add(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 16), dark, dx, 0.085, dz, Math.PI / 2 + tilt, 0, 0);
      add(new THREE.CylinderGeometry(0.04, 0.04, 0.076, 10), hubM, dx, 0.085, dz, Math.PI / 2 + tilt, 0, 0);
    }
  } else if (k === 1) {
    // 고철 더미
    const R = rng(4);
    for (let i = 0; i < 9; i++) {
      const s = 0.13 + R() * 0.15;
      add(new THREE.BoxGeometry(s * (0.8 + R()), s * (0.5 + R() * 0.5), s * (0.7 + R() * 0.8)), i % 3 ? gray : rust, (R() - 0.5) * 0.5, 0.06 + R() * 0.2, (R() - 0.5) * 0.4, R() * 3, R() * 3, R() * 3);
    }
  } else if (k === 2) {
    // 전기로(작은 사발 + 전극 셋 + 불빛)
    add(latheOf([[0, 0.06], [0.2, 0.08], [0.3, 0.2], [0.32, 0.36], [0.28, 0.36], [0.26, 0.2], [0.18, 0.12], [0, 0.1]], 20), M.steel, 0, 0, 0);
    add(new THREE.CircleGeometry(0.25, 18), glow, 0, 0.3, 0, -Math.PI / 2, 0, 0);
    for (const dx of [-0.12, 0, 0.12]) add(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 8), dark, dx, 0.5, dx === 0 ? 0.08 : -0.06);
  } else if (k === 3) {
    // 새 철근 다발
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      add(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 8), orange, Math.cos(a) * 0.07, 0.12 + Math.sin(a) * 0.07, 0, 0, 0, Math.PI / 2);
    }
    add(new THREE.BoxGeometry(0.04, 0.2, 0.2), dark, -0.12, 0.12, 0);
    add(new THREE.BoxGeometry(0.04, 0.2, 0.2), dark, 0.12, 0.12, 0);
  } else {
    // 새 건물 뼈대
    for (const dx of [-0.22, 0.22])
      for (const dz of [-0.18, 0.18]) add(new THREE.BoxGeometry(0.05, 0.62, 0.05), M.steel, dx, 0.31, dz);
    for (const y of [0.22, 0.44, 0.62]) add(new THREE.BoxGeometry(0.56, 0.04, 0.46), conc, 0, y, 0);
  }
  return g;
}

export function buildRecycle(c: Ctx): Part {
  const kit = c.kit;
  const T = TEXT.rec;
  const M = c.M;
  const S = c.statics;
  roundPlinth(c, RX, RZ, 2.75, PLINTH_H, true);

  // 고리(발광 띠) + 흐름 점 + 방향 화살
  const ring = new THREE.Mesh(new THREE.TorusGeometry(RING_R, 0.03, 8, 80), M.glowAmber);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(RX, PLINTH_H + 0.04, RZ);
  S.add(ring);
  for (let i = 0; i < 25; i++) {
    const a = (i / 25) * Math.PI * 2;
    const ch = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 6), M.glowAmber);
    ch.position.set(RX + Math.cos(a) * RING_R, PLINTH_H + 0.06, RZ + Math.sin(a) * RING_R);
    // 시계 방향(위에서 볼 때 각도가 늘어나는 쪽)으로 향한다
    ch.rotation.set(0, -a, -Math.PI / 2);
    S.add(ch);
  }
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    pts.push(new THREE.Vector3(RX + Math.cos(a) * RING_R, PLINTH_H + 0.12, RZ + Math.sin(a) * RING_R));
  }
  const dots = new FlowDots(new THREE.CatmullRomCurve3(pts, true), { count: 30, color: 0xffa040, size: 0.05, speed: 0.07, opacity: 0.9 });
  kit.root.add(dots);

  // 다섯 곳의 작은 모형(받침 위, 고리 안쪽)
  const vigRoot = new THREE.Group();
  kit.root.add(vigRoot);
  const vig: THREE.Group[] = [];
  for (let k = 0; k < N; k++) {
    const g = model(c, k);
    const [x, z] = at(k, RING_R);
    g.position.set(x, PLINTH_H + 0.05, z);
    g.scale.setScalar(1.3);
    g.rotation.y = -(A0 + (k * Math.PI * 2) / N) + Math.PI / 2;
    vigRoot.add(g);
    vig.push(g);
  }
  mergeStatic(vigRoot);
  // 이름표
  kit.root.add(
    tagSheet(
      T.steps.map((s, k) => {
        const [x, z] = at(k, RING_R + 0.95);
        return { text: s.t, pos: [x, PLINTH_H + 0.75, z] as [number, number, number], color: STEEL_COLOR2 };
      }),
      0.17
    )
  );
  // 가운데 안내(빛 판)
  const center = new THREE.Mesh(new THREE.CircleGeometry(0.9, 32), new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.18, depthWrite: false }));
  center.rotation.x = -Math.PI / 2;
  center.position.set(RX, PLINTH_H + 0.012, RZ);
  center.renderOrder = 1;
  kit.root.add(center);
  // 선택 표시(빛 원)
  const sel = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.55, 32), new THREE.MeshBasicMaterial({ color: 0xffd080, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  sel.rotation.x = -Math.PI / 2;
  sel.position.y = PLINTH_H + 0.03;
  sel.renderOrder = 2;
  kit.root.add(sel);

  // 달리는 쇠 덩이 세 개(지나온 단계에 따라 모습이 바뀐다)
  const travelers: THREE.Group[][] = [];
  const hold: THREE.Group[] = [];
  for (let i = 0; i < 3; i++) {
    const holder = new THREE.Group();
    const stages: THREE.Group[] = [];
    for (let k = 0; k < N; k++) {
      const g = model(c, k);
      g.scale.setScalar(0.85);
      g.visible = false;
      mergeStatic(g);
      holder.add(g);
      stages.push(g);
    }
    kit.root.add(holder);
    hold.push(holder);
    travelers.push(stages);
  }

  let speed = 0.04; // 한 바퀴 25초
  let run = true;
  let ph = 0;
  let picked = -1;
  let t0 = 0;
  const place = (): void => {
    for (let i = 0; i < 3; i++) {
      const p = (((ph + i / 3) % 1) + 1) % 1;
      const k = Math.floor(p * N);
      const stages = travelers[i]!;
      stages.forEach((g, j) => (g.visible = j === k));
      const a = A0 + p * Math.PI * 2;
      // 고리 안쪽 레일 위(모형이 놓인 자리와 겹치지 않게 바깥으로 살짝)
      hold[i]!.position.set(RX + Math.cos(a) * (RING_R - 0.0), PLINTH_H + 0.07, RZ + Math.sin(a) * (RING_R - 0.0));
      hold[i]!.rotation.y = -a + Math.PI / 2;
      // 모형 자리에서는 잠깐 작아져 모형 뒤로 들어간 듯 보이게
      const near = Math.abs(((p * N) % 1) - 0.0);
      const d = Math.min(near, 1 - near);
      hold[i]!.scale.setScalar(lerp(0.55, 1, smooth(0.0, 0.22, d)));
    }
  };
  place();

  const api: RecycleApi = {
    setSpeed(v) {
      speed = lerp(0.015, 0.14, v);
    },
    setRun(on) {
      run = on;
    },
    isRun: () => run,
    pick(i) {
      picked = i;
    },
    speed: () => (speed - 0.015) / (0.14 - 0.015)
  };

  // 조종대는 고리 북동쪽(남쪽 문 가까이에 두면 문 「나가기」와 말 거는 범위가 겹쳤다). 읽는 사람이 고리를 보게 돌린다
  const lx = RX + 3.0;
  const lz = RZ - 2.2;
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.95, 0.26), M.plinth);
  post.position.y = 0.475;
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 0.46), M.plinthTop);
  top.position.set(0, 1.0, 0.02);
  top.rotation.x = -0.35;
  g.add(post, top);
  g.position.set(lx, 0, lz);
  g.rotation.y = 2.36;
  S.add(g);
  kit.collider.addCircle(lx, lz, 0.4);
  // 남쪽 벽이 가까워 비스듬히(남동쪽에서) 본다 — 벽에 막혀 위에서 내려다보지 않게
  const view: CameraView = { pos: [RX + 3.7, 3.5, 13.2], target: [RX - 0.3, 0.6, RZ - 0.3] };
  kit.station({
    id: T.id,
    title: T.title,
    pos: [lx, lz],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 3.2,
    bubbleY: 1.8,
    verb: T.verb,
    desc: T.desc,
    experience: new RecycleExperience(api, view),
    view
  });
  // 전시 조명은 옆 「탄소 줄이기」 전시대와 하나를 함께 쓴다(carbon.ts)

  return {
    stations: 1,
    update(dt: number, t: number): void {
      t0 = t;
      if (run) ph = (ph + dt * speed) % 1;
      place();
      dots.speed = run ? speed * 2.4 : 0;
      dots.update(dt);
      if (picked >= 0) {
        const [x, z] = at(picked, RING_R);
        sel.position.set(x, PLINTH_H + 0.03, z);
        (sel.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.3 * Math.sin(t0 * 5);
      } else (sel.material as THREE.MeshBasicMaterial).opacity = 0;
    }
  };
}

class RecycleExperience implements Experience {
  private card: { set(big: string, title: string, note?: string): void } | null = null;
  private bRun: HTMLButtonElement | null = null;
  constructor(
    private api: RecycleApi,
    private view: CameraView
  ) {}
  enter(x: ExperienceCtx): void {
    const T = TEXT.rec;
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    this.card = x.panel.card();
    this.card.set('↻', T.one, T.principle);
    x.panel.choices(
      T.steps.map((s) => s.t),
      (i) => {
        this.api.pick(i);
        this.card?.set(String(i + 1), T.steps[i]!.t, T.steps[i]!.n);
        sfx('blip');
      },
      -1
    );
    x.panel.slider({
      label: T.speed,
      min: 0,
      max: 100,
      value: Math.round(this.api.speed() * 100),
      ends: T.speedEnds,
      format: (v) => `${v}%`,
      onInput: (v) => this.api.setSpeed(v / 100)
    });
    this.bRun = x.panel.button(T.stop, () => {
      this.api.setRun(!this.api.isRun());
      if (this.bRun) this.bRun.textContent = this.api.isRun() ? T.stop : T.go;
    });
    x.panel.text([T.know, TEXT.simple], 'mk-exp-note');
    focusFit(x, this.view, 1.0);
    x.setOrbitLimits(2.5, 14);
  }
  update(): void {}
  exit(): void {
    this.api.setRun(true);
    this.api.setSpeed(0.2);
    this.api.pick(-1);
  }
}
