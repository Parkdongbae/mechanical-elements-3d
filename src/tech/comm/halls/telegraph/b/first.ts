// telegraph-morse-first 「처음 시연하고, 선을 놓고, 처음 보냈어요」 — 워싱턴–볼티모어 지도 판(어림 비례), 철도를 따라 선 놓기,
// 「납관에 묻기 / 기둥에 매달기」 고르기 → 시험 신호(납관은 녹아 멈춤, 기둥은 닿음). 첫 공식 전문 영어 원문은 이곳 한 번만(판정 1).

import * as THREE from 'three';
import type { Ctx } from '../common';
import { Exp, addStation, boxPlinth, light, tagSheet, canvasTex, B_COLOR, CURRENT, TG_CREAM } from '../common';
import { B } from '../data';
import { sixCard } from '../../../../shared/sixCard';
import { ensureCss, el, resultLine } from './ui';
import { pulseBall } from './models';
import { mergeStatic } from '../../../../../musk/kit/merge';
import { emissive } from '../../../../../musk/kit/mats';
import { FONT } from '../../../../../musk/kit/text';

const T = B.first;

export function buildMorseFirst(c: Ctx, pos: [number, number]): { update(dt: number): void } {
  const [px, pz] = pos;
  const H = 0.78;
  boxPlinth(c, px, pz, 1.25, 0.6, H, true, c.M.glowB);
  const root = new THREE.Group();
  root.position.set(px, H, pz);
  root.rotation.y = Math.PI; // 앞 = 북쪽(통로)
  c.kit.root.add(root);
  // 지도 판: 워싱턴(왼쪽 아래) → 볼티모어(오른쪽 위). 철도 선, 바다 쪽 물빛
  const W = 2.3;
  const D = 1.05;
  const tex = canvasTex(1024, 468, (g) => {
    g.fillStyle = '#' + TG_CREAM.toString(16).padStart(6, '0');
    g.fillRect(0, 0, 1024, 468);
    g.fillStyle = 'rgba(79,154,176,.35)';
    g.beginPath();
    g.moveTo(1024, 0);
    g.lineTo(760, 0);
    g.bezierCurveTo(820, 160, 700, 300, 860, 468);
    g.lineTo(1024, 468);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(80,60,20,.12)';
    g.lineWidth = 1;
    for (let x = 0; x < 1024; x += 64) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 468);
      g.stroke();
    }
    for (let y = 0; y < 468; y += 64) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(1024, y);
      g.stroke();
    }
    g.fillStyle = '#5a4520';
    g.font = `600 22px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'bottom';
    g.fillText(T.mapNote, 18, 458);
  });
  const mapBase = new THREE.Mesh(new THREE.BoxGeometry(W, 0.03, D), c.M.wood);
  mapBase.position.y = 0.015;
  const map = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.04, D - 0.04), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  map.rotation.x = -Math.PI / 2;
  map.position.y = 0.031;
  root.add(mapBase, map);
  // 두 도시(작은 건물 덩이)
  const wash = new THREE.Vector3(-0.92, 0.03, 0.3);
  const balt = new THREE.Vector3(0.82, 0.03, -0.3);
  for (const v of [wash, balt]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.12), c.M.paper);
    b.position.copy(v).add(new THREE.Vector3(0, 0.05, 0));
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.07, 4), c.M.woodDark);
    roof.position.copy(v).add(new THREE.Vector3(0, 0.135, 0));
    roof.rotation.y = Math.PI / 4;
    root.add(b, roof);
  }
  // 철도(곡선) — 선은 철도를 따라
  const rail = new THREE.CatmullRomCurve3([wash.clone(), new THREE.Vector3(-0.4, 0.03, 0.22), new THREE.Vector3(0.1, 0.03, -0.05), new THREE.Vector3(0.5, 0.03, -0.12), balt.clone()]);
  const railMesh = new THREE.Mesh(new THREE.TubeGeometry(rail, 60, 0.008, 4, false), c.M.iron);
  railMesh.position.y = 0.004;
  root.add(railMesh);
  // 기둥 방법: 기둥 9개 + 매단 선
  const poles = new THREE.Group();
  const polePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 8; i++) {
    const p = rail.getPoint(i / 8).add(new THREE.Vector3(0, 0, 0.06));
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.16, 6), c.M.woodDark);
    m.position.copy(p).add(new THREE.Vector3(0, 0.08, 0));
    poles.add(m);
    polePts.push(p.clone().add(new THREE.Vector3(0, 0.16, 0)));
  }
  const airCurve = new THREE.CatmullRomCurve3(polePts);
  poles.add(new THREE.Mesh(new THREE.TubeGeometry(airCurve, 80, 0.003, 4, false), c.M.ink));
  root.add(poles);
  // 납관 방법: 땅에 반쯤 묻힌 납관(회색 관)
  const pipeCurve = new THREE.CatmullRomCurve3(rail.getPoints(16).map((p) => p.clone().add(new THREE.Vector3(0, 0.006, -0.06))));
  const leadMat = c.P.get('tg:lead', () => new THREE.MeshStandardMaterial({ color: 0x8c8f94, metalness: 0.5, roughness: 0.55 }));
  const pipe = new THREE.Mesh(new THREE.TubeGeometry(pipeCurve, 80, 0.012, 6, false), leadMat);
  root.add(pipe);
  // 녹은 자리(빨갛게 달아오른 점) — 납관 실패 때
  const hotMat = emissive(0xff5a2a, 2.4);
  const hot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), hotMat);
  hot.position.copy(pipeCurve.getPoint(0.46)).add(new THREE.Vector3(0, 0.01, 0));
  hot.visible = false;
  root.add(hot);
  const ball = pulseBall(0.02, c.bright);
  root.add(ball);
  // 이름표
  const tg = tagSheet(
    [
      { text: T.labels.washington, pos: [wash.x, 0.24, wash.z], color: B_COLOR },
      { text: T.labels.baltimore, pos: [balt.x, 0.24, balt.z], color: B_COLOR },
      { text: T.labels.rail, pos: [0.05, 0.05, 0.2], color: B_COLOR },
      { text: T.labels.pole, pos: [-0.2, 0.3, 0.26], color: B_COLOR },
      { text: T.labels.pipe, pos: [0.3, 0.08, -0.32], color: B_COLOR }
    ],
    0.045
  );
  root.add(tg);
  mergeStatic(poles);
  mergeStatic(root, [poles, pipe, hot, ball, tg]);
  light(c, [px, 5.6, pz - 2.5], [px, H, pz], { intensity: 120, angle: 0.4, lens: 'warm', cone: 0.06 });

  // ── 상태 ──
  let mode: 'pole' | 'bury' = 'pole';
  let t = -1;
  let res: ReturnType<typeof resultLine> | null = null;
  let demoStep = -1;
  const showMode = (): void => {
    poles.visible = mode === 'pole';
    pipe.visible = mode === 'bury';
    hot.visible = false;
  };
  showMode();
  const send = (): void => {
    t = 0;
    hot.visible = false;
    res?.set('', '');
  };
  const exp = new Exp({
    title: T.title,
    line: T.line,
    desc: T.desc,
    view: { pos: [px - 0.2, 2.4, pz - 2.6], target: [px, H + 0.05, pz] },
    orbit: [1.2, 5],
    build: (_x, p) => {
      ensureCss();
      const q = el('div', 'tg-quote');
      q.append(el('b', '', T.sentLabel), el('br'), document.createTextNode(`${T.sentBefore} `), el('q', '', T.sentQuote), document.createTextNode(T.sentAfter));
      sixCard(p.body, { ...T.six }, { mode: 'tabs', start: 'first', color: B_COLOR });
      p.body.appendChild(q);
      p.body.appendChild(el('h4', '', T.exp.title));
      p.text(T.exp.how);
      p.choices([T.exp.pole, T.exp.bury], (i) => {
        mode = i === 0 ? 'pole' : 'bury';
        t = -1;
        showMode();
        res?.set('', '');
      });
      const row = el('div', 'tg-row');
      const sb = el('button', 'mk-btn mk-btn-primary', T.exp.send);
      sb.type = 'button';
      sb.addEventListener('click', send);
      const db = el('button', 'mk-btn', B.ui.demo);
      db.type = 'button';
      db.addEventListener('click', () => {
        demoStep = 0;
        mode = 'bury';
        showMode();
        send();
        res?.set('info', T.exp.demo);
      });
      row.append(sb, db);
      p.body.appendChild(row);
      res = resultLine(p.body);
    },
    exit: () => {
      t = -1;
      demoStep = -1;
      mode = 'pole';
      showMode();
      ball.visible = false;
      res = null;
    }
  });
  addStation(c, { id: T.id, title: T.title, pos: [px, pz - 0.95], exp, reach: 2.6, bubbleY: 1.9 });

  return {
    update(dt: number): void {
      if (t < 0) return;
      t += dt * 0.45;
      const stopAt = mode === 'bury' ? 0.46 : 1;
      const k = Math.min(t, stopAt);
      const curve = mode === 'bury' ? pipeCurve : airCurve;
      ball.visible = true;
      ball.position.copy(curve.getPoint(k));
      (ball.material as THREE.MeshStandardMaterial).emissive.set(CURRENT);
      if (mode === 'bury' && t >= stopAt) {
        if (!hot.visible) res?.set(demoStep === 0 ? 'info' : 'bad', T.exp.buryFail);
        hot.visible = true;
        ball.visible = false;
        if (t > stopAt + 0.7) {
          t = -1;
          if (demoStep === 0) {
            demoStep = 1;
            mode = 'pole';
            showMode();
            send();
          }
        }
        return;
      }
      if (t >= 1) {
        ball.visible = false;
        t = -1;
        res?.set('ok', T.exp.poleOk);
        demoStep = -1;
      }
    }
  };
}
