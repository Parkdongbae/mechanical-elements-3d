// ★ 공작실 전용 장면: 나무 바닥·벽돌 벽의 작은 공작실, 가운데 받침 위 선반 한 대(주축대·척·공작물·왕복대·가로 이송대·공구대·바이트·어미나사·베드·심압대),
// 칩 받이, 벽의 「보호구 판」(보안경·장갑·머리 — 점검하면 초록), 버니어 캘리퍼스(잴 때 공작물을 문다).
// 방과 떨어진 곳(ORIGIN)에 지어 두고 체험 때만 isolate 로 보인다. 빛은 장면 안에 따로 둔다.
// 막대는 잘 보이게 크게 그린다(VS: 1 mm → 2.5 mm). 공작물은 단면 반지름 배열(PROF)을 LatheGeometry 로 다시 짓는다.
// 공작실 겉모습(방 안 북쪽 벽 앞)에 둘 움직이지 않는 선반도 같은 buildLathe 로 짓는다.

import * as THREE from 'three';
import { type Ctx, canvasTex, tagSheet, rng, C_COLOR, CHIP, Board } from '../common';
import { LATHE } from '../data';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** 장면 자리(방 바깥, 남쪽 멀리) */
export const ORIGIN = new THREE.Vector3(0, 0, 90);
/** 주축 높이 */
export const AX = 1.17;
/** 막대 그림 배율(m / mm) */
export const VS = 0.0025;
/** 척 앞면 x, 막대 끝 x, 깎는 구간 x(왼쪽 끝 — 척 쪽은 조금 남긴다) */
export const CHUCK_X = -0.34;
export const BAR_END = 0.06;
export const CUT_L = -0.27;
/** 단면 조각 수 */
export const NSLICE = 72;
/** 왕복대 쉬는 자리(막대 오른쪽 밖) */
export const CAR_HOME = 0.2;

export interface LatheParts {
  group: THREE.Group;
  /** 척 + 조(돎) */
  chuck: THREE.Group;
  /** 공작물(다시 지음) */
  work: THREE.Mesh;
  /** 왕복대(x 로 움직임) */
  carriage: THREE.Group;
  /** 가로 이송대(z 로 움직임, 왕복대 안) */
  cross: THREE.Group;
  /** 바이트(끝 = cross 좌표 [0, AX, 0] 에서 −z 쪽) */
  bit: THREE.Mesh;
  bitMat: THREE.MeshStandardMaterial;
  /** 손잡이 둘(돎) */
  wheelL: THREE.Object3D;
  wheelR: THREE.Object3D;
  /** 어미나사(돎) */
  lead: THREE.Mesh;
  leadTex: THREE.CanvasTexture;
  /** 척 키(척에 꽂힘) · 베드 위 렌치 */
  key: THREE.Object3D;
  wrench: THREE.Object3D;
  /** 전원등 · 회전수 눈금판 */
  lamp: THREE.MeshStandardMaterial;
  dial: Board;
}

/** 공작물 단면 꼴 → LatheGeometry(축 = x). prof[i] = 반지름 mm(척 앞 CHUCK_X 에서 BAR_END 까지 고르게), rough 는 겉 물결 */
export function workGeometry(prof: Float32Array, rough: Float32Array | null): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const n = prof.length;
  const x0 = CHUCK_X - 0.05;
  pts.push(new THREE.Vector2(0, x0));
  pts.push(new THREE.Vector2(prof[0]! * VS, x0));
  for (let i = 0; i < n; i++) {
    const x = CHUCK_X + ((BAR_END - CHUCK_X) * i) / (n - 1);
    const r = prof[i]! + (rough ? rough[i]! : 0);
    pts.push(new THREE.Vector2(r * VS, x));
  }
  pts.push(new THREE.Vector2(0, BAR_END));
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.rotateZ(-Math.PI / 2);
  geo.rotateX(Math.PI);
  geo.computeVertexNormals();
  return geo;
}

/** 선반 한 대. live 면 움직이는 부품을 따로 둔다(장면용), 아니면 모두 한 묶음(방 안 겉모습용) */
export function buildLathe(c: Ctx, live: boolean): LatheParts {
  const M = c.M;
  const g = new THREE.Group();
  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const bx = (parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material = M.paint): THREE.Mesh => add(parent, new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  const cy = (parent: THREE.Object3D, r: number, len: number, x: number, y: number, z: number, mat: THREE.Material, axis: 'x' | 'y' | 'z' = 'x', seg = 18): THREE.Mesh => {
    const geo = new THREE.CylinderGeometry(r, r, len, seg);
    if (axis === 'x') geo.rotateZ(Math.PI / 2);
    else if (axis === 'z') geo.rotateX(Math.PI / 2);
    return add(parent, geo, mat, x, y, z);
  };
  // ── 받침 장 둘 + 칩 받이 + 베드 ──
  for (const x of [-0.56, 0.56]) bx(g, 0.36, 0.8, 0.46, x, 0.4, 0, M.paint);
  bx(g, 1.5, 0.04, 0.5, 0, 0.82, 0, M.steelDark);
  for (const sz of [-1, 1]) bx(g, 1.5, 0.06, 0.02, 0, 0.86, sz * 0.24, M.steelDark);
  bx(g, 1.48, 0.12, 0.28, 0.02, 0.92, -0.02, M.iron);
  for (const zz of [-0.1, 0.06]) bx(g, 1.48, 0.03, 0.05, 0.02, 0.995, zz, M.steel);
  // ── 주축대(왼쪽) ──
  bx(g, 0.34, 0.36, 0.36, -0.59, 1.16, -0.02, M.paint);
  bx(g, 0.3, 0.04, 0.32, -0.59, 1.36, -0.02, M.steelDark);
  // 주축 통
  cy(g, 0.05, 0.06, -0.39, AX, 0, M.steel);
  // 전원 단추 판 + 등
  bx(g, 0.12, 0.08, 0.01, -0.5, 1.06, 0.165, M.ironDark);
  const lamp = new THREE.MeshStandardMaterial({ color: 0x3a2a1a, emissive: 0xff4a2a, emissiveIntensity: 0, roughness: 0.3 });
  add(g, new THREE.SphereGeometry(0.016, 12, 10), lamp, -0.53, 1.06, 0.172);
  cy(g, 0.016, 0.02, -0.47, 1.06, 0.175, M.red, 'z', 12);
  // 회전수 눈금판(앞면) — 그림판
  const dial = new Board(256, 256, 0.13, 0.13, () => undefined, 0.6);
  dial.mesh.position.set(-0.66, 1.22, 0.162);
  g.add(dial.mesh);
  // ── 척(돎): 몸 + 조 셋 ──
  const chuck = new THREE.Group();
  chuck.position.set(CHUCK_X - 0.04, AX, 0);
  g.add(chuck);
  cy(chuck, 0.09, 0.08, 0, 0, 0, M.steel, 'x', 28);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    const j = bx(chuck, 0.03, 0.05, 0.03, 0.045, Math.cos(a) * 0.065, Math.sin(a) * 0.065, M.steelDark);
    j.rotation.x = -a;
  }
  // 척 키(척 위쪽 구멍에 꽂힘) — T 자
  const key = new THREE.Group();
  key.position.set(CHUCK_X - 0.04, AX + 0.09, 0.02);
  g.add(key);
  cy(key, 0.007, 0.1, 0, 0.05, 0, M.chrome, 'y', 8);
  cy(key, 0.008, 0.12, 0, 0.1, 0, M.chrome, 'z', 8);
  // ── 공작물 ──
  const prof = new Float32Array(NSLICE).fill(15);
  const workTex = canvasTex(256, 64, (q) => {
    const gr = q.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, '#d9dde2');
    gr.addColorStop(0.5, '#9aa0a8');
    gr.addColorStop(1, '#d9dde2');
    q.fillStyle = gr;
    q.fillRect(0, 0, 256, 64);
    q.fillStyle = 'rgba(40,46,56,.35)';
    q.fillRect(0, 28, 256, 6);
  });
  workTex.wrapS = workTex.wrapT = THREE.RepeatWrapping;
  const workMat = new THREE.MeshStandardMaterial({ map: workTex, metalness: 0.85, roughness: 0.32 });
  const work = new THREE.Mesh(workGeometry(prof, null), workMat);
  work.position.y = AX;
  g.add(work);
  // ── 심압대(오른쪽, 움직이지 않음) ──
  bx(g, 0.18, 0.16, 0.22, 0.6, 1.09, -0.02, M.paint);
  cy(g, 0.022, 0.1, 0.48, AX, 0, M.steel);
  add(g, new THREE.ConeGeometry(0.022, 0.04, 14).rotateZ(Math.PI / 2), M.steel, 0.41, AX, 0);
  cy(g, 0.05, 0.012, 0.74, AX, 0, M.ironDark, 'x', 16);
  // ── 어미나사(베드 앞 아래, 돎) ──
  const leadTex = canvasTex(128, 32, (q) => {
    q.fillStyle = '#7d848c';
    q.fillRect(0, 0, 128, 32);
    q.strokeStyle = '#3a3f45';
    q.lineWidth = 5;
    for (let k = -32; k < 160; k += 12) {
      q.beginPath();
      q.moveTo(k, 0);
      q.lineTo(k + 14, 32);
      q.stroke();
    }
  });
  leadTex.wrapS = leadTex.wrapT = THREE.RepeatWrapping;
  leadTex.repeat.set(40, 1);
  const lead = cy(g, 0.014, 1.3, 0.04, 0.9, 0.15, new THREE.MeshStandardMaterial({ map: leadTex, metalness: 0.7, roughness: 0.4 }), 'x', 10);
  lead.geometry.rotateY(0);
  // 어미나사의 무늬가 축을 따라 돌게: UV 를 축 방향(x)·둘레로 쓴다
  // ── 왕복대(x) ──
  const carriage = new THREE.Group();
  carriage.position.x = CAR_HOME;
  g.add(carriage);
  bx(carriage, 0.2, 0.05, 0.36, 0, 1.035, -0.02, M.paint);
  // 에이프런(앞) + 왼쪽 손잡이(길이)
  bx(carriage, 0.2, 0.16, 0.04, 0, 0.93, 0.18, M.paint);
  const wheelL = new THREE.Group();
  wheelL.position.set(-0.07, 0.93, 0.21);
  carriage.add(wheelL);
  wheelLook(wheelL, 0.05, M);
  // ── 가로 이송대(z) + 오른쪽 손잡이(깊이) + 공구대 + 바이트 ──
  const cross = new THREE.Group();
  carriage.add(cross);
  bx(cross, 0.12, 0.04, 0.22, 0, 1.08, 0.12, M.steel);
  bx(cross, 0.02, 0.02, 0.1, 0, 1.08, 0.27, M.steelDark);
  const wheelR = new THREE.Group();
  wheelR.position.set(0, 1.08, 0.33);
  cross.add(wheelR);
  wheelLook(wheelR, 0.04, M, 'z');
  // 공구대
  bx(cross, 0.07, 0.07, 0.07, 0, 1.135, 0.1, M.steelDark);
  // 바이트: 끝이 cross 좌표 z = 0 (cross.position.z 로 막대 겉에 맞춘다)
  const bitMat = new THREE.MeshStandardMaterial({ color: 0xe4c25a, metalness: 0.7, roughness: 0.35, emissive: 0xff3a10, emissiveIntensity: 0 });
  const bitGeo = new THREE.BoxGeometry(0.016, 0.016, 0.12);
  bitGeo.translate(0, 0, 0.06);
  const tipGeo = new THREE.ConeGeometry(0.012, 0.03, 4);
  tipGeo.rotateX(-Math.PI / 2);
  tipGeo.translate(0, 0, -0.012);
  const bit = new THREE.Mesh(mergeGeometries([bitGeo.toNonIndexed(), tipGeo.toNonIndexed()], false)!, bitMat);
  bit.position.set(0, AX, 0.004);
  cross.add(bit);
  // ── 베드 위 렌치(점검에서 치움) ──
  const wrench = new THREE.Group();
  wrench.position.set(0.38, 1.02, 0.0);
  g.add(wrench);
  bx(wrench, 0.16, 0.012, 0.025, 0, 0, 0, M.chrome);
  bx(wrench, 0.03, 0.012, 0.05, 0.08, 0, 0.0, M.chrome);
  if (!live) {
    g.traverse((o) => o.updateMatrix());
  }
  return { group: g, chuck, work, carriage, cross, bit, bitMat, wheelL, wheelR, lead, leadTex, key, wrench, lamp, dial };
}

/** 손잡이 바퀴(축 x 또는 z): 테 + 살 + 손잡이 */
function wheelLook(parent: THREE.Object3D, r: number, M: Ctx['M'], axis: 'x' | 'z' = 'z'): void {
  const geos: THREE.BufferGeometry[] = [];
  const rim = new THREE.TorusGeometry(r, r * 0.12, 6, 24);
  geos.push(rim.toNonIndexed());
  for (let k = 0; k < 3; k++) {
    const s = new THREE.BoxGeometry(r * 2, r * 0.12, r * 0.12);
    s.rotateZ((k * Math.PI) / 3);
    geos.push(s.toNonIndexed());
  }
  const h = new THREE.CylinderGeometry(r * 0.12, r * 0.12, r * 0.8, 6);
  h.rotateX(Math.PI / 2);
  h.translate(r * 0.85, 0, r * 0.4);
  geos.push(h.toNonIndexed());
  const m = new THREE.Mesh(mergeGeometries(geos, false)!, M.chrome);
  if (axis === 'x') m.rotation.y = Math.PI / 2;
  parent.add(m);
}

export interface LatheScene {
  group: THREE.Group;
  lathe: LatheParts;
  /** 쇳밥 */
  chips: THREE.InstancedMesh;
  /** 보호구 판(보안경·장갑·머리 — 점검 칸) */
  gear: Board;
  /** 캘리퍼스(잴 때) */
  caliper: THREE.Group;
  caliperJaw: THREE.Object3D;
  /** 부품 이름표(앞을 봄) */
  tags: THREE.Mesh;
}

export function buildLatheScene(c: Ctx): LatheScene {
  const g = new THREE.Group();
  g.name = 'mc:latheRoom';
  g.position.copy(ORIGIN);
  g.visible = false;
  const M = c.M;
  // 바닥(나무 널빤지)
  const floorTex = canvasTex(512, 512, (q) => {
    const r = rng(8);
    for (let row = 0; row < 16; row++) {
      let x = -r() * 120;
      while (x < 512) {
        const len = 90 + r() * 120;
        const v = 0.85 + r() * 0.2;
        q.fillStyle = `rgb(${Math.round(180 * v)},${Math.round(136 * v)},${Math.round(92 * v)})`;
        q.fillRect(x, row * 32, len, 32);
        q.fillStyle = 'rgba(60,35,15,.45)';
        q.fillRect(x + len - 1, row * 32, 2, 32);
        x += len;
      }
      q.fillStyle = 'rgba(60,35,15,.4)';
      q.fillRect(0, row * 32 + 31, 512, 1.5);
    }
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(3, 3);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 7), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.75 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  g.add(floor);
  // 뒷벽(벽돌) + 옆벽(회벽)
  const brick = c.P.get('mc:brickShop', () => new THREE.MeshStandardMaterial({ color: 0xa8573c, roughness: 0.92 }));
  const back = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.2), brick);
  back.position.set(0, 2.1, -2.4);
  g.add(back);
  for (const sx of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 4.2), M.plaster);
    w.rotation.y = -sx * (Math.PI / 2);
    w.position.set(sx * 4.4, 2.1, 0);
    g.add(w);
  }
  // 바닥 노란 안전선(선반 둘레)
  const lineM = c.P.get('mc:safeLine', () => new THREE.MeshStandardMaterial({ color: 0xe8b923, roughness: 0.6 }));
  for (const [w, d, x, z] of [
    [2.2, 0.05, 0, 0.62],
    [2.2, 0.05, 0, -0.62],
    [0.05, 1.29, -1.1, 0],
    [0.05, 1.29, 1.1, 0]
  ] as const) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.005, d), lineM);
    m.position.set(x, 0.004, z);
    g.add(m);
  }
  // 간판 + 벽 규칙 판
  const signTex = canvasTex(1024, 200, (q) => {
    q.fillStyle = '#231c1a';
    roundRect(q, 0, 0, 1024, 200, 20);
    q.fill();
    q.fillStyle = css(C_COLOR);
    q.fillRect(0, 0, 14, 200);
    q.fillStyle = '#f8f3ef';
    q.font = `900 64px ${FONT}`;
    q.textAlign = 'center';
    q.textBaseline = 'middle';
    q.fillText(LATHE.shopTag, 512, 70);
    q.fillStyle = '#ffd27a';
    q.font = `800 44px ${FONT}`;
    q.fillText(LATHE.wallRule, 512, 150);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.66), new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: c.bright ? 0.45 : 0.7 }));
  sign.position.set(0, 3.05, -2.38);
  g.add(sign);
  // 보호구 판(왼쪽 뒷벽): 보안경·장갑·머리
  const gear = new Board(512, 256, 1.0, 0.5, () => undefined, 0.7);
  gear.mesh.position.set(-2.0, 1.75, -2.37);
  g.add(gear.mesh);
  // 보안경 걸이(판 아래) + 장갑 둔 선반 — 보는 꼴만
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.04, 0.25), M.wood);
  shelf.position.set(-2.0, 1.32, -2.27);
  g.add(shelf);
  // 작업대(오른쪽) + 공구 상자
  const bench = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.6), M.wood);
  top.position.set(2.6, 0.86, -1.9);
  bench.add(top);
  for (const [lx, lz] of [
    [-0.62, -0.24],
    [0.62, -0.24],
    [-0.62, 0.24],
    [0.62, 0.24]
  ] as const) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.84, 0.06), M.woodDark);
    l.position.set(2.6 + lx, 0.42, -1.9 + lz);
    bench.add(l);
  }
  const tb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.22, 0.26), M.red);
  tb.position.set(2.4, 1.0, -1.95);
  bench.add(tb);
  g.add(bench);
  // 빛
  const hemi = new THREE.HemisphereLight(0xfff8ee, 0x40362e, c.bright ? 1.6 : 1.15);
  g.add(hemi);
  const key = new THREE.SpotLight(0xffffff, 220, 0, 0.62, 0.5, 2);
  key.position.set(0.8, 3.6, 2.6);
  key.target.position.set(0, 1.1, 0);
  g.add(key, key.target);
  const fill2 = new THREE.PointLight(0xffe6c4, 24, 0, 1.6);
  fill2.position.set(-2.4, 2.6, 1.4);
  g.add(fill2);
  // 선반
  const lathe = buildLathe(c, true);
  g.add(lathe.group);
  // 쇳밥(작은 고리 조각, 칩 받이에 쌓임)
  const chipGeo = new THREE.TorusGeometry(0.02, 0.005, 4, 10, Math.PI * 1.4);
  const chipMat = new THREE.MeshStandardMaterial({ color: CHIP, metalness: 0.9, roughness: 0.3 });
  const chips = new THREE.InstancedMesh(chipGeo, chipMat, 90);
  chips.count = 0;
  chips.frustumCulled = false;
  g.add(chips);
  // 버니어 캘리퍼스(잴 때만): 어미자 막대 + 고정 턱 + 움직이는 턱(아들자)
  const caliper = new THREE.Group();
  caliper.visible = false;
  const beam = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, 0.34), M.alu);
  beam.position.set(0, 0.17, 0);
  const fixed = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.012), M.alu);
  fixed.position.set(0, 0.11, -0.0);
  caliper.add(beam, fixed);
  const jaw = new THREE.Group();
  const jm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.012), M.alu);
  jm.position.set(0, 0.11, 0);
  const vs = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.022, 0.06), M.steel);
  vs.position.set(0, 0.17, 0.03);
  jaw.add(jm, vs);
  caliper.add(jaw);
  g.add(caliper);
  // 부품 이름표(앞을 봄, 부품 옆 빈자리)
  const L = LATHE.labels;
  const tags = tagSheet(
    [
      { text: L.head, pos: [-0.6, 1.47, 0.12], color: C_COLOR },
      { text: L.chuck, pos: [-0.36, 1.33, 0.2], color: C_COLOR },
      { text: L.work, pos: [-0.12, 1.3, 0.14], color: C_COLOR },
      { text: L.post, pos: [0.26, 1.3, 0.2], color: C_COLOR },
      { text: L.carriage, pos: [0.3, 0.98, 0.36], color: C_COLOR },
      { text: L.lead, pos: [0.42, 0.84, 0.22], color: C_COLOR },
      { text: L.bed, pos: [0.62, 0.99, 0.2], color: C_COLOR },
      { text: L.speed, pos: [-0.66, 1.31, 0.2], color: C_COLOR }
    ],
    0.034
  );
  tags.name = 'mc:latheTags';
  g.add(tags);
  return { group: g, lathe, chips, gear, caliper, caliperJaw: jaw, tags };
}
