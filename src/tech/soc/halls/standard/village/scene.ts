// ★ 마을 모형 탁자의 3D(주인) — 넓고 낮은 탁자 위 작은 마을 하나. 마을 카드에 따라 우물 자리(멂·가까움·흙탕물 웅덩이), 전선, 하늘(해·흐림·비·밤)이 바뀌고,
// 고른 기술 모형(아홉 가지)이 마을 앞마당에 놓여 맞으면 작동하고(초록 고리) 맞지 않으면 멈추거나 힘이 없다(붉은 고리).
// 사람 모습은 두지 않는다. 기술 모형은 크게 그린 것이다(꼬리표 size). 상표 모양을 본뜨지 않은 단순한 꼴이다.
// 좌표: 묶음 g 는 탁자 윗면 가운데가 원점, 앞(통로 쪽) +z. 앞길 z = LANE 으로 물 굴리는 통이 굴러간다.

import * as THREE from 'three';
import { type Ctx, Board, Marker, box, cyl, rod, collapseKeep, clamp01, ease, rng, OK_COLOR, BAD_COLOR, C_COLOR } from '../common';
import { FONT, css } from '../../../../../musk/kit/text';
import type { TechKey, VillageCard } from '../data';

export const HW = 2.2;
export const HD = 1.25;
const LANE = 0.86;
/** 기술 모형 자리 */
const SPOT: [number, number, number] = [0.05, 0.03, 0.18];
const G0 = 0.03;

export type Mode = 'none' | 'wait' | 'ok' | 'bad';

interface Tech {
  g: THREE.Group;
  /** on 0~1: 얼마나 잘 작동하나 */
  tick(dt: number, t: number, on: number): void;
}

export interface VillageScene {
  g: THREE.Group;
  show(v: VillageCard | null, tech: TechKey | null, mode: Mode, label: string): void;
  update(dt: number, t: number): void;
}

export function buildScene(c: Ctx, g: THREE.Group): VillageScene {
  const M = c.M;
  const still: THREE.Object3D[] = [];
  const put = (...o: THREE.Object3D[]): void => {
    g.add(...o);
    still.push(...o);
  };
  // ── 땅·길·밭·집 ──
  put(box(M.grass, [HW * 2 - 0.08, 0.03, HD * 2 - 0.08], [0, 0.015, 0]));
  put(box(M.sand, [HW * 2 - 0.2, 0.012, 0.36], [0, G0 + 0.004, LANE]));
  put(box(M.sand, [0.3, 0.012, 0.9], [0.95, G0 + 0.003, 0.3]));
  put(cyl(M.earth, 0.52, 0.012, [SPOT[0], G0 + 0.002, SPOT[2]], 'y', 28));
  for (let k = 0; k < 5; k++) put(box(M.earth, [0.62, 0.035, 0.07], [1.65, G0 + 0.015, 0.14 + k * 0.11]));
  const house = (x: number, z: number, s: number): void => {
    put(box(M.white, [0.5 * s, 0.3 * s, 0.36 * s], [x, G0 + 0.15 * s, z]));
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.3 * s, 0.2 * s, 4, 1), M.clay);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.35, 1, 1.05);
    roof.position.set(x, G0 + 0.4 * s, z);
    put(roof);
    put(box(M.woodDark, [0.1 * s, 0.18 * s, 0.01], [x - 0.08 * s, G0 + 0.09 * s, z + 0.183 * s]));
    put(box(M.plasticDark, [0.1 * s, 0.09 * s, 0.01], [x + 0.12 * s, G0 + 0.17 * s, z + 0.183 * s]));
  };
  house(-1.25, -0.72, 1);
  house(-0.35, -0.86, 0.85);
  house(0.75, -0.76, 1.1);
  house(1.65, -0.62, 0.95);
  for (const [x, z, s] of [
    [-1.95, -0.85, 1],
    [0.2, -1.0, 0.8],
    [2.0, -0.95, 1.1]
  ] as const) {
    put(cyl(M.wood, 0.02, 0.2 * s, [x, G0 + 0.1 * s, z], 'y', 8));
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14 * s, 1), M.green);
    crown.position.set(x, G0 + 0.3 * s, z);
    put(crown);
  }
  // ── 우물(자리가 바뀜) / 흙탕물 웅덩이 ──
  const well = new THREE.Group();
  const wring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 8, 22), M.gray);
  wring.rotation.x = Math.PI / 2;
  wring.scale.z = 2.4;
  wring.position.y = 0.06;
  well.add(wring, cyl(M.blue, 0.095, 0.02, [0, 0.06, 0], 'y', 20), box(M.wood, [0.02, 0.32, 0.02], [-0.13, 0.17, 0]), box(M.wood, [0.02, 0.32, 0.02], [0.13, 0.17, 0]), cyl(M.woodDark, 0.014, 0.3, [0, 0.31, 0], 'x', 8));
  collapseKeep(well, []);
  g.add(well);
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.26, 28), M.mud);
  puddle.rotation.x = -Math.PI / 2;
  puddle.scale.set(1.3, 0.8, 1);
  puddle.position.set(-0.95, G0 + 0.012, 0.1);
  g.add(puddle);
  // ── 전봇대와 전선 ──
  const wire = new THREE.Group();
  const px = [-1.75, -0.8, 0.2, 1.2, 2.05];
  for (const x of px) wire.add(cyl(M.woodDark, 0.012, 0.62, [x, 0.34, -0.45], 'y', 6), box(M.woodDark, [0.14, 0.014, 0.014], [x, 0.6, -0.45]));
  for (let k = 0; k < px.length - 1; k++) {
    const a = px[k]!;
    const b = px[k + 1]!;
    const mid = (a + b) / 2;
    wire.add(rod([a, 0.61, -0.45], [mid, 0.55, -0.45], 0.004, M.black, 4), rod([mid, 0.55, -0.45], [b, 0.61, -0.45], 0.004, M.black, 4));
  }
  collapseKeep(wire, []);
  g.add(wire);

  // ── 하늘 판(해·흐림·비·밤) ──
  let sky: VillageCard['look']['sky'] = 'sun';
  const back = new Board(1280, 420, HW * 2, 1.44, (q, w, h) => drawSky(q, w, h, sky), 0.85);
  back.mesh.position.set(0, 0.72, -HD + 0.03);
  g.add(back.mesh);
  put(box(M.frame, [HW * 2 + 0.08, 1.52, 0.04], [0, 0.72, -HD]));
  // 비(짧은 줄) — 한 메시를 위아래로 흘린다
  const N = 90;
  const rp = new Float32Array(N * 6);
  const rnd = rng(11);
  const drops = Array.from({ length: N }, () => [(rnd() - 0.5) * HW * 1.9, rnd() * 1.2, (rnd() - 0.5) * HD * 1.7]);
  const rainG = new THREE.BufferGeometry();
  rainG.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rain = new THREE.LineSegments(rainG, new THREE.LineBasicMaterial({ color: 0x5f8fc4, transparent: true, opacity: 0.8 }));
  rain.frustumCulled = false;
  g.add(rain);

  // ── 이름판(탁자 앞 모서리, 비스듬히) ──
  let label = '';
  let mode: Mode = 'none';
  const plate = new Board(1280, 128, 3.0, 0.3, (q, w, h) => {
    q.fillStyle = '#1a1c22';
    q.fillRect(0, 0, w, h);
    q.fillStyle = css(mode === 'ok' ? OK_COLOR : mode === 'bad' ? BAD_COLOR : C_COLOR);
    q.fillRect(0, 0, 16, h);
    q.fillStyle = '#f7f3ea';
    q.textBaseline = 'middle';
    let fs = 56;
    do q.font = `800 ${fs}px ${FONT}`;
    while (q.measureText(label).width > w - 70 && (fs -= 2) > 22);
    q.fillText(label, 42, h / 2 + 3);
  });
  plate.mesh.position.set(0, 0.14, HD + 0.12);
  plate.mesh.rotation.x = -0.6;
  g.add(plate.mesh);

  // ── 맞음/맞지 않음 고리 ──
  const ringM = new THREE.MeshBasicMaterial({ color: C_COLOR, transparent: true, opacity: 0.85, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.02, 8, 48), ringM);
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  const marker = new Marker(0.16);

  const techs = buildTechs(c);
  for (const t of Object.values(techs)) {
    t.g.position.set(...SPOT);
    t.g.visible = false;
    g.add(t.g);
  }
  collapseKeep(g, g.children.filter((o) => !still.includes(o)));

  let cur: TechKey | null = null;
  let on = 0;
  let wx = -0.95;
  let wz = 0.1;
  back.redraw();
  return {
    g,
    show(v, tech, m, text) {
      const look = v?.look ?? { well: 'far', wire: false, sky: 'sun' };
      if (look.sky !== sky) {
        sky = look.sky as typeof sky;
        back.redraw();
      }
      well.visible = look.well !== 'muddy';
      puddle.visible = look.well === 'muddy';
      wx = look.well === 'far' ? -1.62 : -0.95;
      wz = look.well === 'far' ? 0.35 : 0.1;
      wire.visible = look.wire;
      rain.visible = look.sky === 'rain';
      if (tech !== cur || m !== mode) on = 0;
      if (cur && cur !== tech) techs[cur].g.visible = false;
      cur = tech;
      if (cur) techs[cur].g.visible = true;
      mode = m;
      label = text;
      plate.redraw();
      ring.visible = !!cur;
      ringM.color.setHex(m === 'ok' ? OK_COLOR : m === 'bad' ? BAD_COLOR : C_COLOR);
      if (m === 'bad') marker.at(g, [SPOT[0], 0.95, SPOT[2]]);
      else marker.hide();
    },
    update(dt, t) {
      well.position.set(ease(well.position.x, wx, dt, 5), G0, ease(well.position.z, wz, dt, 5));
      on = ease(on, mode === 'ok' ? 1 : mode === 'bad' ? 0.06 : 0.0, dt, 3);
      if (cur) {
        const T = techs[cur];
        T.tick(dt, t, on);
        ring.position.set(T.g.position.x, G0 + 0.02, T.g.position.z);
        ring.scale.setScalar(cur === 'roller' ? 0.55 : 1);
      }
      marker.update(t);
      if (rain.visible) {
        drops.forEach((d, k) => {
          d[1] = d[1]! - dt * 2.2;
          if (d[1] < 0.04) d[1] += 1.2;
          rp.set([d[0]!, d[1], d[2]!, d[0]! + 0.012, d[1] + 0.075, d[2]!], k * 6);
        });
        rainG.attributes.position!.needsUpdate = true;
      }
    }
  };
}

function drawSky(q: CanvasRenderingContext2D, w: number, h: number, sky: string): void {
  const [a, b] = ({ sun: ['#6db3ec', '#e8f4fb'], cloud: ['#9aa6b2', '#d5dade'], rain: ['#66727f', '#a3adb6'], night: ['#0d1530', '#2c3a66'] } as Record<string, [string, string]>)[sky]!;
  const gr = q.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, a);
  gr.addColorStop(1, b);
  q.fillStyle = gr;
  q.fillRect(0, 0, w, h);
  const disc = (x: number, y: number, r: number, col: string): void => {
    q.fillStyle = col;
    q.beginPath();
    q.arc(x, y, r, 0, 7);
    q.fill();
  };
  if (sky === 'sun') {
    disc(250, 95, 78, 'rgba(255,240,170,.45)');
    disc(250, 95, 50, '#ffe27a');
  } else if (sky === 'night') {
    disc(250, 95, 42, '#f4eed0');
    disc(270, 84, 38, '#131c3c');
    const r = rng(5);
    for (let k = 0; k < 70; k++) disc(r() * w, r() * h * 0.6, 1 + r() * 2, '#fff');
  }
  const cloud = (x: number, y: number, s: number, col: string): void => {
    for (const [dx, dy, r] of [
      [-60, 10, 34],
      [-20, -8, 46],
      [30, -2, 40],
      [68, 14, 28]
    ] as const)
      disc(x + dx * s, y + dy * s, r * s, col);
  };
  if (sky === 'cloud' || sky === 'rain') {
    const col = sky === 'rain' ? '#4c5661' : '#c2c9d0';
    for (let k = 0; k < 7; k++) cloud(90 + k * 185, 60 + (k % 3) * 34, 1.3, col);
  } else if (sky === 'sun') cloud(820, 90, 0.9, 'rgba(255,255,255,.85)');
  // 먼 언덕
  for (const [y, col] of [
    [0.72, sky === 'night' ? '#1b2a3c' : sky === 'rain' ? '#6d7d72' : '#8fb07c'],
    [0.84, sky === 'night' ? '#142131' : sky === 'rain' ? '#586a5b' : '#739a5d']
  ] as const) {
    q.fillStyle = col;
    q.beginPath();
    q.moveTo(0, h);
    for (let x = 0; x <= w; x += 20) q.lineTo(x, h * y - Math.sin(x / 130 + y * 20) * 26);
    q.lineTo(w, h);
    q.fill();
  }
}

/** 위로 오르며 사라지는 작은 방울들(증발·김·솟는 물) — 한 InstancedMesh */
function puffs(n: number, mat: THREE.Material, r: number, path: (k: number, i: number) => [number, number, number]): { m: THREE.InstancedMesh; tick(t: number, on: number, sp: number): void } {
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 8, 6), mat, n);
  m.frustumCulled = false;
  const mx = new THREE.Matrix4();
  return {
    m,
    tick(t, on, sp) {
      for (let i = 0; i < n; i++) {
        const k = (t * sp + i / n) % 1;
        const s = on < 0.03 ? 0 : clamp01(on * 1.4) * Math.sin(Math.PI * clamp01(k * 1.02));
        const [x, y, z] = path(k, i);
        mx.makeScale(s, s, s).setPosition(x, y, z);
        m.setMatrixAt(i, mx);
      }
      m.instanceMatrix.needsUpdate = true;
    }
  };
}

function buildTechs(c: Ctx): Record<TechKey, Tech> {
  const M = c.M;
  const steam = c.P.get('sc:steam', () => new THREE.MeshBasicMaterial({ color: 0xf2fbff, transparent: true, opacity: 0.85 }));
  const drop = c.P.get('sc:dropB', () => new THREE.MeshBasicMaterial({ color: 0x3f9be0 }));
  const grp = (...o: THREE.Object3D[]): THREE.Group => {
    const g = new THREE.Group();
    g.add(...o);
    return g;
  };
  // 물 굴리는 통 — 도넛 모양 통(가운데 구멍)과 줄. 굴러간 거리 = 반지름 × 각도
  const roller = ((): Tech => {
    const R = 0.2;
    const prof = [
      [0.07, -0.13],
      [0.16, -0.14],
      [R, -0.09],
      [R, 0.09],
      [0.16, 0.14],
      [0.07, 0.13],
      [0.07, -0.13]
    ].map(([a, b]) => new THREE.Vector2(a!, b!));
    const lathe = new THREE.LatheGeometry(prof, 32);
    lathe.rotateX(Math.PI / 2);
    const drum = grp(new THREE.Mesh(lathe, M.blue));
    for (const a of [0, 2.1, 4.2]) drum.add(box(M.white, [0.04, 0.04, 0.012], [Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0.14]));
    collapseKeep(drum, []);
    drum.position.y = R;
    const rope = grp(rod([0, R, 0.16], [0.42, 0.34, 0.16], 0.009, M.yellow), rod([0, R, -0.16], [0.42, 0.34, -0.16], 0.009, M.yellow), rod([0, R, -0.17], [0, R, 0.17], 0.012, M.yellow), rod([0.42, 0.34, -0.16], [0.42, 0.34, 0.16], 0.012, M.woodDark));
    collapseKeep(rope, []);
    const g = grp(drum, rope);
    let x = -1.4;
    return {
      g,
      tick(dt, _t, on) {
        x += dt * 0.42 * on;
        if (x > 1.25) x = -1.5;
        g.position.set(on < 0.02 && x < -1.3 ? -0.3 : x, 0.045, LANE);
        drum.rotation.z = -g.position.x / R;
      }
    };
  })();
  // 항아리 냉장고 — 바깥 항아리·젖은 모래·안쪽 항아리·채소
  const pot = ((): Tech => {
    const jar = (s: number, h: number, mat: THREE.Material): THREE.Mesh =>
      new THREE.Mesh(
        new THREE.LatheGeometry(
          [
            [0.0, 0.0],
            [0.2, 0.01],
            [0.3, 0.16],
            [0.31, 0.3],
            [0.28, 0.42],
            [0.26, 0.42],
            [0.28, 0.3],
            [0.27, 0.17],
            [0.0, 0.03]
          ].map(([a, b]) => new THREE.Vector2(a! * s, b! * h)),
          30
        ),
        mat
      );
    const inner = jar(0.68, 0.94, M.clayDark);
    inner.position.y = 0.05;
    const sand = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.27, 30), M.sand);
    sand.rotation.x = -Math.PI / 2;
    sand.position.y = 0.4;
    const still = grp(jar(1, 1, M.clay), inner, sand);
    for (const [x, z, mat] of [
      [-0.06, 0.02, M.red],
      [0.06, -0.04, M.orange],
      [0.03, 0.07, M.green]
    ] as const) {
      const v = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), mat);
      v.position.set(x, 0.4, z);
      still.add(v);
    }
    collapseKeep(still, []);
    const p = puffs(18, drop, 0.018, (k, i) => [Math.cos(i * 2.4) * (0.22 + k * 0.05), 0.42 + k * 0.42, Math.sin(i * 2.4) * (0.22 + k * 0.05)]);
    return { g: grp(still, p.m), tick: (_d, t, on) => p.tick(t, on, 0.5) };
  })();
  // 걸러 마시는 빨대 — 흙탕물 컵, 속이 보이는 빨대와 거름 층
  const straw = ((): Tech => {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.3, 24, 1, true), M.glass);
    cup.position.y = 0.16;
    const tube = new THREE.Group();
    tube.add(cyl(M.pet, 0.05, 0.62, [0, 0.31, 0], 'y', 18));
    const layers = grp(cyl(M.gray, 0.046, 0.05, [0, 0.2, 0]), cyl(M.sand, 0.046, 0.05, [0, 0.27, 0]), cyl(M.black, 0.046, 0.05, [0, 0.34, 0]), cyl(M.blue, 0.054, 0.05, [0, 0.62, 0]));
    collapseKeep(layers, []);
    const clear = cyl(M.water, 0.044, 0.22, [0, 0.11, 0], 'y', 16);
    tube.add(layers, clear);
    tube.position.set(0.03, 0.07, 0);
    tube.rotation.z = -0.18;
    const g = grp(cup, cyl(M.mud, 0.165, 0.17, [0, 0.1, 0], 'y', 24), tube);
    return {
      g,
      tick(_d, _t, on) {
        const h = 0.02 + on * 0.21;
        clear.scale.y = h / 0.22;
        clear.position.y = 0.37 + h / 2;
        clear.visible = on > 0.1;
      }
    };
  })();
  // 페트병 전등 — 앞이 트인 방과 지붕에 꽂힌 병, 바닥에 퍼진 빛
  const bottle = ((): Tech => {
    const still = grp(
      box(M.plasticDark, [0.8, 0.02, 0.56], [0, 0.01, 0]),
      box(M.gray, [0.8, 0.46, 0.03], [0, 0.24, -0.28]),
      box(M.gray, [0.03, 0.46, 0.56], [-0.4, 0.24, 0]),
      box(M.gray, [0.03, 0.46, 0.56], [0.4, 0.24, 0]),
      box(M.woodDark, [0.92, 0.035, 0.66], [0, 0.49, 0]),
      box(M.wood, [0.24, 0.02, 0.16], [0, 0.16, -0.02]),
      box(M.wood, [0.03, 0.15, 0.03], [0, 0.08, -0.02])
    );
    collapseKeep(still, []);
    const bm = new THREE.MeshStandardMaterial({ color: 0xcfe9f6, transparent: true, opacity: 0.8, roughness: 0.15, emissive: 0xfff2c0, emissiveIntensity: 0 });
    const b = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          [0, -0.18],
          [0.065, -0.17],
          [0.07, 0.08],
          [0.055, 0.14],
          [0.022, 0.18],
          [0.022, 0.21],
          [0, 0.21]
        ].map(([a, y]) => new THREE.Vector2(a!, y!)),
        22
      ),
      bm
    );
    b.position.y = 0.5;
    const glowM = new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.36, 0.3, 28, 1, true), glowM);
    cone.position.y = 0.175;
    cone.scale.z = 0.75;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(0.34, 30), glowM);
    floor.rotation.x = -Math.PI / 2;
    floor.scale.y = 0.8;
    floor.position.y = 0.024;
    return {
      g: grp(still, b, cone, floor),
      tick(_d, _t, on) {
        bm.emissiveIntensity = on * 1.6;
        glowM.opacity = on * 0.42;
      }
    };
  })();
  // 밟는 펌프 — 발판 둘이 번갈아 오르내리고 물이 밭 도랑으로
  const treadle = ((): Tech => {
    const still = grp(box(M.wood, [0.05, 0.66, 0.05], [-0.26, 0.33, -0.2]), box(M.wood, [0.05, 0.66, 0.05], [0.26, 0.33, -0.2]), box(M.wood, [0.62, 0.05, 0.05], [0, 0.64, -0.2]), cyl(M.steel, 0.06, 0.28, [-0.09, 0.14, -0.02]), cyl(M.steel, 0.06, 0.28, [0.09, 0.14, -0.02]), cyl(M.steelDark, 0.025, 0.36, [0.3, 0.13, -0.02], 'x'), box(M.earth, [0.9, 0.025, 0.12], [0.85, 0.01, -0.02]));
    collapseKeep(still, []);
    const mk = (x: number): THREE.Group => {
      const p = grp(box(M.woodLight, [0.09, 0.03, 0.66], [0, 0, 0.3]), rod([0, 0, 0.14], [0, -0.16, 0.14], 0.012, M.chrome));
      collapseKeep(p, []);
      p.position.set(x, 0.38, -0.18);
      return p;
    };
    const L = mk(-0.09);
    const R = mk(0.09);
    const p = puffs(16, drop, 0.024, (k, i) => [0.48 + k * 0.72, 0.13 - Math.min(k * 4, 1) * 0.08, -0.02 + Math.sin(i * 3) * 0.02]);
    let a = 0;
    return {
      g: grp(still, L, R, p.m),
      tick(dt, t, on) {
        a += dt * 4 * on;
        L.rotation.x = 0.12 * Math.sin(a);
        R.rotation.x = -0.12 * Math.sin(a);
        p.tick(t, on, 0.5);
      }
    };
  })();
  // 태양열 조리기 — 오목한 거울과 냄비, 김
  const solar = ((): Tech => {
    const dishM = c.P.get('sc:mirror', () => new THREE.MeshStandardMaterial({ color: 0xe6ecf2, metalness: 0.9, roughness: 0.16, side: THREE.DoubleSide }));
    // 오목 거울: y = x²/(4f), 초점 f = 0.26
    const dish = new THREE.Mesh(new THREE.LatheGeometry(Array.from({ length: 11 }, (_, k) => new THREE.Vector2(k * 0.038, (k * 0.038) ** 2 / 1.04)), 36), dishM);
    const head = grp(dish, cyl(M.black, 0.075, 0.08, [0, 0.27, 0]), rod([-0.36, 0.13, 0], [0.36, 0.27, 0], 0.007, M.steel), rod([0.36, 0.13, 0], [-0.36, 0.27, 0], 0.007, M.steel));
    const pot2 = head;
    pot2.position.y = 0.2;
    pot2.rotation.set(0.12, 0, 0.2);
    const still = grp(rod([0, 0.22, 0], [-0.24, 0, 0.16], 0.014, M.steelDark), rod([0, 0.22, 0], [0.24, 0, 0.16], 0.014, M.steelDark), rod([0, 0.22, 0], [0, 0, -0.26], 0.014, M.steelDark));
    collapseKeep(still, []);
    const p = puffs(14, steam, 0.022, (k, i) => [-0.05 + Math.sin(i * 2.1 + k * 4) * 0.035, 0.54 + k * 0.38, 0.03]);
    // 모이는 빛 줄기(거울 → 냄비)
    const rayM = new THREE.MeshBasicMaterial({ color: 0xffd452, transparent: true, opacity: 0, depthWrite: false });
    const rays = new THREE.Group();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      rays.add(rod([Math.cos(a) * 0.3, 0.09, Math.sin(a) * 0.3], [Math.cos(a) * 0.07, 0.25, Math.sin(a) * 0.07], 0.005, rayM, 5), rod([Math.cos(a) * 0.3, 0.09, Math.sin(a) * 0.3], [Math.cos(a) * 0.3, 0.62, Math.sin(a) * 0.3], 0.005, rayM, 5));
    }
    collapseKeep(rays, []);
    const ray1 = rays.children[0] as THREE.Mesh;
    ray1.material = rayM;
    head.add(rays);
    return {
      g: grp(still, head, p.m),
      tick(_d, t, on) {
        p.tick(t, on, 0.45);
        rayM.opacity = on * 0.75;
      }
    };
  })();
  // 페달 세탁기 — 안장 틀·페달·벨트로 이은 통
  const washer = ((): Tech => {
    const still = grp(box(M.steelDark, [0.9, 0.03, 0.2], [0, 0.015, 0]), rod([-0.22, 0.03, 0], [-0.3, 0.46, 0], 0.016, M.red), box(M.black, [0.16, 0.03, 0.1], [-0.31, 0.47, 0]), rod([-0.22, 0.2, 0], [0.24, 0.32, 0], 0.014, M.red), rod([0.24, 0.03, -0.17], [0.24, 0.3, -0.17], 0.014, M.steelDark), rod([0.24, 0.03, 0.17], [0.24, 0.3, 0.17], 0.014, M.steelDark), rod([-0.12, 0.27, 0.17], [0.24, 0.44, 0.17], 0.007, M.rubber, 5), rod([-0.12, 0.13, 0.17], [0.24, 0.16, 0.17], 0.007, M.rubber, 5));
    collapseKeep(still, []);
    const drum = grp(cyl(M.white, 0.19, 0.28, [0, 0, 0], 'z', 24), cyl(M.blue, 0.12, 0.29, [0, 0, 0], 'z', 20), box(M.white, [0.2, 0.025, 0.3], [0, 0, 0]), cyl(M.steelDark, 0.14, 0.015, [0, 0, 0.17], 'z', 24), box(M.yellow, [0.03, 0.12, 0.02], [0, 0.08, 0.17]));
    collapseKeep(drum, []);
    drum.position.set(0.24, 0.3, 0);
    const ped = grp(cyl(M.steelDark, 0.07, 0.02, [0, 0, 0.17], 'z', 20), box(M.chrome, [0.02, 0.13, 0.015], [0, 0.065, 0.19]), box(M.chrome, [0.02, 0.13, 0.015], [0, -0.065, 0.15]), box(M.black, [0.07, 0.018, 0.06], [0, 0.13, 0.22]), box(M.black, [0.07, 0.018, 0.06], [0, -0.13, 0.12]));
    collapseKeep(ped, []);
    ped.position.set(-0.12, 0.2, 0);
    return {
      g: grp(still, drum, ped),
      tick(dt, _t, on) {
        ped.rotation.z -= dt * 5 * on;
        drum.rotation.z -= dt * 2.5 * on;
      }
    };
  })();
  // 놀이 기구 펌프 — 돌아가는 둥근 판과 손잡이, 물탱크
  const play = ((): Tech => {
    const still = grp(box(M.steelDark, [0.03, 0.62, 0.03], [0.34, 0.31, -0.12]), box(M.steelDark, [0.03, 0.62, 0.03], [0.5, 0.31, -0.12]), box(M.steelDark, [0.03, 0.62, 0.03], [0.34, 0.31, -0.28]), box(M.steelDark, [0.03, 0.62, 0.03], [0.5, 0.31, -0.28]), cyl(M.gray, 0.14, 0.2, [0.42, 0.72, -0.2], 'y', 20), cyl(M.steel, 0.014, 0.4, [0.14, 0.03, -0.1], 'x', 8), cyl(M.steel, 0.05, 0.06, [-0.12, 0.03, 0.02]));
    collapseKeep(still, []);
    const disc = grp(cyl(M.red, 0.3, 0.025, [0, 0, 0], 'y', 30), cyl(M.yellow, 0.05, 0.03, [0, 0.01, 0]));
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      const x = Math.cos(a);
      const z = Math.sin(a);
      disc.add(rod([x * 0.26, 0, z * 0.26], [x * 0.26, 0.2, z * 0.26], 0.012, M.yellow), rod([x * 0.26, 0.2, z * 0.26], [0, 0.2, 0], 0.012, M.yellow));
    }
    collapseKeep(disc, []);
    disc.position.set(-0.12, 0.08, 0.02);
    return {
      g: grp(still, disc),
      tick(dt, _t, on) {
        disc.rotation.y += dt * 4 * on;
      }
    };
  })();
  // 새롭고 비싼 첨단 기계 — 화면과 빛이 달린 큰 상자(맞지 않으면 빛이 꺼짐)
  const hitech = ((): Tech => {
    const still = grp(box(M.white, [0.6, 0.56, 0.4], [0, 0.32, 0]), box(M.plasticDark, [0.64, 0.05, 0.44], [0, 0.025, 0]), box(M.plasticDark, [0.34, 0.2, 0.01], [-0.08, 0.42, 0.203]), cyl(M.chrome, 0.05, 0.02, [0.21, 0.46, 0.2], 'z'), cyl(M.chrome, 0.035, 0.02, [0.21, 0.34, 0.2], 'z'), cyl(M.gray, 0.04, 0.2, [0.2, 0.68, -0.08]));
    collapseKeep(still, []);
    const lm = new THREE.MeshBasicMaterial({ color: 0x2a2c30, toneMapped: false });
    const lamps = grp(box(lm, [0.28, 0.02, 0.005], [-0.08, 0.46, 0.21]), box(lm, [0.2, 0.02, 0.005], [-0.12, 0.41, 0.21]), box(lm, [0.24, 0.02, 0.005], [-0.1, 0.36, 0.21]));
    return {
      g: grp(still, lamps),
      tick(_d, t, on) {
        lm.color.setHex(on > 0.5 || Math.sin(t * 9) > 0.93 ? 0x54c8ff : 0x2a2c30);
      }
    };
  })();
  return { roller, pot, straw, bottle, treadle, solar, washer, play, hitech };
}
