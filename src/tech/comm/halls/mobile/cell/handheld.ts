// mobile-handheld 손에 드는 전화 — 1973년 공개 통화와 1983년 판매 승인(값 표 V3-073~076). 사진이 주인공이고, 모형은 로고 없이 형태만 보여 준다.
import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, A_COLOR, Exp, addStation, boxPlinth, light, localToWorld, panelPhotos } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { note3d } from '../../../../shared/note';
import { T } from './text';
import { box, cyl, photoAt, stand, standView } from './util';

const S = TEXT.handheld;
const SLOT = SLOTS['mobile-handheld']!;

export function buildHandheld(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const yaw = SLOT.yaw;
  const PH = 0.8;
  boxPlinth(c, px, pz, 1.15, 0.65, PH, yaw);
  const { st, dyn } = stand(c, px, PH, pz, yaw);
  const M = c.M;

  // 뒤판 + 사진
  box(1.15, 1.25, 0.05, M.frame, 0.5, 0.62, -0.58, st);
  box(1.21, 0.045, 0.09, M.alu, 0.5, 1.26, -0.58, st);
  photoAt(c, 'mobile-handheld', 0, dyn, 0.5, 0.74, -0.53, 0.98);

  // 모형(손에 드는 몸체 + 안테나 + 숫자 단추 + 작은 화면) — 형태만, 로고 없음
  const body = new THREE.Group();
  body.position.set(-0.5, 0.0, 0.12);
  body.scale.setScalar(1.45);
  const shell = c.P.get('mo:handShell', () => new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.5, metalness: 0.2 }));
  const key = c.P.get('mo:handKey', () => new THREE.MeshStandardMaterial({ color: 0xd8dde3, roughness: 0.5, metalness: 0.2 }));
  box(0.11, 0.36, 0.07, shell, 0, 0.2, 0, body);
  box(0.095, 0.03, 0.02, shell, 0, 0.395, 0.04, body); // 귀 쪽
  box(0.095, 0.035, 0.02, shell, 0, 0.03, 0.04, body); // 입 쪽
  cyl(0.008, 0.008, 0.13, M.alu, 0.04, 0.44, 0, body, 8); // 안테나
  box(0.07, 0.04, 0.006, M.glowA, 0, 0.34, 0.037, body); // 작은 화면
  const keys = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.016, 0.008), key, 12);
  const d = new THREE.Object3D();
  for (let i = 0; i < 12; i++) {
    d.position.set(-0.03 + (i % 3) * 0.03, 0.26 - Math.floor(i / 3) * 0.035, 0.037);
    d.updateMatrix();
    keys.setMatrixAt(i, d.matrix);
  }
  body.add(keys);
  // 받침판(돌림판)
  cyl(0.2, 0.22, 0.03, M.alu, -0.5, 0.015, 0.12, st, 24);
  dyn.add(body);
  body.position.y = 0.03;

  const size = note3d('size', c.bright, 0.07);
  size.position.set(-0.5, 0.0 + 0.04, 0.5);
  size.rotation.x = -0.9;
  dyn.add(size);

  const tp = (lx: number, ly: number, lz: number): [number, number, number] => localToWorld(px, pz, yaw, lx, PH + ly, lz);
  tags.add(T.handheld.tags.antenna, tp(-0.44, 0.93, 0.12), { yaw, color: A_COLOR });
  tags.add(T.handheld.tags.keys, tp(-0.9, 0.3, 0.45), { yaw, color: A_COLOR });
  tags.add(T.handheld.tags.handset, tp(-0.95, 0.62, 0.3), { yaw, color: A_COLOR });
  light(c, [px - Math.sin(yaw) * 0.3, 3.9, pz + Math.cos(yaw) * 1.4], [px, PH + 0.5, pz], { intensity: 130, angle: 0.5, color: 0xffd9a6 });

  let card: { set(big: string, title: string, note?: string): void } | null = null;
  let angle = 0;
  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: [...S.desc, S.also],
    get view() {
      return standView(px, PH, pz, yaw, 2.6, 1.2, 0.12, 0.5, -1.3);
    },
    notes: ['size'],
    more: S.more,
    orbit: [1.6, 5],
    build(x, p) {
      void x;
      card = p.card();
      p.choices(T.handheld.pick, (i) => {
        const k = i === 0 ? T.handheld.c73 : T.handheld.c83;
        card?.set(k.big, k.title, k.note);
      }, 0);
      const k0 = T.handheld.c73;
      card.set(k0.big, k0.title, k0.note);
      const sl = p.slider({
        label: T.handheld.turn,
        min: -60,
        max: 60,
        step: 1,
        value: angle,
        format: (v) => `${v}°`,
        ends: T.handheld.turnEnds,
        onInput: (v) => {
          angle = v;
          body.rotation.y = (v * Math.PI) / 180;
        }
      });
      void sl;
      p.text(T.handheld.modelNote, 'mk-exp-note');
      panelPhotos(p, S.id);
    },
    exit() {
      card = null;
      angle = 0;
      body.rotation.y = 0;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [px, pz], exp, reach: 3.0, bubbleY: 2.3 });
  return { stations: 1, update() {} };
}
