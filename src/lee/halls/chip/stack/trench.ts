// chip-stack-trench 쌓을까, 팔까: 사람 키보다 큰 단면 모형 둘을 나란히 — 왼쪽은 규소 위로 쌓은 그릇(스택), 오른쪽은 규소 속으로 판 그릇(트렌치).
// 둘 다 바닥 넓이(그릇 바닥 너비 w)가 같다. 「바닥 넓이」 손잡이로 w 를 줄이면 평평한 그릇이 담는 양이 줄고,
// 「위로 쌓기」「아래로 파기」를 누르면 그릇 벽이 자라 줄어든 양이 다시 채워진다(벽 높이 = 처음 양을 채우는 값, 모형 값).
// 담는 양 ∝ 그릇 겉넓이(네모 그릇: 바닥 w² + 벽 4·w·h). 단면은 앞쪽 반을 잘라 낸 모습이다(원리를 보이는 개념 모형).

import * as THREE from 'three';
import { type Ctx, type TagBag, light, person, ease, STACK_COLOR, CHIP_COLOR } from '../common';
import { TEXT } from '../data';
import { ROOM_D, ROOM_H } from '../zone';
import { Exp, addStation } from '../exp';
import type { Part } from './index';

const S = TEXT.stack.stackTrench;
const SY = 2.1; // 규소 윗면 높이
const ZB = -13.4; // 모형 뒤쪽
const ZF = -11.0; // 모형 앞(자른 면)
const ZC = -12.0; // 그릇 뒤 벽(그릇은 ZC~ZF, 앞쪽을 잘라 낸 반쪽)
const XS = -3.7; // 스택 그릇 가운데
const XT = 1.6; // 트렌치 그릇 가운데
const W0 = 2.1; // 처음 바닥 너비
const A0 = W0 * W0;
const WMIN = 0.7;
const T = 0.07; // 그릇 벽 두께
const PLUG = 0.35; // 스택: 스위치 위 기둥 높이
const need = (w: number): number => Math.max(0, (A0 - w * w) / (4 * w));

export function buildTrench(c: Ctx, tags: TagBag): Part {
  const k = c.kit;
  const M = c.M;
  const slabMat = c.P.get('cp:siSlab', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x8c97a8 : 0x5b6676, metalness: 0.35, roughness: 0.5 }));
  const oxMat = c.P.get('cp:oxSlab', () => new THREE.MeshStandardMaterial({ color: 0xb9d3e0, metalness: 0.05, roughness: 0.4 }));
  const x0 = -6.6;
  const x1 = 4.0 - 0.3;
  // 스택 쪽 규소(통짜) + 트렌치 쪽 뒤 덩어리(통짜). 트렌치 쪽 앞 부분은 구멍 둘레를 움직이는 상자로
  const sBlock = new THREE.Mesh(new THREE.BoxGeometry(XS + 2.6 - x0, SY, ZF - ZB), slabMat);
  sBlock.position.set((x0 + XS + 2.6) / 2, SY / 2, (ZB + ZF) / 2);
  const tBack = new THREE.Mesh(new THREE.BoxGeometry(x1 - (XS + 2.6), SY, ZC - ZB), slabMat);
  tBack.position.set((XS + 2.6 + x1) / 2, SY / 2, (ZB + ZC) / 2);
  c.statics.add(sBlock, tBack);
  k.collider.addBox((x0 + x1) / 2, (ZB + ZF) / 2, (x1 - x0) / 2 + 0.1, (ZF - ZB) / 2 + 0.1);
  // 스위치(트랜지스터): 게이트 + 양옆 불순물 영역(앞면에 색 띠)
  const gateMat = c.P.get('cp:gate', () => new THREE.MeshStandardMaterial({ color: 0xd9b04a, metalness: 0.3, roughness: 0.4 }));
  const dopeMat = c.P.get('cp:dope', () => new THREE.MeshStandardMaterial({ color: 0xc46a8a, metalness: 0.1, roughness: 0.5 }));
  const sw = (gx: number): void => {
    const gate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.28, ZF - ZC), gateMat);
    gate.position.set(gx, SY + 0.14 + 0.04, (ZC + ZF) / 2);
    const gox = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.04, ZF - ZC), oxMat);
    gox.position.set(gx, SY + 0.02, (ZC + ZF) / 2);
    c.statics.add(gate, gox);
    for (const dx of [-0.5, 0.5]) {
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.02), dopeMat);
      d.position.set(gx + dx, SY - 0.11, ZF + 0.011);
      c.statics.add(d);
    }
  };
  const GS = XS - 1.95;
  const GT = XT - 1.95;
  sw(GS);
  sw(GT);
  // 스택: 스위치 오른쪽 불순물 영역에서 그릇 바닥까지 잇는 기둥
  const plug = new THREE.Mesh(new THREE.BoxGeometry(0.16, PLUG, 0.3), M.metal);
  plug.position.set(XS, SY + PLUG / 2, (ZC + ZF) / 2);
  const strapS = new THREE.Mesh(new THREE.BoxGeometry(XS - (GS + 0.5) + 0.08, 0.06, 0.3), M.metal);
  strapS.position.set((GS + 0.5 + XS) / 2, SY + 0.03, (ZC + ZF) / 2);
  c.statics.add(plug, strapS);
  // 트렌치: 스위치 오른쪽 불순물 영역에서 그릇 위 가장자리까지 잇는 띠
  const strapT = new THREE.Mesh(new THREE.BoxGeometry(XT - (GT + 0.5), 0.06, 0.3), M.metal);
  strapT.position.set((GT + 0.5 + XT) / 2 - 0.4, SY + 0.03, (ZC + ZF) / 2);
  c.statics.add(strapT);

  // 움직이는 상자들: 그릇 판(전극) 8, 전하 안쪽 막 8, 트렌치 둘레 규소 3
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const elec = new THREE.InstancedMesh(unit, M.metal, 8);
  const lining = new THREE.InstancedMesh(unit, M.charge, 8);
  const ring = new THREE.InstancedMesh(unit, slabMat, 3);
  k.root.add(elec, lining, ring);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const box = (im: THREE.InstancedMesh, i: number, cx: number, cy: number, cz: number, sx: number, sy: number, sz: number): void => {
    m4.compose(new THREE.Vector3(cx, cy, cz), q, new THREE.Vector3(Math.max(1e-4, sx), Math.max(1e-4, sy), Math.max(1e-4, sz)));
    im.setMatrixAt(i, m4);
  };
  const DZ = ZF - ZC;
  const cup = (i0: number, cx: number, yb: number, w: number, h: number): void => {
    // 바닥판(yb 아래로 T), 왼·오른 벽, 뒤 벽 — 벽 높이 h 는 바닥판 위로
    const zc = (ZC + ZF) / 2;
    box(elec, i0, cx, yb - T / 2, zc, w + 2 * T, T, DZ);
    box(elec, i0 + 1, cx - w / 2 - T / 2, yb + h / 2, zc, T, h, DZ);
    box(elec, i0 + 2, cx + w / 2 + T / 2, yb + h / 2, zc, T, h, DZ);
    box(elec, i0 + 3, cx, yb + h / 2, ZC + T / 2, w, h, T);
    const L = 0.04;
    box(lining, i0, cx, yb + L / 2, zc + T / 2, w, L, DZ - T);
    box(lining, i0 + 1, cx - w / 2 + L / 2, yb + h / 2, zc + T / 2, L, h, DZ - T);
    box(lining, i0 + 2, cx + w / 2 - L / 2, yb + h / 2, zc + T / 2, L, h, DZ - T);
    box(lining, i0 + 3, cx, yb + h / 2, ZC + T + L / 2, w - 2 * L, h, L);
  };

  // 사람(크기 비교) + 이름표
  const man = person(M.mannequin, 1.7);
  man.position.set(XT + 2.0, 0, ZF + 0.6);
  man.rotation.y = -0.4;
  c.statics.add(man);
  tags.add(TEXT.person, [XT + 2.0, 1.95, ZF + 0.6], { color: STACK_COLOR });
  tags.add(S.tags.stack, [XS - 0.2, 4.45, ZF + 0.05], { color: STACK_COLOR });
  tags.add(S.tags.trench, [XT, 2.95, ZF + 0.05], { color: STACK_COLOR });
  tags.add(S.tags.sw, [GS, SY + 0.6, ZF + 0.05], { color: CHIP_COLOR });
  tags.add(S.tags.sw, [GT, SY + 0.6, ZF + 0.05], { color: CHIP_COLOR });
  tags.add(S.tags.si, [x0 + 1.2, 0.5, ZF + 0.03], { color: STACK_COLOR });
  tags.add(S.tags.same, [(XS + XT) / 2 - 0.5, 0.95, ZF + 0.03], { color: STACK_COLOR });
  tags.add(S.tags.concept, [(XS + XT) / 2 - 0.5, 0.62, ZF + 0.03], { color: STACK_COLOR });
  // 벽 패널 6(모형 위 북쪽 벽 — 머리 패널)
  k.panel({ title: S.wall.title, body: S.wall.body, kicker: S.wall.kicker, color: STACK_COLOR, pos: [-1.2, -ROOM_D / 2 + 0.08], rotY: 0, width: 4.2, y: 5.6, ratio: 0.36 });

  light(c, [XS, ROOM_H - 0.4, ZF + 3.2], [XS, 2.8, ZF - 0.5], { intensity: 260, angle: 0.45, lens: 'cool', color: 0xeef6ff, shadow: true });
  light(c, [XT, ROOM_H - 0.4, ZF + 3.2], [XT, 1.6, ZF - 0.5], { intensity: 260, angle: 0.45, lens: 'cool', color: 0xeef6ff });

  // ── 상태 ──
  let w = W0;
  let wT = W0;
  let hs = 0;
  let ht = 0;
  let stackOn = false;
  let trenchOn = false;
  const draw = (): void => {
    // 스택: 그릇 바닥이 기둥 위(SY + PLUG)에서 위로 자란다
    cup(0, XS, SY + PLUG + T, w, Math.max(0.02, hs));
    // 트렌치: 그릇 입구가 규소 윗면, 아래로 판다(평평할 때는 얕은 접시)
    const ht2 = Math.max(0.02, ht);
    cup(4, XT, SY - ht2, w, ht2);
    // 트렌치 둘레 규소(앞쪽 반): 왼쪽 · 오른쪽 · 아래
    const hw = w / 2 + T;
    const zc = (ZC + ZF) / 2;
    const xl0 = XS + 2.6;
    box(ring, 0, (xl0 + XT - hw) / 2, SY / 2, zc, XT - hw - xl0, SY, DZ);
    box(ring, 1, (XT + hw + x1) / 2, SY / 2, zc, x1 - (XT + hw), SY, DZ);
    const bot = SY - ht2 - T;
    box(ring, 2, XT, bot / 2, zc, 2 * hw, bot, DZ);
    elec.instanceMatrix.needsUpdate = true;
    lining.instanceMatrix.needsUpdate = true;
    ring.instanceMatrix.needsUpdate = true;
  };
  draw();

  let mFlat: { set(k: number, t?: string): void } | null = null;
  let mS: { set(k: number, t?: string): void } | null = null;
  let mT: { set(k: number, t?: string): void } | null = null;
  let look: HTMLElement | null = null;
  const amount = (h: number): number => ((w * w + 4 * w * h) / A0) * 100;
  const show = (): void => {
    mFlat?.set((w * w) / A0, `${Math.round(((w * w) / A0) * 100)}`);
    mS?.set(amount(hs) / 100, `${Math.round(amount(hs))}`);
    mT?.set(amount(ht) / 100, `${Math.round(amount(ht))}`);
  };
  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    note: S.note,
    // 카메라는 V낸드 모형(z −1.6 둘레)보다 북쪽에 — 예전 자리(z −2)는 아파트 모형 속이라 단면이 가렸다
    view: { pos: [-0.7, 3.2, -3.0], target: [-0.7, 2.2, ZC] }, // x −0.7: 두 V낸드 모형 사이 틈(좁은 화면에서 뒤로 물러나도 가리지 않게)
    build(_x, p) {
      w = wT = W0;
      hs = ht = 0;
      stackOn = trenchOn = false;
      p.slider({ label: S.floor, min: WMIN * 100, max: W0 * 100, step: 1, value: W0 * 100, format: (v) => `${Math.round((v * v) / (W0 * W0 * 100))}%`, onInput: (v) => (wT = v / 100) });
      const bu = p.button(S.up, () => {
        stackOn = !stackOn;
        bu.classList.toggle('mk-btn-primary', stackOn);
      });
      const bd = p.button(S.down, () => {
        trenchOn = !trenchOn;
        bd.classList.toggle('mk-btn-primary', trenchOn);
      });
      p.button(S.flat, () => {
        stackOn = trenchOn = false;
        bu.classList.remove('mk-btn-primary');
        bd.classList.remove('mk-btn-primary');
      });
      mFlat = p.meter(S.meterFlat);
      mS = p.meter(S.meterStack);
      mT = p.meter(S.meterTrench);
      p.text(S.model);
      p.button(S.look, () => {
        if (look) return;
        look = p.text([S.lookStack, S.lookTrench]);
      });
      show();
    },
    update(dt) {
      w = ease(w, wT, dt, 6);
      hs = ease(hs, stackOn ? need(w) : 0, dt, 3);
      ht = ease(ht, trenchOn ? need(w) : 0, dt, 3);
      draw();
      show();
    },
    exit() {
      mFlat = mS = mT = null;
      look = null;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [-1.0, ZF + 1.4], exp, reach: 3.4, bubbleY: 2.6 });
  // 걸어 다닐 때의 모습: 좁은 바닥 + 쌓은 그릇과 판 그릇(채운 모습)
  let idle = true;
  return {
    stations: 1,
    update(dt) {
      // 체험 밖에서는 천천히 「평평 → 쌓기·파기」를 되풀이해 보여 준다
      if (mFlat) {
        idle = false;
        return;
      }
      if (!idle) {
        idle = true;
        wT = 0.95;
      }
      wT = 0.95;
      stackOn = trenchOn = true;
      w = ease(w, wT, dt, 2);
      hs = ease(hs, need(w), dt, 1.5);
      ht = ease(ht, need(w), dt, 1.5);
      draw();
    }
  };
}
