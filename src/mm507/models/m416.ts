// 416 발판 크랭크의 사점 넘기는 용수철 — 발판을 밟아 연결 막대로 크랭크(파랑)를 돌리면, 크랭크와 막대가 한 줄이 되는 두 사점(빨강)에서는
// 발판이 크랭크를 돌리지 못한다. 왼쪽 축 A 에 감긴 소용돌이 용수철(노랑)의 꼬리가 크랭크 핀 B 를 끌어 사점과 직각인 자리(초록)에 세운다.
// 설계표 docs/mm507-sheets/416.md · 키트 kit/k416.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { K416, crank416, spring416, state416, treadle416, type State416 } from '../kit/k416';
import { zRod, zTube } from '../kit/k336';
import { castIron, chrome, paint, steel, wood } from '../../models/materials';
import { circlePath, extrude, merge, mesh } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;

function nm<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}
/** z 축 둘레 원기둥(정면 끝면이 방사 무늬가 되지 않게 CylinderGeometry) */
function zCyl(r: number, z0: number, z1: number, segs = 48): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, segs);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}
function bx(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}
/** 원점 O 둘레 각 a 방향 반지름 r0~r1 의 표지 상자(길이 r1−r0, 폭 0.03, z0~z1) */
function radialMark(a: number, r0: number, r1: number, z0: number, z1: number, color: number, name: string): THREE.Mesh {
  const m = nm(mesh(bx(r0, r1, -0.015, 0.015, z0, z1), paint(color)), name);
  m.castShadow = false;
  m.rotation.z = a;
  m.position.set(K416.O[0], K416.O[1], 0);
  return m;
}

export default function buildM416(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const [OX, OY] = K416.O;
  const [AX, AY] = K416.A;
  const [TX, TY] = K416.T;

  // ── 고정: 축 보스(뒤판에 붙음) ──
  g.add(nm(mesh(zTube(0.041, 0.1, -0.302, -0.22, 0.002), castIron()), 'shaftBoss').translateX(OX).translateY(OY));

  // ── 플라이휠 축 + 앞 너트 ──
  const shaft = nm(mesh(zRod(0.04, -0.28, -0.005, 0, 0.002), steel()), 'flyShaft');
  shaft.position.set(OX, OY, 0);
  shaft.add(mesh(zCyl(0.055, -0.035, 0, 24), steel()));
  g.add(shaft);

  // ── 플라이휠: 원판(web) + 테 + 허브, 노란 표시 ──
  const rim = new THREE.Shape();
  rim.absarc(0, 0, 0.76, 0, Math.PI * 2, false);
  rim.holes.push(circlePath(0, 0, 0.62));
  const rimG = extrude(rim, 0.12, 0, 96);
  rimG.translate(0, 0, -0.14);
  const wheelG = merge([rimG, zCyl(0.625, -0.16, -0.12, 96), zCyl(0.13, -0.21, -0.08, 40)]);
  const flywheel = nm(mesh(wheelG, castIron()), 'flywheel');
  flywheel.position.set(OX, OY, 0);
  const wmark = nm(mesh(bx(0.65, 0.73, -0.02, 0.02, -0.085, -0.075), paint(0xf2b619)), 'wheelMark');
  flywheel.add(wmark);
  g.add(flywheel);

  // ── 크랭크(파랑) + 핀 ──
  const crank = nm(mesh(crank416(), paint(0x2f6db5)), 'crank');
  crank.position.set(OX, OY, 0);
  const pin = nm(mesh(merge([zRod(0.022, -0.06, 0.125, 0, 0.002, 24), zCyl(0.035, 0.115, 0.125, 24)]), steel()), 'crankPin');
  pin.position.set(K416.R, 0, 0);
  crank.add(pin);
  g.add(crank);

  // ── 연결 막대(크롬): 그룹 위치 B, 각 atan2(J − B) ──
  const rodG = nm(new THREE.Group(), 'rodGroup');
  const ring = (cx: number): THREE.BufferGeometry => {
    const s = new THREE.Shape();
    s.absarc(cx, 0, 0.045, 0, Math.PI * 2, false);
    s.holes.push(circlePath(cx, 0, 0.023));
    const eg = extrude(s, 0.04, 0, 32);
    eg.translate(0, 0, 0.05);
    return eg;
  };
  const rod = nm(mesh(merge([ring(0), ring(K416.L), bx(0, K416.L, -0.022, 0.022, 0.032, 0.068)]), chrome()), 'rod');
  rodG.add(rod);
  g.add(rodG);

  // ── 발판 받침 기둥(나무) + 받침 핀 ──
  g.add(nm(mesh(bx(-0.15, -0.03, 0.175, 0.8, -0.1, -0.04), wood(0x7a5a3a)), 'treadlePost'));
  const tpin = nm(mesh(merge([zRod(0.02, -0.095, 0.035, 0, 0.002, 24), zCyl(0.032, 0.025, 0.035, 24)]), steel()), 'treadlePin');
  tpin.position.set(TX, TY, 0);
  g.add(tpin);

  // ── 발판(밝은 나무) + 발판 핀 ──
  const treadle = nm(mesh(treadle416(), wood(0xc8a060)), 'treadle');
  treadle.position.set(TX, TY, 0);
  g.add(treadle);
  const epin = nm(mesh(merge([zRod(0.022, -0.015, 0.078, 0, 0.002, 24), zCyl(0.035, 0.068, 0.078, 24)]), steel()), 'treadleEndPin');
  g.add(epin);

  // ── 용수철 축 A: 기둥 + 감는 통 + 덮개 ──
  const arbor = nm(new THREE.Group(), 'arbor');
  arbor.position.set(AX, AY, 0);
  const arborBody = mesh(merge([zCyl(0.06, -0.302, 0.115, 24), zCyl(0.12, 0.08, 0.12, 48)]), castIron());
  arborBody.name = 'arborBody';
  arbor.add(arborBody, mesh(zCyl(0.07, 0.118, 0.13, 32), steel()));
  g.add(arbor);

  // ── 나선(소용돌이) 용수철 + 끝 고리 ──
  const springMat = paint(0xf0b020, { roughness: 0.4, metalness: 0.2 });
  const spring = nm(new THREE.Mesh(new THREE.BufferGeometry(), springMat), 'spring');
  spring.castShadow = true;
  spring.frustumCulled = false;
  g.add(spring);
  const eye = nm(new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.009, 10, 32), springMat), 'springEye');
  eye.castShadow = true;
  g.add(eye);

  // ── 표지: 사점(빨강)·멈춤 자리(초록) ──
  g.add(radialMark(K416.DEAD[0], 0.7, 0.86, -0.302, -0.28, 0xd8342c, 'deadMarkTop'));
  g.add(radialMark(K416.DEAD[1], 0.78, 0.86, -0.302, -0.28, 0xd8342c, 'deadMarkBottom'));
  g.add(radialMark(K416.REST, 0.78, 0.86, -0.302, -0.28, 0x2f9e44, 'restMark'));

  // ── 회전 화살표(늘 반시계) ──
  const arrow = rotArrow(0.2, true);
  arrow.position.set(1.45, OY, 0);
  g.add(arrow);

  // ── 이름표 ──
  g.add(
    leaderTo(tag('A 나선 용수철', v(-1.3, 2.75, 0.3)), 'spring'),
    leaderTo(tag('B 크랭크', v(-0.05, 3.12, 0.3)), 'crank'),
    leaderTo(tag('플라이휠', v(1.55, 2.95, 0.3)), 'flywheel'),
    leaderTo(tag('연결 막대', v(1.2, 1.45, 0.3)), 'rod'),
    leaderTo(tag('발판', v(-1.3, 0.45, 0.3)), 'treadle'),
    leaderTo(tag('발판 받침', v(0.75, 0.4, 0.3)), 'treadlePost'),
    leaderTo(tag('사점', v(1.25, 1.95, 0.3)), 'deadMarkBottom'),
    leaderTo(tag('용수철 축', v(-1.5, 1.6, 0.3)), 'arbor')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State416 = state416(0);
  const apply = (): void => {
    st = state416(t);
    shaft.rotation.z = st.theta;
    flywheel.rotation.z = st.theta;
    crank.rotation.z = st.theta;
    rodG.position.set(st.B[0], st.B[1], 0);
    rodG.rotation.z = Math.atan2(st.J[1] - st.B[1], st.J[0] - st.B[0]);
    treadle.rotation.z = st.mu - K416.MU_F;
    epin.position.set(st.J[0], st.J[1], 0);
    eye.position.set(st.B[0], st.B[1], K416.ZS);
    const pts = spring416(st);
    const old = spring.geometry;
    spring.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 360, 0.009, 6, false);
    old.dispose();
  };
  // 막대 고리 위치: rodG 자식은 로컬 x 가 막대 방향이라 위 고리 B(원점)·아래 고리 J(x = 1.73)
  apply();

  return {
    group: g,
    view: { pos: [0.1, 1.75, 5.2], target: [0.1, 1.72, 0] },
    notes: () => {
      const th = (((st.theta / DEG) % 360) + 360) % 360;
      const dead = (a: number): number => {
        const x = Math.abs(((th - a / DEG) % 360 + 540) % 360 - 180);
        return x;
      };
      const toDead = Math.min(dead(K416.DEAD[0]), dead(K416.DEAD[1]));
      return [
        { label: '크랭크 각', value: th.toFixed(1) + '°' },
        { label: '용수철 끝 거리 |AB|', value: st.d.toFixed(3) },
        { label: '늘어남', value: st.e.toFixed(3) },
        { label: '사점까지', value: toDead.toFixed(1) + '°' + (toDead < 12 ? ' — 사점 근처' : '') },
        { label: '용수철이 크랭크를', value: st.m > 0.005 ? '도는 쪽으로 당김' : st.m < -0.005 ? '거꾸로 당김' : '당기지 않음(멈춤 자리)' },
        { label: '메모', value: '크랭크가 막대와 한 줄이 되는 두 사점(빨간 표시)에서는 발판이 크랭크를 돌리지 못한다. 용수철은 크랭크를 사점과 거의 직각인 초록 자리(173.7°)로 끌어, 멈출 때 사점에 서지 않게 하고 돌 때는 사점을 넘도록 거든다' },
        { label: '메모', value: '판화는 평면 태엽(소용돌이) 용수철이고 꼬리가 접선으로 풀려 나간다. 힘은 계산하지 않고 크랭크를 고른 빠르기로 돌렸다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
