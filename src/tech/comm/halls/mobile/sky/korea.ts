// mobile-sat-korea 우리나라의 위성(기둥 묶음: 어디에 처음 썼나 · 사진 전시 성격).
// 받침 위: 작은 지구본(우리나라와 태평양이 앞을 봄)과 정지 궤도 고리(지구와 고리의 크기 비율은 실제에 맞춤),
// 금산 지구국 점, 태평양 위의 인텔샛 3호(자리는 태평양 위로만), 동경 116도의 무궁화 1호. 연도 단추를 누르면 그때의 점과 선이 켜진다.

import * as THREE from 'three';
import {
  type Ctx,
  type TagBag,
  type Part,
  type Status,
  Exp,
  addStation,
  statusLine,
  light,
  roundPlinth,
  addNote,
  testHook,
  localToWorld,
  rod,
  B_COLOR,
  ORBIT,
  SIGNAL
} from '../common';
import { TEXT } from '../data';
import { SLOTS, ROOM_H } from '../zone';
import { emissive } from '../../../../../musk/kit/mats';
import { globe, commSat, EARTH_R_KM, GEO_KM } from './util';
import { llToVec } from '../../../../../musk/halls/starlink/earthtex';

const S = TEXT.satKorea;
const SLOT = SLOTS['mobile-sat-korea']!;
const TOP = 0.55;
const GY = 1.25;
const RE = 0.2;
const RG = ((EARTH_R_KM + GEO_KM) / EARTH_R_KM) * RE;
/** 앞(+z)을 보게 할 경도 */
const FACE_LON = 140;
const GEUMSAN: [number, number] = [127.5, 36.1];
const KOREASAT_LON = 116;
/** 태평양 위(대략 — 자리 값은 값 표에 없어 「태평양 위」로만) */
const PACIFIC_LON = 172;

export function buildKorea(c: Ctx, tags: TagBag): Part {
  const k = c.kit;
  const [X, Z] = SLOT.pos;
  const yaw = SLOT.yaw;
  roundPlinth(c, X, Z, 0.75, TOP);
  c.kit.collider.addCircle(X, Z, RG + 0.12);
  c.statics.add(rod([X, TOP, Z], [X, GY - RE + 0.01, Z], 0.025, c.M.alu, 10));
  const G = new THREE.Group();
  G.position.set(X, GY, Z);
  G.rotation.y = yaw;
  k.root.add(G);
  const earthG = new THREE.Group();
  earthG.rotation.y = -Math.PI / 2 - THREE.MathUtils.degToRad(FACE_LON);
  G.add(earthG);
  earthG.add(globe(c, RE, 64));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(RG, 0.006, 6, 160), c.P.get('mo:kRing', () => emissive(ORBIT, c.bright ? 1.2 : 2.0)));
  ring.rotation.x = Math.PI / 2;
  earthG.add(ring);
  // 금산 점
  const dotMat = c.P.get('mo:kDot', () => emissive(0xff7a3d, c.bright ? 2.0 : 3.0));
  const offMat = c.P.get('mo:kOff', () => new THREE.MeshStandardMaterial({ color: 0x6a7280, roughness: 0.5 }));
  const gs = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), offMat);
  gs.position.copy(llToVec(GEUMSAN[0], GEUMSAN[1], RE * 1.01));
  earthG.add(gs);
  // 인텔샛 3호(태평양 위)와 무궁화 1호(동경 116도) — 고리 위
  const mkSat = (lon: number): THREE.Group => {
    const s = commSat(c, 0.04);
    s.position.copy(llToVec(lon, 0, RG));
    s.lookAt(0, 0, 0);
    earthG.add(s);
    return s;
  };
  const intel = mkSat(PACIFIC_LON);
  const mugung = mkSat(KOREASAT_LON);
  intel.visible = false;
  mugung.visible = false;
  const mkLine = (a: THREE.Vector3, b: THREE.Vector3): THREE.Line => {
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineBasicMaterial({ color: SIGNAL, transparent: true, opacity: 0.9 }));
    l.visible = false;
    earthG.add(l);
    return l;
  };
  const l1 = mkLine(gs.position, intel.position);
  const l2 = mkLine(gs.position, mugung.position);

  const seen = new Set<number>();
  let step = -1;
  const show = (i: number): void => {
    step = i;
    seen.add(i);
    gs.material = i >= 1 ? dotMat : offMat;
    intel.visible = i >= 0 && i <= 1;
    l1.visible = i === 1;
    mugung.visible = i === 2;
    l2.visible = i === 2;
    const st = S.steps[i]!;
    if (readEl) readEl.textContent = `${st.year} — ${st.text}`;
    status?.set(seen.size === S.steps.length ? S.allSeen : S.hint, seen.size === S.steps.length ? 'ok' : 'info');
  };

  // 이름표(정적): 지구본 둘레
  const wp = (v: THREE.Vector3): [number, number, number] => {
    const w = v.clone().applyEuler(earthG.rotation);
    return localToWorld(X, Z, yaw, w.x, GY + w.y, w.z);
  };
  const tg = wp(gs.position);
  tags.add(S.tags.geumsan, [tg[0] - 0.05, tg[1] + 0.12, tg[2] + 0.12], { yaw, color: B_COLOR });
  const ti = wp(intel.position);
  tags.add(S.tags.intelsat, [ti[0], ti[1] + 0.12, ti[2]], { yaw, color: ORBIT });
  const tm = wp(mugung.position);
  tags.add(S.tags.koreasat, [tm[0], tm[1] + 0.12, tm[2]], { yaw, color: ORBIT });
  tags.add(S.tags.ring, localToWorld(X, Z, yaw, -RG * 0.72, GY + 0.06, RG * 0.72), { yaw, color: ORBIT });
  light(c, [X, ROOM_H - 0.4, Z + 2.6], [X, GY, Z], { intensity: 150, angle: 0.5, lens: 'cool', color: 0xe8f0ff });

  let status: Status | null = null;
  let readEl: HTMLElement | null = null;
  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    six: TEXT.satSix,
    sixStart: 'first',
    notes: [S.first, S.spotNote, 'simple'],
    view: { pos: [X + 0.4, GY + 2.2, Z + 3.7], target: [X + 0.4, GY - 0.1, Z + 0.2] },
    viewPhone: { pos: [X, GY + 3.6, Z + 5.2], target: [X, GY - 0.5, Z + 0.3] },
    build(_x, p) {
      status = statusLine(p);
      const row = document.createElement('div');
      Object.assign(row.style, { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '6px 0' });
      p.body.appendChild(row);
      S.steps.forEach((st, i) => row.appendChild(p.button(st.year, () => show(i), i === 0)));
      readEl = p.text('');
      addNote(p, 'simple');
      status.set(S.hint);
      if (step >= 0) show(step);
    },
    exit() {
      status = null;
      readEl = null;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [X, Z + 1.6], exp, reach: 2.6, bubbleY: 2.2 });
  testHook(S.id, { y1967: () => show(0), y1970: () => show(1), y1995: () => show(2) });
  return {
    stations: 1,
    update(dt) {
      void dt;
    }
  };
}
