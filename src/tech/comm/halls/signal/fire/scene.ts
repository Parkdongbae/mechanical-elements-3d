// ★ 봉수 올리기 전용 장면(signal-beacon-play) — 방과 떨어진 곳(ORIGIN)에 지어 두고 체험 때만 x.isolate 로 보인다. 빛은 장면 안에 따로 둔다.
// 해 질 녘 산등성이 다섯 봉우리(서 → 동: 출발 → 가운데 셋 → 서울)와 봉우리마다 돌 봉수대(아궁이 다섯), 서울 쪽 산 아래 병조 건물.
// 움직이는 것: 아궁이마다 불꽃(밤)·연기(낮), 가운데 봉수대의 안개, 산길을 달리는 사람. 거리·크기는 체험용으로 줄여 그렸다(창에 꼬리표).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, canvasTex, tagSheet, person, FIRE, SMOKE, A_COLOR } from '../common';
import { TEXT } from '../data';
import { FONT } from '../../../../../musk/kit/text';

export const ORIGIN = new THREE.Vector3(0, 0, 80);
/** 봉우리 다섯: [x, 봉우리 높이, z] (장면 좌표) */
export const PEAKS: [number, number, number][] = [
  [-18, 5.4, -2],
  [-9, 7.4, -6],
  [0, 6.4, -3],
  [9, 7.8, -7],
  [18, 4.6, -2]
];
/** 안개가 끼는 봉수대(가운데 셋 중 가운데) */
export const FOG_AT = 2;
/** 병조 건물 자리 */
const OFFICE_POS = new THREE.Vector3(23.5, 0, 3.5);
const STONE_TOP = 0.5; // 봉수대 돌 받침 높이
const CHIM_H = 0.9; // 아궁이(굴뚝) 높이
const CHIM_X = [-0.84, -0.42, 0, 0.42, 0.84];

export interface BeaconScene {
  group: THREE.Group;
  /** 장면 안개·바탕색(낮/밤) — 체험이 들어올 때 장면에 넣고 나갈 때 되돌린다 */
  look(): { color: number; near: number; far: number };
  /** 봉수대 i 의 불 수(0~5)를 바꾼다. dim = 안개 속이라 흐리게 */
  setFires(i: number, n: number, dim?: boolean): void;
  setNight(on: boolean): void;
  setFog(on: boolean): void;
  /** 병조 도장(받은 불 수, 0 이면 지움) */
  setStamp(n: number): void;
  /** 달리는 사람: k = 0~1(안개 낀 봉수대 → 다음 봉수대), null = 숨김 */
  setRunner(k: number | null): void;
  /** 봉수대 i 꼭대기의 장면 좌표(카메라용) */
  peakPos(i: number): THREE.Vector3;
  update(dt: number, t: number): void;
}

/** 결정적 잡음(같은 모양이 매번) */
function wobble(a: number, y: number, seed: number): number {
  return Math.sin(a * 3 + seed) * 0.5 + Math.sin(a * 7 + y * 0.9 + seed * 2.1) * 0.3 + Math.sin(a * 13 + y * 1.7 + seed * 0.7) * 0.2;
}

/** 산 하나: 꼭대기가 평평한(봉수대 자리) 깎은 원뿔 + 결정적 울퉁불퉁 */
function mountainGeo(h: number, R: number, seed: number, flat = 1.9): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [new THREE.Vector2(0, h), new THREE.Vector2(flat, h)];
  const n = 9;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    pts.push(new THREE.Vector2(flat + (R - flat) * t, h * Math.pow(1 - t, 1.45)));
  }
  const g = new THREE.LatheGeometry(pts, 36);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const r = Math.hypot(x, z);
    if (r < flat + 0.05) continue;
    const a = Math.atan2(z, x);
    const k = 1 + 0.13 * wobble(a, y, seed);
    p.setXYZ(i, x * k, y * (1 + 0.04 * wobble(a + 1, y, seed + 3)), z * k);
  }
  g.computeVertexNormals();
  return g;
}

function skyTex(night: boolean): THREE.CanvasTexture {
  return canvasTex(64, 512, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 512);
    if (night) {
      gr.addColorStop(0, '#05070f');
      gr.addColorStop(0.45, '#0f1426');
      gr.addColorStop(0.5, '#1c1a2a');
      gr.addColorStop(1, '#0a0a10');
    } else {
      gr.addColorStop(0, '#3e5a86');
      gr.addColorStop(0.36, '#d79a6a');
      gr.addColorStop(0.5, '#f6c27e');
      gr.addColorStop(1, '#6a5038');
    }
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 512);
  });
}

export function buildBeaconScene(c: Ctx): BeaconScene {
  const g = new THREE.Group();
  g.name = 'signal:beaconScene';
  g.position.copy(ORIGIN);
  g.visible = false;
  c.kit.root.add(g);
  const P = c.P;
  const std = (color: number, rough: number) => new THREE.MeshStandardMaterial({ color, roughness: rough });

  // 하늘(낮·밤 두 그림) + 땅
  const skyDay = skyTex(false);
  const skyNight = skyTex(true);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyDay, side: THREE.BackSide, depthWrite: false, fog: false });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(120, 24, 16), skyMat);
  g.add(sky);
  const groundMat = P.get('sg:bsGround', () => std(0x6a6040, 0.98));
  const ground = new THREE.Mesh(new THREE.CircleGeometry(150, 40), groundMat);
  ground.rotation.x = -Math.PI / 2;
  g.add(ground);

  // 산: 앞 다섯 봉우리(한 메시) + 사이 낮은 둔덕 + 뒤의 먼 산(한 메시)
  const near: THREE.BufferGeometry[] = [];
  PEAKS.forEach(([x, h, z], i) => {
    const m = mountainGeo(h, h * 1.55 + 3.4, i * 1.7 + 0.4);
    m.translate(x, 0, z);
    near.push(m);
  });
  for (let i = 0; i < 4; i++) {
    const [x0, h0, z0] = PEAKS[i]!;
    const [x1, h1, z1] = PEAKS[i + 1]!;
    const m = mountainGeo(Math.min(h0, h1) * 0.45, 5.4, i * 2.3 + 9, 0.6);
    m.translate((x0 + x1) / 2, 0, (z0 + z1) / 2 - 1.2);
    near.push(m);
  }
  const mtMat = P.get('sg:bsMountain', () => std(0x7a7048, 0.95));
  const mts = new THREE.Mesh(mergeGeometries(near, false)!, mtMat);
  g.add(mts);
  const far: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const h = 9 + ((i * 7) % 5) * 2.2;
    const m = mountainGeo(h, h * 1.9 + 5, i * 3.1 + 20, 0.4);
    m.translate(-44 + i * 11, 0, -34 - ((i * 5) % 3) * 4);
    far.push(m);
  }
  const farMat = P.get('sg:bsFar', () => std(0x6a5a64, 0.98));
  g.add(new THREE.Mesh(mergeGeometries(far, false)!, farMat));

  // 봉수대: 돌 받침 + 아궁이 다섯(굴뚝) — 한 메시(돌), 굴뚝 입구는 짙은 돌(한 메시)
  const stoneGeos: THREE.BufferGeometry[] = [];
  const darkGeos: THREE.BufferGeometry[] = [];
  const tops: THREE.Vector3[] = []; // 굴뚝 꼭대기 25곳
  PEAKS.forEach(([x, h, z]) => {
    const base = new THREE.CylinderGeometry(1.25, 1.45, STONE_TOP, 20);
    base.translate(x, h + STONE_TOP / 2, z);
    stoneGeos.push(base);
    for (const dx of CHIM_X) {
      const ch = new THREE.CylinderGeometry(0.16, 0.21, CHIM_H, 10);
      ch.translate(x + dx, h + STONE_TOP + CHIM_H / 2, z);
      stoneGeos.push(ch);
      const mouth = new THREE.CylinderGeometry(0.11, 0.11, 0.02, 10);
      mouth.translate(x + dx, h + STONE_TOP + CHIM_H + 0.005, z);
      darkGeos.push(mouth);
      tops.push(new THREE.Vector3(x + dx, h + STONE_TOP + CHIM_H, z));
    }
  });
  g.add(new THREE.Mesh(mergeGeometries(stoneGeos, false)!, c.M.stone));
  g.add(new THREE.Mesh(mergeGeometries(darkGeos, false)!, c.M.stoneDark));

  // 병조 건물: 돌 기단 + 나무 기둥·벽 + 검은 지붕 + 문
  const off = new THREE.Group();
  off.position.copy(OFFICE_POS);
  const bx = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, rz = 0): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.z = rz;
    off.add(m);
  };
  bx(4.2, 0.5, 2.8, c.M.stone, 0, 0.25, 0);
  bx(3.6, 1.8, 2.0, c.M.hanji, 0, 1.4, 0);
  for (const sx of [-1.75, -0.6, 0.6, 1.75]) bx(0.16, 2.0, 0.16, c.M.wood, sx, 1.5, 1.02);
  bx(1.0, 1.4, 0.06, c.M.wood, 0, 1.2, 1.03);
  bx(4.6, 0.12, 3.2, c.M.wood, 0, 2.45, 0);
  bx(2.6, 0.12, 3.4, c.M.roof, -1.05, 2.85, 0, 0.42);
  bx(2.6, 0.12, 3.4, c.M.roof, 1.05, 2.85, 0, -0.42);
  bx(0.2, 0.2, 3.5, c.M.roof, 0, 3.32, 0);
  g.add(off);
  // 병조 앞 도장 판
  const stampCv = document.createElement('canvas');
  stampCv.width = 512;
  stampCv.height = 256;
  const stampTex = new THREE.CanvasTexture(stampCv);
  stampTex.colorSpace = THREE.SRGBColorSpace;
  const stampBoard = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9), new THREE.MeshStandardMaterial({ map: stampTex, emissive: 0xffffff, emissiveMap: stampTex, emissiveIntensity: 0.6, roughness: 0.7 }));
  stampBoard.position.set(OFFICE_POS.x - 2.6, 1.3, OFFICE_POS.z + 1.0);
  stampBoard.rotation.y = -0.25;
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.3, 0.1), c.M.wood);
  post.position.set(OFFICE_POS.x - 2.6, 0.45, OFFICE_POS.z + 0.95);
  g.add(stampBoard, post);
  const drawStamp = (n: number): void => {
    const s = stampCv.getContext('2d')!;
    s.fillStyle = '#efe4c8';
    s.fillRect(0, 0, 512, 256);
    s.strokeStyle = '#5a3a22';
    s.lineWidth = 10;
    s.strokeRect(5, 5, 502, 246);
    s.fillStyle = '#2a1d12';
    s.font = `800 44px ${FONT}`;
    s.textAlign = 'center';
    s.textBaseline = 'middle';
    if (n > 0) {
      s.fillText(TEXT.beaconPlay.fireUnit(n), 170, 128);
      s.strokeStyle = '#c0392b';
      s.lineWidth = 9;
      s.beginPath();
      s.arc(380, 128, 86, 0, Math.PI * 2);
      s.stroke();
      s.fillStyle = '#c0392b';
      s.font = `900 46px ${FONT}`;
      s.fillText(TEXT.beaconPlay.stamp, 380, 130);
    } else {
      s.fillStyle = '#8a7a64';
      s.fillText('…', 256, 128);
    }
    stampTex.needsUpdate = true;
  };
  drawStamp(0);

  // 이름표(한 판): 봉수대 다섯 + 병조
  const B = TEXT.beaconPlay;
  const tagItems = PEAKS.map(([x, h, z], i) => ({ text: B.names[i]!, pos: [x, h + 3.1, z] as [number, number, number], color: A_COLOR }));
  tagItems.push({ text: B.office, pos: [OFFICE_POS.x, 4.2, OFFICE_POS.z], color: A_COLOR });
  const tags = tagSheet(tagItems, 0.42);
  g.add(tags);
  const fogTag = tagSheet([{ text: TEXT.ui.fog, pos: [PEAKS[FOG_AT]![0] + 2.6, PEAKS[FOG_AT]![1] + 1.6, PEAKS[FOG_AT]![2] + 2], color: 0x9aa4ae }], 0.4);
  fogTag.visible = false;
  g.add(fogTag);

  // 불꽃(아궁이마다) · 빛 번짐 · 연기
  const N = tops.length;
  const flameMat = c.M.fire;
  const flames = new THREE.InstancedMesh(new THREE.ConeGeometry(0.2, 1, 10), flameMat, N);
  flames.frustumCulled = false;
  g.add(flames);
  const haloMat = new THREE.MeshBasicMaterial({ color: FIRE, transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending });
  const halos = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), haloMat, PEAKS.length);
  halos.frustumCulled = false;
  g.add(halos);
  const PUFF = 5;
  const smokeMat = new THREE.MeshStandardMaterial({ color: SMOKE, roughness: 1, transparent: true, opacity: 0.5, depthWrite: false });
  const smoke = new THREE.InstancedMesh(new THREE.SphereGeometry(0.42, 10, 8), smokeMat, N * PUFF);
  smoke.frustumCulled = false;
  g.add(smoke);
  const lights = PEAKS.map(([x, h, z]) => {
    const l = new THREE.PointLight(FIRE, 0, 18, 1.6);
    l.position.set(x, h + 2.6, z + 0.8);
    g.add(l);
    return l;
  });

  // 안개: 가운데 봉수대를 감싸는 흐린 덩어리들
  const fogMat = new THREE.MeshStandardMaterial({ color: 0xdfe3e6, roughness: 1, transparent: true, opacity: 0.42, depthWrite: false });
  const FOGN = 16;
  const fog = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), fogMat, FOGN);
  fog.frustumCulled = false;
  fog.visible = false;
  g.add(fog);
  const fogSeeds = Array.from({ length: FOGN }, (_v, i) => ({ a: (i / FOGN) * Math.PI * 2, r: 1.6 + ((i * 7) % 5) * 0.45, y: -1 + ((i * 3) % 5) * 0.8, s: 1.6 + ((i * 11) % 4) * 0.5 }));

  // 달리는 사람과 산길(안개 낀 봉수대 → 다음 봉수대)
  const [ax, ah, az] = PEAKS[FOG_AT]!;
  const [bx2, bh, bz] = PEAKS[FOG_AT + 1]!;
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(ax + 1.2, ah, az + 1.4),
    new THREE.Vector3(ax + 3.2, ah * 0.45, az + 3.2),
    new THREE.Vector3((ax + bx2) / 2, 1.4, (az + bz) / 2 + 3.4),
    new THREE.Vector3(bx2 - 3.4, bh * 0.45, bz + 3.6),
    new THREE.Vector3(bx2 - 1.2, bh, bz + 1.4)
  ]);
  const pathPts = path.getPoints(60);
  const pathGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pathPts.map((p) => p.clone().add(new THREE.Vector3(0, 0.05, 0)))), 80, 0.07, 4, false);
  const pathLine = new THREE.Mesh(pathGeo, P.get('sg:bsPath', () => std(0xb89a6a, 0.9)));
  g.add(pathLine);
  const runner = person(P.get('sg:runner', () => std(0xd9ccb0, 0.8)), 1.2);
  runner.visible = false;
  g.add(runner);

  // 빛: 해 질 녘(낮) / 밤
  const hemi = new THREE.HemisphereLight(0xffe0c0, 0x3a3020, 1.4);
  const sun = new THREE.DirectionalLight(0xffc890, 2.0);
  sun.position.set(-30, 26, 30);
  g.add(hemi, sun, sun.target);

  // 상태
  const fires = [0, 0, 0, 0, 0];
  const dims = [false, false, false, false, false];
  let night = false;
  let fogOn = false;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const s = new THREE.Vector3();
  const hide = new THREE.Matrix4().makeScale(0, 0, 0);

  const scene: BeaconScene = {
    group: g,
    setFires(i, n, dim = false) {
      fires[i] = n;
      dims[i] = dim;
    },
    look() {
      return night ? { color: 0x0c0f1c, near: 70, far: 170 } : { color: 0xe8b27c, near: 70, far: 170 };
    },
    setNight(on) {
      night = on;
      skyMat.map = on ? skyNight : skyDay;
      skyMat.needsUpdate = true;
      hemi.intensity = on ? 0.32 : 1.4;
      hemi.color.set(on ? 0x8090c0 : 0xffe0c0);
      sun.intensity = on ? 0.18 : 2.0;
      sun.color.set(on ? 0x9fb0e0 : 0xffc890);
      fogMat.color.set(on ? 0x5a6068 : 0xdfe3e6);
    },
    setFog(on) {
      fogOn = on;
      fog.visible = on;
      fogTag.visible = on;
    },
    setStamp(n) {
      drawStamp(n);
    },
    setRunner(k) {
      runner.visible = k !== null;
      if (k === null) return;
      const p = path.getPointAt(Math.min(1, Math.max(0, k)));
      const p2 = path.getPointAt(Math.min(1, k + 0.01));
      runner.position.copy(p);
      runner.rotation.y = Math.atan2(p2.x - p.x, p2.z - p.z);
    },
    peakPos(i) {
      const [x, h, z] = PEAKS[i]!;
      return new THREE.Vector3(x, h, z).add(ORIGIN);
    },
    update(dt, t) {
      void dt;
      // 불꽃: 낮에는 작게(연기가 주인공), 밤에는 크게
      let k = 0;
      for (let b = 0; b < PEAKS.length; b++) {
        const n = fires[b]!;
        const dimK = dims[b] ? 0.45 : 1;
        for (let j = 0; j < 5; j++) {
          const top = tops[k]!;
          if (j < n) {
            const fl = 0.85 + 0.15 * Math.sin(t * 11 + k * 1.7) + 0.08 * Math.sin(t * 23 + k);
            const hgt = (night ? 0.9 : 0.38) * fl * dimK;
            v.set(top.x, top.y + hgt / 2, top.z);
            s.set(1 + 0.1 * Math.sin(t * 9 + k), hgt, 1);
            m4.compose(v, q, s);
            flames.setMatrixAt(k, m4);
          } else flames.setMatrixAt(k, hide);
          // 연기(낮)
          for (let pz = 0; pz < PUFF; pz++) {
            const idx = k * PUFF + pz;
            if (j < n && !night) {
              const u = (t * 0.22 + pz / PUFF + j * 0.13) % 1;
              v.set(top.x + u * 1.2 + Math.sin(t + pz) * 0.15, top.y + 0.3 + u * 5.5, top.z - u * 0.4);
              const sc = (0.5 + u * 1.6) * (dims[b] ? 0.7 : 1);
              s.set(sc, sc, sc);
              m4.compose(v, q, s);
              smoke.setMatrixAt(idx, m4);
            } else smoke.setMatrixAt(idx, hide);
          }
          k++;
        }
        // 빛 번짐과 불빛(밤)
        const [x, h, z] = PEAKS[b]!;
        const glow = n > 0 ? (night ? 1 : 0.35) * dimK : 0;
        if (glow > 0) {
          const r = (0.9 + n * 0.22) * glow;
          m4.compose(v.set(x, h + STONE_TOP + CHIM_H + 0.3, z), q, s.set(r, r * 0.8, r));
          halos.setMatrixAt(b, m4);
        } else halos.setMatrixAt(b, hide);
        lights[b]!.intensity = n > 0 ? (night ? 18 + n * 9 : 3 + n) * dimK : 0;
      }
      flames.instanceMatrix.needsUpdate = true;
      smoke.instanceMatrix.needsUpdate = true;
      halos.instanceMatrix.needsUpdate = true;
      if (fogOn) {
        const [fx, fh, fz] = PEAKS[FOG_AT]!;
        fogSeeds.forEach((f, i) => {
          const a = f.a + t * 0.05;
          m4.compose(v.set(fx + Math.cos(a) * f.r, fh + 1.2 + f.y + Math.sin(t * 0.4 + i) * 0.2, fz + Math.sin(a) * f.r * 0.8), q, s.set(f.s * 1.2, f.s * 0.8, f.s));
          fog.setMatrixAt(i, m4);
        });
        fog.instanceMatrix.needsUpdate = true;
      }
    }
  };
  scene.setNight(false);
  return scene;
}
