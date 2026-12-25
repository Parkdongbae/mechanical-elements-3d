// 기계와 공장의 관 방 꾸밈(주인): 옛 방직 공장·기계 공방 — 붉은 벽돌 벽(위는 회벽)과 아치 창, 벽 앞 무쇠 기둥, 나무 바닥(널빤지),
// 천장 나무 보와 톱니 지붕(북쪽을 보는 유리 창), 북·남 두 줄로 방을 가로지르는 긴 축(라인 샤프트)과 풀리(천천히 돎) — 축에서 수력 방적기·수차·옛 기계로
// 가죽 벨트가 내려온다(벨트 무늬가 흐른다). 남쪽 벽 앞 수차(둘째 구역, 물이 흐르며 돎)와 수차에서 남쪽 축으로 오르는 벨트.
// 묶음 'mc:ceiling'(보·톱니 지붕·매단 등)과 'mc:shaft:ceiling'(돌아가는 축)은 위에서 내려다볼 때 숨긴다.
// 바닥 주제 띠 넷(연도 없음), 구역 입구 패널 넷, 들어가는 글, 벽 패널 셋(방적기 여섯 물음 자리·선반과 나사 여섯 물음 자리·힘의 줄기), 나가는 길 패널,
// 빈자리를 채우는 이름 없는 소품(실패 더미·솜 더미·나무 상자·공구 선반·옛 탁상 드릴·옛 직기 틀·손수레).

import * as THREE from 'three';
import { type Ctx, canvasTex, tagSheet, A_COLOR, B_COLOR, C_COLOR, D_COLOR, MC_COLOR, MC_2, SKY, rng } from './common';
import { TEXT, fill } from './data';
import type { Zone } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, SHAFT_Y, SHAFT_Z, SHOP_X, SHOP_W } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { yearBand } from '../../../shared/yearBand';
import { isManuHallOpen } from '../../registry';

const T = TEXT;
/** 벽에 붙이는 패널 가운데와 벽 사이 */
const OFF = 0.1;
/** 벽돌 높이(그 위는 회벽) */
const BRICK_H = 4.9;
/** 무쇠 기둥·나무 보 x(북·남 벽 앞) — 공작실 자리는 북쪽 기둥을 뺀다 */
const COL_X = [-27, -21, -15, -9, -3, 3, 9, 15, 21, 27];
const SHOP: [number, number] = [SHOP_X - SHOP_W / 2 - 0.4, SHOP_X + SHOP_W / 2 + 0.4];
/** 수차(남쪽 벽 앞, 둘째 구역) */
export const WHEEL: { x: number; z: number; r: number } = { x: -4.5, z: 11.9, r: 1.55 };
/** 벨트 풀리 자리: 축 위 x 와 내려가는 끝점 [x, y, z] — 수력 방적기 벨트 풀리는 a/waterframe.ts 와 같은 자리 */
export const WF_PULLEY: [number, number, number] = [-15.4 + 0.86, 1.36, -7.4 - 0.05];
/** 옛 기계 소품(이름표 없음) 자리 */
const DRILL: [number, number] = [15.9, 8.4];
const LOOM: [number, number] = [27.6, 9.6];

/** 구역 x 범위·색 */
const ZONES: { key: 'A' | 'B' | 'C' | 'D'; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_D, color: C_COLOR },
  { key: 'D', x0: X_D, x1: X_END, color: D_COLOR }
];

export function buildRoom(c: Ctx): Zone {
  ceiling(c);
  const spin = shafts(c);
  const belts = beltDrops(c);
  const wheel = waterWheel(c);
  zoneSigns(c);
  floor(c);
  bands(c);
  walls(c);
  props(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  exitPanel(c);
  return {
    stations: 0,
    update(dt) {
      spin(dt);
      belts(dt);
      wheel(dt);
    },
    dispose() {}
  };
}

// ───────── 천장: 나무 보 + 톱니 지붕(북쪽 창) + 매단 등 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'mc:ceiling';
  c.kit.root.add(ceil);
  const wood = c.M.woodDark;
  const yb = 6.25;
  // 남북으로 걸친 나무 보(기둥 위)
  for (const x of COL_X) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.36, D - 0.2), wood);
    b.position.set(x, yb, 0);
    ceil.add(b);
  }
  // 동서로 걸친 도리(긴 축을 매다는 자리 포함)
  for (const z of [-SHAFT_Z, -3.6, 0, 3.6, SHAFT_Z]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.18, 0.16), wood);
    b.position.set(0, yb - 0.27, z);
    ceil.add(b);
  }
  // 톱니 지붕: 남북으로 되풀이되는 이(마루는 동서로 길게), 북쪽을 보는 곧은 유리 창 + 남쪽으로 내려가는 비탈 판
  const roof = c.P.get('mc:roofBoard', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xd9cdb8 : 0x5a4e40, roughness: 0.9, side: THREE.DoubleSide }));
  const glass = c.P.get('mc:roofGlass', () => new THREE.MeshStandardMaterial({ color: 0xdfe9f2, emissive: SKY, emissiveIntensity: c.bright ? 0.9 : 0.35, roughness: 0.3, side: THREE.DoubleSide }));
  const y0 = 6.45;
  const y1 = H - 0.06;
  const pitch = D / 6;
  const rg: THREE.BufferGeometry[] = [];
  const gg: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const zN = -D / 2 + i * pitch; // 창(북쪽을 봄)
    const zS = zN + pitch;
    const slope = Math.hypot(pitch, y1 - y0);
    const p = new THREE.PlaneGeometry(W - 0.2, slope);
    p.rotateX(-Math.PI / 2 + Math.atan2(y1 - y0, pitch));
    p.translate(0, (y0 + y1) / 2, (zN + zS) / 2);
    rg.push(p);
    const g = new THREE.PlaneGeometry(W - 0.2, y1 - y0 - 0.1);
    g.translate(0, (y0 + y1) / 2, zN + 0.02);
    gg.push(g);
    // 창 살(세로) — 비탈 판 재질로
    for (let x = -W / 2 + 1.5; x < W / 2; x += 3) {
      const m = new THREE.BoxGeometry(0.06, y1 - y0, 0.05);
      m.translate(x, (y0 + y1) / 2, zN + 0.03);
      rg.push(m);
    }
  }
  ceil.add(new THREE.Mesh(mergeGeometries(rg, false)!, roof), new THREE.Mesh(mergeGeometries(gg, false)!, glass));
  // 매단 등(갓 + 전구) — 통로 위 두 줄
  const shade = c.M.ironDark;
  const bulb = c.M.tube;
  for (let x = -26; x <= 26; x += 4) {
    for (const z of [-2.0, 2.0]) {
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, yb - 4.6, 4), shade);
      wire.position.set(x, (yb + 4.6) / 2, z);
      const hat = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.16, 14, 1, true), shade);
      hat.position.set(x, 4.55, z);
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), bulb);
      b.position.set(x, 4.46, z);
      ceil.add(wire, hat, b);
    }
  }
  mergeStatic(ceil);
  collapseStatics(ceil);
  if (!c.bright) {
    const add = (k: number, x: number, z = 0): void => {
      const p = new THREE.PointLight(0xffe2b8, k * 0.45, 0, 1.4);
      p.position.set(x, 4.2, z);
      c.kit.root.add(p);
    };
    add(220, -28);
    add(300, -20);
    add(300, -11);
    add(320, -2);
    add(300, 8);
    add(300, 17);
    add(280, 26);
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.55);
  }
}

// ───────── 긴 축(라인 샤프트) 둘 + 풀리 + 매다는 쇠(행거) ─────────

/** 축 위 풀리 x(전시대·소품 위). 수력 방적기 풀리는 WF_PULLEY 와 같은 x */
const PULLEYS_N = [-22.4, WF_PULLEY[0], -4.4, 5.0, 16.4, 22.2];
const PULLEYS_S = [WHEEL.x + 0.95, -19.0, -11.6, -0.9, 5.4, 10.6, DRILL[0] + 0.25, 23.2, LOOM[0] + 0.55];
const SHAFT_X: [number, number] = [-27.6, 28.2];

function shafts(c: Ctx): (dt: number) => void {
  const grp = new THREE.Group();
  grp.name = 'mc:shaft:ceiling';
  c.kit.root.add(grp);
  const iron = c.M.iron;
  const spinners: THREE.Mesh[] = [];
  for (const [s, list] of [
    [-1, PULLEYS_N],
    [1, PULLEYS_S]
  ] as [number, number[]][]) {
    const z = s * SHAFT_Z;
    const geos: THREE.BufferGeometry[] = [];
    const len = SHAFT_X[1] - SHAFT_X[0];
    const sh = new THREE.CylinderGeometry(0.045, 0.045, len, 10);
    sh.rotateZ(Math.PI / 2);
    sh.translate((SHAFT_X[0] + SHAFT_X[1]) / 2, 0, 0);
    geos.push(sh);
    for (const x of list) {
      // 풀리: 테 + 바퀴살 넷 + 통
      const rim = new THREE.CylinderGeometry(0.3, 0.3, 0.14, 24, 1, true);
      rim.rotateZ(Math.PI / 2);
      rim.translate(x, 0, 0);
      const hub = new THREE.CylinderGeometry(0.08, 0.08, 0.16, 10);
      hub.rotateZ(Math.PI / 2);
      hub.translate(x, 0, 0);
      geos.push(rim, hub);
      for (let k = 0; k < 4; k++) {
        const sp = new THREE.BoxGeometry(0.04, 0.56, 0.04);
        sp.rotateX((k * Math.PI) / 4);
        sp.translate(x, 0, 0);
        geos.push(sp);
      }
    }
    // 이음 고리(축 이음매)
    for (let x = -24; x < 26; x += 8) {
      const col = new THREE.CylinderGeometry(0.075, 0.075, 0.12, 10);
      col.rotateZ(Math.PI / 2);
      col.translate(x, 0, 0);
      geos.push(col);
    }
    const m = new THREE.Mesh(mergeGeometries(geos, false)!, iron);
    m.position.set(0, SHAFT_Y, z);
    grp.add(m);
    spinners.push(m);
  }
  // 매다는 쇠(행거): 도리에서 축까지 — 정적
  const hang = new THREE.Group();
  hang.name = 'mc:hangers:ceiling';
  for (const s of [-1, 1]) {
    for (let x = -26; x <= 26; x += 4) {
      if ([...PULLEYS_N, ...PULLEYS_S].some((p) => Math.abs(p - x) < 0.5)) continue;
      const z = s * SHAFT_Z;
      const h = 5.98 - SHAFT_Y;
      for (const dz of [-0.16, 0.16]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, h, 0.04), c.M.ironDark);
        leg.position.set(x, SHAFT_Y + h / 2, z + dz);
        leg.rotation.x = -dz * 1.2;
        hang.add(leg);
      }
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.14), c.M.ironDark);
      box.position.set(x, SHAFT_Y, z);
      hang.add(box);
    }
  }
  c.kit.root.add(hang);
  mergeStatic(hang);
  collapseStatics(hang);
  return (dt) => {
    for (const m of spinners) m.rotation.x -= dt * 1.6;
  };
}

// ───────── 가죽 벨트(축 풀리 → 기계 풀리). 벨트 무늬가 흘러 도는 것처럼 보인다 ─────────

function beltTexture(): THREE.CanvasTexture {
  const t = canvasTex(32, 128, (g) => {
    g.fillStyle = '#6a3f22';
    g.fillRect(0, 0, 32, 128);
    g.fillStyle = '#4a2a14';
    for (let y = 0; y < 128; y += 32) g.fillRect(0, y, 32, 5);
    g.fillStyle = 'rgba(255,220,170,.16)';
    g.fillRect(3, 0, 3, 128);
  });
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** 두 풀리(위 a 반지름 ra, 아래 b 반지름 rb, 축 = x 방향)를 잇는 벨트 두 가닥(띠). 띠 넓은 면이 풀리 테를 감싸게 */
function beltGeos(a: [number, number, number], ra: number, b: [number, number, number], rb: number, w: number, out: THREE.BufferGeometry[]): void {
  const pa = new THREE.Vector2(a[2], a[1]);
  const pb = new THREE.Vector2(b[2], b[1]);
  const d = pb.clone().sub(pa);
  const L = d.length();
  const ang = Math.atan2(d.y, d.x);
  // 바깥 접선(두 원의 같은 쪽 접선)
  const beta = Math.asin(Math.max(-1, Math.min(1, (ra - rb) / L)));
  for (const s of [1, -1]) {
    const th = ang + s * (Math.PI / 2 + beta);
    const ta = new THREE.Vector2(pa.x + ra * Math.cos(th), pa.y + ra * Math.sin(th));
    const tb = new THREE.Vector2(pb.x + rb * Math.cos(th), pb.y + rb * Math.sin(th));
    const len = ta.distanceTo(tb);
    const g = new THREE.BoxGeometry(w, len, 0.008);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setY(k, uv.getY(k) * len * (s > 0 ? 1 : -1));
    const tilt = Math.atan2(tb.y - ta.y, tb.x - ta.x);
    g.rotateX(-(tilt - Math.PI / 2));
    g.translate((a[0] + b[0]) / 2, (ta.y + tb.y) / 2, (ta.x + tb.x) / 2);
    out.push(g);
  }
}

function beltDrops(c: Ctx): (dt: number) => void {
  const tex = beltTexture();
  const mat = c.P.get('mc:beltRun', () => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 }));
  const geos: THREE.BufferGeometry[] = [];
  // 수력 방적기(북쪽 줄) 벨트 풀리
  beltGeos([WF_PULLEY[0], SHAFT_Y, -SHAFT_Z], 0.3, WF_PULLEY, 0.16, 0.08, geos);
  // 수차 → 남쪽 축
  beltGeos([WHEEL.x + 0.95, SHAFT_Y, SHAFT_Z], 0.3, [WHEEL.x + 0.95, 1.15, WHEEL.z - 0.1], 0.32, 0.1, geos);
  // 옛 탁상 드릴·옛 직기 틀(소품)
  beltGeos([DRILL[0] + 0.25, SHAFT_Y, SHAFT_Z], 0.3, [DRILL[0] + 0.25, 2.02, DRILL[1]], 0.13, 0.06, geos);
  beltGeos([LOOM[0] + 0.55, SHAFT_Y, SHAFT_Z], 0.3, [LOOM[0] + 0.55, 1.42, LOOM[1]], 0.2, 0.07, geos);
  const m = new THREE.Mesh(mergeGeometries(geos, false)!, mat);
  m.name = 'mc:belts';
  c.kit.root.add(m);
  return (dt) => {
    tex.offset.y -= dt * 0.9;
  };
}

// ───────── 수차(남쪽 벽 앞): 나무 바퀴 + 물받이 날개 + 무쇠 굴대 + 물길(흐르는 물) ─────────

function waterWheel(c: Ctx): (dt: number) => void {
  const { x, z, r } = WHEEL;
  const M = c.M;
  const hub = 1.15;
  const wheel = new THREE.Group();
  wheel.position.set(x, hub, z);
  const wg: THREE.BufferGeometry[] = [];
  const ig: THREE.BufferGeometry[] = [];
  for (const dx of [-0.32, 0.32]) {
    const rim = new THREE.TorusGeometry(r, 0.05, 6, 40);
    rim.rotateY(Math.PI / 2);
    rim.translate(dx, 0, 0);
    wg.push(rim);
    for (let k = 0; k < 8; k++) {
      const sp = new THREE.BoxGeometry(0.06, r * 2, 0.07);
      sp.rotateX((k * Math.PI) / 8);
      sp.translate(dx, 0, 0);
      wg.push(sp);
    }
  }
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const bl = new THREE.BoxGeometry(0.66, 0.34, 0.04);
    bl.rotateX(a);
    bl.translate(0, Math.cos(a) * (r - 0.12), Math.sin(a) * (r - 0.12));
    wg.push(bl);
  }
  const ax = new THREE.CylinderGeometry(0.09, 0.09, 1.4, 12);
  ax.rotateZ(Math.PI / 2);
  ax.translate(0.35, 0, 0);
  ig.push(ax);
  // 굴대 끝 풀리(남쪽 축으로 오르는 벨트)
  const pl = new THREE.CylinderGeometry(0.32, 0.32, 0.14, 24);
  pl.rotateZ(Math.PI / 2);
  pl.translate(0.95, 0, -0.1);
  ig.push(pl);
  wheel.add(new THREE.Mesh(mergeGeometries(wg, false)!, M.wood), new THREE.Mesh(mergeGeometries(ig, false)!, M.iron));
  c.kit.root.add(wheel);
  // 굴대 받침(정적) + 물길
  const st = new THREE.Group();
  for (const dx of [-0.55, 1.15]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, hub, 0.3), M.woodDark);
    post.position.set(x + dx, hub / 2, z);
    st.add(post);
  }
  // 바닥 물받이 통(돌) + 위 물길(벽에서 나옴)
  const trough = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.36, 1.6), M.iron);
  trough.position.set(x, 0.18, z - 0.25);
  const chute = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 1.0), M.woodDark);
  chute.position.set(x, hub + r + 0.18, z + 0.45);
  st.add(trough, chute);
  st.traverse((o) => o.updateMatrix());
  c.statics.add(st);
  // 흐르는 물: 물길 위 + 바퀴 앞으로 떨어지는 물 + 통 안 물(무늬가 흐름)
  const wt = canvasTex(64, 256, (g) => {
    const grd = g.createLinearGradient(0, 0, 64, 0);
    grd.addColorStop(0, '#2f6fae');
    grd.addColorStop(0.5, '#7fc0f0');
    grd.addColorStop(1, '#2f6fae');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 256);
    g.fillStyle = 'rgba(255,255,255,.35)';
    for (let i = 0; i < 18; i++) g.fillRect((i * 37) % 60, (i * 53) % 256, 3, 22);
  });
  wt.wrapS = wt.wrapT = THREE.RepeatWrapping;
  const wm = new THREE.MeshStandardMaterial({ map: wt, emissive: 0x2a6aa0, emissiveMap: wt, emissiveIntensity: c.bright ? 0.25 : 0.6, roughness: 0.2, transparent: true, opacity: 0.85 });
  const wg2: THREE.BufferGeometry[] = [];
  const top = new THREE.PlaneGeometry(0.56, 1.0);
  top.rotateX(-Math.PI / 2);
  top.translate(x, hub + r + 0.25, z + 0.45);
  const fall = new THREE.PlaneGeometry(0.5, hub + r - 0.1);
  fall.translate(x, (hub + r + 0.2) / 2 + 0.05, z - 0.06);
  const pool = new THREE.PlaneGeometry(0.9, 1.5);
  pool.rotateX(-Math.PI / 2);
  pool.translate(x, 0.37, z - 0.25);
  wg2.push(top, fall, pool);
  const water = new THREE.Mesh(mergeGeometries(wg2, false)!, wm);
  water.name = 'mc:wheelWater';
  c.kit.root.add(water);
  c.kit.collider.addBox(x + 0.3, z - 0.1, 1.15, 0.95);
  return (dt) => {
    wheel.rotation.x -= dt * 0.55;
    wt.offset.y += dt * 1.2;
  };
}

// ───────── 구역 표지(천장에 매단 나무 판, 앞뒤 두 면) ─────────

function zoneSigns(c: Ctx): void {
  const n = T.zones.length;
  const cols = ZONES.map((z) => z.color);
  const tex = canvasTex(1024, 256 * n, (g) => {
    T.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#2a1d12';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(cols[i]!);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 54px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f8f1e4';
      g.font = `900 72px ${FONT}`;
      g.fillText(z.t, 64, y0 + 120);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'mc:zoneSigns';
  c.kit.root.add(grp);
  const geos: THREE.BufferGeometry[] = [];
  const frame = new THREE.Group();
  const sy = 4.85;
  const top = 5.98;
  ZONES.forEach((z, i) => {
    const sx = (z.x0 + z.x1) / 2 + (z.key === 'C' ? -2.4 : 0);
    for (const face of [0, 1]) {
      const geo = new THREE.PlaneGeometry(4.0, 1.0);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
      geo.rotateY(face ? Math.PI / 2 : -Math.PI / 2);
      geo.translate(face ? sx + 0.03 : sx - 0.03, sy, 0);
      geos.push(geo);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.06, 4.06), c.M.woodDark);
    back.position.set(sx, sy, 0);
    frame.add(back);
    for (const dz of [-1.7, 1.7]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, top - (sy + 0.53), 4), c.M.ironDark);
      w.position.set(sx, (top + sy + 0.53) / 2, dz);
      frame.add(w);
    }
  });
  grp.add(frame);
  mergeStatic(frame);
  grp.add(new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.7, roughness: 0.5 })));
}

// ───────── 바닥: 나무 널빤지 + 구역 색 테두리 + 가운데 닳은 통로와 「그래서 → 다음」 화살표 ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(17);
  const tex = canvasTex(W * PX, D * PX, (g) => {
    // 널빤지(동서로 길게, 폭 0.2 m)
    const pw = 0.2 * PX;
    for (let row = 0; row * pw < D * PX; row++) {
      let x = -r() * 3 * PX;
      while (x < W * PX) {
        const len = (2.2 + r() * 2.4) * PX;
        const v = 0.86 + r() * 0.2;
        const base = b ? [196, 150, 104] : [92, 66, 44];
        g.fillStyle = `rgb(${Math.round(base[0]! * v)},${Math.round(base[1]! * v)},${Math.round(base[2]! * v)})`;
        g.fillRect(x, row * pw, len, pw);
        // 나뭇결
        g.strokeStyle = b ? 'rgba(90,55,25,.18)' : 'rgba(0,0,0,.2)';
        g.lineWidth = 1;
        for (let k = 0; k < 2; k++) {
          const yy = row * pw + 2 + r() * (pw - 4);
          g.beginPath();
          g.moveTo(x + 4, yy);
          g.bezierCurveTo(x + len * 0.3, yy + (r() - 0.5) * 3, x + len * 0.7, yy + (r() - 0.5) * 3, x + len - 4, yy);
          g.stroke();
        }
        g.fillStyle = b ? 'rgba(60,35,15,.45)' : 'rgba(0,0,0,.55)';
        g.fillRect(x + len - 1, row * pw, 2, pw);
        x += len;
      }
      g.fillStyle = b ? 'rgba(60,35,15,.4)' : 'rgba(0,0,0,.5)';
      g.fillRect(0, row * pw + pw - 1, W * PX, 1.5);
    }
    // 들어가는 곳(옅은 황동 판)
    g.fillStyle = css(MC_2);
    g.globalAlpha = b ? 0.22 : 0.06;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 36);
    g.fill();
    // 구역 색 테두리(전시대 두 줄)
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 30;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 30);
      for (const [za, zb] of [
        [-12.4, -AISLE - 0.25],
        [AISLE + 0.25, 12.4]
      ] as const) {
        g.globalAlpha = b ? 0.12 : 0.08;
        g.fillStyle = css(z.color);
        roundRect(g, x0, toZ(za), x1 - x0, toZ(zb) - toZ(za), 30);
        g.fill();
        g.globalAlpha = b ? 0.7 : 0.5;
        g.strokeStyle = css(z.color);
        g.lineWidth = 5;
        roundRect(g, x0 + 8, toZ(za) + 8, x1 - x0 - 16, toZ(zb) - toZ(za) - 16, 26);
        g.stroke();
      }
    }
    // 가운데 통로: 닳아 옅어진 길 + 가장자리 쇠 띠
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.2);
    g.globalAlpha = b ? 0.22 : 0.16;
    g.fillStyle = b ? '#f3dfbf' : '#c9a878';
    g.fillRect(ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE));
    g.globalAlpha = b ? 0.8 : 0.6;
    g.fillStyle = b ? '#5d5448' : '#2b2622';
    for (const zz of [-AISLE, AISLE]) g.fillRect(ax0, toZ(zz) - 3, ax1 - ax0, 6);
    // 「그래서 → 다음」 화살표(통로 가운데, 서 → 동) — 황동 칠
    const arrows: [number, boolean][] = [];
    for (let x = X_A + 1.8; x < X_END - 2.6; x += 3.4) {
      if ([X_A, X_B, X_C, X_D].some((bx) => Math.abs(x - bx) < 1.3)) continue;
      arrows.push([x, ZONES.some((z) => x > z.x0 && x - z.x0 < 3.4)]);
    }
    g.globalAlpha = b ? 0.9 : 0.75;
    for (const [x, label] of arrows) {
      const cx = toX(x);
      const cz = toZ(0);
      const L = 1.6 * PX;
      const w = 0.36 * PX;
      g.fillStyle = b ? '#8a6418' : '#e2b860';
      g.beginPath();
      g.moveTo(cx - L / 2, cz - w * 0.22);
      g.lineTo(cx + L / 2 - w * 1.3, cz - w * 0.22);
      g.lineTo(cx + L / 2 - w * 1.3, cz - w * 0.55);
      g.lineTo(cx + L / 2, cz);
      g.lineTo(cx + L / 2 - w * 1.3, cz + w * 0.55);
      g.lineTo(cx + L / 2 - w * 1.3, cz + w * 0.22);
      g.lineTo(cx - L / 2, cz + w * 0.22);
      g.closePath();
      g.fill();
      if (label) {
        g.font = `800 ${Math.round(0.26 * PX)}px ${FONT}`;
        g.textAlign = 'left';
        g.textBaseline = 'top';
        g.fillText(T.arrowNext, cx - L / 2, cz + w * 0.75);
      }
    }
    // 공작실 앞 노랑·검정 빗금(들어가는 자리)
    g.globalAlpha = b ? 0.75 : 0.6;
    const bx0 = toX(SHOP_X - SHOP_W / 2);
    const bx1 = toX(SHOP_X + SHOP_W / 2);
    const bz0 = toZ(-7.9);
    const bz1 = toZ(-7.6);
    g.save();
    g.beginPath();
    g.rect(bx0, bz0, bx1 - bx0, bz1 - bz0);
    g.clip();
    for (let x = bx0 - 40; x < bx1 + 40; x += 28) {
      g.fillStyle = '#e8b923';
      g.beginPath();
      g.moveTo(x, bz1);
      g.lineTo(x + 14, bz1);
      g.lineTo(x + 26, bz0);
      g.lineTo(x + 12, bz0);
      g.closePath();
      g.fill();
    }
    g.restore();
    g.globalAlpha = 1;
  });
  tex.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: tex, roughness: b ? 0.78 : 0.7, metalness: 0 }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.005;
  m.receiveShadow = true;
  m.name = 'mc:floorPlanks';
  c.kit.root.add(m);
}

// ───────── 주제 띠 넷(공용 yearBand, 연도 없음) ─────────

function bands(c: Ctx): void {
  const list: [number, { text: string }, number][] = [
    [X_A, T.bands.A, A_COLOR],
    [X_B, T.bands.B, B_COLOR],
    [X_C, T.bands.C, C_COLOR],
    [X_D, T.bands.D, D_COLOR]
  ];
  for (const [x, bb, color] of list) c.kit.root.add(yearBand({ x, length: D - 1.4, width: 1.0, text: bb.text, color, bright: c.bright }));
}

// ───────── 벽: 붉은 벽돌 + 회벽 + 아치 창 + 무쇠 기둥 ─────────

function brickTexture(bright: boolean): THREE.CanvasTexture {
  const t = canvasTex(512, 256, (g) => {
    g.fillStyle = bright ? '#cbbba6' : '#4a3a30';
    g.fillRect(0, 0, 512, 256);
    const r = rng(9);
    const rows = 8;
    const bh = 256 / rows;
    const bw = 128;
    for (let i = 0; i < rows; i++) {
      const off = (i % 2) * (bw / 2);
      for (let x = -bw; x < 512 + bw; x += bw) {
        const v = 0.85 + r() * 0.25;
        const base = bright ? [170, 86, 58] : [104, 52, 38];
        g.fillStyle = `rgb(${Math.round(base[0]! * v)},${Math.round(base[1]! * v)},${Math.round(base[2]! * v)})`;
        g.fillRect(x + off + 2, i * bh + 2, bw - 4, bh - 4);
      }
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

function windowTexture(): THREE.CanvasTexture {
  return canvasTex(128, 256, (g) => {
    g.fillStyle = '#3a2a20';
    g.fillRect(0, 0, 128, 256);
    g.save();
    g.beginPath();
    g.moveTo(10, 250);
    g.lineTo(10, 64);
    g.arc(64, 64, 54, Math.PI, 0);
    g.lineTo(118, 250);
    g.closePath();
    g.clip();
    const grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, '#f4f8fc');
    grd.addColorStop(1, '#c7d8e6');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 256);
    g.fillStyle = '#3a2a20';
    for (const x of [42, 86]) g.fillRect(x - 2, 0, 4, 256);
    for (let y = 64; y < 256; y += 46) g.fillRect(0, y - 2, 128, 4);
    g.restore();
  });
}

/** 판 하나(가로 len, 높이 h, 앞면 +z) — 텍스처 한 장이 가로 ux m × 세로 uy m 가 되게 UV 를 늘린다 */
function wallPlane(len: number, h: number, ux: number, uy: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(len, h);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (len / ux), uv.getY(k) * (h / uy));
  return geo;
}

function walls(c: Ctx): void {
  const brick = c.P.get('mc:brickWall', () => new THREE.MeshStandardMaterial({ map: brickTexture(c.bright), roughness: 0.92, metalness: 0 }));
  const plaster = c.P.get('mc:plasterWall', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xf0eadf : 0x6f6a62, roughness: 0.95 }));
  const bg: THREE.BufferGeometry[] = [];
  const pg: THREE.BufferGeometry[] = [];
  const base = 0.3;
  const hb = BRICK_H - base;
  const hp = H - BRICK_H;
  const put = (list: THREE.BufferGeometry[], len: number, h: number, ux: number, uy: number, rot: number, x: number, y: number, z: number): void => {
    const geo = wallPlane(len, h, ux, uy);
    geo.rotateY(rot);
    geo.translate(x, y, z);
    list.push(geo);
  };
  for (const s of [-1, 1]) {
    const rot = s > 0 ? Math.PI : 0;
    const z = s * (D / 2 - 0.045);
    put(bg, W - 0.1, hb, 2.0, 1.0, rot, 0, base + hb / 2, z);
    put(pg, W - 0.1, hp, 1, 1, rot, 0, BRICK_H + hp / 2, z);
  }
  for (const sx of [-1, 1]) {
    for (const s of [-1, 1]) {
      const len = D / 2 - 2.2;
      const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
      put(bg, len, hb, 2.0, 1.0, rot, sx * (W / 2 - 0.045), base + hb / 2, s * (2.2 + len / 2));
      put(pg, len, hp, 1, 1, rot, sx * (W / 2 - 0.045), BRICK_H + hp / 2, s * (2.2 + len / 2));
    }
  }
  const bm = new THREE.Mesh(mergeGeometries(bg, false)!, brick);
  bm.name = 'mc:brick';
  const pm = new THREE.Mesh(mergeGeometries(pg, false)!, plaster);
  pm.name = 'mc:plaster';
  c.statics.add(bm, pm);
  // 아치 창(벽돌 벽, 기둥 사이) — 벽 패널·수차·공작실 자리는 뺀다
  const winMat = c.P.get('mc:window', () => {
    const t = windowTexture();
    return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: c.bright ? 0.55 : 0.22, roughness: 0.4 });
  });
  const wg: THREE.BufferGeometry[] = [];
  const skipN = [-18, 12, 18];
  const skipS = [-6, 0];
  for (const s of [-1, 1]) {
    for (let x = -24; x <= 24; x += 6) {
      if ((s < 0 ? skipN : skipS).includes(x)) continue;
      const geo = new THREE.PlaneGeometry(1.5, 2.9);
      if (s > 0) geo.rotateY(Math.PI);
      geo.translate(x, 3.05, s * (D / 2 - 0.06));
      wg.push(geo);
    }
  }
  const wm = new THREE.Mesh(mergeGeometries(wg, false)!, winMat);
  wm.name = 'mc:windows';
  c.statics.add(wm);
  const g = new THREE.Group();
  // 걸레받이(나무 띠)와 벽돌 위 돌림띠
  for (const s of [-1, 1]) {
    const z = s * (D / 2 - 0.06);
    const sk = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, base, 0.1), c.M.woodDark);
    sk.position.set(0, base / 2, z);
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.12, 0.16), c.M.plaster);
    ledge.position.set(0, BRICK_H + 0.06, z);
    g.add(sk, ledge);
  }
  for (const sx of [-1, 1]) {
    for (const s of [-1, 1]) {
      const len = D / 2 - 2.2;
      const sk = new THREE.Mesh(new THREE.BoxGeometry(0.1, base, len), c.M.woodDark);
      sk.position.set(sx * (W / 2 - 0.06), base / 2, s * (2.2 + len / 2));
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, len), c.M.plaster);
      ledge.position.set(sx * (W / 2 - 0.06), BRICK_H + 0.06, s * (2.2 + len / 2));
      g.add(sk, ledge);
    }
  }
  // 무쇠 기둥(둥근 몸 + 받침 + 머리) — 보를 받친다
  const top = 6.08;
  for (const s of [-1, 1]) {
    const z = s * (D / 2 - 0.4);
    const xs = COL_X.filter((x) => !(s < 0 && x > SHOP[0] && x < SHOP[1]));
    for (const x of xs) {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, top - 0.5, 12), c.M.iron);
      body.position.set(x, 0.25 + (top - 0.5) / 2, z);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.3, 12), c.M.iron);
      foot.position.set(x, 0.15, z);
      const capital = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.14, 0.24, 12), c.M.iron);
      capital.position.set(x, top - 0.08, z);
      g.add(body, foot, capital);
      c.kit.collider.addCircle(x, z, 0.3);
    }
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).updateMatrix();
  });
  c.statics.add(g);
  // 들어가는 곳 양옆 벽(서쪽 벽, 동쪽을 본다): 관 이름 판
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.3, -4.4], yaw: Math.PI / 2, color: MC_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.3, 5.8], yaw: Math.PI / 2, color: MC_COLOR }
    ],
    0.2
  );
  t.name = 'mc:entryTags';
  c.kit.root.add(t);
}

// ───────── 공방 소품(이름표 없음, 움직이지 않음) ─────────

function props(c: Ctx): void {
  const g = new THREE.Group();
  const M = c.M;
  const add = (m: THREE.Mesh, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Mesh => {
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    g.add(m);
    return m;
  };
  const col = c.kit.collider;
  const r = rng(41);
  // 실패 더미(첫째 구역 남쪽 벽 앞): 나무 실패에 감긴 실
  const bobbin = (x: number, y: number, z: number, lay: boolean): void => {
    const rx = lay ? Math.PI / 2 : 0;
    const rz = lay ? r() * Math.PI : 0;
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.24, 12), M.yarn), x, y, z, rx, 0, rz);
    for (const d of [-0.13, 0.13]) {
      const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.025, 12), M.woodLight);
      if (lay) {
        flange.position.set(x + Math.sin(rz) * d * -1, y, z + Math.cos(rz) * d);
        flange.rotation.set(rx, 0, rz);
        g.add(flange);
      } else add(flange, x, y + d, z);
    }
  };
  {
    const [x0, z0] = [-24.6, 11.4];
    // 바구니(나무 상자) + 쌓인 실패
    add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.42, 0.8), M.wood), x0, 0.21, z0);
    for (let i = 0; i < 10; i++) bobbin(x0 - 0.45 + (i % 5) * 0.22, 0.56, z0 - 0.18 + Math.floor(i / 5) * 0.34, false);
    for (let i = 0; i < 4; i++) bobbin(x0 - 0.3 + i * 0.22, 0.83, z0 - 0.02, false);
    bobbin(x0 + 0.85, 0.1, z0 + 0.1, true);
    col.addBox(x0, z0, 0.75, 0.5);
  }
  // 솜 더미(첫째 구역 북쪽 벽 앞): 마대 꾸러미 셋
  {
    const bale = (x: number, y: number, z: number, ry: number): void => {
      add(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.6, 0.62), c.P.get('mc:sack', () => new THREE.MeshStandardMaterial({ color: 0xc8b48a, roughness: 0.95 }))), x, y, z, 0, ry);
      for (const dx of [-0.25, 0.25]) add(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.62, 0.64), M.ironDark), x + Math.cos(ry) * dx, y, z - Math.sin(ry) * dx, 0, ry);
      add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), M.cotton), x + 0.3, y + 0.32, z + 0.05);
    };
    bale(-18.9, 0.3, -11.6, 0.1);
    bale(-17.8, 0.3, -11.8, -0.15);
    bale(-18.4, 0.9, -11.7, 0.05);
    col.addBox(-18.35, -11.7, 1.1, 0.55);
  }
  // 나무 상자(둘째 구역 북쪽 벽 앞, 넷째 구역)
  const crate = (x: number, z: number, s: number, y = s / 2, ry = 0): void => {
    add(new THREE.Mesh(new THREE.BoxGeometry(s, s, s), M.woodLight), x, y, z, 0, ry);
    for (const dy of [-s * 0.32, s * 0.32]) add(new THREE.Mesh(new THREE.BoxGeometry(s + 0.02, 0.06, s + 0.02), M.wood), x, y + dy, z, 0, ry);
  };
  crate(-1.6, -11.6, 0.7);
  crate(-0.8, -11.7, 0.6);
  crate(-1.25, -11.65, 0.5, 0.95);
  col.addBox(-1.2, -11.65, 0.85, 0.45);
  crate(25.6, -11.6, 0.7, 0.35, 0.2);
  crate(26.5, -11.5, 0.55, 0.275, -0.1);
  col.addBox(26.0, -11.55, 0.85, 0.45);
  // 공구 선반(셋째 구역 남쪽 벽 앞): 나무 선반 + 줄·망치·자 + 걸린 렌치
  {
    const [x, z] = [13.4, 12.15];
    for (const dx of [-0.95, 0.95]) add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.8, 0.4), M.woodDark), x + dx, 0.9, z);
    for (const y of [0.4, 0.95, 1.5]) add(new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.04, 0.42), M.wood), x, y, z);
    for (let i = 0; i < 5; i++) add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 8), M.steel), x - 0.7 + i * 0.3, 1.02, z - 0.05, 0, 0, Math.PI / 2);
    for (let i = 0; i < 3; i++) add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.1), M.iron), x - 0.5 + i * 0.5, 0.48, z);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.02, 0.05), M.brass), x, 1.53, z - 0.1);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.3), M.paint), x + 0.5, 1.7, z);
    col.addBox(x, z, 1.05, 0.3);
  }
  // 옛 탁상 드릴(셋째 구역 남쪽, 축에서 벨트가 내려옴)
  {
    const [x, z] = DRILL;
    add(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.6), M.iron), x, 0.04, z);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.9, 10), M.iron), x - 0.1, 0.95, z - 0.15);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.42), M.iron), x, 0.78, z + 0.05);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.36), M.paint), x, 1.72, z);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.4, 8), M.steel), x, 1.4, z + 0.08);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 16), M.iron), x + 0.25, 2.02, z, 0, 0, Math.PI / 2);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.04), M.iron), x + 0.12, 2.02, z);
    col.addBox(x, z, 0.45, 0.4);
  }
  // 옛 직기 틀(넷째 구역 남쪽, 축에서 벨트가 내려옴)
  {
    const [x, z] = LOOM;
    for (const dx of [-0.6, 0.6]) for (const dz of [-0.4, 0.4]) add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.3, 0.08), M.woodDark), x + dx, 0.65, z + dz);
    for (const y of [0.35, 1.25]) for (const dz of [-0.4, 0.4]) add(new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.07, 0.07), M.woodDark), x, y, z + dz);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.2, 12), M.yarn), x, 0.95, z - 0.36, 0, 0, Math.PI / 2);
    add(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.01, 0.7), M.yarn), x, 0.95, z);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.2, 12), c.P.get('mc:cloth', () => new THREE.MeshStandardMaterial({ color: 0xe9dcc0, roughness: 0.9 }))), x, 0.9, z + 0.38, 0, 0, Math.PI / 2);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 16), M.iron), x + 0.55, 1.42, z, 0, 0, Math.PI / 2);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.3, 8), M.iron), x, 1.42, z, 0, 0, Math.PI / 2);
    col.addBox(x, z, 0.75, 0.55);
  }
  // 손수레(넷째 구역 북쪽): 나무 짐칸 + 바퀴 둘 + 실은 상자
  {
    const [x, z] = [19.9, -11.2];
    add(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.7), M.wood), x, 0.5, z);
    for (const dz of [-0.36, 0.36]) add(new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 6, 18), M.iron), x - 0.25, 0.3, z + dz);
    for (const dz of [-0.28, 0.28]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 6), M.woodDark), x + 0.95, 0.72, z + dz, 0, 0, 1.2);
    crate(x - 0.1, z, 0.5, 0.79);
    col.addBox(x + 0.2, z, 0.95, 0.45);
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).updateMatrix();
  });
  c.statics.add(g);
}

// ───────── 구역 입구 패널(남쪽, 서쪽을 본다) ─────────

function stand(c: Ctx, x: number, z: number, axis: 'x' | 'z', w: number): void {
  for (const s of [-1, 1]) {
    const px = axis === 'x' ? x : x + (s * w) / 2;
    const pz = axis === 'x' ? z + (s * w) / 2 : z;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.7, 0.09), c.M.woodDark);
    post.position.set(px, 1.35, pz);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(axis === 'x' ? 0.6 : 0.12, 0.05, axis === 'x' ? 0.12 : 0.6), c.M.iron);
    foot.position.set(px, 0.025, pz);
    c.statics.add(post, foot);
  }
  if (axis === 'x') c.kit.collider.addBox(x, z, 0.18, w / 2 + 0.1);
  else c.kit.collider.addBox(x, z, w / 2 + 0.1, 0.18);
}

function gates(c: Ctx): void {
  const gz = 10.4;
  for (const z of ZONES) {
    const x = z.x0 + 0.85;
    const g = T.gates[z.key];
    stand(c, x, gz, 'x', 2.8);
    c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: z.color, pos: [x - 0.07, gz], rotY: -Math.PI / 2, width: 2.7, y: 1.6, ratio: 0.74 });
  }
}

// ───────── 들어가는 글 ─────────

function entrance(c: Ctx): void {
  const x = -24.6;
  stand(c, x, 0, 'x', 2.7);
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: MC_COLOR, pos: [x - 0.07, 0], rotY: -Math.PI / 2, width: 2.6, y: 1.62, ratio: 0.98 });
}

// ───────── 벽 패널: 여섯 물음 자리 둘(북쪽 벽) · 힘의 줄기(남쪽 벽) ─────────

function rowsDraw(rows: [string, string][], color: number, split = 0.36) {
  return (g: CanvasRenderingContext2D, gx: number, gy: number, gw: number, gh: number): void => {
    const rh = Math.min(64, gh / rows.length);
    rows.forEach(([a, bb], i) => {
      const y = gy + i * rh;
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.09)';
      roundRect(g, gx, y + 3, gw, rh - 6, 10);
      g.fill();
      g.fillStyle = css(color);
      g.font = `800 26px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(a, gx + 18, y + rh / 2);
      g.fillStyle = '#f4f0ee';
      let fs = 28;
      g.font = `700 ${fs}px ${FONT}`;
      while (fs > 15 && g.measureText(bb).width > gw * (1 - split) - 14) g.font = `700 ${--fs}px ${FONT}`;
      g.fillText(bb, gx + gw * split, y + rh / 2);
    });
  };
}

function wallPanels(c: Ctx): void {
  const k = c.kit;
  const nz = -D / 2 + OFF;
  const sz = D / 2 - OFF;
  k.panel({ title: T.wallA.title, kicker: T.wallA.kicker, color: A_COLOR, pos: [-18.8, nz], rotY: 0, width: 3.0, y: 2.35, ratio: 0.72, drawAt: 'bottom', draw: rowsDraw(T.wallA.rows, A_COLOR) });
  k.panel({ title: T.wallC.title, kicker: T.wallC.kicker, color: C_COLOR, pos: [16.9, nz], rotY: 0, width: 3.0, y: 2.35, ratio: 0.72, drawAt: 'bottom', draw: rowsDraw(T.wallC.rows, C_COLOR) });
  const P = T.power;
  k.panel({
    title: P.title,
    kicker: P.kicker,
    color: B_COLOR,
    pos: [0.9, sz],
    rotY: Math.PI,
    width: 2.9,
    y: 2.45,
    ratio: 0.6,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const n = P.steps.length;
      const bw = (gw - (n - 1) * 26) / n;
      P.steps.forEach((s, i) => {
        const x = gx + i * (bw + 26);
        const here = i === 2;
        g.fillStyle = here ? css(B_COLOR) : 'rgba(255,255,255,0.1)';
        roundRect(g, x, gy + 30, bw, gh - 40, 14);
        g.fill();
        g.fillStyle = '#f8f4f2';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        let fs = 26;
        const words = s.split(' ');
        const lines: string[] = [];
        let cur = '';
        g.font = `800 ${fs}px ${FONT}`;
        for (const w of words) {
          const t = cur ? `${cur} ${w}` : w;
          if (g.measureText(t).width > bw - 20 && cur) {
            lines.push(cur);
            cur = w;
          } else cur = t;
        }
        if (cur) lines.push(cur);
        while (fs > 16 && lines.length * (fs + 6) > gh - 60) fs--;
        g.font = `800 ${fs}px ${FONT}`;
        lines.forEach((l, j) => g.fillText(l, x + bw / 2, gy + 30 + (gh - 40) / 2 + (j - (lines.length - 1) / 2) * (fs + 6)));
        if (here) {
          g.fillStyle = css(B_COLOR);
          g.font = `900 22px ${FONT}`;
          g.fillText(P.here, x + bw / 2, gy + 12);
        }
        if (i < n - 1) {
          g.fillStyle = '#d8e6f4';
          g.font = `900 30px ${FONT}`;
          g.fillText('→', x + bw + 13, gy + 30 + (gh - 40) / 2);
        }
      });
    }
  });
}

// ───────── 나가는 길(동쪽 벽, 문 북쪽) ─────────

function exitPanel(c: Ctx): void {
  const E = T.exit;
  const open = isManuHallOpen('mass');
  const body = fill(E.body, { 문: open ? E.go : E.goLobby });
  c.kit.panel({ title: open ? E.title : E.titleLobby, body, kicker: E.kicker, color: 0x6a7f96, pos: [W / 2 - OFF, -5.0], rotY: -Math.PI / 2, width: 2.9, y: 1.95, ratio: 0.78 });
}
