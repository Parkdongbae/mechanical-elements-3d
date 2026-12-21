// screen-bw-tv 「흑백 텔레비전 (브라운관)」: 낮은 단 위에 1970년대 흑백 텔레비전(나무 상자·다리·다이얼·토끼 귀 안테나, 실물 크기, 로고 없음)과
// 유리를 걷어 낸 큰 브라운관 단면 모형(뒤쪽 전자총 → 휘게 하는 코일 → 앞쪽 형광면, 유리 반쪽만 둠).
// 체험: 「빔 세기」 슬라이더로 형광면의 점 밝기, 「공기 넣기」로 전자가 공기 알갱이에 막히는 모습. 단면은 아주 크게 키운 모형이다.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { glowSprite } from '../../../../musk/kit/fx';
import { type Ctx, type TagItem, boxPlinth, canvasTex, clamp01, light, roundedSlab } from '../common';
import { EARLY } from '../data';
import { Demo, demoButton, focusEarly, head, tail } from './ui';

export const TV_STATION: [number, number] = [-17.6, -6.9];
/** 단(낮은 받침) 가운데와 크기 */
const PLAT = { x: -17.5, z: -9.2, hw: 4.2, hd: 1.75, h: 0.1 };
const TV = { x: -20.5, z: -9.0 };
/** 단면 모형 — 전자총 끝(원점) 월드 자리, 축 높이, 방향(축 = 지역 +x, 앞면은 동북쪽을 보고 열린 쪽은 남쪽) */
const G = { x: -18.2, y: 1.35, z: -8.7, yaw: 0.35 };
const NECK = 1.0;
const FUN = 2.0;
const L = NECK + FUN;
const NR = 0.1;
const FW = 0.95;
const FH = 0.725;

const rbox = (w: number, h: number, d: number, r: number): THREE.BufferGeometry => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));

/** 유리관 반쪽(+z 쪽을 걷어 냄): 목 → 깔때기. 단면 둘레는 원에서 둥근 사각형으로 바뀐다 */
function crtShell(): { geo: THREE.BufferGeometry; top: THREE.Vector3[]; bot: THREE.Vector3[] } {
  const J = 30;
  const K = 24;
  const pos: number[] = [];
  const idx: number[] = [];
  const top: THREE.Vector3[] = [];
  const bot: THREE.Vector3[] = [];
  for (let j = 0; j <= J; j++) {
    const x = (j / J) * L;
    const s = x <= NECK ? 0 : (x - NECK) / FUN;
    const e = Math.pow(s, 1.7);
    const hz = NR + (FW - NR) * e;
    const hy = NR + (FH - NR) * e;
    const n = 2 + 1.4 * s;
    for (let k = 0; k <= K; k++) {
      const phi = Math.PI / 2 + (Math.PI * k) / K;
      const c = Math.cos(phi);
      const sn = Math.sin(phi);
      const z = hz * Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
      const y = hy * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / n);
      pos.push(x, y, z);
      if (k === 0) top.push(new THREE.Vector3(x, y, z));
      if (k === K) bot.push(new THREE.Vector3(x, y, z));
    }
  }
  for (let j = 0; j < J; j++) {
    for (let k = 0; k < K; k++) {
      const a = j * (K + 1) + k;
      const b = a + 1;
      const c2 = a + (K + 1);
      const d = c2 + 1;
      idx.push(a, c2, b, b, c2, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return { geo, top, bot };
}

/** 월 반지름: 지역 x 에서 깔때기의 반 너비(z)·반 높이(y) */
function halfAt(x: number): { hz: number; hy: number } {
  const s = x <= NECK ? 0 : (x - NECK) / FUN;
  const e = Math.pow(s, 1.7);
  return { hz: NR + (FW - NR) * e, hy: NR + (FH - NR) * e };
}

function sector(rIn: number, rOut: number, a0: number, a1: number, len: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, rOut, a0, a1, false);
  s.absarc(0, 0, rIn, a1, a0, true);
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, curveSegments: 10 });
  g.rotateY(Math.PI / 2); // 압출 축 z → x. 모양 평면의 x → −z, y → y
  return g;
}

export function buildBwTv(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = EARLY.bwTv;
  boxPlinth(c, PLAT.x, PLAT.z, PLAT.hw, PLAT.hd, PLAT.h, true);
  const PY = PLAT.h;

  // ───────── 1970년대 흑백 텔레비전(실물 크기: 상자 폭 0.62 m) ─────────
  const black = c.M.caseBlack;
  const tvg = new THREE.Group();
  tvg.position.set(TV.x, PY, TV.z);
  tvg.rotation.y = 0.25;
  const cab = new THREE.Mesh(rbox(0.64, 0.5, 0.46, 0.025), c.M.wood);
  cab.position.set(0, 0.36 + 0.25, 0);
  tvg.add(cab);
  // 앞 테(어두운 플라스틱) + 화면(볼록 유리) + 오른쪽 조작 줄
  const bez = new THREE.Mesh(rbox(0.36, 0.34, 0.03, 0.02), black);
  bez.position.set(-0.1, 0.36 + 0.25, 0.235);
  tvg.add(bez);
  const gl = new THREE.PlaneGeometry(0.29, 0.23, 10, 8);
  const gp = gl.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < gp.count; i++) {
    const px = gp.getX(i) / 0.145;
    const py = gp.getY(i) / 0.115;
    gp.setZ(i, 0.018 * (1 - 0.5 * (px * px + py * py) * 0.5));
  }
  gl.computeVertexNormals();
  const crtGlass = c.P.get('sc:crtGlass', () => {
    const map = canvasTex(128, 128, (g) => {
      g.fillStyle = '#20262b';
      g.fillRect(0, 0, 128, 128);
      const gr = g.createRadialGradient(46, 40, 6, 64, 64, 90);
      gr.addColorStop(0, 'rgba(210,225,240,0.5)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = 'rgba(0,0,0,0.25)';
      for (let y = 0; y < 128; y += 4) g.fillRect(0, y, 128, 1.5);
    });
    return new THREE.MeshPhysicalMaterial({ map, roughness: 0.08, metalness: 0.1, clearcoat: 1, emissive: 0x2c333a, emissiveMap: map, emissiveIntensity: 0.55 });
  });
  const screen = new THREE.Mesh(gl, crtGlass);
  screen.position.set(-0.1, 0.36 + 0.25, 0.248);
  tvg.add(screen);
  // 스피커 창(가로 줄무늬)과 다이얼 둘, 작은 손잡이 줄
  const grille = c.P.get('sc:grille', () => {
    const map = canvasTex(64, 128, (g) => {
      g.fillStyle = '#1b1c1e';
      g.fillRect(0, 0, 64, 128);
      g.fillStyle = '#6b665c';
      for (let y = 4; y < 128; y += 8) g.fillRect(4, y, 56, 3);
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.8 });
  });
  const spk = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.17), grille);
  spk.position.set(0.19, 0.36 + 0.25 + 0.1, 0.2335);
  tvg.add(spk);
  for (const [dx, dy, r] of [
    [0.19, 0.36 + 0.25 - 0.1, 0.034],
    [0.19, 0.36 + 0.25 - 0.18, 0.026]
  ] as const) {
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.05, 0.03, 20), c.M.caseSilver);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(dx, dy, 0.245);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.012, 14), black);
    cap.rotation.x = Math.PI / 2;
    cap.position.set(dx, dy, 0.263);
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.004, r * 0.8, 0.004), c.M.caseSilver);
    tick.position.set(dx, dy + r * 0.2, 0.27);
    tvg.add(knob, cap, tick);
  }
  for (let i = 0; i < 3; i++) {
    const k = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 12), c.M.caseSilver);
    k.rotation.x = Math.PI / 2;
    k.position.set(0.12 + i * 0.07, 0.36 + 0.25 - 0.235, 0.24);
    tvg.add(k);
  }
  // 다리 넷(밖으로 약간 벌어진 가는 다리) + 아래 받침 틀
  for (const [lx, lz] of [
    [-0.27, -0.17],
    [0.27, -0.17],
    [-0.27, 0.17],
    [0.27, 0.17]
  ] as const) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.42, 8), c.M.woodDark);
    leg.position.set(lx * 1.08, 0.2, lz * 1.1);
    leg.rotation.z = Math.sign(lx) * -0.07;
    leg.rotation.x = Math.sign(lz) * 0.06;
    tvg.add(leg);
  }
  // 토끼 귀 안테나: 둥근 밑 + 가는 막대 둘(V 꼴)
  const base = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), black);
  base.position.set(0.05, 0.36 + 0.5, -0.04);
  tvg.add(base);
  for (const s of [-1, 1]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.62, 6), c.M.caseSilver);
    rod.position.set(0.05 + s * 0.2, 0.36 + 0.5 + 0.3, -0.04);
    rod.rotation.z = -s * 0.55;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), c.M.caseSilver);
    tip.position.set(0.05 + s * 0.2 + s * 0.29, 0.36 + 0.5 + 0.3 + 0.255, -0.04);
    tvg.add(rod, tip);
  }
  c.statics.add(tvg);
  c.kit.collider.addCircle(TV.x, TV.z, 0.5);

  // ───────── 브라운관 단면 모형 ─────────
  const tube = new THREE.Group();
  tube.position.set(G.x, G.y, G.z);
  tube.rotation.y = G.yaw;
  c.statics.add(tube);
  const shell = crtShell();
  const glassMat = c.P.get('sc:crtShell', () =>
    new THREE.MeshPhysicalMaterial({ color: c.bright ? 0x9cc6e6 : 0x9fc4e8, transparent: true, opacity: c.bright ? 0.3 : 0.2, roughness: 0.06, metalness: 0.05, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false })
  );
  const shellMesh = new THREE.Mesh(shell.geo, glassMat);
  shellMesh.renderOrder = 4;
  tube.add(shellMesh);
  // 걷어 낸 가장자리(위·아래 선) — 가는 금속 관
  for (const edge of [shell.top, shell.bot]) {
    const tb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge), 40, 0.012, 6), c.M.caseSilver);
    tube.add(tb);
  }
  // 앞면 유리판(둥근 사각 판) + 가는 금속 테
  const faceGlass = c.P.get('sc:faceGlass', () => new THREE.MeshStandardMaterial({ color: 0x9fc4e8, transparent: true, opacity: 0.16, roughness: 0.3, metalness: 0, depthWrite: false }));
  const slab = new THREE.Mesh(roundedSlab(FW * 2, FH * 2, 0.06, 0.13), faceGlass);
  slab.rotation.y = Math.PI / 2;
  slab.position.set(L + 0.03, 0, 0);
  slab.renderOrder = 4;
  tube.add(slab);
  // 형광 칠한 면(안쪽): 어두운 바탕
  const phos = new THREE.Mesh(
    new THREE.PlaneGeometry(FW * 2 - 0.18, FH * 2 - 0.18),
    c.P.get('sc:phosphor', () => new THREE.MeshStandardMaterial({ color: 0x1c241f, roughness: 0.9, side: THREE.DoubleSide, emissive: 0x0b1410, emissiveIntensity: 0.6 }))
  );
  phos.rotation.y = Math.PI / 2;
  phos.position.set(L - 0.02, 0, 0);
  tube.add(phos);
  // 전자총(목 속): 밑판·핀·음극·그리드·양극
  const gunMetal = c.M.caseSilver;
  const gm = (geo: THREE.BufferGeometry, x: number, mat: THREE.Material = gunMetal): void => {
    const m = new THREE.Mesh(geo, mat);
    m.rotation.z = Math.PI / 2;
    m.position.x = x;
    tube.add(m);
  };
  gm(new THREE.CylinderGeometry(NR * 0.98, NR * 0.98, 0.04, 20), 0.02, c.M.frame);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 6), c.M.caseSilver);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(-0.06, Math.sin(a) * 0.055, Math.cos(a) * 0.055);
    tube.add(pin);
  }
  gm(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 14), 0.2, c.M.caseGrey);
  const hot = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 12), c.P.get('sc:cathode', () => new THREE.MeshStandardMaterial({ color: 0x331100, emissive: 0xff7a2a, emissiveIntensity: 2.2 })));
  hot.rotation.z = Math.PI / 2;
  hot.position.x = 0.3;
  tube.add(hot);
  for (const x of [0.4, 0.5]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.007, 6, 18), gunMetal);
    ring.rotation.y = Math.PI / 2;
    ring.position.x = x;
    tube.add(ring);
  }
  gm(new THREE.CylinderGeometry(0.068, 0.068, 0.3, 18, 1, true), 0.74, c.P.get('sc:anode', () => new THREE.MeshStandardMaterial({ color: 0xb9c0c8, metalness: 0.85, roughness: 0.3, side: THREE.DoubleSide })));
  // 휘게 하는 코일(목 끝을 감싼 구리 조각 셋 — 앞쪽 하나는 걷어 냄)
  const copper = c.P.get('sc:copper', () => new THREE.MeshStandardMaterial({ color: 0xc27a3a, metalness: 0.85, roughness: 0.38 }));
  const yokeX = NECK - 0.5;
  for (const a of [Math.PI / 2, -Math.PI / 2, 0]) {
    const sg = sector(NR + 0.012, NR + 0.085, a - 0.52, a + 0.52, 0.56);
    const m = new THREE.Mesh(sg, copper);
    m.position.x = yokeX;
    tube.add(m);
  }
  // 받침 틀: 단 위에 선 두 받침대(관 아래를 받침)
  const cradleMat = c.M.frame;
  for (const x of [0.75, 2.3]) {
    const { hy } = halfAt(x);
    const top = G.y - hy - 0.02;
    const h = top - PY;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, h, 0.5 + hy * 0.2), cradleMat);
    post.position.set(x, -(G.y - PY) + h / 2 + 0.0, -0.05);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.6 + hy * 0.4), c.M.caseGrey);
    pad.position.set(x, -hy - 0.0, -0.05);
    tube.add(post, pad);
  }
  light(c, [TV.x + 1.5, 5.8, TV.z + 3.2], [TV.x, 0.8, TV.z], { intensity: 140, angle: 0.4, lens: 'warm', color: 0xffe2bd });
  light(c, [G.x + 2.2, 5.9, G.z + 3.2], [G.x + 1.6, 1.2, G.z - 0.5], { intensity: 210, angle: 0.5, lens: 'warm', color: 0xffe9cf });

  // 이름표(월드 좌표)
  const W = (lx: number, ly: number, lz: number): [number, number, number] => {
    const v = new THREE.Vector3(lx, ly, lz);
    tube.updateMatrixWorld(true);
    tube.localToWorld(v);
    return [v.x, v.y, v.z];
  };
  tags.push(
    { text: T.tagTv, pos: [TV.x, PY + 1.35, TV.z + 0.5] },
    { text: T.tagCut, pos: [G.x + 1.5, G.y + FH + 0.36, G.z + 0.2], color: 0xffc98a },
    { text: T.tagGun, pos: W(0.35, 0.34, 0.25) },
    { text: T.tagCoil, pos: W(NECK - 0.2, 0.56, 0.25), color: 0xd9894a },
    { text: T.tagScreen, pos: W(L - 0.1, -FH - 0.32, 0.15), color: 0x7dffb0 },
    { text: T.tagVacuum, pos: W(2.05, 0.35, 0.3), color: 0x9fd0ff },
    { text: T.tagScale, pos: [PLAT.x + 0.3, PY + 0.02, PLAT.z + PLAT.hd - 0.2], pitch: 0.55, color: 0x8a9aa0 }
  );

  // ───────── 움직이는 부분(빔·점·공기) ─────────
  const dyn = new THREE.Group();
  dyn.position.copy(tube.position);
  dyn.rotation.y = tube.rotation.y;
  c.kit.root.add(dyn);
  const beamMat = new THREE.MeshBasicMaterial({ color: c.bright ? 0xff9a1a : 0xfff0a8, transparent: true, opacity: 0.9, blending: c.bright ? THREE.NormalBlending : THREE.AdditiveBlending, depthWrite: false });
  const bGeo = new THREE.CylinderGeometry(0.02, 0.02, 1, 8, 1, true);
  const beam1 = new THREE.Mesh(bGeo, beamMat);
  const beam2 = new THREE.Mesh(bGeo, beamMat);
  beam1.renderOrder = beam2.renderOrder = 6;
  dyn.add(beam1, beam2);
  const spot = glowSprite(0xffffff, 0.3, 0.9);
  dyn.add(spot);
  const spotCore = glowSprite(0xe9f4ff, 0.11, 1);
  dyn.add(spotCore);
  const flash = glowSprite(0xff9a3a, 0.3, 0.9);
  dyn.add(flash);
  flash.visible = false;
  const AIR_N = 80;
  const airGeo = new THREE.SphereGeometry(0.024, 6, 4);
  const airMat = new THREE.MeshBasicMaterial({ color: c.bright ? 0x6f7f90 : 0xcfdae6, transparent: true, opacity: 0.8, depthWrite: false });
  const air = new THREE.InstancedMesh(airGeo, airMat, AIR_N);
  air.count = 0;
  air.frustumCulled = false;
  dyn.add(air);
  const seed = Array.from({ length: AIR_N }, (_, i) => {
    const r = (k: number): number => {
      const s = Math.sin(i * 91.3 + k * 47.7) * 43758.5453;
      return s - Math.floor(s);
    };
    const x = 0.45 + r(1) * (L - 0.75);
    const { hz, hy } = halfAt(x);
    return { x, y: (r(2) * 2 - 1) * hy * 0.82, z: -r(3) * hz * 0.82, p: r(4) * 6.28, q: r(5) * 6.28 };
  });
  const S_Y = 0.12;
  const S_Z = -0.1;
  const place = (m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3): void => {
    const d = b.clone().sub(a);
    const len = Math.max(1e-4, d.length());
    m.position.copy(a).addScaledVector(d, 0.5);
    m.scale.set(1, len, 1);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  };
  const pGun = new THREE.Vector3(0.36, 0, 0);
  const pYoke = new THREE.Vector3(NECK - 0.2, 0, 0);
  const pSpot = new THREE.Vector3(L - 0.05, S_Y, S_Z);
  const m4 = new THREE.Matrix4();

  let beamK = 0.7;
  let airOn = false;
  let cur = beamK;
  let airK = 0;
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  let mBright: { set(k: number, text?: string): void } | null = null;
  let mReach: { set(k: number, text?: string): void } | null = null;
  let airBtn: HTMLButtonElement | null = null;
  let sBeam: { set(v: number): void } | null = null;
  let tt = 0;
  const demo = new Demo();
  const setBeam = (k: number): void => {
    beamK = k;
    sBeam?.set(Math.round(k * 100));
    refresh();
  };

  const refresh = (): void => {
    const k = airOn ? 0.04 : beamK;
    mBright?.set(k, k > 0.66 ? '밝아요' : k > 0.25 ? '보통이에요' : '어두워요');
    mReach?.set(airOn ? 0.12 : 1, airOn ? T.reachNone : T.reachAll);
    if (airBtn) airBtn.textContent = airOn ? T.airOut : T.airIn;
    if (airOn) card?.set('✕', T.cardAir[0]!, T.cardAir[1]);
    else card?.set('●', T.cardVac[0]!, T.cardVac[1]);
  };

  const exp: Experience = {
    enter(x: ExperienceCtx) {
      head(x, T);
      sBeam = x.panel.slider({ label: T.beam, min: 0, max: 100, value: Math.round(beamK * 100), ends: T.beamEnds, format: () => '', onInput: (v) => (demo.stop(), (beamK = v / 100), refresh()) });
      airBtn = x.panel.button(airOn ? T.airOut : T.airIn, () => {
        demo.stop();
        airOn = !airOn;
        refresh();
      });
      // 시범 보기: 빔을 약하게 → 세게(점이 밝아짐) → 공기 넣기(앞면에 못 닿음) → 공기 빼기
      demoButton(x, () =>
        demo.start([
          [0, () => ((airOn = false), setBeam(0.12))],
          [1.8, () => setBeam(0.5)],
          [3.4, () => setBeam(1)],
          [5.4, () => ((airOn = true), refresh())],
          [9.2, () => ((airOn = false), refresh())],
          [11.0, () => setBeam(0.7)]
        ])
      );
      mBright = x.panel.meter(T.meterBright);
      mReach = x.panel.meter(T.meterReach);
      card = x.panel.card();
      tail(x, T);
      refresh();
      focusEarly(x, { pos: [-20.4, 2.6, -5.0], target: [-16.4, 1.1, -9.3] }, [-17.6, 1.2, -9.0]);
      x.setOrbitLimits(2.5, 9);
    },
    update() {},
    exit() {
      demo.stop();
      airOn = false;
      sBeam = null;
      card = null;
      mBright = null;
      mReach = null;
      airBtn = null;
    }
  };
  c.kit.station({ id: 'screen-bw-tv', title: T.title, pos: TV_STATION, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.4, bubbleY: 2.0, desc: T.desc, experience: exp });

  return {
    update(dt) {
      tt += dt;
      demo.update(dt);
      cur += ((airOn ? 0.04 : beamK) - cur) * Math.min(1, dt * 6);
      airK += ((airOn ? 1 : 0) - airK) * Math.min(1, dt * 3);
      // 빔: 총 → 코일 → 점(공기가 들어오면 도중에서 막힘)
      const spotP = pSpot.clone();
      const toSpot = spotP.clone().sub(pYoke);
      const stopF = airOn ? 0.42 + 0.1 * Math.sin(tt * 7) * Math.sin(tt * 3.3) : 1;
      const end = airOn ? pYoke.clone().addScaledVector(toSpot, stopF) : spotP;
      place(beam1, pGun, pYoke);
      place(beam2, pYoke, end);
      beamMat.opacity = 0.25 + 0.7 * clamp01(airOn ? Math.max(beamK, 0.3) : cur);
      const sp = airOn ? 0 : cur;
      spot.position.copy(pSpot);
      spot.scale.setScalar(0.08 + 0.46 * sp);
      (spot.material as THREE.SpriteMaterial).opacity = 0.05 + 0.95 * sp;
      spotCore.position.copy(pSpot);
      spotCore.scale.setScalar(0.04 + 0.12 * sp);
      (spotCore.material as THREE.SpriteMaterial).opacity = sp;
      flash.visible = airOn && airK > 0.2;
      if (flash.visible) {
        flash.position.copy(end);
        flash.scale.setScalar(0.16 + 0.12 * Math.sin(tt * 18) ** 2);
        (flash.material as THREE.SpriteMaterial).opacity = 0.8 * airK;
      }
      // 공기 알갱이
      const n = Math.round(AIR_N * airK);
      air.count = n;
      for (let i = 0; i < n; i++) {
        const s = seed[i]!;
        m4.makeTranslation(s.x + 0.03 * Math.sin(tt * 1.3 + s.p), s.y + 0.03 * Math.sin(tt * 1.1 + s.q), s.z + 0.03 * Math.cos(tt * 1.2 + s.p));
        air.setMatrixAt(i, m4);
      }
      air.instanceMatrix.needsUpdate = true;
    }
  };
}
