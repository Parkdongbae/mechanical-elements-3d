// 관 상징 미니어처(로비 문 옆·준비 중 관 가운데): 자동차·로켓·위성·로봇·뇌·굴착기·배터리, 그리고 지구.
// 로고·엠블럼 없이 실물의 특징(비례·구조)만 살린 코드 모형. 각 모형은 바닥 y = 0 에 선다.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { HallIcon } from '../registry';
import { mergeStatic } from './merge';
import { carPaint, darkMetal, emissive, gloss, rubber, stainless, matte } from './mats';

export interface Mini {
  object: THREE.Group;
  /** 매 프레임(선택) */
  tick?(t: number, dt: number): void;
}

function wheel(r: number, w: number): THREE.Group {
  const g = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.TorusGeometry(r * 0.78, r * 0.24, 14, 32), rubber());
  tire.scale.z = w / (r * 0.48);
  g.add(tire);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.62, w * 0.7, 28), stainless({ rough: 0.2, color: 0xb8bec6 }));
  rim.rotation.x = Math.PI / 2;
  g.add(rim);
  // 바퀴살 5개
  const spokeM = darkMetal({ color: 0x2b3038 });
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(r * 0.12, r * 1.1, w * 0.12), spokeM);
    s.rotation.z = (i / 5) * Math.PI * 2;
    s.position.z = w * 0.36;
    g.add(s);
  }
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.42, r * 0.42, w * 0.2, 24), darkMetal({ color: 0x5a5f66, rough: 0.5 }));
  disc.rotation.x = Math.PI / 2;
  disc.position.z = w * 0.1;
  g.add(disc);
  return g;
}

/** 세단(약 1.2 m 길이): 옆 단면을 밀어 만든 차체 + 유리 지붕 + 바퀴 */
export function miniCar(color = 0xd8262e): Mini {
  const g = new THREE.Group();
  const L = 1.2;
  const W = 0.5;
  const s = new THREE.Shape();
  // 옆 단면(앞 = +x)
  s.moveTo(-0.6, 0.08);
  s.lineTo(0.56, 0.08);
  s.quadraticCurveTo(0.62, 0.1, 0.61, 0.17);
  s.quadraticCurveTo(0.6, 0.23, 0.45, 0.25);
  s.lineTo(0.2, 0.28);
  s.quadraticCurveTo(0.02, 0.42, -0.2, 0.41);
  s.quadraticCurveTo(-0.46, 0.38, -0.58, 0.29);
  s.quadraticCurveTo(-0.62, 0.22, -0.6, 0.08);
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: W - 0.1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 6, curveSegments: 24 }), carPaint(color));
  body.geometry.translate(0, 0, -(W - 0.1) / 2);
  body.castShadow = true;
  g.add(body);
  // 유리(지붕 전체가 유리처럼 보이는 띠)
  const gs = new THREE.Shape();
  gs.moveTo(0.18, 0.285);
  gs.quadraticCurveTo(0.02, 0.405, -0.2, 0.395);
  gs.quadraticCurveTo(-0.42, 0.37, -0.5, 0.3);
  gs.lineTo(0.18, 0.285);
  // 유리 옆면은 차체 옆면(z = ±W/2)보다 3 mm 밖 — 깊이가 같으면 두 옆면이 한 평면에 겹쳐 창이 빨강·검정으로 깜박인다
  const gd = W - 0.054;
  const gl = new THREE.Mesh(new THREE.ExtrudeGeometry(gs, { depth: gd, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 4, curveSegments: 20 }), new THREE.MeshPhysicalMaterial({ color: 0x0b0f15, metalness: 0.5, roughness: 0.05, clearcoat: 1 }));
  gl.geometry.translate(0, 0.012, -gd / 2);
  g.add(gl);
  // 앞·뒤 등 띠
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.018, W * 0.8), emissive(0xffffff, 5));
  head.position.set(0.635, 0.2, 0);
  g.add(head);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, W * 0.9), emissive(0xff1a2a, 4));
  tail.position.set(-0.635, 0.27, 0);
  g.add(tail);
  for (const [x, z] of [
    [0.36, W / 2],
    [0.36, -W / 2],
    [-0.38, W / 2],
    [-0.38, -W / 2]
  ] as const) {
    const w = wheel(0.12, 0.09);
    w.position.set(x, 0.12, z * 0.98);
    if (z < 0) w.rotation.y = Math.PI;
    g.add(w);
  }
  g.scale.setScalar(L / 1.2);
  mergeStatic(g);
  return { object: g };
}

/** 스타십(슈퍼 헤비 + 우주선, 지름:높이 = 9:124 → 높이 1.7 m 에 지름 약 0.12 m) */
export function miniRocket(): Mini {
  const g = new THREE.Group();
  const Hh = 1.7;
  const r = (Hh * 9) / 124 / 2;
  const st = stainless({ rough: 0.24 });
  const boosterH = Hh * (71 / 124);
  const shipH = Hh - boosterH;
  const booster = new THREE.Mesh(new THREE.CylinderGeometry(r, r, boosterH, 36), st);
  booster.position.y = boosterH / 2 + 0.06;
  g.add(booster);
  // 용접선(가는 고리 여러 줄)
  const seamM = darkMetal({ color: 0x8c939b, rough: 0.5 });
  for (let i = 1; i < 14; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 1.001, 0.0015, 4, 36), seamM);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.06 + (i / 14) * boosterH;
    g.add(ring);
  }
  // 핫 스테이징 고리(어두운 띠)
  const hs = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, 0.04, 36), darkMetal({ color: 0x24282e }));
  hs.position.y = boosterH + 0.06;
  g.add(hs);
  // 그리드 핀 4개
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.006), darkMetal({ color: 0x3a3f46 }));
    fin.position.set(Math.cos(a) * (r + 0.025), boosterH - 0.02, Math.sin(a) * (r + 0.025));
    fin.rotation.y = -a + Math.PI / 2;
    g.add(fin);
  }
  // 우주선 몸통 + 둥근 코
  const shipY = boosterH + 0.08;
  const bodyH = shipH * 0.72;
  const ship = new THREE.Mesh(new THREE.CylinderGeometry(r, r, bodyH, 36), st);
  ship.position.y = shipY + bodyH / 2;
  g.add(ship);
  const nosePts: THREE.Vector2[] = [];
  for (let i = 0; i <= 16; i++) {
    const k = i / 16;
    nosePts.push(new THREE.Vector2(r * Math.sqrt(Math.max(0, 1 - k * k)) * (1 - 0.15 * k), k * shipH * 0.28));
  }
  const nose = new THREE.Mesh(new THREE.LatheGeometry(nosePts, 36), st);
  nose.position.y = shipY + bodyH;
  g.add(nose);
  // 배 쪽 검은 타일(반쪽)
  const tiles = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.004, r * 1.004, bodyH, 24, 1, true, Math.PI / 2, Math.PI), matte(0x121316, 0.7));
  tiles.position.y = ship.position.y;
  g.add(tiles);
  // 플랩 4개(앞 2 작게, 뒤 2 크게)
  const flapM = darkMetal({ color: 0x2a2d33 });
  for (const [y, w, h] of [
    [shipY + bodyH * 0.9, 0.035, 0.09],
    [shipY + bodyH * 0.12, 0.05, 0.16]
  ] as const) {
    for (const sx of [-1, 1]) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.006), flapM);
      f.position.set(sx * (r + w / 2), y, -r * 0.3);
      g.add(f);
    }
  }
  // 엔진 빛
  const glow = new THREE.Mesh(new THREE.CircleGeometry(r * 0.85, 24), emissive(0xffa040, 3));
  glow.rotation.x = Math.PI / 2;
  glow.position.y = 0.058;
  g.add(glow);
  // 받침(발사대 고리)
  const mount = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.6, r * 1.9, 0.06, 32), darkMetal({ color: 0x30353c }));
  mount.position.y = 0.03;
  g.add(mount);
  mergeStatic(g);
  return { object: g };
}

let cellTex: THREE.CanvasTexture | null = null;
function solarTexture(): THREE.CanvasTexture {
  if (cellTex) return cellTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const x = c.getContext('2d')!;
  x.fillStyle = '#0d1a33';
  x.fillRect(0, 0, 256, 64);
  x.strokeStyle = '#5c7fb8';
  x.lineWidth = 1;
  for (let i = 0; i <= 32; i++) {
    x.beginPath();
    x.moveTo(i * 8, 0);
    x.lineTo(i * 8, 64);
    x.stroke();
  }
  for (let j = 0; j <= 8; j++) {
    x.beginPath();
    x.moveTo(0, j * 8);
    x.lineTo(256, j * 8);
    x.stroke();
  }
  cellTex = new THREE.CanvasTexture(c);
  cellTex.colorSpace = THREE.SRGBColorSpace;
  cellTex.userData.keep = true;
  return cellTex;
}

/** 스타링크형 위성: 납작한 몸체 + 한 장짜리 긴 태양 전지판. 공중에서 천천히 돈다 */
export function miniSatellite(): Mini {
  const g = new THREE.Group();
  const holder = new THREE.Group();
  holder.position.y = 0.9;
  g.add(holder);
  const bodyM = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.85, roughness: 0.3 });
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.05, 0.26, 2, 0.012), bodyM);
  holder.add(body);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.006, 0.22), new THREE.MeshStandardMaterial({ color: 0xcfa84a, metalness: 1, roughness: 0.35 }));
  top.position.y = 0.028;
  holder.add(top);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 8), darkMetal());
  arm.rotation.z = Math.PI / 2;
  arm.position.x = 0.32;
  holder.add(arm);
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 0.008, 0.26),
    new THREE.MeshStandardMaterial({ map: solarTexture(), metalness: 0.6, roughness: 0.25, emissive: 0x0b1f4a, emissiveIntensity: 0.4 })
  );
  panel.position.x = 0.89;
  panel.rotation.x = 0.35;
  holder.add(panel);
  // 레이저 단자(빛 점)
  const laser = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), emissive(0x40f0ff, 6));
  laser.position.set(-0.25, 0.0, 0.0);
  holder.add(laser);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.84, 8), darkMetal({ color: 0x40454c }));
  post.position.y = 0.44;
  g.add(post);
  mergeStatic(holder);
  return {
    object: g,
    tick(t) {
      holder.rotation.y = t * 0.35;
      holder.position.y = 0.9 + Math.sin(t * 1.3) * 0.03;
    }
  };
}

/** 사람 모양 로봇(은회색, 로고 없음, 키 약 1.0 m 모형) */
export function miniRobot(): Mini {
  const g = new THREE.Group();
  const shell = gloss(0xdde2e8, 0.25);
  const joint = darkMetal({ color: 0x1b1e23, rough: 0.35 });
  const face = new THREE.MeshPhysicalMaterial({ color: 0x050608, metalness: 0.6, roughness: 0.08, clearcoat: 1 });
  const cap = (r: number, l: number, m: THREE.Material): THREE.Mesh => new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 6, 14), m);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 18), shell);
  head.scale.set(0.9, 1.05, 1);
  head.position.y = 0.92;
  g.add(head);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.068, 24, 12, Math.PI * 0.15, Math.PI * 0.7, Math.PI * 0.3, Math.PI * 0.32), face);
  visor.position.set(0, 0.92, 0.012);
  g.add(visor);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.05, 12), joint);
  neck.position.y = 0.83;
  g.add(neck);
  const chest = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.24, 0.14, 4, 0.05), shell);
  chest.position.y = 0.7;
  g.add(chest);
  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.08, 16), joint);
  waist.position.y = 0.55;
  g.add(waist);
  const hips = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.09, 0.12, 3, 0.035), shell);
  hips.position.y = 0.48;
  g.add(hips);
  for (const sx of [-1, 1]) {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.04, 14, 10), joint);
    sh.position.set(sx * 0.16, 0.77, 0);
    g.add(sh);
    const ua = cap(0.032, 0.12, shell);
    ua.position.set(sx * 0.17, 0.67, 0);
    g.add(ua);
    const fa = cap(0.028, 0.12, shell);
    fa.position.set(sx * 0.17, 0.52, 0.02);
    fa.rotation.x = -0.15;
    g.add(fa);
    const hand = new THREE.Mesh(new RoundedBoxGeometry(0.04, 0.07, 0.05, 2, 0.015), joint);
    hand.position.set(sx * 0.17, 0.43, 0.035);
    g.add(hand);
    const th = cap(0.042, 0.15, shell);
    th.position.set(sx * 0.07, 0.35, 0);
    g.add(th);
    const kn = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), joint);
    kn.position.set(sx * 0.07, 0.24, 0.01);
    g.add(kn);
    const sn = cap(0.036, 0.13, shell);
    sn.position.set(sx * 0.07, 0.13, 0);
    g.add(sn);
    const foot = new THREE.Mesh(new RoundedBoxGeometry(0.07, 0.035, 0.13, 2, 0.012), joint);
    foot.position.set(sx * 0.07, 0.018, 0.025);
    g.add(foot);
  }
  mergeStatic(g, [head, visor]);
  return {
    object: g,
    tick(t) {
      head.rotation.y = Math.sin(t * 0.6) * 0.4;
      visor.rotation.y = head.rotation.y;
    }
  };
}

/** 뇌 모형(반투명 보라) + 동전 크기 이식 장치와 실 */
export function miniBrain(): Mini {
  const g = new THREE.Group();
  const geo = new THREE.IcosahedronGeometry(0.32, 5);
  const p = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = v.clone().normalize();
    // 주름: 여러 방향 사인 무늬 + 좌우 반구 사이 홈
    const fold = Math.sin(n.x * 22 + Math.sin(n.y * 9) * 2) * Math.sin(n.y * 19 + n.z * 7) * 0.025 + Math.sin(n.z * 26 + n.x * 5) * 0.012;
    const groove = Math.exp(-Math.pow(n.x * 9, 2)) * 0.05 * Math.max(0, n.y + 0.3);
    v.copy(n).multiplyScalar(0.32 + fold - groove);
    v.y *= 0.82;
    v.z *= 1.18;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xc89cff, roughness: 0.35, metalness: 0, transparent: true, opacity: 0.62, emissive: 0x6a2fd0, emissiveIntensity: 0.45, clearcoat: 0.6, depthWrite: false, side: THREE.DoubleSide });
  const brain = new THREE.Mesh(geo, mat);
  brain.position.y = 0.55;
  g.add(brain);
  // 신경 반짝임(빛 점 여러 개)
  const pts = new THREE.BufferGeometry();
  const arr = new Float32Array(120 * 3);
  for (let i = 0; i < 120; i++) {
    v.randomDirection().multiplyScalar(0.12 + Math.random() * 0.16);
    arr.set([v.x, v.y * 0.8 + 0.55, v.z * 1.15], i * 3);
  }
  pts.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const dots = new THREE.Points(pts, new THREE.PointsMaterial({ color: 0xe8c8ff, size: 0.02, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  g.add(dots);
  // 이식 장치(동전) + 실
  const chip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.016, 28), stainless({ rough: 0.15 }));
  chip.position.set(0.05, 0.84, -0.02);
  chip.rotation.z = -0.2;
  g.add(chip);
  const threadM = emissive(0xf0d8ff, 2);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.05, 0.83, -0.02),
      new THREE.Vector3(0.05 + Math.cos(a) * 0.06, 0.8, -0.02 + Math.sin(a) * 0.06),
      new THREE.Vector3(0.05 + Math.cos(a) * 0.1, 0.7, -0.02 + Math.sin(a) * 0.1)
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 10, 0.002, 4), threadM));
  }
  mergeStatic(g, [brain, dots]);
  return {
    object: g,
    tick(t) {
      brain.rotation.y = t * 0.25;
      dots.rotation.y = t * 0.25;
      (dots.material as THREE.PointsMaterial).opacity = 0.55 + 0.45 * Math.abs(Math.sin(t * 3.1));
    }
  };
}

/** 터널 굴착기(TBM): 원통 방패 + 앞 커터 헤드(돌아감) + 뒤 받침 */
export function miniBorer(): Mini {
  const g = new THREE.Group();
  const R = 0.3;
  const orange = new THREE.MeshStandardMaterial({ color: 0xe0761c, metalness: 0.55, roughness: 0.4 });
  const shield = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.7, 40), orange);
  shield.rotation.z = Math.PI / 2;
  shield.position.set(0, R + 0.02, 0);
  g.add(shield);
  for (const x of [-0.2, 0.05, 0.3]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(R + 0.005, 0.012, 6, 40), darkMetal({ color: 0x2c2f35 }));
    band.rotation.y = Math.PI / 2;
    band.position.set(x, R + 0.02, 0);
    g.add(band);
  }
  const head = new THREE.Group();
  head.position.set(0.37, R + 0.02, 0);
  g.add(head);
  const face = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.98, R * 0.9, 0.06, 40), darkMetal({ color: 0x3c4047, rough: 0.5 }));
  face.rotation.z = Math.PI / 2;
  head.add(face);
  const spokeM = stainless({ rough: 0.35 });
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.03, R * 1.9, 0.04), spokeM);
    sp.rotation.x = (i / 6) * Math.PI;
    sp.position.x = 0.04;
    head.add(sp);
    for (let k = 1; k <= 3; k++) {
      const cut = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.015, 14), stainless({ rough: 0.2 }));
      cut.rotation.z = Math.PI / 2;
      const a = (i / 6) * Math.PI;
      const rr = (k / 3.4) * R;
      cut.position.set(0.07, Math.cos(a) * rr, Math.sin(a) * rr);
      head.add(cut);
    }
  }
  const hub = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.1, 20), stainless({ rough: 0.2 }));
  hub.rotation.z = -Math.PI / 2;
  hub.position.x = 0.09;
  head.add(hub);
  // 뒤 받침 수레
  const gantry = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.34), darkMetal({ color: 0x3a3f46 }));
  gantry.position.set(-0.6, 0.2, 0);
  g.add(gantry);
  for (const x of [-0.78, -0.42])
    for (const z of [-0.14, 0.14]) {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 16), rubber());
      wh.rotation.x = Math.PI / 2;
      wh.position.set(x, 0.06, z);
      g.add(wh);
    }
  const conveyor = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.03, 0.1), darkMetal({ color: 0x24272c }));
  conveyor.position.set(-0.4, 0.38, 0);
  conveyor.rotation.z = -0.25;
  g.add(conveyor);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), emissive(0xffc060, 6));
  lamp.position.set(-0.2, R * 2 + 0.03, 0);
  g.add(lamp);
  mergeStatic(head);
  mergeStatic(g, [head]);
  return {
    object: g,
    tick(t) {
      head.rotation.x = t * 1.4;
    }
  };
}

/** 원통 배터리 셀 묶음 + 충전 막대(빛) */
export function miniBattery(): Mini {
  const g = new THREE.Group();
  const wrap = new THREE.MeshPhysicalMaterial({ color: 0x1d2b22, roughness: 0.3, clearcoat: 1, metalness: 0.2 });
  const capM = stainless({ rough: 0.18 });
  const band = emissive(0x3fe07a, 3.5);
  const cells: [number, number][] = [[0, 0]];
  for (let i = 0; i < 6; i++) cells.push([Math.cos((i / 6) * Math.PI * 2) * 0.19, Math.sin((i / 6) * Math.PI * 2) * 0.19]);
  const bars: THREE.Mesh[] = [];
  cells.forEach(([x, z], i) => {
    const h = 0.62;
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, h, 32), wrap);
    c.position.set(x, h / 2 + 0.02, z);
    g.add(c);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.09, 0.03, 32), capM);
    top.position.set(x, h + 0.035, z);
    g.add(top);
    const nub = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.025, 16), capM);
    nub.position.set(x, h + 0.06, z);
    g.add(nub);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.091, 0.006, 6, 32), band);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, 0.1 + (i % 3) * 0.16, z);
    g.add(ring);
    bars.push(ring);
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.35, 0.03, 40), darkMetal({ color: 0x23272d }));
  base.position.y = 0.015;
  g.add(base);
  mergeStatic(g, bars);
  return {
    object: g,
    tick(t) {
      bars.forEach((b, i) => {
        b.position.y = 0.06 + ((t * 0.25 + i * 0.13) % 1) * 0.56;
      });
    }
  };
}

export function miniFor(icon: HallIcon, color: number): Mini {
  switch (icon) {
    case 'car':
      return miniCar(color);
    case 'rocket':
      return miniRocket();
    case 'satellite':
      return miniSatellite();
    case 'robot':
      return miniRobot();
    case 'brain':
      return miniBrain();
    case 'borer':
      return miniBorer();
    case 'battery':
      return miniBattery();
  }
}

// ───────── 지구 ─────────

function hash(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x: number, y: number, px: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const w = (a: number): number => ((a % px) + px) % px;
  const a = hash(w(xi), yi);
  const b = hash(w(xi + 1), yi);
  const c = hash(w(xi), yi + 1);
  const d = hash(w(xi + 1), yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x: number, y: number, px: number, oct: number): number {
  let s = 0;
  let amp = 0.5;
  let f = 1;
  for (let i = 0; i < oct; i++) {
    s += vnoise(x * f, y * f, px * f) * amp;
    amp *= 0.5;
    f *= 2;
  }
  return s;
}

let earthTex: { map: THREE.CanvasTexture; clouds: THREE.CanvasTexture } | null = null;
/** 코드로 그린 지구 무늬(대륙 모양은 실제 지도가 아닌 지어낸 무늬) */
function earthTextures(): { map: THREE.CanvasTexture; clouds: THREE.CanvasTexture } {
  if (earthTex) return earthTex;
  const W = 512;
  const H = 256;
  const mk = (): [HTMLCanvasElement, CanvasRenderingContext2D, ImageData] => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d')!;
    return [c, g, g.createImageData(W, H)];
  };
  const [c1, g1, im1] = mk();
  const [c2, g2, im2] = mk();
  for (let y = 0; y < H; y++) {
    const lat = (y / H - 0.5) * Math.PI;
    const polar = Math.abs(Math.sin(lat));
    for (let x = 0; x < W; x++) {
      const nx = (x / W) * 6;
      const ny = (y / H) * 3;
      const h = fbm(nx, ny, 6, 5);
      const i = (y * W + x) * 4;
      let r: number;
      let gg: number;
      let b: number;
      if (polar > 0.93 || (polar > 0.82 && h > 0.45)) {
        r = gg = b = 236;
      } else if (h > 0.53) {
        const k = Math.min(1, (h - 0.53) * 5);
        const dry = fbm(nx * 2 + 9, ny * 2, 12, 3);
        r = 52 + k * 70 + dry * 60;
        gg = 96 + k * 30 - dry * 10;
        b = 46 + k * 20;
      } else {
        const d = Math.max(0, 0.53 - h) * 4;
        r = 10 + (1 - d) * 18;
        gg = 40 + (1 - d) * 60;
        b = 96 + (1 - d) * 70;
      }
      im1.data[i] = r;
      im1.data[i + 1] = gg;
      im1.data[i + 2] = b;
      im1.data[i + 3] = 255;
      const cl = fbm(nx * 1.7 + 30, ny * 2.2, 10.2, 4);
      const ca = Math.max(0, cl - 0.56) * 2.6 * (0.6 + 0.4 * Math.abs(Math.sin(lat * 3)));
      im2.data[i] = im2.data[i + 1] = im2.data[i + 2] = 255;
      im2.data[i + 3] = Math.min(255, ca * 255);
    }
  }
  g1.putImageData(im1, 0, 0);
  g2.putImageData(im2, 0, 0);
  const map = new THREE.CanvasTexture(c1);
  map.colorSpace = THREE.SRGBColorSpace;
  const clouds = new THREE.CanvasTexture(c2);
  map.userData.keep = clouds.userData.keep = true;
  earthTex = { map, clouds };
  return earthTex;
}

/** 지구(반지름 r) + 구름 + 대기 빛 테두리 */
export function earth(r: number): Mini {
  const g = new THREE.Group();
  const tx = earthTextures();
  const globe = new THREE.Mesh(new THREE.SphereGeometry(r, 64, 48), new THREE.MeshStandardMaterial({ map: tx.map, roughness: 0.7, metalness: 0, emissive: 0x0a1a3a, emissiveIntensity: 0.35 }));
  g.add(globe);
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(r * 1.012, 64, 48), new THREE.MeshStandardMaterial({ map: tx.clouds, transparent: true, depthWrite: false, roughness: 1, emissive: 0x9ab0d0, emissiveIntensity: 0.15 }));
  g.add(clouds);
  const atm = new THREE.Mesh(
    new THREE.SphereGeometry(r * 1.12, 48, 32),
    new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(0x4aa8ff) } },
      vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 wp = modelMatrix*vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition-wp.xyz); gl_Position = projectionMatrix*viewMatrix*wp; }`,
      fragmentShader: `uniform vec3 uColor; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(max(0.0, 1.0 - abs(dot(normalize(vN), normalize(vV)))), 2.6); gl_FragColor = vec4(uColor * f * 2.2, 1.0); }`,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide
    })
  );
  atm.userData.noAO = true;
  g.add(atm);
  return {
    object: g,
    tick(t) {
      globe.rotation.y = t * 0.08;
      clouds.rotation.y = t * 0.1;
    }
  };
}
