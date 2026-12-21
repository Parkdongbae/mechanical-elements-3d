// life-sanghoe 「삼성상회」: 서쪽 벽 앞에 옛 가게 한 모퉁이(「삼성상회」 간판, 사과 상자, 건어물 줄, 국수 다발, 밀가루 자루)와,
// 알아보기 쉽게 줄인 지도 탁자(대구·포항·중국·만주). 「대구 가까운 농촌」·「포항」을 누르면 물건이 화살표 점을 따라 「중국·만주」로 가고,
// 「밀가루 빻기」를 누르면 밀 → 밀가루 → 국수 흐름이 켜진다. 지도는 실제 해안선을 아주 줄인 그림이다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { FlowDots } from '../../../../musk/kit/fx';
import { FONT, roundRect } from '../../../../musk/kit/text';
import { type Ctx, type TagItem, boxPlinth, canvasTex, light } from '../common';
import { EARLY } from '../data';
import { Demo, demoButton, focusEarly, head, tail } from './ui';
import { box, cylV, cylX, pipeCurve, sackPile, stripeTex } from './lib';

export const SANGHOE_STATION: [number, number] = [-16.4, 12.1];
const MX = -16.4;
const MZ = 10.6;
const MY = 0.9;
const MW = 2.7;
const MH = 1.75;
// 지도 범위(경도·위도)
const LON0 = 118;
const LON1 = 133;
const LAT0 = 33.5;
const LAT1 = 41.5;
const CWID = 1080;
const CHEI = 700;

const LAND: [number, number][] = [
  [118, 41.5], [130, 41.5], [129.6, 40.9], [128.9, 40.0], [127.6, 39.2], [128.3, 38.5], [128.6, 38.2], [128.4, 37.7], [129.1, 37.0], [129.4, 36.6],
  [129.45, 36.1], [129.4, 35.6], [129.2, 35.2], [129.0, 35.0], [128.5, 34.9], [127.8, 34.6], [127.3, 34.4], [126.5, 34.4], [126.3, 34.8], [126.5, 35.4],
  [126.6, 35.9], [126.7, 36.5], [126.2, 36.9], [126.6, 37.4], [126.5, 37.8], [125.4, 37.7], [125.1, 38.0], [125.2, 38.6], [125.7, 38.9], [125.2, 39.3],
  [124.8, 39.6], [124.4, 39.9], [123.2, 39.7], [121.7, 38.9], [121.5, 39.5], [122.0, 40.3], [121.0, 40.9], [120.0, 40.0], [119.0, 39.2], [118, 38.6],
  [118.6, 38.0], [119.3, 37.6], [121.0, 37.6], [122.6, 37.4], [122.4, 36.9], [120.8, 36.4], [120.0, 35.5], [119.4, 34.8], [119.6, 33.5], [118, 33.5]
];

const DAEGU: [number, number] = [128.6, 35.87];
const POHANG: [number, number] = [129.37, 36.03];
const CHINA: [number, number] = [122.4, 40.7];
const FARM: [number, number] = [128.3, 36.35];

type Pick = 'farm' | 'pohang' | 'flour';

export function buildSanghoe(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = EARLY.sanghoe;
  const G = EARLY.tags;
  const S = c.statics;
  const root = c.kit.root;

  // ── 옛 가게 한 모퉁이 ──
  const cxs = -21.15;
  box(S, c.M.wood, 0.75, 0.9, 3.6, cxs, 0.45, 10.6);
  box(S, c.M.woodDark, 0.85, 0.06, 3.7, cxs, 0.93, 10.6);
  box(S, c.M.woodDark, 0.12, 2.9, 0.12, cxs - 0.1, 1.45, 8.8);
  box(S, c.M.woodDark, 0.12, 2.9, 0.12, cxs - 0.1, 1.45, 12.4);
  box(S, c.M.woodDark, 0.12, 0.12, 3.7, cxs - 0.1, 2.9, 10.6); // 들보
  box(S, c.M.wood, 0.4, 0.05, 3.4, -21.75, 1.7, 10.6); // 뒤 선반
  box(S, c.M.wood, 0.4, 0.05, 3.4, -21.75, 2.3, 10.6);
  for (let i = 0; i < 6; i++) cylV(S, c.M.glassTank, 0.11, 0.11, 0.26, -21.75, 1.86, 9.2 + i * 0.58, 12);
  for (let i = 0; i < 5; i++) box(S, c.M.sack, 0.26, 0.2, 0.3, -21.75, 2.43, 9.3 + i * 0.7);
  c.kit.collider.addBox(cxs, 10.6, 0.5, 1.95);
  sackPile(c, S, -20.6, 7.6, 2, 1, 3, 0);
  // 사과 상자 둘 + 사과
  const crates: [number, number][] = [[-19.7, 9.4], [-19.7, 11.8]];
  const NAP = 40;
  const apples = new THREE.InstancedMesh(new THREE.SphereGeometry(0.052, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 }), NAP);
  const m4 = new THREE.Matrix4();
  const col = new THREE.Color();
  crates.forEach(([x, z], ci) => {
    box(S, c.M.wood, 0.62, 0.3, 0.9, x, 0.15, z);
    box(S, c.M.woodDark, 0.66, 0.03, 0.94, x, 0.31, z);
    for (let i = 0; i < 20; i++) {
      const k = ci * 20 + i;
      m4.makeTranslation(x + ((i % 4) - 1.5) * 0.13, 0.35, z + (Math.floor(i / 4) - 2) * 0.17 + ((i * 7) % 3) * 0.008);
      apples.setMatrixAt(k, m4);
      apples.setColorAt(k, col.setHex([0xc0392b, 0xd04a36, 0xb5372a, 0xd8643a][(k * 5) % 4]!));
    }
    c.kit.collider.addBox(x, z, 0.38, 0.52);
  });
  apples.frustumCulled = false;
  root.add(apples);
  // 건어물 줄: 가로 막대에 납작한 생선이 매달림
  for (const z of [8.35, 9.3]) box(S, c.M.woodDark, 0.08, 2.4, 0.08, -18.55, 1.2, z + 4.0);
  box(S, c.M.woodDark, 0.08, 0.08, 1.05, -18.55, 2.35, 12.8);
  const NF = 9;
  const fish = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: 0xaab4bb, roughness: 0.5, metalness: 0.25 }), NF);
  const sc3 = new THREE.Vector3();
  const q = new THREE.Quaternion();
  for (let i = 0; i < NF; i++) {
    m4.compose(new THREE.Vector3(-18.55 + ((i % 2) - 0.5) * 0.06, 1.95 - (i % 3) * 0.05, 12.35 + (i / (NF - 1)) * 0.95), q, sc3.set(0.02, 0.16, 0.05));
    fish.setMatrixAt(i, m4);
  }
  fish.frustumCulled = false;
  root.add(fish);
  c.kit.collider.addBox(-18.55, 12.85, 0.3, 0.6);
  // 국수 다발(마르는 줄)
  const bundle = new THREE.MeshStandardMaterial({ map: stripeTex(64, 256, 22, '#efe2c2', '#cdb98a'), roughness: 0.8 });
  for (let i = 0; i < 6; i++) {
    box(S, bundle, 0.1, 0.62, 0.1, cxs - 0.1, 2.52, 9.1 + i * 0.58);
    box(S, c.M.wood, 0.02, 0.02, 0.02, cxs - 0.1, 2.85, 9.1 + i * 0.58);
  }
  // 간판(나무판 + 글자) — 서쪽 벽, 동쪽을 봄
  const sign = canvasTex(1024, 320, (g) => {
    g.fillStyle = '#6b4526';
    roundRect(g, 0, 0, 1024, 320, 26);
    g.fill();
    g.fillStyle = '#8a5d36';
    roundRect(g, 14, 14, 996, 292, 18);
    g.fill();
    g.fillStyle = '#f3e3c2';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 150px ${FONT}`;
    g.fillText(G.shop, 512, 140);
    g.font = `800 62px ${FONT}`;
    g.fillStyle = '#e8cf9a';
    g.fillText(G.brand, 512, 252);
  });
  const signM = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.94), new THREE.MeshStandardMaterial({ map: sign, roughness: 0.7 }));
  signM.rotation.y = Math.PI / 2;
  signM.position.set(-21.9, 3.5, 10.6);
  root.add(signM);
  light(c, [-18.6, 5.8, 10.4], [-20.6, 1.2, 10.6], { intensity: 230, angle: 0.5, lens: 'warm', color: 0xffe2b8 });

  // ── 지도 탁자 ──
  boxPlinth(c, MX, MZ, 1.5, 1.0, MY, true);
  const mapCv = document.createElement('canvas');
  mapCv.width = CWID;
  mapCv.height = CHEI;
  const mapTex = new THREE.CanvasTexture(mapCv);
  mapTex.colorSpace = THREE.SRGBColorSpace;
  mapTex.anisotropy = 8;
  const mapM = new THREE.Mesh(new THREE.PlaneGeometry(MW, MH), new THREE.MeshStandardMaterial({ map: mapTex, roughness: 0.8 }));
  mapM.rotation.x = -Math.PI / 2;
  mapM.position.set(MX, MY + 0.004, MZ);
  root.add(mapM);
  const px = (lon: number): number => ((lon - LON0) / (LON1 - LON0)) * CWID;
  const py = (lat: number): number => (1 - (lat - LAT0) / (LAT1 - LAT0)) * CHEI;
  const toWorld = (lon: number, lat: number, y = 0.04): [number, number, number] => [MX - MW / 2 + (px(lon) / CWID) * MW, MY + y, MZ - MH / 2 + (py(lat) / CHEI) * MH];
  // 흐름 길(곡선)
  const lerpC = (a: [number, number], b: [number, number], t: number, bend: number): [number, number] => {
    const mx = (a[0] + b[0]) / 2 - (b[1] - a[1]) * bend;
    const my = (a[1] + b[1]) / 2 + (b[0] - a[0]) * bend;
    const u = 1 - t;
    return [u * u * a[0] + 2 * u * t * mx + t * t * b[0], u * u * a[1] + 2 * u * t * my + t * t * b[1]];
  };
  const route = (a: [number, number], b: [number, number], bend: number): [number, number, number][] => Array.from({ length: 12 }, (_, i) => toWorld(...lerpC(a, b, i / 11, bend)));
  const farmRoute = route(FARM, CHINA, -0.14);
  const pohangRoute = route(POHANG, [123.0, 40.2], -0.1);
  const farmDots = new FlowDots(pipeCurve(farmRoute), { count: 16, color: 0xd9382a, size: 0.065, speed: 0.55 });
  const pohangDots = new FlowDots(pipeCurve(pohangRoute), { count: 16, color: 0x2a6fb0, size: 0.065, speed: 0.55 });
  // 밀가루 흐름: 지도 왼쪽 아래 작은 줄(밀 → 밀가루 → 국수)
  const fx0 = MX - MW / 2 + 0.3;
  const flourPts: [number, number, number][] = [[fx0, MY + 0.04, MZ + 0.62], [fx0 + 0.55, MY + 0.04, MZ + 0.62], [fx0 + 1.1, MY + 0.04, MZ + 0.62], [fx0 + 1.65, MY + 0.04, MZ + 0.62]];
  const flourDots = new FlowDots(pipeCurve(flourPts), { count: 14, color: 0xe6a94a, size: 0.055, speed: 0.45 });
  for (const d of [farmDots, pohangDots, flourDots]) {
    d.visible = false;
    root.add(d);
  }
  light(c, [MX + 0.3, 5.9, MZ - 2.6], [MX, MY, MZ], { intensity: 210, angle: 0.4, lens: 'warm', color: 0xffe9cf });
  tags.push({ text: T.mapNote, pos: [MX, 0.12, MZ + 1.25], pitch: 0.55, color: 0x8a9aa0 });

  // ── 상태 ──
  const on: Record<Pick, boolean> = { farm: false, pohang: false, flour: false };
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  const demo = new Demo();
  const paint = (): void => {
    const g = mapCv.getContext('2d')!;
    // 바다
    g.fillStyle = '#a9cbd8';
    g.fillRect(0, 0, CWID, CHEI);
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 1;
    for (let lon = 118; lon <= 133; lon++) {
      g.beginPath();
      g.moveTo(px(lon), 0);
      g.lineTo(px(lon), CHEI);
      g.stroke();
    }
    for (let lat = 34; lat <= 41; lat++) {
      g.beginPath();
      g.moveTo(0, py(lat));
      g.lineTo(CWID, py(lat));
      g.stroke();
    }
    // 땅
    g.beginPath();
    LAND.forEach(([lo, la], i) => (i ? g.lineTo(px(lo), py(la)) : g.moveTo(px(lo), py(la))));
    g.closePath();
    g.fillStyle = '#e3d3a4';
    g.fill();
    g.strokeStyle = '#8a7650';
    g.lineWidth = 3;
    g.stroke();
    // 중국·만주 이름 띠
    g.fillStyle = 'rgba(80,60,30,0.22)';
    g.fillRect(px(118.6), py(41.1), px(125.2) - px(118.6), py(39.9) - py(41.1));
    g.fillStyle = '#4a3a20';
    g.font = `900 40px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(T.mapChina, px(119.0), (py(41.1) + py(39.9)) / 2);
    // 대구 가까운 농촌(초록 둘레)
    g.fillStyle = on.farm ? 'rgba(60,160,70,0.55)' : 'rgba(60,160,70,0.28)';
    g.beginPath();
    g.ellipse(px(FARM[0]), py(FARM[1]), 62, 44, -0.3, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = on.farm ? '#d9382a' : '#4a8a3a';
    g.lineWidth = on.farm ? 6 : 3;
    g.stroke();
    // 곳 표시
    const place = (p: [number, number], name: string, col: string, dx: number, dy: number, align: CanvasTextAlign, hot: boolean): void => {
      g.fillStyle = col;
      g.beginPath();
      g.arc(px(p[0]), py(p[1]), hot ? 17 : 12, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 4;
      g.stroke();
      g.fillStyle = '#26323c';
      g.font = `900 38px ${FONT}`;
      g.textAlign = align;
      g.fillText(name, px(p[0]) + dx, py(p[1]) + dy);
    };
    place(DAEGU, `${T.mapShop} · ${T.mapDaegu}`, '#6b4526', -26, 40, 'right', on.flour);
    place(POHANG, T.mapPohang, on.pohang ? '#2a6fb0' : '#5a86a8', 28, 6, 'left', on.pohang);
    // 물건 이름
    g.font = `800 28px ${FONT}`;
    g.fillStyle = '#7a3a2a';
    g.textAlign = 'center';
    g.fillText(T.goodsFarm, px(FARM[0]) - 120, py(FARM[1]) - 62);
    g.fillStyle = '#255a8a';
    g.fillText(T.goodsPohang, px(POHANG[0]) + 34, py(POHANG[1]) - 40);
    // 지도 이름 + 밀가루 줄
    g.fillStyle = 'rgba(255,255,255,0.7)';
    roundRect(g, 14, CHEI - 64, 460, 50, 14);
    g.fill();
    g.fillStyle = '#3a4a56';
    g.font = `700 26px ${FONT}`;
    g.textAlign = 'left';
    g.fillText(T.mapNote, 30, CHEI - 38);
    const fy = CHEI - 130;
    for (let i = 0; i < 3; i++) {
      const cx = 100 + i * 210;
      g.fillStyle = on.flour ? '#f3c25a' : '#efe3bf';
      g.beginPath();
      g.arc(cx, fy, 46, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = on.flour ? '#c9741c' : '#a89868';
      g.lineWidth = 4;
      g.stroke();
      g.fillStyle = '#3a2e1a';
      g.font = `900 30px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(T.flowFlour[i]!, cx, fy);
      if (i < 2) {
        g.strokeStyle = on.flour ? '#c9741c' : '#a89868';
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(cx + 54, fy);
        g.lineTo(cx + 150, fy);
        g.stroke();
        g.beginPath();
        g.moveTo(cx + 154, fy);
        g.lineTo(cx + 134, fy - 11);
        g.lineTo(cx + 134, fy + 11);
        g.closePath();
        g.fillStyle = on.flour ? '#c9741c' : '#a89868';
        g.fill();
      }
    }
    mapTex.needsUpdate = true;
  };
  const apply = (): void => {
    farmDots.visible = on.farm;
    pohangDots.visible = on.pohang;
    flourDots.visible = on.flour;
    paint();
  };
  const msg = (k: Pick): void => {
    const m = k === 'farm' ? T.cardFarm : k === 'pohang' ? T.cardPohang : T.cardFlour;
    card?.set(k === 'flour' ? '2' : '1', m[0]!, m[1]);
  };
  const toggle = (k: Pick): void => {
    on[k] = !on[k];
    apply();
    if (on[k]) msg(k);
    else if (!on.farm && !on.pohang && !on.flour) card?.set('?', T.cardIdle[0]!, T.cardIdle[1]);
  };
  const exp: Experience = {
    enter(x: ExperienceCtx) {
      head(x, T);
      on.farm = on.pohang = on.flour = false;
      apply();
      const bs: HTMLButtonElement[] = [];
      const upd = (): void => {
        bs[0]!.className = on.farm ? 'mk-btn mk-btn-primary' : 'mk-btn';
        bs[1]!.className = on.pohang ? 'mk-btn mk-btn-primary' : 'mk-btn';
        bs[2]!.className = on.flour ? 'mk-btn mk-btn-primary' : 'mk-btn';
      };
      bs.push(x.panel.button(T.pickFarm, () => (demo.stop(), toggle('farm'), upd())));
      bs.push(x.panel.button(T.pickPohang, () => (demo.stop(), toggle('pohang'), upd())));
      bs.push(x.panel.button(T.pickFlour, () => (demo.stop(), toggle('flour'), upd())));
      demoButton(x, () => {
        on.farm = on.pohang = on.flour = false;
        apply();
        upd();
        demo.start([
          [0.3, () => (toggle('farm'), upd())],
          [3.6, () => (toggle('pohang'), upd())],
          [7.0, () => (toggle('flour'), upd())]
        ]);
      });
      card = x.panel.card();
      card.set('?', T.cardIdle[0]!, T.cardIdle[1]);
      x.panel.text([T.tradeKind, T.makeKind], 'mk-exp-note');
      tail(x, T);
      focusEarly(x, { pos: [MX + 0.5, MY + 2.5, MZ + 2.1], target: [MX, MY, MZ - 0.1] }, [MX, MY, MZ]);
      x.setOrbitLimits(1.8, 6);
    },
    update() {},
    exit() {
      demo.stop();
      card = null;
      on.farm = on.pohang = on.flour = false;
      apply();
    }
  };
  c.kit.station({ id: 'life-sanghoe', title: T.title, pos: SANGHOE_STATION, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.4, bubbleY: 1.9, desc: T.desc, experience: exp });
  void cylX;
  apply();
  return {
    update(dt) {
      demo.update(dt);
      if (farmDots.visible) farmDots.update(dt);
      if (pohangDots.visible) pohangDots.update(dt);
      if (flourDots.visible) flourDots.update(dt);
    }
  };
}
