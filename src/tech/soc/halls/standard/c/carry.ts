// standard-carry 「물을 나르고, 빛을 들이고, 물을 끌어올려요」 — 넓은 받침 위 작은 모형 셋(왼쪽 ㄱ 물 굴리는 통 · 가운데 ㄴ 페트병 전등 · 오른쪽 ㄷ 밟는 펌프).
// ㄱ 줄을 가운데 구멍에 걸고 끌면 통이 굴러(굴러간 거리 = 반지름 × 돈 각도) 우물에서 마을 길 표지까지 간다. 줄을 안 걸고 끌면 실패.
// ㄴ 지붕 단면에 꽂힌 병: 물 3분의 2 · 꼭 막기 · 해(밤 ↔ 낮) — 셋이 맞으면 병이 빛나고 방 바닥에 빛이 퍼진다(빛 화살표: 둥근 위쪽에서 모이고 물속에서 꺾여 흩어짐).
// ㄷ 밟는 펌프: 「밟기」마다 페달이 번갈아 오르내리고 실린더 속 피스톤이 움직여, 땅속 물이 파이프로 올라와 밭 도랑으로 흐른다. 「기다리기」는 실패.
// 사람 모습은 없다(줄은 스스로 당겨지는 것처럼). 글은 data.ts 의 CARRY 만 쓴다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { noteEl } from '../../../../shared/note';
import {
  type Ctx,
  type Part,
  type View,
  TagBag,
  frame,
  world,
  frontView,
  focusFit,
  Exp,
  infoInto,
  hangPhotos,
  addStation,
  standPos,
  stationHook,
  tabRow,
  levelRow,
  resultLine,
  row,
  btn,
  el,
  box,
  cyl,
  rod,
  tagSheet,
  Marker,
  Timeline,
  collapseKeep,
  rigid,
  ease,
  C_COLOR
} from '../common';
import { CARRY, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';

const T = CARRY.exp;
const L = CARRY.labels;

// ㄱ 물 굴리는 통
const R = 0.075; // 통 반지름(m, 모형)
const RI = 0.024; // 가운데 구멍 반지름
const DL = 0.1; // 통 길이(축 방향 z)
const X0 = -1.1; // 우물 앞 출발
const X1 = -0.58; // 마을 길 표지 앞 도착
const PZ = 0.14; // 길 z
const TRIP = 100; // 우물 → 마을 거리(체험용 m)
const ROLL_V = 0.2; // 굴러가는 빠르기(m/s, 모형)
// ㄴ 페트병 전등
const BZ = -0.12; // 병 z
const RY = 0.43; // 지붕 높이
const B0 = 0.25; // 병 바닥 y
const WH = 0.16; // 물 3분의 2 높이
const DAY = 60; // 해 눈금 60 이상이면 낮(체험용)
// ㄷ 밟는 펌프
const PX = 0.86;
const FZ = 0.06; // 땅 앞면(단면) z
const GY = 0.2; // 땅 윗면 y
const HY = 0.43; // 페달 경첩 y
const HZ = -0.3; // 페달 경첩 z
const ARM = 0.36; // 경첩에서 피스톤 막대까지
const STEPS_OK = 3;

const bake = (ms: THREE.Mesh[]): THREE.BufferGeometry =>
  mergeGeometries(
    ms.map((m) => {
      m.updateMatrix();
      const geo = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix);
      m.geometry.dispose();
      return geo;
    })
  )!;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, CARRY.title, CARRY.part, 1.0);
  const g = f.g;
  const M = c.M;
  const rope = c.P.get('sc:rope', () => new THREE.MeshStandardMaterial({ color: 0xcfae72, metalness: 0, roughness: 0.85 }));
  const roomIn = c.P.get('sc:carryRoom', () => new THREE.MeshStandardMaterial({ color: 0x6b5e52, metalness: 0, roughness: 0.9 }));
  const deep = c.P.get('sc:waterDeep', () => new THREE.MeshStandardMaterial({ color: 0x2f74c4, metalness: 0.1, roughness: 0.25, emissive: 0x0d2a4a, emissiveIntensity: 0.4 }));
  const keep: THREE.Object3D[] = [];
  const own: THREE.Material[] = [];
  const add = <O extends THREE.Object3D>(o: O, moving = false): O => {
    g.add(o);
    if (moving) keep.push(o);
    return o;
  };

  // ───── ㄱ 물 굴리는 통 ─────
  add(box(M.earth, [0.8, 0.012, 0.2], [-0.84, 0.006, PZ]));
  add(box(M.sand, [0.8, 0.004, 0.02], [-0.84, 0.014, PZ + 0.11]));
  // 우물(돌 둘레 + 물)
  const wellX = -1.13;
  const wellZ = -0.2;
  const well = add(new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.06, 0), new THREE.Vector2(0.09, 0), new THREE.Vector2(0.09, 0.1), new THREE.Vector2(0.06, 0.1), new THREE.Vector2(0.06, 0)], 20), M.gray));
  well.position.set(wellX, 0, wellZ);
  const wellWater = new THREE.Mesh(new THREE.CircleGeometry(0.06, 20), M.water);
  wellWater.rotation.x = -Math.PI / 2;
  wellWater.position.set(wellX, 0.07, wellZ);
  add(wellWater);
  // 마을 길 표지(기둥 + 빈 판)와 작은 집
  add(box(M.woodDark, [0.025, 0.3, 0.025], [-0.5, 0.15, -0.1]));
  add(box(M.woodLight, [0.2, 0.1, 0.015], [-0.5, 0.29, -0.09]));
  add(box(M.clay, [0.12, 0.06, 0.1], [-0.38, 0.03, -0.2]));
  add(box(M.clayDark, [0.13, 0.012, 0.11], [-0.38, 0.066, -0.2]));
  // 통(구르는 묶음 rollG 는 옮기기만, 안의 drum 이 돈다)
  const rollG = add(new THREE.Group(), true);
  rollG.position.set(X0, R, PZ);
  const drum = new THREE.Group();
  const lathe = new THREE.LatheGeometry(
    [new THREE.Vector2(RI, -DL / 2), new THREE.Vector2(R - 0.008, -DL / 2), new THREE.Vector2(R, -DL / 2 + 0.008), new THREE.Vector2(R, DL / 2 - 0.008), new THREE.Vector2(R - 0.008, DL / 2), new THREE.Vector2(RI, DL / 2), new THREE.Vector2(RI, -DL / 2)],
    28
  );
  lathe.rotateX(Math.PI / 2);
  drum.add(new THREE.Mesh(lathe, M.blue));
  // 도는 것이 보이게 테에 흰 띠 둘
  drum.add(box(M.white, [0.02, 0.006, DL + 0.004], [0, R, 0]), box(M.white, [0.02, 0.006, DL + 0.004], [0, -R, 0]));
  rollG.add(drum);
  rigid([drum]);
  // 걸린 줄: 구멍을 지나는 줄 + 양 끝에서 앞(+x)으로 모이는 줄 + 손잡이
  const hx = 0.27;
  const hy = 0.06;
  const ropeOn = new THREE.Mesh(
    bake([
      rod([0, 0, -DL / 2 - 0.012], [0, 0, DL / 2 + 0.012], 0.006, rope),
      rod([0, 0, DL / 2 + 0.012], [hx, hy, 0.012], 0.006, rope),
      rod([0, 0, -DL / 2 - 0.012], [hx, hy, -0.012], 0.006, rope),
      rod([hx, hy, -0.04], [hx, hy, 0.04], 0.01, rope)
    ]),
    rope
  );
  ropeOn.visible = false;
  rollG.add(ropeOn);
  // 풀린 줄(길 위에 놓임)
  const ropeOff = new THREE.Mesh(bake([rod([0.12, 0.006, 0.07], [0.34, 0.006, 0.03], 0.006, rope), rod([0.34, 0.006, -0.01], [0.34, 0.006, 0.07], 0.01, rope)]), rope);
  ropeOff.position.set(X0, 0, PZ);
  add(ropeOff, true);
  // 통과 함께 옮겨 가는 이름표(가운데 구멍 · 줄)
  const rollTags = tagSheet(
    [
      { text: L.hole, pos: [0, 0.26, 0], color: C_COLOR },
      { text: L.rope, pos: [0.25, 0.08, 0.09], color: C_COLOR }
    ],
    0.065
  );
  rollG.add(rollTags);

  // ───── ㄴ 페트병 전등(지붕 단면) ─────
  add(box(M.woodLight, [0.58, 0.01, 0.52], [0, 0.005, -0.08]));
  add(box(roomIn, [0.6, RY, 0.02], [0, RY / 2, -0.33]));
  for (const sx of [-0.3, 0.3]) add(box(roomIn, [0.02, RY, 0.36], [sx, RY / 2, -0.16]));
  add(box(M.steel, [0.68, 0.016, 0.4], [0, RY, -0.15]));
  for (let i = 0; i < 6; i++) add(box(M.steel, [0.012, 0.01, 0.4], [-0.3 + i * 0.12, RY + 0.012, -0.15]));
  // 병(겉 껍데기) — 둥근 위쪽은 지붕 위로 나와 있다
  const prof = [
    [0, B0],
    [0.034, B0],
    [0.034, 0.445],
    [0.03, 0.465],
    [0.021, 0.482],
    [0.013, 0.492],
    [0.013, 0.506]
  ].map(([a, b]) => new THREE.Vector2(a!, b!));
  const shell = new THREE.Mesh(new THREE.LatheGeometry(prof, 24), M.pet);
  shell.position.set(0, 0, BZ);
  shell.renderOrder = 2;
  add(shell);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.005, 6, 20), M.steelDark);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, RY + 0.01, BZ);
  add(collar);
  // 병 속 물(채우면 아래에서 차오른다, 빛나면 스스로 밝아진다)
  const waterMat = (M.water as THREE.MeshStandardMaterial).clone();
  own.push(waterMat);
  const wGeo = new THREE.CylinderGeometry(0.031, 0.031, WH, 20);
  wGeo.translate(0, WH / 2, 0);
  const bWater = new THREE.Mesh(wGeo, waterMat);
  bWater.position.set(0, B0 + 0.002, BZ);
  bWater.scale.y = 0.001;
  bWater.visible = false;
  bWater.renderOrder = 1;
  add(bWater, true);
  // 뚜껑
  const capOn: [number, number, number] = [0, 0.514, BZ];
  const capOff: [number, number, number] = [0.1, RY + 0.017, BZ + 0.04];
  const cap = cyl(M.red, 0.015, 0.018, capOff);
  add(cap, true);
  // 해(밤에는 뒤 벽 아래로 진다)
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xffd23a, toneMapped: false });
  own.push(sunMat);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), sunMat);
  add(sun, true);
  const sunAt = (k: number): [number, number, number] => [-0.2 + 0.04 * k, 0.3 + 0.55 * k, -0.47];
  // 빛 화살표(들어오는 빛: 해 쪽에서 둥근 위쪽으로 모였다가 물속으로 꺾임 / 나가는 빛: 물속에서 흩어져 방 바닥으로)
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xffcf3a, toneMapped: false, transparent: true, opacity: 0.95, depthWrite: false });
  own.push(lightMat);
  const arrowGeo = (pts: [number, number, number][], r: number): THREE.BufferGeometry[] => {
    const segs = pts.slice(0, -1).map((p, i) => rod(p, pts[i + 1]!, r, lightMat, 6));
    const out = [bake(segs)];
    const a = new THREE.Vector3(...pts[pts.length - 2]!);
    const b = new THREE.Vector3(...pts[pts.length - 1]!);
    const cone = new THREE.ConeGeometry(r * 3.2, r * 7, 8).toNonIndexed();
    cone.translate(0, r * 3.5, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    cone.applyMatrix4(new THREE.Matrix4().compose(b, q, new THREE.Vector3(1, 1, 1)));
    out.push(cone);
    return out;
  };
  const sunDay = new THREE.Vector3(...sunAt(1));
  const dome = new THREE.Vector3(0, 0.478, BZ);
  const inParts: THREE.BufferGeometry[] = [];
  for (const o of [-0.026, 0, 0.026]) {
    const st = sunDay.clone().lerp(dome, 0.28).add(new THREE.Vector3(o, 0, o * 0.4));
    const hit = new THREE.Vector3(o * 0.8, 0.478 + Math.abs(o) * 0.2, BZ);
    const bend = new THREE.Vector3(o * 0.25, 0.4, BZ);
    inParts.push(
      ...arrowGeo(
        [
          [st.x, st.y, st.z],
          [hit.x, hit.y, hit.z],
          [bend.x, bend.y, bend.z]
        ],
        0.004
      )
    );
  }
  const lightIn = new THREE.Mesh(mergeGeometries(inParts)!, lightMat);
  lightIn.renderOrder = 4;
  lightIn.visible = false;
  add(lightIn, true);
  const outParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (0.1 + (i / 6) * 0.8); // 앞쪽 반원으로 흩어짐
    const sx = Math.cos(a);
    const sz = Math.sin(a);
    const st: [number, number, number] = [sx * 0.012, 0.36 - (i % 2) * 0.05, BZ + sz * 0.012];
    const mid: [number, number, number] = [sx * 0.05, 0.24, BZ + sz * 0.05];
    const end: [number, number, number] = [sx * 0.22, 0.04, BZ + sz * 0.2 + 0.03];
    outParts.push(...arrowGeo([st, mid, end], 0.0035));
  }
  const lightOut = new THREE.Mesh(mergeGeometries(outParts)!, lightMat);
  lightOut.renderOrder = 4;
  lightOut.visible = false;
  add(lightOut, true);
  // 방 바닥에 퍼진 빛
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xfff0a8, toneMapped: false, transparent: true, opacity: 0, depthWrite: false });
  own.push(glowMat);
  const floorGlow = new THREE.Mesh(new THREE.CircleGeometry(0.25, 32), glowMat);
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.set(0, 0.012, BZ + 0.08);
  floorGlow.visible = false;
  add(floorGlow, true);

  // ───── ㄷ 밟는 펌프(땅 단면) ─────
  add(box(M.earth, [0.68, GY - 0.07, 0.4], [PX + 0.06, 0.07 + (GY - 0.07) / 2, FZ - 0.2]));
  add(box(M.grass, [0.68, 0.008, 0.4], [PX + 0.06, GY + 0.004, FZ - 0.2]));
  add(box(deep, [0.68, 0.07, 0.4], [PX + 0.06, 0.035, FZ - 0.2]));
  // 파이프(유리처럼 속이 보인다) + 위 가로관 + 도랑으로 나가는 관
  const pipe = add(cyl(M.glass, 0.016, 0.23, [PX, 0.02 + 0.115, FZ], 'y', 12));
  pipe.renderOrder = 2;
  add(cyl(M.steel, 0.012, 0.2, [PX, 0.25, FZ], 'x', 10));
  add(cyl(M.steel, 0.011, 0.28, [PX + 0.24, 0.27, FZ], 'x', 10));
  const DX = PX + 0.38;
  add(cyl(M.steel, 0.011, 0.03, [DX, 0.258, FZ], 'y', 10));
  // 도랑(땅 위 홈)과 그 안의 물
  add(box(M.clayDark, [0.1, 0.008, 0.4], [DX, GY + 0.01, FZ - 0.2]));
  for (const sx of [-0.055, 0.055]) add(box(M.earth, [0.012, 0.025, 0.4], [DX + sx, GY + 0.0125, FZ - 0.2]));
  const dGeo = new THREE.BoxGeometry(0.09, 0.008, 0.4);
  dGeo.translate(0, 0, -0.2);
  const ditchW = new THREE.Mesh(dGeo, deep);
  ditchW.position.set(DX, GY + 0.018, FZ);
  ditchW.scale.z = 0.001;
  ditchW.visible = false;
  add(ditchW, true);
  const stream = cyl(deep, 0.008, 0.03, [DX, GY + 0.035, FZ], 'y', 8);
  stream.visible = false;
  add(stream, true);
  // 파이프 속 물(땅속 물에서 위로 차오른다)
  const pGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.23, 10);
  pGeo.translate(0, 0.115, 0);
  const pipeW = new THREE.Mesh(pGeo, deep);
  pipeW.position.set(PX, 0.02, FZ);
  pipeW.scale.y = 0.25;
  pipeW.renderOrder = 1;
  add(pipeW, true);
  // 실린더 둘(유리처럼 속 피스톤이 보인다)
  for (const sx of [-0.07, 0.07]) {
    const cy = add(cyl(M.glass, 0.032, 0.14, [PX + sx, 0.32, FZ], 'y', 16));
    cy.renderOrder = 2;
    add(cyl(M.steelDark, 0.034, 0.012, [PX + sx, 0.252, FZ], 'y', 16));
  }
  // 경첩 틀
  add(box(M.woodDark, [0.26, 0.03, 0.04], [PX, HY - 0.02, HZ]));
  for (const sx of [-0.12, 0.12]) add(box(M.woodDark, [0.03, HY - GY, 0.04], [PX + sx, GY + (HY - GY) / 2, HZ]));
  // 페달 둘(경첩에서 돈다) — 판 + 막대 + 피스톤을 한 덩이로
  const pedals = [-0.07, 0.07].map((sx) => {
    const pg = new THREE.Group();
    pg.position.set(PX + sx, HY, HZ);
    pg.add(box(M.wood, [0.06, 0.016, 0.62], [0, 0.01, 0.3]));
    pg.add(box(M.rubber, [0.062, 0.006, 0.12], [0, 0.021, 0.5]));
    pg.add(rod([0, 0, ARM], [0, -0.1, ARM], 0.005, M.steel));
    pg.add(cyl(M.steelDark, 0.028, 0.012, [0, -0.1, ARM], 'y', 14));
    add(pg, true);
    return pg;
  });
  rigid(pedals);

  // ───── 이름표(부품 · 모형 이름) ─────
  const part = new TagBag(0.065);
  const at = (p: [number, number, number]): [number, number, number] => world(f, p);
  const tg = (text: string, p: [number, number, number]): void => part.add(text, at(p), { yaw: s.yaw, color: C_COLOR });
  tg(L.roller, [-0.84, 0.62, 0.05]);
  tg(L.litre, [-0.84, 0.51, 0.05]);
  tg(L.well, [-1.16, 0.12, -0.08]);
  tg(L.path, [-0.5, 0.42, -0.08]);
  tg(L.bottle, [0.15, 0.7, 0.0]);
  tg(L.dome, [0.15, 0.59, 0.0]);
  tg(L.roof, [0.21, 0.48, 0.08]);
  tg(L.light, [-0.11, 0.68, -0.2]);
  tg(L.pump, [PX + 0.04, 0.66, 0.0]);
  tg(L.pedal, [PX - 0.26, 0.42, 0.42]);
  tg(L.pipe, [PX - 0.2, 0.15, FZ + 0.04]);
  tg(L.ground, [PX - 0.18, 0.04, FZ + 0.04]);
  tg(L.ditch, [DX - 0.04, 0.42, -0.26]);
  part.flush(c.kit.root, 'sc:carry:tags');

  collapseKeep(g, keep);
  hangPhotos(c, s);

  // ───── 체험 상태 ─────
  const marker = new Marker(0.05);
  const tl = new Timeline();
  let fast = 1;
  let demo = false;
  let easy = true;
  let tab = 0;
  const done = [false, false, false];
  // ㄱ
  let hooked = false;
  let rollX = X0;
  let rolling = false;
  // ㄴ
  let water = false;
  let capped = false;
  let sunV = 0;
  let sunTouched = false;
  let lit = 0;
  let fillK = 0;
  // ㄷ
  let steps = 0;
  let phase = 0;
  let pedA = 0;
  let pipeK = 0.25;
  let ditchK = 0;
  let flowT = 0;

  let xc: ExperienceCtx | null = null;
  let pp: ExpPanel | null = null;
  let ui: { res: ReturnType<typeof resultLine>; host: HTMLElement; tabs: ReturnType<typeof tabRow>; meter?: { set(k: number, text?: string): void }; sl?: { set(v: number): void } } | null = null;

  const allOk = (): boolean => done.every(Boolean);
  const okText = (t: string): string => (allOk() ? `${t} ${T.allOk}` : t);
  const finish = (i: number, t: string): void => {
    done[i] = true;
    ui?.tabs.done(i);
    marker.hide();
    ui?.res.set('ok', okText(t));
    if (allOk()) demo = false;
  };
  const isDay = (): boolean => sunV >= DAY;
  const num = (i: number, t: string): string => (easy ? `${'①②③'[i]} ${t}` : t);

  const views: View[] = [
    { pos: at([-0.8, 0.95, 1.6]), target: at([-0.8, 0.14, 0]) },
    { pos: at([0, 0.72, 1.75]), target: at([0, 0.32, -0.12]) },
    { pos: at([PX + 0.05, 0.8, 1.55]), target: at([PX + 0.05, 0.22, -0.05]) }
  ];

  // ㄱ
  const toggleHook = (): void => {
    if (rolling) return;
    hooked = !hooked;
    marker.hide();
    ui?.res.set('', '');
    render();
  };
  const pull = (): void => {
    if (rolling) return;
    if (!hooked) {
      marker.at(rollG, [0, 0, DL / 2 + 0.02]);
      ui?.res.set('bad', T.roller.bad);
      return;
    }
    if (rollX >= X1 - 1e-4) {
      finish(0, T.roller.ok);
      return;
    }
    marker.hide();
    rolling = true;
  };
  // ㄴ
  const evalBottle = (): void => {
    if (isDay() && water && capped) {
      finish(1, T.bottle.ok);
      return;
    }
    if (!sunTouched && !isDay()) {
      ui?.res.set('', '');
      marker.hide();
      return;
    }
    if (!isDay()) {
      marker.at(g, [sunAt(0)[0], RY + 0.08, -0.36]);
      ui?.res.set('bad', T.bottle.night);
    } else if (!water) {
      marker.at(g, [0, 0.33, BZ + 0.06]);
      ui?.res.set('bad', T.bottle.noWater);
    } else {
      marker.at(g, [0, 0.52, BZ + 0.03]);
      ui?.res.set('bad', T.bottle.open);
    }
  };
  const toggleWater = (): void => {
    water = !water;
    evalBottle();
    render();
  };
  const toggleCap = (): void => {
    capped = !capped;
    evalBottle();
    render();
  };
  const setSun = (v: number): void => {
    sunV = v;
    sunTouched = true;
    ui?.sl?.set(v);
    evalBottle();
  };
  // ㄷ
  const step = (): void => {
    steps++;
    phase = phase ? 0 : 1;
    marker.hide();
    pipeK = Math.min(1, 0.25 + steps * 0.38);
    if (pipeK >= 1) flowT = 1.4;
    if (steps >= STEPS_OK) finish(2, T.pump.ok);
    else ui?.res.set('', '');
  };
  const wait = (): void => {
    marker.at(g, [PX, HY + 0.07, 0.42]);
    ui?.res.set('bad', T.pump.bad);
  };

  const setTab = (i: number, cam = true): void => {
    tab = i;
    marker.hide();
    ui?.res.set('', '');
    ui?.tabs.buttons.forEach((b, k) => b.classList.toggle('on', k === i));
    if (cam && xc) focusFit(xc, views[i]!, 1.0);
    render();
  };

  const render = (): void => {
    if (!ui || !pp) return;
    const h = ui.host;
    h.innerHTML = '';
    ui.meter = undefined;
    ui.sl = undefined;
    const r = el('div', 'sc-row');
    h.appendChild(r);
    if (tab === 0) {
      btn(r, hooked ? T.roller.unhook : num(0, T.roller.hook), toggleHook).classList.toggle('sc-on', hooked);
      btn(r, num(1, T.roller.pull), pull, true);
    } else if (tab === 1) {
      btn(r, num(0, T.bottle.fill), toggleWater).classList.toggle('sc-on', water);
      btn(r, num(1, T.bottle.cap), toggleCap).classList.toggle('sc-on', capped);
      h.appendChild(el('div', 'sc-tip', T.bottle.bleach));
      const sl = pp.slider({ label: num(2, T.bottle.sunLabel), min: 0, max: 100, step: 1, value: sunV, ends: T.bottle.sunEnds, format: (v) => (v >= DAY ? T.bottle.sunEnds[1] : T.bottle.sunEnds[0]), onInput: (v) => setSun(v) });
      h.appendChild(sl.el);
      ui.sl = sl;
    } else {
      btn(r, num(0, T.pump.step), step, true);
      btn(r, T.pump.wait, wait);
      const m = pp.meter(T.pump.water);
      h.appendChild(m.el);
      ui.meter = m;
      m.set(ditchK);
    }
  };

  const resetRun = (): void => {
    tl.cancel();
    demo = false;
    done.fill(false);
    hooked = false;
    rolling = false;
    rollX = X0;
    water = false;
    capped = false;
    sunV = 0;
    sunTouched = false;
    steps = 0;
    phase = 0;
    pipeK = 0.25;
    ditchK = 0;
    flowT = 0;
    marker.hide();
    ui?.tabs.buttons.forEach((_b, k) => ui?.tabs.done(k, false));
    setTab(0, false);
  };
  const startDemo = (): void => {
    resetRun();
    demo = true;
    ui?.res.set('info', T.demo);
    tl.add(1.0, () => setTab(0));
    tl.add(1.0, () => toggleHook());
    tl.add(0.8, () => pull());
    tl.add(3.4, () => setTab(1));
    tl.add(1.2, () => toggleWater());
    tl.add(1.0, () => toggleCap());
    for (let k = 1; k <= 10; k++) tl.add(0.12, () => setSun(k * 10));
    tl.add(2.2, () => setTab(2));
    for (let k = 0; k < STEPS_OK; k++) tl.add(1.0, () => step());
  };

  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    tab: (i: number) => setTab(i),
    hook: toggleHook,
    pull,
    water: toggleWater,
    cap: toggleCap,
    sun: setSun,
    step,
    wait,
    demo: startDemo,
    reset: resetRun,
    state: () => ({
      id: s.id,
      tab,
      easy,
      demo,
      hooked,
      rolled: +((rollX - X0) / (X1 - X0)).toFixed(3),
      rollM: +(rollX - X0).toFixed(3),
      angle: +(-drum.rotation.z).toFixed(3),
      radius: R,
      water,
      capped,
      sun: sunV,
      day: isDay(),
      lit: +lit.toFixed(2),
      steps,
      pipe: +pipeK.toFixed(2),
      ditch: +ditchK.toFixed(2),
      done: [...done],
      allOk: allOk(),
      kind: ui?.res.kind() ?? '',
      text: ui?.res.el.textContent ?? ''
    })
  };

  const exp = new Exp({
    title: CARRY.title,
    line: CARRY.line,
    desc: CARRY.desc,
    note: T.note,
    view: frontView(f, 2.9, 1.45, 0.3),
    orbit: [0.7, 4.5],
    build: (x, p) => {
      xc = x;
      pp = p;
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        render();
      });
      p.text(T.how, 'mk-exp-note');
      const tabs = tabRow(p.body, T.tabs, (i) => setTab(i));
      const host = el('div');
      p.body.appendChild(host);
      const res = resultLine(p.body);
      ui = { res, host, tabs };
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, resetRun]
      ]);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'));
      p.body.appendChild(n);
      resetRun();
      stationHook(s.id, hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[s.id], C_COLOR),
    exit: () => {
      resetRun();
      ui = null;
      xc = null;
      pp = null;
      stationHook(s.id, null);
    }
  });
  addStation(c, { id: s.id, title: CARRY.title, pos: standPos(s, 1.05), exp, reach: 2.8, bubbleY: f.top + 1.25, verb: UI.try });

  const sunDim = new THREE.Color(0x3a3f4a);
  const sunLit = new THREE.Color(0xffd23a);
  const pose = (dt: number): void => {
    // ㄱ — 굴러간 거리 = 반지름 × 돈 각도
    if (rolling) {
      rollX = Math.min(X1, rollX + ROLL_V * dt);
      ui?.res.set('info', fill(T.roller.dist, { 남은: Math.round(((X1 - rollX) / (X1 - X0)) * TRIP) }));
      if (rollX >= X1) {
        rolling = false;
        finish(0, T.roller.ok);
      }
    }
    rollG.position.x = rollX;
    drum.rotation.z = -(rollX - X0) / R;
    ropeOn.visible = hooked;
    ropeOff.visible = !hooked;
    ropeOff.position.x = rollX;
    // ㄴ
    fillK = ease(fillK, water ? 1 : 0, dt, 3);
    bWater.visible = fillK > 0.01;
    bWater.scale.y = Math.max(0.001, fillK);
    cap.position.set(...(capped ? capOn : capOff));
    const k = sunV / 100;
    sun.position.set(...sunAt(k));
    sunMat.color.copy(sunDim).lerp(sunLit, Math.min(1, k * 1.25));
    const on = isDay() && water && capped && fillK > 0.6;
    lit = ease(lit, on ? 1 : 0, dt, 4);
    lightIn.visible = isDay();
    lightOut.visible = lit > 0.05;
    floorGlow.visible = lit > 0.02;
    glowMat.opacity = 0.8 * lit;
    waterMat.emissive.setHex(0xffe58a);
    waterMat.emissiveIntensity = 0.12 + 2.2 * lit;
    // ㄷ
    const target = steps === 0 ? 0 : phase ? 0.1 : -0.1;
    pedA = ease(pedA, target, dt, 9);
    pedals[0]!.rotation.x = pedA;
    pedals[1]!.rotation.x = -pedA;
    pipeW.scale.y = ease(pipeW.scale.y, pipeK, dt, 3);
    if (flowT > 0) {
      flowT -= dt;
      ditchK = Math.min(1, ditchK + dt * 0.35);
    }
    stream.visible = flowT > 0;
    ditchW.visible = ditchK > 0.01;
    ditchW.scale.z = Math.max(0.001, ditchK);
    ui?.meter?.set(ditchK);
  };
  pose(0);

  return {
    update(dt0, t) {
      const dt = Math.min(0.1, dt0) * fast;
      tl.update(dt);
      marker.update(t);
      pose(dt);
    },
    dispose() {
      exp.exit();
      for (const m of own) m.dispose();
      stationHook(s.id, null);
    }
  };
}
