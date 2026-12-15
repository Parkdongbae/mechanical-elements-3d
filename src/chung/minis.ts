// 정주영 박물관 관 상징 미니어처(로비 문 옆·준비 중 관 가운데):
// 굴착기(건설) · 유조선(조선) · 1970년대 패스트백 세단(자동차) · 쇳물 국자(제철) · 네 발 로봇(로보틱스) · 반도체 칩(전자·의료).
// 로고·엠블럼·회사 이름 없이 구조와 비례만 살린 코드 모형. 각 모형은 바닥 y = 0 에 서고, 앞 = +x, 크기는 약 1 m 안.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Mini } from '../musk/kit/minis';
import { mergeStatic } from '../musk/kit/merge';
import { carPaint, darkMetal, emissive, gloss, matte, rubber, stainless } from '../musk/kit/mats';
import { glowSprite } from '../musk/kit/fx';

const rbox = (w: number, h: number, d: number, r: number, seg = 3): THREE.BufferGeometry => new RoundedBoxGeometry(w, h, d, seg, r);

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, shadow = true): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  return m;
}

/** 두 점을 잇는 막대(원기둥) */
function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material, seg = 12): THREE.Mesh {
  const d = b.clone().sub(a);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), seg), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  m.castShadow = true;
  return m;
}

// ───────── 굴착기 ─────────

/** 무한궤도 굴착기(약 0.9 m). 붐·암·버킷이 천천히 움직이고 위 몸체가 조금씩 돈다 */
export function miniExcavator(color = 0xf5c518): Mini {
  const g = new THREE.Group();
  const paint = carPaint(color, { metal: 0.25, rough: 0.38 });
  const dark = darkMetal({ color: 0x2b2f35 });
  const steel = stainless({ color: 0xc8ccd2, rough: 0.2 });
  const tread = rubber(0x1c1d20);
  // 하부: 궤도 두 줄(앞 = +x)
  const base = new THREE.Group();
  for (const z of [-0.19, 0.19]) {
    base.add(mesh(rbox(0.7, 0.15, 0.13, 0.065, 4), tread, 0, 0.075, z));
    // 궤도 판 홈(윗면 가로줄)
    for (let i = 0; i < 9; i++) base.add(mesh(new THREE.BoxGeometry(0.018, 0.012, 0.135), dark, -0.28 + i * 0.07, 0.151, z, false));
    // 앞뒤 바퀴(아이들러·스프로킷)와 아래 롤러
    for (const x of [-0.29, 0.29]) {
      const w = mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.137, 20), steel, x, 0.075, z);
      w.rotation.x = Math.PI / 2;
      base.add(w);
    }
    for (const x of [-0.14, 0, 0.14]) {
      const w = mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.137, 14), dark, x, 0.045, z);
      w.rotation.x = Math.PI / 2;
      base.add(w);
    }
  }
  base.add(mesh(new THREE.BoxGeometry(0.42, 0.07, 0.26), dark, 0, 0.1, 0));
  base.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 32), dark, 0, 0.155, 0));
  mergeStatic(base);
  g.add(base);
  // 위 몸체(돈다)
  const upper = new THREE.Group();
  upper.position.y = 0.175;
  g.add(upper);
  upper.add(mesh(rbox(0.5, 0.16, 0.4, 0.035), paint, -0.06, 0.09, 0));
  // 뒤 평형추(검은 띠 + 둥근 뒷면)
  upper.add(mesh(rbox(0.13, 0.17, 0.41, 0.05), dark, -0.29, 0.095, 0));
  // 기관실 덮개 위 배기관
  upper.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 10), dark, -0.16, 0.21, -0.12));
  // 운전실(앞 왼쪽): 노란 틀 + 짙은 유리
  const cab = new THREE.Group();
  cab.position.set(0.09, 0.17, 0.1);
  cab.add(mesh(rbox(0.2, 0.25, 0.17, 0.02), new THREE.MeshPhysicalMaterial({ color: 0x0e1620, metalness: 0.4, roughness: 0.06, clearcoat: 1 }), 0, 0.125, 0));
  cab.add(mesh(new THREE.BoxGeometry(0.215, 0.02, 0.185), paint, 0, 0.255, 0));
  for (const [x, z] of [
    [0.095, 0.08],
    [0.095, -0.08],
    [-0.095, 0.08],
    [-0.095, -0.08]
  ] as const)
    cab.add(mesh(new THREE.BoxGeometry(0.022, 0.25, 0.022), paint, x, 0.125, z));
  upper.add(cab);
  // 붐·암·버킷(앞 오른쪽, z = -0.08)
  const arm = new THREE.Group();
  arm.position.set(0.14, 0.12, -0.08);
  upper.add(arm);
  const boomLen = 0.46;
  const boom = new THREE.Group();
  arm.add(boom);
  // 붐: 굽은 판(옆 단면을 밀어 만듦)
  const bs = new THREE.Shape();
  bs.moveTo(0, -0.03);
  bs.quadraticCurveTo(0.2, 0.24, boomLen, 0.2);
  bs.lineTo(boomLen, 0.26);
  bs.quadraticCurveTo(0.18, 0.32, -0.02, 0.04);
  bs.closePath();
  const boomMesh = mesh(new THREE.ExtrudeGeometry(bs, { depth: 0.07, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 16 }), paint, 0, 0, -0.035);
  boom.add(boomMesh);
  // 붐 실린더
  boom.add(rod(new THREE.Vector3(0.02, -0.04, 0.045), new THREE.Vector3(0.2, 0.17, 0.045), 0.012, steel));
  boom.add(rod(new THREE.Vector3(0.02, -0.04, -0.045), new THREE.Vector3(0.2, 0.17, -0.045), 0.012, steel));
  const stick = new THREE.Group();
  stick.position.set(boomLen, 0.23, 0);
  boom.add(stick);
  stick.add(mesh(rbox(0.06, 0.36, 0.055, 0.015), paint, 0, -0.17, 0));
  stick.add(rod(new THREE.Vector3(-0.03, 0.05, 0), new THREE.Vector3(-0.04, -0.2, 0), 0.01, steel));
  const bucket = new THREE.Group();
  bucket.position.set(0, -0.34, 0);
  stick.add(bucket);
  // 버킷: 국자 모양 단면 + 이빨 5개
  const ks = new THREE.Shape();
  ks.moveTo(0, 0.02);
  ks.lineTo(0.03, 0.03);
  ks.quadraticCurveTo(0.1, -0.02, 0.07, -0.1);
  ks.lineTo(0.12, -0.12);
  ks.quadraticCurveTo(0.02, -0.14, -0.03, -0.06);
  ks.closePath();
  const bk = mesh(new THREE.ExtrudeGeometry(ks, { depth: 0.11, bevelEnabled: false, curveSegments: 12 }), dark, 0, 0, -0.055);
  bucket.add(bk);
  for (let i = 0; i < 5; i++) {
    const tooth = mesh(new THREE.ConeGeometry(0.008, 0.03, 6), steel, 0.13, -0.12, -0.044 + i * 0.022);
    tooth.rotation.z = -Math.PI / 2;
    bucket.add(tooth);
  }
  // 경광등
  const beacon = mesh(new THREE.SphereGeometry(0.014, 12, 8), emissive(0xffa21a, 4), 0.09, 0.455, 0.14, false);
  upper.add(beacon);
  return {
    object: g,
    tick(t) {
      const k = Math.sin(t * 0.7);
      upper.rotation.y = Math.sin(t * 0.25) * 0.35;
      boom.rotation.z = 0.05 + k * 0.12;
      stick.rotation.z = -0.35 - k * 0.25;
      bucket.rotation.z = -0.2 + Math.sin(t * 0.7 + 0.8) * 0.45;
      (beacon.material as THREE.MeshStandardMaterial).emissiveIntensity = 2 + Math.max(0, Math.sin(t * 6)) * 5;
    }
  };
}

// ───────── 유조선 ─────────

/** 대형 유조선(약 1.1 m — 실제 길이 약 330 m 의 1/300 쯤): 물에 반쯤 잠긴 선체, 뒤쪽 선실·굴뚝, 갑판 배관 */
export function miniTanker(seaColor = 0x1d5c8c): Mini {
  const g = new THREE.Group();
  const L = 1.1;
  const B = 0.18;
  const hull = new THREE.Shape();
  // 위에서 본 모양(x = 길이, y = 폭): 네모난 고물(뒤), 둥근 이물(앞)
  hull.moveTo(-L / 2, -B / 2 + 0.02);
  hull.quadraticCurveTo(-L / 2, -B / 2, -L / 2 + 0.03, -B / 2);
  hull.lineTo(L / 2 - 0.2, -B / 2);
  hull.bezierCurveTo(L / 2 - 0.06, -B / 2, L / 2, -B * 0.2, L / 2, 0);
  hull.bezierCurveTo(L / 2, B * 0.2, L / 2 - 0.06, B / 2, L / 2 - 0.2, B / 2);
  hull.lineTo(-L / 2 + 0.03, B / 2);
  hull.quadraticCurveTo(-L / 2, B / 2, -L / 2, B / 2 - 0.02);
  hull.closePath();
  const ext = (depth: number): THREE.ExtrudeGeometry => {
    const e = new THREE.ExtrudeGeometry(hull, { depth, bevelEnabled: false, curveSegments: 18 });
    e.rotateX(-Math.PI / 2); // 밀어낸 방향(z) → 위(y)
    return e;
  };
  const red = matte(0x8e3b2a, 0.6);
  const black = new THREE.MeshStandardMaterial({ color: 0x1a2230, metalness: 0.3, roughness: 0.45 });
  const deck = matte(0x4f6b52, 0.7);
  const lower = mesh(ext(0.05), red, 0, 0, 0);
  g.add(lower);
  const upperHull = new THREE.Mesh(ext(0.06), [deck, black]);
  upperHull.position.y = 0.05;
  upperHull.castShadow = true;
  g.add(upperHull);
  // 흘수선 흰 띠(선체보다 1 mm 밖)
  const band = new THREE.Mesh(ext(0.006), matte(0xe9ecef, 0.5));
  band.scale.set(1.01, 1, 1.045);
  band.position.y = 0.047;
  g.add(band);
  // 갑판 배관(가운데 줄) + 매니폴드
  const pipeM = stainless({ color: 0xb7bcc3, rough: 0.3 });
  const pipe = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.72, 8), pipeM, 0.02, 0.118, 0);
  pipe.rotation.z = Math.PI / 2;
  g.add(pipe);
  for (const z of [-0.03, 0.03]) {
    const p2 = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.72, 6), pipeM, 0.02, 0.116, z);
    p2.rotation.z = Math.PI / 2;
    g.add(p2);
  }
  g.add(mesh(new THREE.BoxGeometry(0.03, 0.02, 0.16), pipeM, 0.02, 0.12, 0));
  // 화물 탱크 해치(줄지어)
  for (let i = 0; i < 7; i++) g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 12), matte(0x6f8a72), -0.22 + i * 0.09, 0.114, 0.055));
  // 뒤 선실(흰 상자 + 창 띠 + 굴뚝)
  const white = gloss(0xf1f3f5, 0.35);
  g.add(mesh(rbox(0.11, 0.1, 0.16, 0.008), white, -0.44, 0.16, 0));
  g.add(mesh(rbox(0.08, 0.05, 0.15, 0.006), white, -0.45, 0.235, 0));
  g.add(mesh(new THREE.BoxGeometry(0.116, 0.012, 0.166), new THREE.MeshPhysicalMaterial({ color: 0x0b1018, metalness: 0.5, roughness: 0.05, clearcoat: 1 }), -0.44, 0.19, 0));
  g.add(mesh(new THREE.BoxGeometry(0.086, 0.01, 0.156), new THREE.MeshPhysicalMaterial({ color: 0x0b1018, metalness: 0.5, roughness: 0.05, clearcoat: 1 }), -0.45, 0.245, 0));
  g.add(mesh(new THREE.BoxGeometry(0.03, 0.06, 0.05), matte(0xc9472b, 0.5), -0.5, 0.29, 0));
  g.add(mesh(new THREE.BoxGeometry(0.034, 0.012, 0.054), black, -0.5, 0.323, 0));
  // 앞 돛대
  g.add(mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.12, 8), white, 0.47, 0.17, 0));
  // 바다(투명 판)
  const sea = new THREE.Mesh(
    new THREE.BoxGeometry(L + 0.06, 0.042, 0.3),
    new THREE.MeshPhysicalMaterial({ color: seaColor, metalness: 0.1, roughness: 0.15, transparent: true, opacity: 0.7, clearcoat: 1 })
  );
  sea.position.y = 0.021;
  sea.renderOrder = 1;
  mergeStatic(g, [sea]);
  g.add(sea);
  // 뱃머리 물결
  const wake = glowSprite(0xffffff, 0.12, 0.35);
  wake.position.set(L / 2 + 0.01, 0.055, 0);
  g.add(wake);
  return {
    object: g,
    tick(t) {
      (wake.material as THREE.SpriteMaterial).opacity = 0.25 + Math.sin(t * 2) * 0.1;
    }
  };
}

// ───────── 1970년대 패스트백 세단 ─────────

function carWheel(r: number, w: number): THREE.Group {
  const g = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.TorusGeometry(r * 0.76, r * 0.25, 12, 28), rubber());
  tire.scale.z = w / (r * 0.5);
  g.add(tire);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.56, r * 0.56, w * 0.72, 24), stainless({ rough: 0.18, color: 0xd5d9de }));
  rim.rotation.x = Math.PI / 2;
  g.add(rim);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.22, r * 0.22, w * 0.8, 16), darkMetal({ color: 0x3a3f46 }));
  cap.rotation.x = Math.PI / 2;
  g.add(cap);
  return g;
}

/** 1970년대 패스트백 4도어(약 1.0 m, 실물 비례 길이 3,970 mm : 폭 1,558 mm : 높이 1,360 mm 를 1/4 로) */
export function miniPony(color = 0xe8742a): Mini {
  const g = new THREE.Group();
  const L = 0.99;
  const W = 0.39;
  const paint = carPaint(color, { metal: 0.35, rough: 0.3 });
  // 차체 옆 단면(앞 = +x) — 낮은 보닛, 각진 앞뒤, 허리선 0.215
  const s = new THREE.Shape();
  s.moveTo(-L / 2 + 0.01, 0.07);
  s.lineTo(L / 2 - 0.02, 0.07);
  s.lineTo(L / 2, 0.1);
  s.lineTo(L / 2, 0.19);
  s.lineTo(L / 2 - 0.03, 0.205);
  s.lineTo(0.2, 0.218);
  s.lineTo(-0.35, 0.222);
  s.lineTo(-L / 2 + 0.01, 0.215);
  s.lineTo(-L / 2, 0.19);
  s.lineTo(-L / 2, 0.1);
  s.closePath();
  const bodyD = W - 0.04;
  const body = mesh(new THREE.ExtrudeGeometry(s, { depth: bodyD, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.016, bevelSegments: 4, curveSegments: 8 }), paint, 0, 0, -bodyD / 2);
  g.add(body);
  // 바퀴 집 홈(검은 반원판, 차체 옆면보다 2 mm 밖)
  const archM = darkMetal({ color: 0x101215, rough: 0.6 });
  const front = 0.305;
  const rear = -0.28;
  for (const x of [front, rear]) {
    for (const sz of [-1, 1]) {
      const a = new THREE.Mesh(new THREE.CircleGeometry(0.088, 24, 0, Math.PI), archM);
      a.position.set(x, 0.072, sz * (W / 2 + 0.002));
      if (sz < 0) a.rotation.y = Math.PI;
      g.add(a);
    }
  }
  // 유리 집: 앞유리 → 지붕 → 완만하게 내려가는 뒤(패스트백)
  const gs = new THREE.Shape();
  gs.moveTo(0.19, 0.216);
  gs.lineTo(0.05, 0.338);
  gs.lineTo(-0.2, 0.338);
  gs.lineTo(-0.43, 0.224);
  gs.closePath();
  const gd = W - 0.1;
  const cabinGlass = new THREE.MeshPhysicalMaterial({ color: 0x0c1118, metalness: 0.5, roughness: 0.05, clearcoat: 1 });
  const cabin = mesh(new THREE.ExtrudeGeometry(gs, { depth: gd, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.014, bevelSegments: 3 }), cabinGlass, 0, 0, -gd / 2);
  g.add(cabin);
  // 지붕판·기둥(차체 색)
  const roof = new THREE.Shape();
  roof.moveTo(0.055, 0.335);
  roof.lineTo(-0.2, 0.335);
  roof.lineTo(-0.205, 0.352);
  roof.lineTo(0.06, 0.352);
  roof.closePath();
  const rd = gd + 0.03;
  g.add(mesh(new THREE.ExtrudeGeometry(roof, { depth: rd, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2 }), paint, 0, 0, -rd / 2));
  for (const sz of [-1, 1]) {
    const z = sz * (gd / 2 + 0.022);
    g.add(rod(new THREE.Vector3(0.19, 0.22, z), new THREE.Vector3(0.05, 0.345, z), 0.009, paint, 8));
    g.add(rod(new THREE.Vector3(-0.07, 0.222, z), new THREE.Vector3(-0.07, 0.345, z), 0.01, paint, 8));
    g.add(rod(new THREE.Vector3(-0.2, 0.345, z), new THREE.Vector3(-0.43, 0.228, z), 0.011, paint, 8));
  }
  // 앞: 검은 그릴 + 네모 전조등 + 크롬 범퍼
  const chrome = stainless({ color: 0xe1e4e8, rough: 0.12 });
  g.add(mesh(new THREE.BoxGeometry(0.012, 0.055, W * 0.62), darkMetal({ color: 0x15171a }), L / 2 + 0.012, 0.16, 0));
  for (const sz of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.012, 0.04, 0.06), emissive(0xfff6e0, 3, 0xffffff), L / 2 + 0.017, 0.162, sz * 0.14));
  g.add(mesh(rbox(0.03, 0.025, W + 0.02, 0.01), chrome, L / 2 + 0.008, 0.095, 0));
  g.add(mesh(rbox(0.03, 0.025, W + 0.02, 0.01), chrome, -L / 2 - 0.008, 0.095, 0));
  // 뒤: 빨간 등 두 개
  for (const sz of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.012, 0.035, 0.08), emissive(0xff2a2a, 2.5, 0x550000), -L / 2 - 0.012, 0.165, sz * 0.13));
  // 옆 장식 선(크롬, 옆면 2 mm 밖)
  for (const sz of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.62, 0.006, 0.004), chrome, 0.02, 0.165, sz * (W / 2 + 0.003)));
  // 바퀴
  for (const x of [front, rear]) {
    for (const sz of [-1, 1]) {
      const w = carWheel(0.074, 0.06);
      w.position.set(x, 0.074, sz * (W / 2 - 0.008));
      g.add(w);
    }
  }
  mergeStatic(g);
  return { object: g };
}

// ───────── 쇳물 국자(래들) ─────────

/** 쇳물을 담은 국자(래들)가 받침틀에 걸려 기울어 쇳물을 거푸집에 붓는 모습(약 0.8 m) */
export function miniLadle(color = 0xff5a1f): Mini {
  const g = new THREE.Group();
  const shell = darkMetal({ color: 0x3a3632, rough: 0.55 });
  const frame = darkMetal({ color: 0x2b2f35 });
  const hot = emissive(0xff6a10, 4.5, 0x331000);
  // 받침틀(양쪽 기둥 + 가로대)
  for (const z of [-0.26, 0.26]) {
    g.add(mesh(new THREE.BoxGeometry(0.06, 0.5, 0.05), frame, -0.12, 0.25, z));
    g.add(mesh(new THREE.BoxGeometry(0.3, 0.04, 0.06), frame, -0.12, 0.02, z));
  }
  g.add(mesh(new THREE.BoxGeometry(0.05, 0.04, 0.58), frame, -0.12, 0.02, 0));
  // 국자 몸통(돌림판 단면): 아래가 좁고 위가 넓은 통 + 입구 테
  const ladle = new THREE.Group();
  ladle.position.set(-0.12, 0.42, 0);
  g.add(ladle);
  const prof = [new THREE.Vector2(0.0, -0.2), new THREE.Vector2(0.15, -0.2), new THREE.Vector2(0.17, -0.18), new THREE.Vector2(0.2, 0.12), new THREE.Vector2(0.215, 0.13), new THREE.Vector2(0.215, 0.15), new THREE.Vector2(0.19, 0.15), new THREE.Vector2(0.175, -0.16), new THREE.Vector2(0.0, -0.16)];
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), shell);
  body.castShadow = true;
  ladle.add(body);
  // 띠(보강 링) — 몸통 바깥 2 mm
  for (const y of [-0.1, 0.03]) {
    const rr = 0.17 + ((y + 0.18) / 0.3) * 0.03 + 0.006;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.008, 6, 40), frame);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    ladle.add(ring);
  }
  // 귀(축) — 받침틀에 걸림
  for (const z of [-1, 1]) {
    const tr = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 14), stainless({ color: 0x9aa0a8 }), 0, 0, z * 0.235);
    tr.rotation.x = Math.PI / 2;
    ladle.add(tr);
  }
  // 부리(따르는 곳)
  ladle.add(mesh(new THREE.BoxGeometry(0.08, 0.03, 0.08), shell, 0.22, 0.13, 0));
  const TILT = 0.35;
  ladle.rotation.z = -TILT; // 앞(+x)으로 기울어 붓는다
  // 쇳물 면: 국자가 기울어도 액체 면은 수평 — 기운 통을 수평으로 자른 타원, 부리 바로 아래 높이
  const LEVEL = 0.47;
  const h = (LEVEL - ladle.position.y) / Math.cos(TILT);
  const melt = new THREE.Mesh(new THREE.CircleGeometry(0.176, 40), hot);
  melt.rotation.x = -Math.PI / 2;
  melt.scale.x = 1 / Math.cos(TILT);
  melt.position.set(ladle.position.x + h * Math.sin(TILT), LEVEL, 0);
  g.add(melt);
  // 쇳물 줄기(부리 끝에서 거푸집까지) — 부리 끝의 월드 자리를 계산
  ladle.updateMatrix();
  const lipW = new THREE.Vector3(0.26, 0.13, 0).applyMatrix4(ladle.matrix);
  const moldX = lipW.x + 0.04;
  const stream = rod(new THREE.Vector3(lipW.x, lipW.y - 0.01, 0), new THREE.Vector3(lipW.x + 0.025, 0.1, 0), 0.013, emissive(0xffa040, 6, 0x401000), 10);
  stream.castShadow = false;
  g.add(stream);
  // 거푸집(쇳물이 차오르는 네모 틀)
  g.add(mesh(new THREE.BoxGeometry(0.22, 0.1, 0.2), shell, moldX, 0.05, 0));
  const moldHot = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.16), emissive(0xff5a10, 3.5, 0x220800));
  moldHot.rotation.x = -Math.PI / 2;
  moldHot.position.set(moldX, 0.102, 0);
  g.add(moldHot);
  const glow = glowSprite(color, 0.6, 0.55);
  glow.position.set(lipW.x + 0.02, 0.22, 0);
  g.add(glow);
  mergeStatic(g, [melt, moldHot, stream, glow]);
  return {
    object: g,
    tick(t) {
      const f = 0.85 + Math.sin(t * 9) * 0.08 + Math.sin(t * 23) * 0.05;
      (melt.material as THREE.MeshStandardMaterial).emissiveIntensity = 4.5 * f;
      (stream.material as THREE.MeshStandardMaterial).emissiveIntensity = 6 * f;
      (glow.material as THREE.SpriteMaterial).opacity = 0.45 * f;
    }
  };
}

// ───────── 네 발 로봇 ─────────

/** 네 발 로봇(약 0.7 m): 몸통 + 다리 4개(엉덩이·무릎 관절), 대각선 두 발씩 걷는 제자리걸음 */
export function miniQuadruped(color = 0x8fb3d9): Mini {
  const g = new THREE.Group();
  const shellM = gloss(0xe7ebf0, 0.3);
  const accent = carPaint(color, { metal: 0.4, rough: 0.3 });
  const joint = darkMetal({ color: 0x23272d, rough: 0.35 });
  const BODY_Y = 0.345;
  const body = new THREE.Group();
  body.position.y = BODY_Y;
  g.add(body);
  body.add(mesh(rbox(0.52, 0.13, 0.22, 0.045), shellM, 0, 0, 0));
  body.add(mesh(rbox(0.46, 0.02, 0.23, 0.008), accent, 0, 0.059, 0));
  body.add(mesh(rbox(0.3, 0.04, 0.12, 0.015), joint, -0.02, 0.08, 0));
  // 머리 쪽 센서(짙은 유리 + 빛 점)
  body.add(mesh(rbox(0.06, 0.07, 0.16, 0.02), joint, 0.27, 0, 0));
  const eyeM = emissive(0x6fd3ff, 4);
  for (const z of [-0.045, 0.045]) body.add(mesh(new THREE.SphereGeometry(0.012, 12, 8), eyeM, 0.3, 0.005, z, false));
  // 다리: 엉덩이 → 윗다리 → 무릎 → 아랫다리 → 발
  const legs: { hip: THREE.Group; knee: THREE.Group; phase: number }[] = [];
  const UP = 0.17;
  const LOW = 0.18;
  for (const [x, z, ph] of [
    [0.19, 0.12, 0],
    [0.19, -0.12, Math.PI],
    [-0.19, 0.12, Math.PI],
    [-0.19, -0.12, 0]
  ] as const) {
    const hip = new THREE.Group();
    hip.position.set(x, -0.02, z);
    body.add(hip);
    hip.add(mesh(new THREE.SphereGeometry(0.042, 16, 12), joint));
    hip.add(mesh(rbox(0.066, UP, 0.056, 0.022), accent, 0, -UP / 2, 0));
    const knee = new THREE.Group();
    knee.position.y = -UP;
    hip.add(knee);
    knee.add(mesh(new THREE.SphereGeometry(0.032, 14, 10), joint));
    knee.add(mesh(rbox(0.04, LOW, 0.04, 0.015), shellM, 0, -LOW / 2, 0));
    knee.add(mesh(new THREE.SphereGeometry(0.028, 12, 10), rubber(0x202226), 0, -LOW, 0));
    legs.push({ hip, knee, phase: ph });
  }
  const set = (t: number): void => {
    for (const l of legs) {
      const s = Math.sin(t * 3 + l.phase);
      const lift = Math.max(0, s);
      l.hip.rotation.z = 0.55 + s * 0.12;
      l.knee.rotation.z = -1.05 - lift * 0.35;
    }
    body.position.y = BODY_Y - 0.004 + Math.abs(Math.cos(t * 3)) * 0.008;
  };
  set(0);
  return { object: g, tick: (t) => set(t) };
}

// ───────── 반도체 칩 ─────────

function traceTexture(color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const x = c.getContext('2d')!;
  x.fillStyle = '#0b2a2a';
  x.fillRect(0, 0, 512, 512);
  x.strokeStyle = color;
  x.lineCap = 'round';
  // 칩 둘레에서 바깥으로 뻗는 배선(직각으로 꺾인 금속선)
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < 10; i++) {
      const k = -0.36 + i * 0.08;
      x.save();
      x.translate(256, 256);
      x.rotate((side * Math.PI) / 2);
      x.lineWidth = 3;
      x.beginPath();
      x.moveTo(k * 256, -120);
      x.lineTo(k * 256, -150 - (i % 3) * 18);
      x.lineTo(k * 256 * 1.7, -200 - (i % 3) * 14);
      x.lineTo(k * 256 * 1.7, -250);
      x.stroke();
      x.fillStyle = color;
      x.beginPath();
      x.arc(k * 256 * 1.7, -200 - (i % 3) * 14, 5, 0, Math.PI * 2);
      x.fill();
      x.restore();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function waferTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const x = c.getContext('2d')!;
  const gr = x.createLinearGradient(0, 0, 512, 512);
  gr.addColorStop(0, '#7f8fb8');
  gr.addColorStop(0.35, '#c6b6e8');
  gr.addColorStop(0.6, '#8fd3d0');
  gr.addColorStop(1, '#6a7aa8');
  x.fillStyle = gr;
  x.fillRect(0, 0, 512, 512);
  x.strokeStyle = 'rgba(20,24,40,0.55)';
  x.lineWidth = 2;
  for (let i = 0; i <= 16; i++) {
    x.beginPath();
    x.moveTo(i * 32, 0);
    x.lineTo(i * 32, 512);
    x.moveTo(0, i * 32);
    x.lineTo(512, i * 32);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 반도체: 기판 위 칩(다리 48개) + 뒤에 세운 웨이퍼(작은 칩 격자) — 약 0.7 m */
export function miniChip(color = 0x14b8a6): Mini {
  const g = new THREE.Group();
  const boardTex = traceTexture('#d9b45a');
  const board = mesh(new THREE.BoxGeometry(0.62, 0.035, 0.62), new THREE.MeshStandardMaterial({ map: boardTex, metalness: 0.4, roughness: 0.45 }), 0, 0.0175, 0);
  g.add(board);
  const chip = mesh(rbox(0.26, 0.045, 0.26, 0.008), new THREE.MeshStandardMaterial({ color: 0x15181d, metalness: 0.2, roughness: 0.55 }), 0, 0.041 + 0.0225, 0);
  g.add(chip);
  // 다리(금색): 네 변 × 12
  const pinM = stainless({ color: 0xd9b45a, rough: 0.25 });
  const pins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.008, 0.008, 0.05), pinM, 48);
  const m4 = new THREE.Matrix4();
  let n = 0;
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < 12; i++) {
      const k = -0.105 + i * 0.019;
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (side * Math.PI) / 2);
      const p = new THREE.Vector3(k, 0.0395, 0.145).applyQuaternion(q);
      m4.compose(p, q, new THREE.Vector3(1, 1, 1));
      pins.setMatrixAt(n++, m4);
    }
  }
  pins.castShadow = true;
  g.add(pins);
  // 칩 윗면 가운데 표시(빛나는 네모 — 회사 표시 아님)
  const die = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.11), emissive(color, 2.5, 0x062a26));
  die.rotation.x = -Math.PI / 2;
  die.position.set(0, chip.position.y + 0.024, 0);
  g.add(die);
  // 뒤에 세운 웨이퍼 + 받침
  const wafer = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.008, 64), new THREE.MeshPhysicalMaterial({ map: waferTexture(), metalness: 0.9, roughness: 0.18, clearcoat: 1, iridescence: 0.6 }), -0.2, 0.3, 0);
  wafer.rotation.z = Math.PI / 2;
  wafer.rotation.y = 0.0;
  g.add(wafer);
  g.add(mesh(new THREE.BoxGeometry(0.06, 0.06, 0.16), darkMetal(), -0.2, 0.065, 0));
  mergeStatic(g, [die, pins]);
  return {
    object: g,
    tick(t) {
      (die.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.8 + Math.sin(t * 2.2) * 0.8;
    }
  };
}
