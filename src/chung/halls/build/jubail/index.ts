// 정주영 박물관 건설관 — 주베일 산업항 구역(x −6~8). 남쪽 문 통로·들어서는 자리 [0, 13.5] 둘레는 비운다.
//  build-jacket        : 바다 단면 속 재킷(1/25 축척) — 말뚝·부두 바닥판·버스·사람 크기 비교, 「대각선 강관 빼기」 체험
//  build-jacket-voyage : ★ 바다 건너 나르기(전용 장면, voyage.ts) — 받침 위에는 예인선·바지선 모형과 항로 지구본
//  build-jubail-why    : 북쪽 벽 패널(왜 울산에서 만들어 날랐나, 공사 기간·금액)

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { WALL_DECOR_FRONT } from '../../../../musk/kit/room';
import { FlowDots, glowSprite } from '../../../../musk/kit/fx';
import { textPlane, FONT, roundRect } from '../../../../musk/kit/text';
import { sfx } from '../../../../musk/kit/audio';
import { llToVec } from '../../../../musk/halls/starlink/earthtex';
import { JUBAIL_TEXT as TX } from './data';
import { bargePair, busGeo, deckSlabGeo, jacketGeo, jacketMesh, JK, personGeo, pileGeo, tugModel, stretch, merge, tube } from './models';
import { soilTexture, sandTexture } from './sea';
import { ROUTE_LL, LiteEarth } from './globe';
import { VoyageExperience } from './voyage';
import { mergeLabelPlanes } from '../common';

export interface Zone {
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}

const COLOR = 0xf2b134;
const JACKET_POS: [number, number] = [-2.6, -8.2];
const VOYAGE_POS: [number, number] = [4.6, -8.2];
/** 재킷 모형 축척 */
const S = 1 / 25;

// ───────── 재킷 단면 모형 ─────────

interface JacketModel {
  group: THREE.Group;
  /** 비틀림(전단)을 넣는 묶음 */
  shear: THREE.Group;
  braces: THREE.Mesh;
  wave: THREE.Group;
}

function label(text: string, h: number): THREE.Mesh {
  const m = textPlane(text, h, { color: "#ffffff", bg: "rgba(10,16,26,0.78)", size: 56, weight: 800, radius: 18 });
  m.renderOrder = 8;
  return m;
}

function jacketModel(): JacketModel {
  const g = new THREE.Group();
  const SEABED = 0.4;
  const SEA = SEABED + 30 * S;
  // 땅(반투명 단면 — 속의 말뚝이 보이게)
  const soilTex = soilTexture();
  soilTex.repeat.set(2, 1);
  const sandTex = sandTexture();
  sandTex.repeat.set(3, 2);
  const soilSide = new THREE.MeshStandardMaterial({ map: soilTex, emissive: 0xffffff, emissiveMap: soilTex, emissiveIntensity: 0.22, roughness: 1, transparent: true, opacity: 0.6, depthWrite: false });
  const sandTop = new THREE.MeshStandardMaterial({ map: sandTex, roughness: 1, transparent: true, opacity: 0.8, depthWrite: false });
  const soil = new THREE.Mesh(new THREE.BoxGeometry(2.04, SEABED, 1.24), [soilSide, soilSide, sandTop, soilSide, soilSide, soilSide]);
  soil.position.y = SEABED / 2;
  soil.renderOrder = 3;
  g.add(soil);
  // 물(반투명 몸통 + 물결 윗면)
  const water = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, SEA - SEABED - 0.012, 1.2),
    new THREE.MeshPhysicalMaterial({ color: 0x1f86b8, emissive: 0x0a3550, emissiveIntensity: 0.6, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.36, depthWrite: false })
  );
  water.position.y = SEABED + 0.004 + (SEA - SEABED - 0.012) / 2;
  water.renderOrder = 4;
  g.add(water);
  const surfGeo = new THREE.PlaneGeometry(2.0, 1.2, 60, 36);
  surfGeo.rotateX(-Math.PI / 2);
  const sp = surfGeo.getAttribute('position');
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i);
    const z = sp.getZ(i);
    sp.setY(i, 0.005 * Math.sin(x * 9 + z * 3) + 0.003 * Math.sin(z * 14 - x * 5));
  }
  surfGeo.computeVertexNormals();
  const surf = new THREE.Mesh(surfGeo, new THREE.MeshPhysicalMaterial({ color: 0x3aa6c9, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.55, depthWrite: false, clearcoat: 1 }));
  surf.position.y = SEA;
  surf.renderOrder = 5;
  g.add(surf);
  // 수조 모서리(유리 틀)
  const edge: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) edge.push(tube(new THREE.Vector3(sx * 1.01, 0, sz * 0.61), new THREE.Vector3(sx * 1.01, SEA + 0.03, sz * 0.61), 0.008, 6));
  for (const sz of [-1, 1]) edge.push(tube(new THREE.Vector3(-1.01, SEA + 0.03, sz * 0.61), new THREE.Vector3(1.01, SEA + 0.03, sz * 0.61), 0.008, 6));
  for (const sx of [-1, 1]) edge.push(tube(new THREE.Vector3(sx * 1.01, SEA + 0.03, -0.61), new THREE.Vector3(sx * 1.01, SEA + 0.03, 0.61), 0.008, 6));
  g.add(new THREE.Mesh(merge(edge), new THREE.MeshStandardMaterial({ color: 0x9aa4ae, roughness: 0.3, metalness: 0.8 })));

  // 재킷·말뚝·바닥판(전단 묶음 안)
  const shear = new THREE.Group();
  shear.matrixAutoUpdate = false;
  const holder = new THREE.Group();
  holder.position.y = SEABED;
  holder.scale.setScalar(S);
  holder.add(shear);
  g.add(holder);
  const steel = new THREE.MeshStandardMaterial({ color: 0xe4e8ee, roughness: 0.42, metalness: 0.25 });
  const node = new THREE.MeshStandardMaterial({ color: 0xe8a23a, roughness: 0.45, metalness: 0.4 });
  const jm = jacketMesh(jacketGeo(8), steel, node);
  shear.add(jm);
  const braces = jm.getObjectByName('braces') as THREE.Mesh;
  // 말뚝: 다리 속을 지나 바닥 아래 9 m(다리 안쪽은 보이지 않으므로 바닥 아래만 그린다)
  const piles = new THREE.Mesh(pileGeo(9, 0.6), new THREE.MeshStandardMaterial({ color: 0x8d949c, roughness: 0.45, metalness: 0.5 }));
  holder.add(piles);
  // 부두 바닥판 + 버스 + 사람
  const deck = new THREE.Mesh(deckSlabGeo(26, 24, 1.6), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  deck.position.y = JK.h + 1.85;
  shear.add(deck);
  const bus = new THREE.Mesh(busGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2 }));
  bus.position.set(-3, JK.h + 1.85 + 1.6, -2);
  shear.add(bus);
  const person = new THREE.Mesh(personGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
  person.position.set(6.2, JK.h + 1.85 + 1.6, 3.2);
  shear.add(person);
  // 사람 자리 표시(작은 빛 고리)
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.25, 24), new THREE.MeshBasicMaterial({ color: COLOR, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(6.2, JK.h + 1.85 + 1.62, 3.2);
  shear.add(ring);

  // 치수선(수심, 높이)
  const lineMat = new THREE.MeshBasicMaterial({ color: COLOR });
  const dim: THREE.BufferGeometry[] = [];
  const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
  const ZF = 0.66;
  const XD = -1.12;
  dim.push(tube(v(XD, SEABED, ZF), v(XD, SEA, ZF), 0.006, 6));
  dim.push(tube(v(XD - 0.04, SEABED, ZF), v(XD + 0.04, SEABED, ZF), 0.005, 6));
  dim.push(tube(v(XD - 0.04, SEA, ZF), v(XD + 0.04, SEA, ZF), 0.005, 6));
  const XH = 0.56;
  const TOP = SEABED + JK.h * S;
  dim.push(tube(v(XH, SEABED, ZF), v(XH, TOP, ZF), 0.006, 6));
  dim.push(tube(v(XH - 0.04, SEABED, ZF), v(XH + 0.04, SEABED, ZF), 0.005, 6));
  dim.push(tube(v(XH - 0.04, TOP, ZF), v(XH + 0.04, TOP, ZF), 0.005, 6));
  g.add(new THREE.Mesh(merge(dim), lineMat));
  const T = TX.jacket;
  const labels: THREE.Mesh[] = [];
  const put = (m: THREE.Mesh, x: number, y: number, z = ZF + 0.005): void => {
    m.position.set(x, y, z);
    g.add(m);
    labels.push(m);
  };
  const lDepth = label(T.lDepth, 0.085);
  lDepth.rotation.z = Math.PI / 2;
  put(lDepth, XD - 0.07, (SEABED + SEA) / 2);
  const lH = label(T.lHeight, 0.085);
  lH.rotation.z = Math.PI / 2;
  put(lH, XH + 0.07, (SEABED + TOP) / 2);
  put(label(T.lBed, 0.07), -0.62, SEABED + 0.06);
  put(label(T.lSea, 0.07), -0.66, SEA - 0.08);
  put(label(T.lPile, 0.07), 0.2, SEABED - 0.2);
  put(label(T.scale, 0.075), 0.0, 0.07);
  // 바닥판 위 이름표(위에 세움)
  const lBus = label(T.lBus, 0.06);
  lBus.position.set(-0.12, TOP + 0.24, -0.08);
  g.add(lBus);
  const lMan = label(T.lPerson, 0.06);
  lMan.position.set(0.25, TOP + 0.24, 0.13);
  g.add(lMan);
  const lDeck = label(T.lDeck, 0.06);
  lDeck.position.set(0.0, TOP + 0.38, -0.25);
  g.add(lDeck);
  // 이름표 9장을 한 메시로(그리기 호출 줄이기)
  mergeLabelPlanes(g, [...labels, lBus, lMan, lDeck]);

  // 파도 힘 화살표(체험에서만 보임)
  const wave = new THREE.Group();
  const am = new THREE.MeshBasicMaterial({ color: 0x4aa8ff, transparent: true, opacity: 0.9, depthTest: false });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 10), am);
  shaft.rotation.z = -Math.PI / 2;
  shaft.position.x = 0.2;
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 14), am);
  head.rotation.z = -Math.PI / 2;
  head.position.x = 0.44;
  shaft.renderOrder = head.renderOrder = 12;
  wave.add(shaft, head);
  wave.position.set(-0.95, SEA - 0.15, ZF + 0.02);
  wave.visible = false;
  g.add(wave);
  return { group: g, shear, braces, wave };
}

class JacketExp implements Experience {
  private force = 0;
  private braced = true;
  private k = 0;
  private t = 0;
  private note: HTMLElement | null = null;
  constructor(private m: JacketModel) {}
  enter(x: ExperienceCtx): void {
    const T = TX.jacket;
    const p = x.panel;
    p.title(T.title, T.kicker);
    p.text(T.intro);
    p.card().set(T.cardBig, T.cardTitle, `${T.size} · ${T.depth}`);
    p.text(T.truss);
    p.slider({ label: T.wave, min: 0, max: 100, value: 0, format: (v) => `${v}%`, ends: T.waveEnds, onInput: (v) => (this.force = v / 100) });
    const b = p.button(T.braceOff, () => {
      this.braced = !this.braced;
      this.m.braces.visible = this.braced;
      b.textContent = this.braced ? T.braceOff : T.braceOn;
      if (this.note) this.note.textContent = this.braced ? T.withBrace : T.noBrace;
      sfx(this.braced ? 'ok' : 'blip');
      if (!this.braced && this.force < 0.3) this.force = 0.6;
    });
    this.note = p.text(T.withBrace).querySelector('p');
    p.text(T.compare);
    p.text(T.simple);
    this.m.wave.visible = true;
    x.focus({ pos: [JACKET_POS[0] + 0.9, 2.3, JACKET_POS[1] + 3.0], target: [JACKET_POS[0], 1.15, JACKET_POS[1]] });
    x.setOrbitLimits(1.6, 5.5);
  }
  update(dt: number): void {
    this.t += dt;
    const amp = this.force * (this.braced ? 0.004 : 0.2);
    const want = amp * Math.sin(this.t * 1.7);
    this.k += (want - this.k) * Math.min(1, dt * 6);
    this.m.shear.matrix.set(1, this.k, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
    this.m.shear.matrixWorldNeedsUpdate = true;
    const s = 0.4 + this.force * 0.9 * (0.7 + 0.3 * Math.sin(this.t * 1.7));
    this.m.wave.scale.set(s, 1, 1);
    this.m.wave.visible = this.force > 0.02;
  }
  exit(): void {
    this.force = 0;
    this.braced = true;
    this.k = 0;
    this.m.braces.visible = true;
    this.m.shear.matrix.identity();
    this.m.shear.matrixWorldNeedsUpdate = true;
    this.m.wave.visible = false;
  }
}

// ───────── 바다 건너 나르기 받침 모형 ─────────

function voyageModel(): { group: THREE.Group; tow: THREE.Group; dots: FlowDots; globe: THREE.Group; earth: LiteEarth } {
  const g = new THREE.Group();
  // 바다 원판(물결 윗면)
  const R = 1.45;
  const seaGeo = new THREE.CircleGeometry(R, 72, 0, Math.PI * 2);
  seaGeo.rotateX(-Math.PI / 2);
  const sp = seaGeo.getAttribute('position');
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i);
    const z = sp.getZ(i);
    const r = Math.hypot(x, z) / R;
    sp.setY(i, (1 - r * r) * (0.006 * Math.sin(x * 11 + z * 4) + 0.004 * Math.sin(z * 17 - x * 6)));
  }
  seaGeo.computeVertexNormals();
  const sea = new THREE.Mesh(seaGeo, new THREE.MeshPhysicalMaterial({ color: 0x0f4a6e, roughness: 0.12, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08 }));
  sea.position.y = 0.04;
  g.add(sea);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.02, R + 0.04, 0.04, 72, 1, true), new THREE.MeshStandardMaterial({ color: 0x0a2c42, roughness: 0.4 }));
  rim.position.y = 0.02;
  g.add(rim);
  // 예인선 + 줄 + 바지선(재킷 실음) — 1/90
  const SC = 1 / 90;
  const tow = new THREE.Group();
  const inner = new THREE.Group();
  inner.scale.setScalar(SC);
  tow.add(inner);
  const tug = tugModel();
  tug.group.position.set(92, -3.2, 0);
  const bp = bargePair();
  const steel = new THREE.MeshStandardMaterial({ color: 0xe4e8ee, roughness: 0.42, metalness: 0.25 });
  const node = new THREE.MeshStandardMaterial({ color: 0xe8a23a, roughness: 0.45, metalness: 0.4 });
  const jk = jacketMesh(jacketGeo(6), steel, node);
  const axis = new THREE.Vector3(1, 0, 0);
  jk.position.set(18 - JK.h, bp.deckY + 9.3, 0);
  jk.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
  const line = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1, 5, 1, true), new THREE.MeshStandardMaterial({ color: 0x1a1b1d }));
  stretch(line, new THREE.Vector3(48, 2, 0), new THREE.Vector3(92 - 11.6, 2.6, 0));
  inner.add(tug.group, bp.group, jk, line);
  inner.position.set(-0.25, 0.04, 0);
  tow.rotation.y = 0.5;
  tow.position.set(0.1, 0, 0.3);
  g.add(tow);
  // 뱃자국(흐르는 점) — 바지선 뒤로
  const wake = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.8, 0.065, 0), new THREE.Vector3(-0.9, 0.065, 0.03), new THREE.Vector3(-1.0, 0.065, -0.02), new THREE.Vector3(-1.12, 0.065, 0.01)]);
  const dots = new FlowDots(wake, { count: 22, color: 0xdff4ff, size: 0.03, speed: 0.25 });
  const wakeHolder = new THREE.Group();
  wakeHolder.add(dots);
  wakeHolder.rotation.y = 0.5;
  wakeHolder.position.set(0.1, 0, 0.3);
  g.add(wakeHolder);
  // 항로 지구본(뒤쪽, 받침대 위)
  const globe = new THREE.Group();
  const gr = 0.42;
  const earth = new LiteEarth(gr, 64, false);
  globe.add(earth.group);
  const pts = ROUTE_LL.map(([lo, la]) => llToVec(lo, la, gr * 1.01));
  const route = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.006, 5, false), new THREE.MeshBasicMaterial({ color: 0xffc94a, toneMapped: false }));
  earth.group.add(route);
  for (const [lo, la, c] of [
    [129.4, 35.5, 0x6ec3ff],
    [49.65, 27.0, 0xffc94a]
  ] as [number, number, number][]) {
    const s = glowSprite(c, 0.12, 0.9);
    s.position.copy(llToVec(lo, la, gr * 1.03));
    earth.group.add(s);
  }
  // 아시아~아라비아가 앞(+z)을 보게
  earth.group.rotation.set(0.42, Math.PI, 0, 'XYZ');
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.06, 0.7, 12), new THREE.MeshStandardMaterial({ color: 0xb08a4a, roughness: 0.35, metalness: 0.8 }));
  stand.position.y = 0.35;
  const arc = new THREE.Mesh(new THREE.TorusGeometry(gr + 0.05, 0.012, 8, 48, Math.PI), stand.material);
  arc.rotation.z = Math.PI / 2;
  arc.position.y = 0.7 + gr + 0.05;
  globe.add(stand, arc);
  earth.group.position.y = 0.7 + gr + 0.05;
  globe.position.set(0.55, 0.04, -0.75);
  g.add(globe);
  return { group: g, tow, dots, globe, earth };
}

// ───────── 벽 패널 도해 ─────────

function drawWhy(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const D = TX.why.d;
  g.save();
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  // 세 칸: 울산 → 바다 → 주베일
  const cy = y + h * 0.33;
  const bw = w * 0.27;
  const bh = h * 0.42;
  const xs = [x + w * 0.16, x + w * 0.5, x + w * 0.84];
  const col = ['#6ec3ff', '#f2b134', '#ffd27a'];
  const big = [D.make, D.ship, D.set];
  const sub = [D.makeSub, D.shipSub, D.setSub];
  xs.forEach((cx, i) => {
    g.fillStyle = 'rgba(255,255,255,0.06)';
    g.strokeStyle = col[i]!;
    g.lineWidth = 3;
    roundRect(g, cx - bw / 2, cy - bh / 2, bw, bh, 14);
    g.fill();
    g.stroke();
    // 그림 기호
    g.strokeStyle = col[i]!;
    g.lineWidth = 3;
    const iy = cy - bh * 0.18;
    if (i === 0) {
      // 재킷(사다리꼴 + X)
      g.beginPath();
      g.moveTo(cx - 22, iy + 26);
      g.lineTo(cx - 13, iy - 26);
      g.lineTo(cx + 13, iy - 26);
      g.lineTo(cx + 22, iy + 26);
      g.closePath();
      g.moveTo(cx - 22, iy + 26);
      g.lineTo(cx + 13, iy - 26);
      g.moveTo(cx + 22, iy + 26);
      g.lineTo(cx - 13, iy - 26);
      g.stroke();
    } else if (i === 1) {
      // 예인선 → 바지선
      g.beginPath();
      g.moveTo(cx - 46, iy + 4);
      g.lineTo(cx - 4, iy + 4);
      g.lineTo(cx - 8, iy + 18);
      g.lineTo(cx - 42, iy + 18);
      g.closePath();
      g.moveTo(cx + 10, iy + 8);
      g.lineTo(cx + 44, iy + 8);
      g.lineTo(cx + 40, iy + 18);
      g.lineTo(cx + 14, iy + 18);
      g.closePath();
      g.moveTo(cx - 4, iy + 10);
      g.lineTo(cx + 10, iy + 12);
      g.stroke();
      g.beginPath();
      for (let k = -50; k <= 50; k += 4) g.lineTo(cx + k, iy + 26 + Math.sin(k * 0.3) * 3);
      g.stroke();
    } else {
      // 바다에 선 재킷 + 바닥판
      g.beginPath();
      g.moveTo(cx - 30, iy - 18);
      g.lineTo(cx + 30, iy - 18);
      g.moveTo(cx - 20, iy - 18);
      g.lineTo(cx - 24, iy + 28);
      g.moveTo(cx + 20, iy - 18);
      g.lineTo(cx + 24, iy + 28);
      g.moveTo(cx - 20, iy - 18);
      g.lineTo(cx + 24, iy + 28);
      g.stroke();
      g.strokeStyle = 'rgba(110,195,255,0.8)';
      g.beginPath();
      for (let k = -40; k <= 40; k += 4) g.lineTo(cx + k, iy - 4 + Math.sin(k * 0.3) * 3);
      g.stroke();
    }
    g.fillStyle = '#ffffff';
    g.font = `900 ${Math.round(h * 0.075)}px ${FONT}`;
    g.fillText(big[i]!, cx, cy + bh * 0.18);
    g.fillStyle = 'rgba(220,230,242,0.85)';
    g.font = `700 ${Math.round(h * 0.05)}px ${FONT}`;
    g.fillText(sub[i]!, cx, cy + bh * 0.36);
    if (i < 2) {
      // 화살표
      const ax = cx + bw / 2 + 8;
      const bx = xs[i + 1]! - bw / 2 - 8;
      g.strokeStyle = '#f2b134';
      g.fillStyle = '#f2b134';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(ax, cy);
      g.lineTo(bx - 10, cy);
      g.stroke();
      g.beginPath();
      g.moveTo(bx, cy);
      g.lineTo(bx - 14, cy - 9);
      g.lineTo(bx - 14, cy + 9);
      g.closePath();
      g.fill();
    }
  });
  // 공사 기간 띠
  const ty = y + h * 0.72;
  const tx0 = x + w * 0.08;
  const tx1 = x + w * 0.92;
  g.strokeStyle = 'rgba(255,255,255,0.25)';
  g.lineWidth = 10;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(tx0, ty);
  g.lineTo(tx1, ty);
  g.stroke();
  g.strokeStyle = '#f2b134';
  g.beginPath();
  g.moveTo(tx0 + 6, ty);
  g.lineTo(tx1 - 6, ty);
  g.stroke();
  g.fillStyle = '#ffffff';
  g.font = `800 ${Math.round(h * 0.055)}px ${FONT}`;
  g.textAlign = 'left';
  g.fillText(D.from, tx0, ty - h * 0.06);
  g.textAlign = 'right';
  g.fillText(D.to, tx1, ty - h * 0.06);
  // 아래 숫자 세 개
  const ny = y + h * 0.9;
  g.textAlign = 'center';
  const nums: [string, string][] = [
    [D.money, D.moneySub],
    [D.people, ''],
    [D.jackets, '']
  ];
  nums.forEach(([a, b], i) => {
    const cx = x + w * (0.18 + i * 0.32);
    g.fillStyle = '#ffd27a';
    g.font = `900 ${Math.round(h * 0.058)}px ${FONT}`;
    g.fillText(a, cx, ny - (b ? h * 0.03 : 0));
    if (b) {
      g.fillStyle = 'rgba(220,230,242,0.8)';
      g.font = `700 ${Math.round(h * 0.04)}px ${FONT}`;
      g.fillText(b, cx, ny + h * 0.045);
    }
  });
  g.restore();
}

// ───────── 구역 ─────────

export function buildJubail(kit: HallKit): Zone {
  // A. 재킷 단면 모형
  const jm = jacketModel();
  kit.station({
    id: 'build-jacket',
    title: TX.jacket.title,
    pos: JACKET_POS,
    object: jm.group,
    pedestal: 'square',
    size: 1.22,
    height: 0.32,
    verb: TX.jacket.verb,
    experience: new JacketExp(jm),
    view: { pos: [JACKET_POS[0] + 0.9, 2.3, JACKET_POS[1] + 3.0], target: [JACKET_POS[0], 1.15, JACKET_POS[1]] },
    bubbleY: 2.75
  });

  // B. 바다 건너 나르기
  const vm = voyageModel();
  const exp = new VoyageExperience(kit);
  kit.station({
    id: 'build-jacket-voyage',
    title: TX.voyage.title,
    pos: VOYAGE_POS,
    object: vm.group,
    pedestal: 'round',
    size: 1.55,
    height: 0.3,
    verb: TX.voyage.verb,
    desc: TX.voyage.station,
    experience: exp,
    view: { pos: [VOYAGE_POS[0], 2.4, VOYAGE_POS[1] + 3.6], target: [VOYAGE_POS[0], 0.9, VOYAGE_POS[1]] },
    bubbleY: 2.5
  });
  // 지구본 쪽 보조 조명(그림자 없음)
  kit.spot({ target: [VOYAGE_POS[0] + 0.55, 1.4, VOYAGE_POS[1] - 0.75], from: [VOYAGE_POS[0] - 1.5, kit.ceiling - 0.4, VOYAGE_POS[1] + 2.5], angle: 0.22, intensity: 160, shadow: false, cone: false });
  // 지구 셰이더의 해 방향: 관람객 쪽 위
  vm.earth.setSun(new THREE.Vector3(0.2, 0.55, 1).normalize());

  // C. 북쪽 벽 패널
  const wz = -16 + WALL_DECOR_FRONT + 0.035;
  kit.panel({
    title: TX.why.title,
    kicker: TX.why.kicker,
    body: TX.why.body,
    color: COLOR,
    pos: [1.0, wz],
    rotY: 0,
    width: 3.9,
    ratio: 0.95,
    drawAt: 'bottom',
    draw: drawWhy,
    y: 2.35
  });

  return {
    stations: 2,
    update(dt, t) {
      vm.dots.update(dt);
      vm.tow.position.y = Math.sin(t * 1.3) * 0.006;
      vm.tow.rotation.z = Math.sin(t * 0.9) * 0.01;
      vm.earth.group.rotation.y = Math.PI + Math.sin(t * 0.15) * 0.25;
    },
    dispose() {
      exp.dispose();
    }
  };
}
