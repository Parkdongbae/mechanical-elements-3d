// 「포니의 수출 지도」(export-map): 바닥에 까는 큰 세계 지도(코드로 그린 대륙 윤곽, 큰 바다가 가운데).
// 울산에서 바다로 나가는 뱃길은 「방향만」 나타낸다(첫 수출 나라는 자료마다 달라 쓰지 않음 — 값 표 C13).
// 체험: 연도 슬라이더 1975~1986 → 1976 수출 시작(뱃길·작은 배), 1982.7 누적 30만 대, 1986 엑셀 수출.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { FlowDots, glowSprite } from '../../../../musk/kit/fx';
import { FONT, css } from '../../../../musk/kit/text';
import { type Ctx, canvasTex, light, floorDecal, lectern, CAR_COLOR } from '../common';
import { TEXT } from '../data';

const MX = -21.2; // 지도 가운데
const MZ = 10.4;
const MW = 12.4; // 지도 가로(m)
const LAT0 = 78;
const LAT1 = -58;
const MD = (MW * (LAT0 - LAT1)) / 360; // 세로(m)
const LON_C = 150; // 가운데 경도

type LL = [number, number];
const LAND: LL[][] = [
  // 유라시아
  [[-9, 43], [-9, 37], [-6, 36], [3, 43], [10, 44], [12, 38], [16, 38], [18, 40], [13, 45], [19, 42], [23, 36], [27, 41], [29, 41], [36, 36], [35, 32], [34, 28], [39, 21], [43, 13], [52, 15], [57, 19], [56, 26], [51, 24], [48, 30], [50, 30], [57, 25], [62, 25], [67, 24], [73, 20], [77, 8], [80, 15], [87, 22], [92, 22], [94, 17], [98, 16], [98, 8], [100, 4], [103, 1], [104, 10], [106, 9], [109, 12], [108, 16], [106, 20], [110, 21], [117, 23], [121, 29], [122, 31], [121, 36], [119, 37], [122, 38], [118, 39], [122, 41], [125, 40], [126, 38], [126.5, 34.5], [129.3, 35.3], [129.5, 37], [128, 39], [130, 42], [135, 43], [140, 48], [141, 52], [137, 54], [140, 59], [150, 59], [156, 61], [160, 61], [163, 59], [157, 51], [162, 55], [172, 61], [180, 65], [180, 69], [170, 70], [160, 70], [150, 72], [140, 72], [130, 71], [113, 74], [105, 77], [95, 76], [80, 73], [70, 73], [67, 69], [60, 70], [45, 68], [41, 67], [33, 69], [25, 71], [15, 68], [5, 61], [5, 58], [8, 57], [10, 59], [12, 56], [10, 54], [8, 54], [4, 52], [2, 51], [-2, 48], [-4, 48], [-1, 46], [-2, 43]],
  // 일본
  [[130, 31], [132, 34], [135, 34], [140, 35], [141, 38], [142, 40], [141, 42], [145, 43], [142, 46], [140, 43], [139, 38], [136, 37], [133, 35.5], [130, 34]],
  // 영국·아일랜드
  [[-5, 50], [1, 51], [2, 53], [-1, 55], [-2, 57], [-5, 58], [-6, 56], [-4, 54], [-5, 52]],
  [[-10, 52], [-6, 52], [-6, 55], [-9, 54]],
  // 아이슬란드
  [[-24, 64], [-14, 64], [-14, 66], [-22, 66]],
  // 아프리카
  [[-17, 21], [-16, 12], [-12, 7], [-5, 5], [4, 6], [9, 4], [10, -2], [13, -6], [12, -17], [15, -27], [18, -34], [22, -34], [28, -33], [32, -28], [35, -24], [40, -15], [40, -10], [39, -5], [42, 0], [47, 5], [51, 12], [44, 11], [43, 13], [39, 18], [35, 26], [32, 31], [25, 32], [20, 31], [10, 34], [10, 37], [-1, 36], [-6, 36], [-10, 30], [-13, 27]],
  [[44, -25], [47, -25], [50, -15], [49, -12], [44, -17]],
  // 오스트레일리아·뉴질랜드
  [[114, -22], [114, -34], [118, -35], [124, -33], [131, -31], [138, -35], [141, -38], [146, -39], [150, -37], [153, -31], [153, -25], [146, -19], [142, -11], [136, -12], [136, -15], [130, -12], [126, -14], [122, -18]],
  [[172, -34], [175, -37], [178, -38], [174, -41], [171, -45], [167, -46], [170, -42]],
  // 동남아 섬들
  [[95, 5], [106, -6], [104, -5], [98, 1]],
  [[105, -6], [115, -8], [106, -7.5]],
  [[109, 1], [117, 7], [119, 1], [116, -4], [110, -3]],
  [[131, -1], [141, -3], [150, -10], [143, -9], [138, -8], [132, -4]],
  [[120, 18], [122, 18], [124, 12], [126, 7], [122, 7], [120, 14]],
  // 북아메리카·그린란드
  [[-168, 66], [-162, 70], [-141, 70], [-128, 70], [-115, 68], [-95, 72], [-82, 73], [-80, 63], [-94, 59], [-90, 57], [-82, 55], [-79, 52], [-76, 57], [-78, 62], [-70, 60], [-61, 56], [-56, 52], [-60, 47], [-66, 44], [-70, 41], [-74, 40], [-76, 35], [-81, 31], [-80, 25], [-82, 27], [-84, 30], [-90, 29], [-95, 29], [-97, 26], [-97, 22], [-92, 19], [-87, 21], [-88, 16], [-84, 15], [-83, 10], [-78, 9], [-80, 7], [-86, 11], [-92, 14], [-97, 16], [-105, 20], [-110, 24], [-112, 29], [-109, 23], [-111, 25], [-115, 30], [-117, 33], [-121, 35], [-124, 40], [-124, 47], [-127, 51], [-133, 56], [-140, 60], [-147, 61], [-152, 59], [-158, 57], [-164, 55], [-158, 58], [-162, 60], [-166, 62]],
  [[-73, 78], [-60, 82], [-30, 83], [-20, 80], [-20, 72], [-30, 68], [-42, 60], [-50, 64], [-55, 70], [-62, 76]],
  // 남아메리카
  [[-80, 9], [-77, 8], [-72, 12], [-62, 11], [-52, 5], [-50, 0], [-44, -2], [-35, -6], [-39, -14], [-41, -22], [-48, -26], [-53, -34], [-58, -38], [-63, -41], [-65, -47], [-69, -52], [-72, -54], [-75, -48], [-73, -38], [-71, -30], [-70, -18], [-76, -14], [-81, -5], [-80, 0], [-78, 2]]
];

const ULSAN: LL = [129.3, 35.5];
/** 뱃길 끝(바다 한가운데 — 방향만): 동쪽 큰 바다, 남서쪽 인도양, 남동쪽 먼바다 */
const ROUTES: LL[][] = [
  [ULSAN, [140, 33], [170, 32], [-160, 28], [-140, 22]],
  [ULSAN, [127, 30], [118, 15], [100, 4], [85, 2], [72, -2]],
  [ULSAN, [134, 28], [150, 10], [170, -10], [-170, -22]]
];

/** 경도·위도 → 지도 칸 안 비율(0~1) */
function uv([lon, lat]: LL): [number, number] {
  let d = lon - LON_C;
  d = ((((d + 180) % 360) + 360) % 360) - 180;
  return [(d + 180) / 360, (LAT0 - lat) / (LAT0 - LAT1)];
}
/** 지도 위 월드 좌표 */
function world(ll: LL, y: number): THREE.Vector3 {
  const [u, v] = uv(ll);
  return new THREE.Vector3(MX - MW / 2 + u * MW, y, MZ - MD / 2 + v * MD);
}

export function buildExportMap(c: Ctx): { update(dt: number, t: number): void } {
  const T = TEXT.exportMap;
  const Wp = 4096;
  const Hp = Math.round((Wp * (LAT0 - LAT1)) / 360);
  const mapTex = canvasTex(Wp, Hp, (g) => {
    const sea = g.createLinearGradient(0, 0, 0, Hp);
    sea.addColorStop(0, c.bright ? '#8fb6d6' : '#0f2a44');
    sea.addColorStop(1, c.bright ? '#7aa6c9' : '#0a1f35');
    g.fillStyle = sea;
    g.fillRect(0, 0, Wp, Hp);
    // 경위선
    g.strokeStyle = c.bright ? 'rgba(255,255,255,0.35)' : 'rgba(140,190,255,0.16)';
    g.lineWidth = 2;
    for (let lon = -180; lon < 180; lon += 30) {
      const [u] = uv([lon, 0]);
      g.beginPath();
      g.moveTo(u * Wp, 0);
      g.lineTo(u * Wp, Hp);
      g.stroke();
    }
    for (let lat = -60; lat <= 75; lat += 30) {
      const [, v] = uv([0, lat]);
      g.beginPath();
      g.moveTo(0, v * Hp);
      g.lineTo(Wp, v * Hp);
      g.stroke();
    }
    // 대륙
    g.fillStyle = c.bright ? '#e9dcc0' : '#3e3a33';
    g.strokeStyle = c.bright ? '#9d8a66' : '#a08f74';
    g.lineWidth = 4;
    g.lineJoin = 'round';
    for (const poly of LAND) {
      g.beginPath();
      poly.forEach((p, i) => {
        const [u, v] = uv(p);
        if (i) g.lineTo(u * Wp, v * Hp);
        else g.moveTo(u * Wp, v * Hp);
      });
      g.closePath();
      g.fill();
      g.stroke();
    }
    // 뱃길(점선, 끝은 흐려짐)
    for (const r of ROUTES) {
      const pts = r.map((p) => uv(p));
      g.strokeStyle = css(CAR_COLOR);
      g.lineWidth = 10;
      g.setLineDash([34, 22]);
      g.beginPath();
      pts.forEach(([u, v], i) => (i ? g.lineTo(u * Wp, v * Hp) : g.moveTo(u * Wp, v * Hp)));
      g.stroke();
      g.setLineDash([]);
      const [ua, va] = pts[pts.length - 2]!;
      const [ub, vb] = pts[pts.length - 1]!;
      const a = Math.atan2((vb - va) * Hp, (ub - ua) * Wp);
      g.fillStyle = css(CAR_COLOR);
      g.beginPath();
      g.moveTo(ub * Wp + Math.cos(a) * 40, vb * Hp + Math.sin(a) * 40);
      g.lineTo(ub * Wp + Math.cos(a + 2.5) * 40, vb * Hp + Math.sin(a + 2.5) * 40);
      g.lineTo(ub * Wp + Math.cos(a - 2.5) * 40, vb * Hp + Math.sin(a - 2.5) * 40);
      g.closePath();
      g.fill();
    }
    // 울산 표시
    const [uu, uvv] = uv(ULSAN);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(uu * Wp, uvv * Hp, 18, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = css(CAR_COLOR);
    g.lineWidth = 8;
    g.beginPath();
    g.arc(uu * Wp, uvv * Hp, 34, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = c.bright ? '#1b2230' : '#ffffff';
    g.font = `900 84px ${FONT}`;
    g.textBaseline = 'middle';
    g.textAlign = 'right';
    g.fillText(T.ulsan, uu * Wp - 52, uvv * Hp - 40);
    // 제목·안내(지도 왼쪽 아래 — 남쪽에서 북쪽을 보며 읽는다)
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillStyle = c.bright ? '#1b2230' : '#ffffff';
    g.font = `900 110px ${FONT}`;
    g.fillText(T.mapTitle, 60, Hp - 300);
    g.font = `600 56px ${FONT}`;
    g.fillStyle = c.bright ? '#3a4658' : '#c9d6e6';
    g.fillText(T.routes, 60, Hp - 160);
    g.strokeStyle = css(CAR_COLOR);
    g.lineWidth = 12;
    g.strokeRect(6, 6, Wp - 12, Hp - 12);
  });
  // 그림 위쪽(북)이 -z 를 보게: 남쪽에서 걸어오며 바로 읽힌다
  floorDecal(c, MX, MZ, MW, MD, mapTex, 0.008);

  // 울산 빛 점
  const u = world(ULSAN, 0.12);
  const glow = glowSprite(0xffb070, 0.7, 0.9);
  glow.position.copy(u);
  c.kit.root.add(glow);

  // 뱃길 3D 호(빛 점) + 작은 배
  const curves = ROUTES.map((r) => {
    const pts = r.map((p, i) => world(p, 0.06 + 0.35 * Math.sin((i / (r.length - 1)) * Math.PI)));
    return new THREE.CatmullRomCurve3(pts);
  });
  const dots = curves.map((cv) => new FlowDots(cv, { count: 26, color: 0xffa24a, size: 0.08, speed: 0.55 }));
  for (const d of dots) {
    d.visible = false;
    c.kit.root.add(d);
  }
  const hull = new THREE.Shape();
  hull.moveTo(-0.16, 0.05);
  hull.lineTo(0.14, 0.05);
  hull.lineTo(0.2, 0.0);
  hull.lineTo(-0.15, 0.0);
  hull.closePath();
  const bg = new THREE.ExtrudeGeometry(hull, { depth: 0.08, bevelEnabled: false });
  bg.translate(0, 0, -0.04);
  const ships = new THREE.InstancedMesh(bg, new THREE.MeshStandardMaterial({ color: 0xe8e6e0, emissive: 0xffa24a, emissiveIntensity: 0.25, roughness: 0.5 }), 3);
  ships.visible = false;
  c.kit.root.add(ships);

  // 남쪽 벽 패널(지도 뒤)
  c.kit.panel({
    title: T.title,
    kicker: T.kicker,
    body: T.intro[0]!,
    color: CAR_COLOR,
    pos: [MX, 15 - 0.06],
    rotY: Math.PI,
    width: 4.2,
    ratio: 0.56,
    y: 2.6,
    drawAt: 'right',
    draw: (g, x, y, _w, h) => {
      g.textBaseline = 'top';
      g.textAlign = 'left';
      const ev = T.events;
      const step = h / ev.length;
      ev.forEach((e, i) => {
        const yy = y + i * step;
        g.fillStyle = css(CAR_COLOR);
        g.beginPath();
        g.arc(x + 14, yy + 22, 10, 0, Math.PI * 2);
        g.fill();
        if (i < ev.length - 1) {
          g.fillRect(x + 12, yy + 34, 4, step - 22);
        }
        g.fillStyle = '#ffb070';
        g.font = `900 30px ${FONT}`;
        g.fillText(e.big, x + 40, yy + 6);
        g.fillStyle = '#ffffff';
        g.font = `700 24px ${FONT}`;
        g.fillText(e.t, x + 40, yy + 44);
      });
    }
  });
  const lx = MX + MW / 2 + 0.9;
  const lz = MZ - 0.6;
  lectern(c, lx, lz, Math.PI / 2);
  light(c, [MX, 6.4, MZ + 1], [MX, 0, MZ], { intensity: 260, angle: 0.75, lens: 'warm' });

  // ── 체험 ──
  let year = 1986;
  let shipT = 0;
  const showRoutes = (): boolean => year >= 1976;
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  const setYear = (y: number): void => {
    year = y;
    let ev = T.events[0]!;
    for (const e of T.events) if (e.y <= y) ev = e;
    card?.set(ev.big, ev.t, ev.n);
  };
  const exp: Experience = {
    enter(x: ExperienceCtx): void {
      x.panel.title(T.title, T.kicker);
      x.panel.text(T.intro);
      card = x.panel.card();
      x.panel.slider({ label: T.slider, min: 1975, max: 1986, step: 1, value: 1975, format: (v) => `${v}`, ends: ['1975', '1986'], onInput: setYear });
      setYear(1975);
      x.panel.text([T.principle]);
      x.panel.text([T.know], 'mk-exp-note');
      x.focus({ pos: [MX + 0.5, 7.0, MZ + 6.2], target: [MX, 0, MZ - 0.2] });
      x.setOrbitLimits(4, 12);
    },
    update(): void {},
    exit(): void {
      card = null;
      year = 1986;
    }
  };
  c.kit.station({
    id: 'export-map',
    title: T.title,
    pos: [lx, lz],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 2.4,
    bubbleY: 1.7,
    verb: T.verb,
    experience: exp
  });

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  return {
    update(dt: number): void {
      const on = showRoutes();
      for (const d of dots) {
        d.visible = on;
        if (on) d.update(dt);
      }
      ships.visible = on;
      if (!on) return;
      shipT = (shipT + dt * 0.05) % 1;
      curves.forEach((cv, i) => {
        const t = (shipT + i * 0.31) % 1;
        const p = cv.getPointAt(t);
        const tg = cv.getTangentAt(t);
        q.setFromAxisAngle(up, Math.atan2(-tg.z, tg.x));
        m4.compose(p, q, one);
        ships.setMatrixAt(i, m4);
      });
      ships.instanceMatrix.needsUpdate = true;
    }
  };
}
