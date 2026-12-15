// 조선관 「그때」 구역 볼거리(주인): 가운데 남쪽의 큰 유조선 모형(길이 13 m, 받침목 위, 사람 인형과 크기 비교),
// 서쪽 벽 바닷가 벽화(public/chung/bg/bay.jpg), 바닥 안내 그림(관람 순서 선·구역 번호·배 아래 물빛),
// 천장 트러스에 매단 배 바닥 블록(높이를 쓰는 전시). 글은 data.ts 의 TEXT.showcase.

import * as THREE from 'three';
import { type Ctx, boxPlinth, light, canvasTex, person, tagSheet, RUST, SHIP_COLOR } from './common';
import { TEXT } from './data';
import { buildTanker, propeller, tankerMats, dims } from './hull';
import { mergeStatic } from '../../../musk/kit/merge';
import { FONT, css, roundRect, wrapText } from '../../../musk/kit/text';

const W = 66;
const D = 32;
const H = 14;

/** 큰 유조선 모형 자리: 선미 x, 가운데 z, 길이 */
const TK_X0 = -23.2;
const TK_Z = 9.8;
const TK_L = 13;
/** 받침 윗면·받침목 높이 */
const TK_PH = 0.4;
const TK_KEEL = 0.25;
/** 받침 x 범위(뱃머리 앞에 사람 인형 자리) */
const PLINTH_X: [number, number] = [TK_X0 - 0.6, TK_X0 + TK_L + 1.5];

/** 바닥 그림이 덮는 범위(그때 구역) */
const FX0 = -W / 2;
const FX1 = 6;
const FZ0 = -D / 2;
const FZ1 = D / 2;

export interface Showcase {
  update(dt: number, t: number): void;
}

export function buildShowcase(c: Ctx): Showcase {
  bigTanker(c);
  mural(c);
  muralNow(c);
  floorGuide(c);
  const block = hangingBlock(c);
  const prop = propellerDisplay(c);
  plateStack(c);
  return {
    update(dt: number, t: number): void {
      prop.rotation.x += dt * 0.12;
      // 매단 블록: 줄 길이에 맞는 아주 작은 진자 흔들림(줄이 길수록 느리다)
      block.rotation.z = 0.012 * Math.sin(t * Math.sqrt(9.81 / 4.6));
      block.rotation.x = 0.008 * Math.sin(t * Math.sqrt(9.81 / 4.6) * 0.97 + 1.3);
    }
  };
}

/** 큰 유조선 모형(받침 + 받침목 + 선체 + 안내판 + 사람 인형) */
function bigTanker(c: Ctx): void {
  const kit = c.kit;
  const T = TEXT.showcase;
  const tk = buildTanker({ L: TK_L, key: c.P });
  const d = tk.d;
  const cx = TK_X0 + TK_L / 2;
  const [px0, px1] = PLINTH_X;
  const hw = (px1 - px0) / 2;
  const hd = d.B / 2 + 0.5;
  boxPlinth(c, (px0 + px1) / 2, TK_Z, hw, hd, TK_PH);
  // 받침목(평평한 바닥 구간에만): 나무 머리 + 콘크리트 몸
  const keelM = c.P.get('sh:keelBlock', () => new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.8 }));
  const baseM = c.P.get('sh:cradle', () => new THREE.MeshStandardMaterial({ color: 0x8e8a82, roughness: 0.9 }));
  for (const u of [0.2, 0.32, 0.44, 0.56, 0.68]) {
    const x = TK_X0 + u * TK_L;
    for (const s of [-1, 0, 1]) {
      if (s !== 0 && (u === 0.2 || u === 0.68)) continue;
      const z = TK_Z + s * d.B * 0.3;
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, TK_KEEL - 0.05, s === 0 ? 0.62 : 0.4), baseM);
      b.position.set(x, TK_PH + (TK_KEEL - 0.05) / 2, z);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, s === 0 ? 0.66 : 0.44), keelM);
      cap.position.set(x, TK_PH + TK_KEEL - 0.025, z);
      c.statics.add(b, cap);
    }
  }
  tk.group.position.set(TK_X0, TK_PH + TK_KEEL, TK_Z);
  mergeStatic(tk.body);
  tk.group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) m.castShadow = m.receiveShadow = true;
  });
  kit.root.add(tk.group);
  kit.collider.addBox((px0 + px1) / 2, TK_Z, hw + 0.1, hd + 0.1);
  // 사람 인형(실제 크기, 뱃머리 옆 받침 위)
  // 받침 동쪽 끝(뱃머리 앞)에 선다 — 배 옆모습을 가리지 않게
  const man = person(c.P.get('sh:mannequin', () => new THREE.MeshStandardMaterial({ color: 0x5c6878, roughness: 0.45, metalness: 0.2 })), 1.7);
  man.position.set(TK_X0 + TK_L + 1.0, TK_PH, TK_Z - 0.2);
  man.rotation.y = -Math.PI / 2;
  c.statics.add(man);
  // 안내판(받침 남쪽 가장자리, 비스듬히) — 한 장 캔버스
  const pw = 2.7;
  const ph = 0.9;
  const tex = canvasTex(1200, 400, (g) => {
    g.fillStyle = 'rgba(12,15,20,0.94)';
    roundRect(g, 0, 0, 1200, 400, 26);
    g.fill();
    g.fillStyle = css(RUST);
    g.fillRect(0, 24, 12, 352);
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillStyle = '#ffb070';
    g.font = `800 34px ${FONT}`;
    g.fillText(T.kicker, 44, 26);
    g.fillStyle = '#ffffff';
    g.font = `900 58px ${FONT}`;
    g.fillText(T.title, 44, 70);
    g.fillStyle = '#d9dde3';
    g.font = `600 30px ${FONT}`;
    let y = 152;
    for (const p of T.body) {
      for (const l of wrapText(g, p, 1110)) {
        g.fillText(l, 44, y);
        y += 40;
      }
      y += 8;
    }
  });
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, fog: false }));
  plaque.material.color.setScalar(kit.bright ? 1 : 0.92);
  const tilt = 1.0; // 뒤로 눕힌 각(rad)
  plaque.rotation.x = -tilt;
  plaque.position.set(TK_X0 + TK_L - 1.9, TK_PH + 0.02 + (ph / 2) * Math.sin(Math.PI / 2 - tilt), TK_Z + hd - 0.12 - (ph / 2) * Math.cos(Math.PI / 2 - tilt));
  plaque.renderOrder = 2;
  kit.root.add(plaque);
  // 안내판 받침(검은 쐐기)
  const wedge = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.06, 0.04, ph * Math.cos(Math.PI / 2 - tilt) + 0.06), c.M.frame);
  wedge.position.set(plaque.position.x, TK_PH + 0.02, plaque.position.z);
  c.statics.add(wedge);
  // 조명(두 개, 따뜻한 색)
  light(c, [cx - 3.5, H - 1.2, TK_Z + 5.5], [cx - 3.2, 1.2, TK_Z], { intensity: 260, angle: 0.42, lens: 'warm', color: 0xffe2bd });
  light(c, [cx + 3.5, H - 1.2, TK_Z + 5.5], [cx + 3.2, 1.2, TK_Z], { intensity: 260, angle: 0.42, lens: 'warm', color: 0xffe2bd });
}

/** 서쪽 벽 바닷가 벽화(그림 위 4분의 3: 하늘·섬·수평선·가까운 바다) */
function mural(c: Ctx): void {
  const kit = c.kit;
  const tex = new THREE.TextureLoader().load('/chung/bg/bay.jpg');
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const v0 = 0.22;
  const v1 = 0.96;
  const mw = 22;
  const mh = (mw * (1024 * (v1 - v0))) / 2048;
  const y0 = 5.0;
  const geo = new THREE.PlaneGeometry(mw, mh);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setY(i, v0 + uv.getY(i) * (v1 - v0));
  const mat = new THREE.MeshBasicMaterial({ map: tex, fog: false, toneMapped: true });
  mat.color.setScalar(kit.bright ? 1.0 : 0.78);
  const m = new THREE.Mesh(geo, mat);
  // 서쪽 벽(x = -W/2)에 붙임, 앞면 +x. 벽에서 0.06 m(벽 장식 띠 앞)
  m.rotation.y = Math.PI / 2;
  m.position.set(-W / 2 + 0.06, y0 + mh / 2, 0);
  m.userData.noAO = true;
  kit.root.add(m);
  // 테두리(뒤판) — 정적 묶음
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, mh + 0.16, mw + 0.16), c.M.frame);
  back.position.set(-W / 2 + 0.035, y0 + mh / 2, 0);
  c.statics.add(back);
  // 아래 빛 띠
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, mw), c.M.glowRust);
  strip.position.set(-W / 2 + 0.07, y0 - 0.16, 0);
  c.statics.add(strip);
  // 그림 설명(벽화 오른쪽 아래 작은 글)
  const cap = canvasTex(1024, 96, (g) => {
    g.fillStyle = 'rgba(12,15,20,0.88)';
    roundRect(g, 0, 0, 1024, 96, 18);
    g.fill();
    g.fillStyle = '#e8e4da';
    g.font = `700 36px ${FONT}`;
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillText(TEXT.showcase.mural, 512, 50);
  });
  const capM = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.43), new THREE.MeshBasicMaterial({ map: cap, transparent: true, fog: false }));
  capM.rotation.y = Math.PI / 2;
  capM.position.set(-W / 2 + 0.09, y0 + 0.4, mw / 2 - 2.6);
  capM.renderOrder = 2;
  kit.root.add(capM);
}

/** 동쪽 벽 「지금」 구역 벽화: 요즘 조선소를 떠올리게 그린 그림(public/chung/bg/yard.jpg, 2048×1280) */
function muralNow(c: Ctx): void {
  const kit = c.kit;
  const tex = new THREE.TextureLoader().load('/chung/bg/yard.jpg');
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const v0 = 0.12;
  const v1 = 0.96;
  const mw = 15;
  const mh = (mw * (1280 * (v1 - v0))) / 2048;
  const y0 = 5.2;
  const geo = new THREE.PlaneGeometry(mw, mh);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setY(i, v0 + uv.getY(i) * (v1 - v0));
  const mat = new THREE.MeshBasicMaterial({ map: tex, fog: false, toneMapped: true });
  mat.color.setScalar(kit.bright ? 1.0 : 0.78);
  const m = new THREE.Mesh(geo, mat);
  // 동쪽 벽(x = +W/2)에 붙임, 앞면 −x
  m.rotation.y = -Math.PI / 2;
  m.position.set(W / 2 - 0.06, y0 + mh / 2, 0);
  m.userData.noAO = true;
  kit.root.add(m);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, mh + 0.16, mw + 0.16), c.M.frame);
  back.position.set(W / 2 - 0.035, y0 + mh / 2, 0);
  c.statics.add(back);
  const cap = canvasTex(1024, 96, (g) => {
    g.fillStyle = 'rgba(12,15,20,0.88)';
    roundRect(g, 0, 0, 1024, 96, 18);
    g.fill();
    g.fillStyle = '#e8e4da';
    g.font = `700 36px ${FONT}`;
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillText(TEXT.showcase.muralNow, 512, 50);
  });
  const capM = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.43), new THREE.MeshBasicMaterial({ map: cap, transparent: true, fog: false }));
  capM.rotation.y = -Math.PI / 2;
  capM.position.set(W / 2 - 0.09, y0 + 0.4, -(mw / 2 - 2.6));
  capM.renderOrder = 2;
  kit.root.add(capM);
}

/** 바닥 안내 그림: 관람 순서 선, 구역 번호 원, 큰 배 아래 물빛. 그림 한 장(그리기 호출 1) */
function floorGuide(c: Ctx): void {
  const bright = c.bright;
  const Wc = 2048;
  const Hc = Math.round((Wc * (FZ1 - FZ0)) / (FX1 - FX0));
  const sx = Wc / (FX1 - FX0);
  const px = (x: number): number => (x - FX0) * sx;
  const pz = (z: number): number => (z - FZ0) * sx;
  const tex = canvasTex(Wc, Hc, (g) => {
    g.clearRect(0, 0, Wc, Hc);
    // 큰 배 아래 물빛(받침 둘레 0.6 m)
    const hw = (PLINTH_X[1] - PLINTH_X[0]) / 2 + 0.6;
    const hd = TK_L / 5.9 / 2 + 0.5 + 0.6;
    const cx = (PLINTH_X[0] + PLINTH_X[1]) / 2;
    const sea = g.createLinearGradient(0, pz(TK_Z - hd), 0, pz(TK_Z + hd));
    sea.addColorStop(0, bright ? 'rgba(58,128,186,0.92)' : 'rgba(42,111,168,0.7)');
    sea.addColorStop(1, bright ? 'rgba(34,92,150,0.94)' : 'rgba(16,60,110,0.75)');
    g.fillStyle = sea;
    roundRect(g, px(cx - hw), pz(TK_Z - hd), hw * 2 * sx, hd * 2 * sx, 0.5 * sx);
    g.fill();
    g.strokeStyle = bright ? 'rgba(255,255,255,0.55)' : 'rgba(170,215,255,0.5)';
    g.lineWidth = 3;
    for (let k = 0; k < 7; k++) {
      const yy = pz(TK_Z - hd + 0.18 + k * ((hd * 2 - 0.36) / 6));
      g.beginPath();
      for (let x = px(cx - hw + 0.2); x <= px(cx + hw - 0.2); x += 6) {
        const w = Math.sin(x * 0.05 + k * 1.7) * 4;
        if (x === px(cx - hw + 0.2)) g.moveTo(x, yy + w);
        else g.lineTo(x, yy + w);
      }
      g.stroke();
    }
    // 관람 순서 선: 문 → 남쪽 길을 따라 서쪽 → ① → 동쪽으로 ②③④ → 「지금」 문턱
    // 밝은 모드는 선형 공간 혼합 때문에 반투명 진한 색이 밝은 바닥 위에서 바래 보인다 → 거의 불투명하게
    const pathCol = bright ? 'rgba(181,83,47,0.95)' : 'rgba(255,150,90,0.55)';
    const pts: [number, number][] = [
      [0, 14.6],
      [-1.2, 13.2],
      [-24.6, 13.2],
      [-27.5, 11.6],
      [-27.9, 8.6],
      [-25.8, 7.0],
      [4.6, 7.0],
      [5.95, 7.0]
    ];
    g.strokeStyle = pathCol;
    g.lineWidth = 0.16 * sx;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.setLineDash([0.55 * sx, 0.42 * sx]);
    g.beginPath();
    pts.forEach(([x, z], i) => (i ? g.lineTo(px(x), pz(z)) : g.moveTo(px(x), pz(z))));
    g.stroke();
    g.setLineDash([]);
    // 화살표(진행 방향)
    const arrow = (x: number, z: number, ang: number): void => {
      g.save();
      g.translate(px(x), pz(z));
      g.rotate(ang);
      g.fillStyle = pathCol;
      g.beginPath();
      g.moveTo(0.42 * sx, 0);
      g.lineTo(-0.22 * sx, -0.3 * sx);
      g.lineTo(-0.22 * sx, 0.3 * sx);
      g.closePath();
      g.fill();
      g.restore();
    };
    arrow(-8, 13.2, Math.PI);
    arrow(-18, 13.2, Math.PI);
    arrow(-27.85, 10.2, -Math.PI / 2);
    arrow(-21, 7.0, 0);
    arrow(-12.5, 7.0, 0);
    arrow(-4, 7.0, 0);
    // 구역 번호 원(천장 표지 아래)
    const xs = [-27.5, -17, -8.5, 0.5];
    TEXT.zones.forEach((zn, i) => {
      const x = xs[i]!;
      const z = 7.0;
      const r = 0.5 * sx;
      g.fillStyle = bright ? css(RUST) : '#c9643a';
      g.beginPath();
      g.arc(px(x), pz(z), r, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 5;
      g.stroke();
      g.fillStyle = '#ffffff';
      g.font = `900 ${Math.round(0.62 * sx)}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(i + 1), px(x), pz(z) + 3);
      // 구역 이름(원 아래, 남쪽에서 읽게)
      g.font = `800 ${Math.round(0.3 * sx)}px ${FONT}`;
      g.fillStyle = bright ? 'rgba(27,34,48,0.97)' : 'rgba(255,220,190,0.85)';
      g.textBaseline = 'top';
      g.fillText(zn.t, px(x), pz(z) + r + 8);
    });
  });
  tex.anisotropy = 8;
  const geo = new THREE.PlaneGeometry(FX1 - FX0, FZ1 - FZ0);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: !bright, fog: false });
  const m = new THREE.Mesh(geo, mat);
  m.position.set((FX0 + FX1) / 2, 0.004, (FZ0 + FZ1) / 2);
  m.renderOrder = 1; // 방 바닥 빛 번짐(키트 lightPool, 밝은 모드는 보통 혼합)보다 나중에 그려 색이 바래지 않게
  m.userData.noAO = true;
  c.kit.root.add(m);
}

/** 천장 트러스(x = -12)에 매단 배 바닥 블록(이중 바닥: 바닥판·안 바닥판 사이의 거더와 늑판) */
function hangingBlock(c: Ctx): THREE.Group {
  const kit = c.kit;
  const bx = -12;
  const bz = -8.6;
  const topY = H - 1.05; // 트러스 아래 줄
  const hookY = 9.3;
  const blockTop = 8.05;
  const bh = 1.5;
  const bl = 4.4;
  const bw = 3.2;
  const pivot = new THREE.Group();
  pivot.position.set(bx, topY, bz);
  kit.root.add(pivot);
  const primer = c.P.get('sh:primer', () => new THREE.MeshStandardMaterial({ color: 0x9a4a32, roughness: 0.72, metalness: 0.25 }));
  const yellow = c.P.get('sh:craneYellow', () => new THREE.MeshStandardMaterial({ color: 0xe8b021, roughness: 0.45, metalness: 0.4 }));
  const wire = c.P.get('sh:wire', () => new THREE.MeshStandardMaterial({ color: 0x2b2f35, roughness: 0.4, metalness: 0.8 }));
  const yB = blockTop - bh - topY; // 블록 바닥(피벗 기준)
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    pivot.add(m);
    return m;
  };
  // 바닥판·안 바닥판
  add(new THREE.BoxGeometry(bl, 0.05, bw), primer, 0, yB + 0.025, 0);
  add(new THREE.BoxGeometry(bl, 0.05, bw), primer, 0, yB + bh - 0.025, 0);
  // 세로 거더(길이 방향) — 가운데에 구멍 줄(가볍게)
  for (const z of [-bw / 2 + 0.02, 0, bw / 2 - 0.02]) add(new THREE.BoxGeometry(bl, bh - 0.1, 0.03), primer, 0, yB + bh / 2, z);
  // 늑판(가로)
  // 늑판(가로): 양 끝은 비워 칸 속이 보이게, 늑판마다 사람이 지나는 구멍(맨홀) 둘
  for (let k = 1; k <= 4; k++) {
    const x = -bl / 2 + (k * bl) / 5;
    for (const [z0, z1] of [
      [-bw / 2 + 0.02, -1.15],
      [-0.55, 0.55],
      [1.15, bw / 2 - 0.02]
    ] as const)
      add(new THREE.BoxGeometry(0.03, bh - 0.1, z1 - z0), primer, x, yB + bh / 2, (z0 + z1) / 2);
    for (const z of [-0.85, 0.85]) {
      add(new THREE.BoxGeometry(0.03, 0.35, 0.6), primer, x, yB + 0.22, z);
      add(new THREE.BoxGeometry(0.03, 0.35, 0.6), primer, x, yB + bh - 0.22, z);
    }
  }
  // 바닥판 아래 보강재(가는 띠)
  for (let k = -3; k <= 3; k++) add(new THREE.BoxGeometry(bl, 0.08, 0.03), primer, 0, yB - 0.04, k * 0.42);
  // 들어 올리는 고리(러그) 넷
  const lugs: [number, number][] = [
    [-1.5, -1.1],
    [1.5, -1.1],
    [-1.5, 1.1],
    [1.5, 1.1]
  ];
  for (const [x, z] of lugs) add(new THREE.BoxGeometry(0.16, 0.2, 0.05), yellow, x, yB + bh + 0.1, z);
  // 들보(스프레더) + 갈고리 덩어리
  const beamY = hookY - topY - 0.55;
  add(new THREE.BoxGeometry(3.4, 0.22, 0.26), yellow, 0, beamY, 0);
  add(new THREE.BoxGeometry(0.5, 0.6, 0.36), yellow, 0, hookY - topY + 0.1, 0);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 8, 18, Math.PI * 1.5), wire);
  hook.position.set(0, hookY - topY - 0.28, 0);
  hook.rotation.z = Math.PI * 0.75;
  pivot.add(hook);
  // 줄: 천장 → 갈고리, 갈고리 → 들보 양 끝, 들보 → 러그
  const rope = (a: THREE.Vector3, b: THREE.Vector3, r: number): void => {
    const len = a.distanceTo(b);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), wire);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    pivot.add(m);
  };
  for (const dz of [-0.08, 0.08]) rope(new THREE.Vector3(0, 0, dz), new THREE.Vector3(0, hookY - topY + 0.4, dz), 0.022);
  for (const s of [-1, 1]) rope(new THREE.Vector3(0, hookY - topY - 0.2, 0), new THREE.Vector3(s * 1.6, beamY + 0.1, 0), 0.02);
  for (const [x, z] of lugs) rope(new THREE.Vector3(Math.sign(x) * 1.6, beamY - 0.1, 0), new THREE.Vector3(x, yB + bh + 0.18, z), 0.016);
  mergeStatic(pivot);
  pivot.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) m.castShadow = true;
  });
  // 이름표(블록 남쪽 면 아래, 걷는 사람이 올려다보게 조금 숙임)
  const tagTex = canvasTex(1024, 128, (g) => {
    g.fillStyle = 'rgba(12,15,20,0.9)';
    roundRect(g, 0, 0, 1024, 128, 22);
    g.fill();
    g.fillStyle = css(SHIP_COLOR);
    g.fillRect(0, 18, 10, 92);
    g.fillStyle = '#ffffff';
    g.font = `800 46px ${FONT}`;
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillText(TEXT.showcase.block, 517, 66);
  });
  const tg = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.4), new THREE.MeshBasicMaterial({ map: tagTex, transparent: true, fog: false }));
  tg.position.set(0, yB - 0.42, bw / 2 + 0.05);
  tg.rotation.x = -0.35;
  tg.renderOrder = 2;
  pivot.add(tg);
  // 조명(아래에서 올려다볼 때 블록 속 뼈대가 보이게 옆에서)
  light(c, [bx + 5, H - 1.2, bz + 5], [bx, blockTop - 0.8, bz], { intensity: 220, angle: 0.3, lens: 'warm', color: 0xffe9cc });
  return pivot;
}

/** 프로펠러 모형(날개 5장): 둥근 받침 위 기둥에 축을 꽂아 세운다. 천천히 돈다 */
function propellerDisplay(c: Ctx): THREE.Group {
  const kit = c.kit;
  const x = -15.6;
  const z = -8.8;
  const ph = 0.5;
  const r = 1.55;
  const hubY = ph + r + 0.55;
  // 받침
  const plinthM = c.M.plinth;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.0, ph, 40), plinthM);
  base.position.set(x, ph / 2, z);
  const top = new THREE.Mesh(new THREE.CircleGeometry(0.93, 40), c.M.plinthTop);
  top.rotation.x = -Math.PI / 2;
  top.position.set(x, ph + 0.003, z);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.97, 0.016, 6, 64), c.M.glowRust);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, 0.05, z);
  // 기둥(뒤쪽) + 축 토막
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, hubY - ph + 0.1, 0.22), c.M.frame);
  post.position.set(x, ph + (hubY - ph + 0.1) / 2, z - 0.55);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.7, 16), c.M.frame);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.set(x, hubY, z - 0.3);
  c.statics.add(base, top, ring, post, shaft);
  kit.collider.addCircle(x, z, 1.1);
  const mats = tankerMats(c.P, dims(TK_L));
  const holder = new THREE.Group();
  holder.position.set(x, hubY, z);
  holder.rotation.y = -Math.PI / 2; // 프로펠러 축(+x) → +z(남쪽)
  const p = propeller(r, mats.bronze);
  holder.add(p);
  kit.root.add(holder);
  // 이름표(받침 앞 가장자리)
  kit.root.add(tagSheet([{ text: TEXT.showcase.prop, pos: [x, ph + 0.06, z + 0.98], pitch: 0.9, color: RUST }], 0.075));
  light(c, [x + 2.5, H - 1.2, z + 5], [x, hubY, z], { intensity: 200, angle: 0.24, lens: 'warm', color: 0xfff0dc });
  return p;
}

/** 철판 더미와 굽힌 철판(블록 공법의 첫 재료) — 받침목 위, 정적 묶음 */
function plateStack(c: Ctx): void {
  const x = 2.6;
  const z = -3.9;
  const steel = c.P.get('sh:plateSteel', () => new THREE.MeshStandardMaterial({ color: 0x6f7780, roughness: 0.5, metalness: 0.7 }));
  const primer = c.P.get('sh:primer', () => new THREE.MeshStandardMaterial({ color: 0x9a4a32, roughness: 0.72, metalness: 0.25 }));
  const wood = c.P.get('sh:keelBlock', () => new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.8 }));
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = 0.18;
  // 받침목 셋
  for (const dx of [-1.2, 0, 1.2]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 1.7), wood);
    b.position.set(dx, 0.06, 0);
    g.add(b);
  }
  // 철판 여섯 장(조금씩 어긋나게)
  for (let k = 0; k < 6; k++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.035, 1.5), steel);
    p.position.set(Math.sin(k * 2.1) * 0.05, 0.12 + 0.0175 + k * 0.037, Math.cos(k * 1.7) * 0.04);
    g.add(p);
  }
  // 굽힌 철판(배 옆구리 곡면) — 받침틀 위에 오목하게
  const bent = new THREE.CylinderGeometry(1.4, 1.4, 2.6, 24, 1, true, Math.PI * 1.28, Math.PI * 0.44);
  bent.rotateZ(Math.PI / 2);
  const bm = new THREE.Mesh(bent, primer);
  bm.material.side = THREE.DoubleSide;
  bm.position.set(0, 0.36 + 1.4, -1.55);
  g.add(bm);
  for (const dx of [-1.0, 1.0]) {
    const j = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.36, 0.9), wood);
    j.position.set(dx, 0.18, -1.55);
    g.add(j);
  }
  c.statics.add(g);
  c.kit.collider.addBox(x, z - 0.75, 1.75, 1.75);
  c.kit.root.add(tagSheet([{ text: TEXT.showcase.plates, pos: [x + 0.25, 0.5, z + 0.95], yaw: 0.18, pitch: 0.7, color: RUST }], 0.075));
}
