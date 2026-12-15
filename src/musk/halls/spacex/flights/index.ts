// 스페이스X 관 — 스타십 비행 기록실(1~15차 전시대 15개 + 「실패도 시험이에요」 패널 + 16차 빈 전시대).
// 범위: x 10…27, z −16…16. 서쪽 칸막이(x 10.3)와 동쪽 벽(x 28) 사이 복도를 시간 순으로 걷는다:
// 서쪽 줄(1~8차)을 남쪽에서 북쪽으로, 동쪽 줄(9~15차)을 북쪽에서 남쪽으로, 끝에 16차.
// 칸막이 입구: 남쪽 끝(z 13.2…17) 틈.

import * as THREE from 'three';
import type { HallKit } from '../../../kit/hallkit';
import type { StationHandle } from '../../../kit/station';
import type { Experience, ExperienceCtx } from '../../../types';
import { buildRocket } from '../rockets';
import { darkMetal, emissive, hologram } from '../../../kit/mats';
import { FONT, radialTexture } from '../../../kit/text';
import { bakeInstances } from '../tech/common';
import { mergeStatic } from '../../../kit/merge';
import { BRIGHT } from '../../../kit/theme';
import { FlightReenactor, type ReenactEvent } from './reenact';
import { FAIL, FLIGHTS, NEXT, T, type BoosterEnd, type Flight, type ShipEnd } from './data';

export interface Zone {
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}

const GOLD = 0xffc83d;
const BLUE = 0x3f9bff;
const RED = 0xff4a4a;
const MODEL_SCALE = 1 / 70;
const PED_H = 0.7;
const PED_R = 0.45;
const PART_X = 10.3;
const WALL_X = 27.94;
const COL_W = 14;
const COL_E = 23;
const STEP = 3.6;

const endColor = (k: BoosterEnd | ShipEnd): number => (k === 'catch' ? GOLD : k === 'splash' ? BLUE : RED);
const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/** 비행 재연 체험 */
class FlightExp implements Experience {
  private re: FlightReenactor | null = null;
  constructor(private f: Flight) {}

  enter(x: ExperienceCtx): void {
    const f = this.f;
    const p = x.panel;
    p.title(f.title, `${f.date} (UTC)`);
    p.text([`${T.head.hw}: ${f.hw} · ${T.typeLabel(f.gen)}`, `${T.boosterLabel}: ${f.booster}`, `${T.shipLabel}: ${f.ship}`, `${T.firstLabel}: ${f.first}`]);
    const re = new FlightReenactor();
    this.re = re;
    re.load(f);
    const card = p.card();
    card.set('0', T.stages.launch.title, T.waitBooster);
    const lines = p.text([T.waitBooster, T.waitShip]);
    const ps = lines.querySelectorAll('p');
    let playBtn: HTMLElement | null = null;
    const stage = (e: ReenactEvent): void => {
      const S = T.stages;
      if (e === 'launch') card.set(S.launch.big, S.launch.title, S.launch.note);
      else if (e === 'ascent') card.set(S.ascent.big, S.ascent.title, S.ascent.note);
      else if (e === 'sep') card.set(S.sep.big, S.sep.title, S.sep.note);
      else if (e === 'sepHot') card.set(S.sepHot.big, S.sepHot.title, S.sepHot.note);
      else if (e === 'bEnd') {
        ps[0]!.textContent = `${T.boosterLabel}: ${f.booster} — ${S.bEnd[f.bEnd]}`;
        if (f.n === 1) card.set(S.launch.big, S.noSep1, '');
      } else if (e === 'sEnd') ps[1]!.textContent = `${T.shipLabel}: ${f.ship} — ${S.sEnd[f.sEnd]}`;
      else if (e === 'done') {
        card.set(T.doneBig, T.doneNote, '');
        if (playBtn) playBtn.textContent = T.play;
      }
    };
    re.onEvent = stage;
    p.text(T.colorNote);
    p.text(T.disclaimer, 'mk-exp-note');
    const play = p.button(T.pause, () => {
      if (re.playing) {
        re.pause();
        play.textContent = T.play;
      } else {
        re.play();
        play.textContent = T.pause;
      }
    }, true);
    playBtn = play;
    p.button(T.restart, () => {
      re.restart();
      ps[0]!.textContent = T.waitBooster;
      ps[1]!.textContent = T.waitShip;
      re.play();
      play.textContent = T.pause;
    });
    p.choices(T.speed, (i) => (re.speed = i === 0 ? 1 : 0.5));
    x.isolate(re.group);
    // 폰 세로 화면은 가로가 좁아 발사탑(x −4)과 우주선 착수 자리(x 28)가 잘린다 → 멀리서 본다
    const narrow = window.innerWidth < 760 && window.innerHeight > window.innerWidth;
    if (narrow) x.focus({ pos: [11, 15, 66], target: [11, 15, 0] });
    else x.focus({ pos: [17, 12, 48], target: [17, 17, 0] });
    if (import.meta.env.DEV) (window as unknown as { __reenact?: FlightReenactor | null }).__reenact = re;
    x.setOrbitLimits(12, narrow ? 100 : 80);
    re.play();
  }

  update(dt: number, t: number): void {
    this.re?.update(dt, t);
  }

  exit(): void {
    if (import.meta.env.DEV) (window as unknown as { __reenact?: FlightReenactor | null }).__reenact = null;
    this.re?.dispose();
    this.re = null;
  }
}

/** 같은 모양의 재질을 하나로(여러 모형을 한 메시로 합치려고) */
function canonicalizer(): (m: THREE.Material) => THREE.Material {
  const pool = new Map<string, THREE.Material>();
  return (m) => {
    const o = m as THREE.MeshStandardMaterial;
    const map = o.map;
    const key = [m.type, o.color?.getHex(), o.metalness, o.roughness, o.emissive?.getHex(), o.emissiveIntensity, m.opacity, m.transparent, m.side, map ? `${map.repeat.x},${map.repeat.y}` : '-', o.roughnessMap ? 'r' : '-'].join('|');
    const hit = pool.get(key);
    if (hit) return hit;
    pool.set(key, m);
    return m;
  };
}

/** 번호 그림판(4×4 칸): 1~16 */
function numberAtlas(bright: boolean): THREE.CanvasTexture {
  const C = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = C * 4;
  const g = cv.getContext('2d')!;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let n = 1; n <= 16; n++) {
    const cx = ((n - 1) % 4) * C + C / 2;
    const cy = Math.floor((n - 1) / 4) * C + C / 2;
    // 밝은 전시장: 흰 바닥·벽 위에 진한 남색 번호(빛 번짐 없이)
    const col = bright ? (n === 16 ? '#7d8aa3' : '#1f3f86') : n === 16 ? '#8fa3c4' : '#ffffff';
    g.font = `900 ${n < 10 ? 190 : 160}px ${FONT}`;
    g.shadowColor = n === 16 ? hex(0x6f8fbf) : hex(0x5d8cff);
    g.shadowBlur = bright ? 0 : 26;
    g.fillStyle = col;
    g.fillText(String(n), cx, cy + 6);
    g.fillText(String(n), cx, cy + 6);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** 번호 판 여러 장을 한 메시로: 중심·회전(y, 눕힘)·크기 */
interface NumQuad {
  n: number;
  at: [number, number, number];
  size: number;
  floor?: boolean;
  /** 바닥이면 글자 위쪽이 향할 방향의 z 부호(+1 = 남쪽), 벽이면 앞면이 보는 y 회전 */
  rot: number;
}

function numberMesh(quads: NumQuad[], bright: boolean): THREE.Mesh {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const tmp = new THREE.Vector3();
  quads.forEach((q, i) => {
    const m = new THREE.Matrix4();
    if (q.floor) m.makeRotationFromEuler(new THREE.Euler(-Math.PI / 2, 0, q.rot));
    else m.makeRotationY(q.rot);
    const c = ((q.n - 1) % 4) / 4;
    const r = 1 - (Math.floor((q.n - 1) / 4) + 1) / 4;
    const h = q.size / 2;
    for (const [dx, dy, u, v] of [[-h, -h, 0, 0], [h, -h, 1, 0], [h, h, 1, 1], [-h, h, 0, 1]] as const) {
      tmp.set(dx, dy, 0).applyMatrix4(m).add(new THREE.Vector3(...q.at));
      pos.push(tmp.x, tmp.y, tmp.z);
      uv.push(c + u / 4, r + v / 4);
    }
    const b = i * 4;
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ map: numberAtlas(bright), transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: true });
  mat.color.setScalar(bright ? 1 : 1.35);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  mesh.userData.noAO = true;
  mesh.frustumCulled = false;
  return mesh;
}

export function buildFlights(kit: HallKit): Zone {
  const zs = (i: number): number => 12.5 - i * STEP;
  const spots: { x: number; z: number; east: boolean; n: number }[] = [];
  FLIGHTS.forEach((_, i) => {
    const east = i >= 8;
    spots.push({ x: east ? COL_E : COL_W, z: east ? zs(15 - i) : zs(i), east, n: i + 1 });
  });
  spots.push({ x: COL_E, z: zs(0), east: true, n: 16 });

  // 받침(15+1)·윗고리·결과 색 띠는 각각 한 번에 그린다(InstancedMesh)
  const pedMat = darkMetal({ color: 0x3b4350, rough: 0.4 });
  const peds = new THREE.InstancedMesh(new THREE.CylinderGeometry(PED_R, PED_R + 0.06, PED_H, 40), pedMat, spots.length);
  const tops = new THREE.InstancedMesh(new THREE.TorusGeometry(PED_R - 0.04, 0.014, 6, 56), emissive(kit.color, 4), spots.length);
  const bands = new THREE.InstancedMesh(new THREE.TorusGeometry(0.1, 0.014, 6, 28), new THREE.MeshBasicMaterial({ toneMapped: true }), FLIGHTS.length * 2);
  const mm = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
  const one = new THREE.Vector3(1, 1, 1);
  spots.forEach((s, i) => {
    peds.setMatrixAt(i, mm.compose(new THREE.Vector3(s.x, PED_H / 2, s.z), new THREE.Quaternion(), one));
    tops.setMatrixAt(i, mm.compose(new THREE.Vector3(s.x, PED_H - 0.02, s.z), q, one));
  });
  peds.frustumCulled = tops.frustumCulled = bands.frustumCulled = false;

  const canon = canonicalizer();
  const models = new THREE.Group();
  const quads: NumQuad[] = [];
  const addModel = (id: 'starship1' | 'starship2' | 'starship3', s: { x: number; z: number }, ghost = false): number => {
    const m = buildRocket(id, MODEL_SCALE);
    m.group.position.set(s.x, PED_H, s.z);
    const hm = ghost ? hologram(0x6f8fbf, 0.8) : null;
    m.group.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || Array.isArray(mesh.material)) return;
      mesh.material = hm ?? canon(mesh.material);
    });
    models.add(m.group);
    return m.height;
  };

  const heights: number[] = [];
  const col = new THREE.Color();
  FLIGHTS.forEach((f, i) => {
    const s = spots[i]!;
    const H = addModel(f.gen === 1 ? 'starship1' : f.gen === 2 ? 'starship2' : 'starship3', s);
    heights.push(H);
    // 결과 색 띠: 아래 = 부스터, 위 = 우주선
    bands.setMatrixAt(i * 2, mm.compose(new THREE.Vector3(s.x, PED_H + H * 0.57 * 0.5, s.z), q, one));
    bands.setColorAt(i * 2, col.setHex(endColor(f.bEnd)).multiplyScalar(1.5));
    bands.setMatrixAt(i * 2 + 1, mm.compose(new THREE.Vector3(s.x, PED_H + H * 0.57 + H * 0.43 * 0.45, s.z), q, one));
    bands.setColorAt(i * 2 + 1, col.setHex(endColor(f.sEnd)).multiplyScalar(1.5));
  });
  const ghostH = addModel('starship3', spots[15]!, true);
  const dirOf = (s: { east: boolean }): number => (s.east ? -1 : 1);
  for (const s of spots) {
    quads.push({ n: s.n, at: [s.x + dirOf(s) * 2.15, 0.025, s.z], size: 1.6, floor: true, rot: s.east ? Math.PI : 0 });
    quads.push({ n: s.n, at: [s.east ? WALL_X - 0.06 : PART_X + 0.16, 4.3, s.z], size: 2.0, rot: s.east ? -Math.PI / 2 : Math.PI / 2 });
  }
  models.updateMatrixWorld(true);
  // 모형마다 엔진이 InstancedMesh(합쳐지지 않음 → 15 × 3 그리기)라서 먼저 보통 메시로 푼 뒤 합친다
  bakeInstances(models);
  models.updateMatrixWorld(true);
  mergeStatic(models);
  kit.root.add(peds, tops, bands, models, numberMesh(quads, kit.bright));

  // 전시대(받침·모형은 위에서 한꺼번에 그렸으므로 상호작용 자리만 만든다)
  const handles: StationHandle[] = [];
  FLIGHTS.forEach((f, i) => {
    const s = spots[i]!;
    handles.push(kit.station({
      id: `flight-${String(f.n).padStart(2, '0')}`,
      title: f.title,
      pos: [s.x, s.z],
      object: new THREE.Group(),
      pedestal: 'none',
      size: PED_R,
      collide: PED_R + 0.25,
      spot: false,
      experience: new FlightExp(f),
      verb: T.verb,
      bubbleY: PED_H + heights[i]! + 0.5
    }));
  });
  handles.push(kit.station({
    id: 'flight-16',
    title: NEXT.title,
    pos: [spots[15]!.x, spots[15]!.z],
    object: new THREE.Group(),
    pedestal: 'none',
    size: PED_R,
    collide: PED_R + 0.25,
    spot: false,
    desc: NEXT.desc,
    extra: true,
    verb: NEXT.tag,
    bubbleY: PED_H + ghostH + 0.5
  }));

  // 전시대마다 키트가 깐 바닥 빛(16번 그리기)을 숨기고 한 번에 그리는 인스턴스로 바꾼다.
  // 안 본 전시대는 키트와 같이 숨 쉬듯 밝아진다(가산 혼합이라 색 세기 = 불투명도).
  const poolR = PED_R + 0.9;
  for (const s of spots) {
    for (const o of kit.root.children) {
      const m = o as THREE.Mesh;
      const mat = m.material as THREE.MeshBasicMaterial | undefined;
      if (m.isMesh && mat?.map === radialTexture() && Math.abs(o.position.x - s.x) < 0.01 && Math.abs(o.position.z - s.z) < 0.01 && o.position.y < 0.05) o.visible = false;
    }
  }
  const pools = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(poolR * 2, poolR * 2),
    // 밝은 전시장: 가산 빛 대신 옅은 색 원(보통 혼합)
    new THREE.MeshBasicMaterial({ map: radialTexture(), transparent: true, opacity: kit.bright ? 0.3 : 1, blending: kit.bright ? THREE.NormalBlending : THREE.AdditiveBlending, depthWrite: false, fog: false }),
    spots.length
  );
  spots.forEach((s, i) => pools.setMatrixAt(i, mm.compose(new THREE.Vector3(s.x, 0.013, s.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), one)));
  pools.frustumCulled = false;
  pools.renderOrder = 1;
  pools.userData.noAO = true;
  kit.root.add(pools);
  const poolCol = new THREE.Color();
  const setPools = (t: number): void => {
    handles.forEach((h, i) => {
      const k = h.seen ? 0.16 : 0.22 + 0.16 * (0.5 + 0.5 * Math.sin(t * 2.4));
      pools.setColorAt(i, poolCol.setHex(kit.color).multiplyScalar(kit.bright ? (h.seen ? 0.85 : 1) : k));
    });
    if (pools.instanceColor) pools.instanceColor.needsUpdate = true;
  };
  setPools(0);

  // 전시 조명: 줄마다 네 칸씩 비춘다(그림자 없음)
  for (const [x0, zc] of [
    [COL_W, 7.0],
    [COL_W, -7.3],
    [COL_E, -7.3],
    [COL_E, 7.0]
  ] as const) {
    kit.spot({ target: [x0, PED_H + 0.5, zc], from: [x0 + (x0 < 18 ? 1.5 : -1.5), kit.ceiling - 0.3, zc], intensity: kit.bright ? 3000 : 9000, angle: 0.5, coneOpacity: 0.05 });
  }

  // 서쪽 칸막이(입구는 남쪽 끝 틈) — 복도 느낌
  const wallLen = 13.2 + 16.9;
  const wallZ = (-16.9 + 13.2) / 2;
  const part = new THREE.Mesh(new THREE.BoxGeometry(0.2, 6, wallLen), kit.bright ? new THREE.MeshStandardMaterial({ color: BRIGHT.wall, roughness: 0.85 }) : darkMetal({ color: 0x151a22, rough: 0.5 }));
  part.position.set(PART_X, 3, wallZ);
  const stripMat = emissive(kit.color, kit.bright ? 1.6 : 3.2);
  // 빛 줄은 칸막이 양 끝보다 1 cm 짧게 — 끝면이 칸막이 끝면과 한 평면이면 깜박인다
  const strip1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, wallLen - 0.02), stripMat);
  strip1.position.set(PART_X + 0.1, 0.12, wallZ);
  const strip2 = strip1.clone();
  strip2.position.y = 5.86;
  kit.root.add(part, strip1, strip2);
  kit.wall(PART_X, -16.9, PART_X, 13.2);

  // 바닥 길 안내선(시간 순)
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 26.4), emissive(kit.color, 2.4));
  lane.rotation.x = -Math.PI / 2;
  lane.position.set(18.5, 0.02, 0);
  kit.root.add(lane);

  // 벽 패널
  kit.panel({ title: T.hallTitle, kicker: T.hallKicker, body: T.hallBody, color: kit.color, pos: [18.5, -16.94], y: 3.3, width: 6, ratio: 0.46 });
  kit.panel({
    title: T.wallGuide,
    kicker: T.scale,
    color: kit.color,
    pos: [PART_X + 0.16, 3.0],
    rotY: Math.PI / 2,
    y: 1.9,
    width: 3.2,
    ratio: 0.5,
    drawAt: 'bottom',
    draw: (g, x, y, _w, h) => {
      const cols = [GOLD, BLUE, RED];
      T.legend.forEach((s, i) => {
        const yy = y + 4 + i * (h / 3.3);
        g.fillStyle = hex(cols[i]!);
        g.beginPath();
        g.arc(x + 20, yy + 18, 16, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#e8eef9';
        g.font = '700 38px sans-serif';
        g.textBaseline = 'middle';
        g.fillText(s, x + 58, yy + 18);
      });
    }
  });
  kit.panel({
    title: FAIL.title,
    kicker: FAIL.kicker,
    body: FAIL.body,
    color: 0xff7a4a,
    pos: [WALL_X, 4.5],
    rotY: -Math.PI / 2,
    y: 2.1,
    width: 4.4,
    ratio: 0.66,
    drawAt: 'bottom',
    draw: (g, x, y, w, h) => {
      const bw = w * 0.16;
      const base = y + h - 60;
      const unit = (h - 110) / 10;
      for (const [i, v, c, lab] of [
        [0, 10, '#52d68a', FAIL.draw[0]!],
        [1, 5, '#ff6a4a', FAIL.draw[1]!]
      ] as const) {
        const bx = x + w * 0.3 + i * (bw + w * 0.1);
        g.fillStyle = c;
        g.fillRect(bx, base - v * unit, bw, v * unit);
        g.fillStyle = '#e8eef9';
        g.font = '700 34px sans-serif';
        g.textAlign = 'center';
        g.fillText(lab, bx + bw / 2, base + 38);
        g.textAlign = 'left';
      }
    }
  });
  kit.panel({ title: NEXT.title, kicker: NEXT.panelKicker, body: NEXT.panelBody, color: 0x6f8fbf, pos: [WALL_X, 12.5], rotY: -Math.PI / 2, y: 2.2, width: 3.4, ratio: 0.5 });

  return {
    stations: FLIGHTS.length,
    update(_dt: number, t: number): void {
      setPools(t);
    },
    dispose(): void {}
  };
}
