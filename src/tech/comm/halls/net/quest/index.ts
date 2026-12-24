// ★ 패킷 길 찾기(net-packet-quest) — 방 북쪽 줄(패킷 교환 지붕 아래)의 부스 겉모습 + 전용 장면 체험(scene.ts · exp.ts · sim.ts).
// 부스: 짙은 강판 틀 안에 빛나는 그물 그림(가 · 라우터 다섯 · 나 — 장면과 같은 모양), 위에 간판. 다가가면 「조각 보내기」로 전용 장면에 들어간다.

import * as THREE from 'three';
import type { Ctx } from '../common';
import { canvasTex, NET_COLOR, PACKET, PHOSPHOR, CREAM } from '../common';
import type { Zone } from '../zone';
import { SLOTS } from '../zone';
import { TEXT } from '../data';
import { QuestScene, NODE_POS } from './scene';
import { QuestExp } from './exp';
import { LINKS, type NodeId } from './sim';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';

const Q = TEXT.quest;

export function buildQuest(c: Ctx): Zone {
  const slot = SLOTS['net-packet-quest']!;
  const [bx, bz] = slot.pos;
  const W = 3.6;
  const H = 2.5;
  const back = bz - 0.9;
  // 몸체(짙은 강판 틀) — 정적 묶음
  const frame = (w: number, h: number, d: number, x: number, y: number, z: number): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), c.M.steel);
    m.position.set(x, y, z);
    c.statics.add(m);
  };
  frame(W, H, 0.14, bx, H / 2, back);
  frame(0.12, H, 1.3, bx - W / 2, H / 2, back + 0.6);
  frame(0.12, H, 1.3, bx + W / 2, H / 2, back + 0.6);
  frame(W + 0.24, 0.12, 1.4, bx, H + 0.06, back + 0.6);
  frame(W + 0.24, 0.1, 1.4, bx, 0.05, back + 0.6);
  c.kit.collider.addBox(bx, back + 0.55, W / 2 + 0.15, 0.75);
  // 그물 그림(발광 판) — 장면과 같은 모양
  const tex = canvasTex(1024, 512, (g) => {
    g.fillStyle = '#040b07';
    g.fillRect(0, 0, 1024, 512);
    const P = (id: NodeId): [number, number] => {
      const [x, z] = NODE_POS[id];
      return [512 + x * 120, 230 + z * 120];
    };
    g.strokeStyle = css(NET_COLOR);
    g.lineWidth = 10;
    g.shadowColor = css(PHOSPHOR);
    g.shadowBlur = 18;
    for (const l of LINKS) {
      const a = P(l.a);
      const b = P(l.b);
      g.beginPath();
      g.moveTo(a[0], a[1]);
      g.lineTo(b[0], b[1]);
      g.stroke();
    }
    g.shadowBlur = 0;
    for (const id of Object.keys(NODE_POS) as NodeId[]) {
      const [x, y] = P(id);
      g.fillStyle = id === 'S' || id === 'D' ? css(CREAM) : css(PHOSPHOR);
      g.beginPath();
      g.arc(x, y, id === 'S' || id === 'D' ? 30 : 22, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = css(PACKET);
    for (const [k, id] of [
      [0.4, 'S-R2'],
      [0.6, 'R3-R4'],
      [0.3, 'R5-D']
    ] as const) {
      const l = LINKS.find((x) => x.id === id)!;
      const a = P(l.a);
      const b = P(l.b);
      roundRect(g, a[0] + (b[0] - a[0]) * k - 22, a[1] + (b[1] - a[1]) * k - 13, 44, 26, 6);
      g.fill();
    }
  });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.3, H - 0.75), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: c.bright ? 0.8 : 1.1, roughness: 0.3 }));
  panel.position.set(bx, 1.15, back + 0.08);
  c.kit.root.add(panel);
  // 간판
  const signTex = canvasTex(1024, 180, (g) => {
    g.fillStyle = '#0b1510';
    roundRect(g, 0, 0, 1024, 180, 22);
    g.fill();
    g.strokeStyle = css(PACKET);
    g.lineWidth = 8;
    roundRect(g, 8, 8, 1008, 164, 16);
    g.stroke();
    g.fillStyle = css(CREAM);
    g.font = `900 84px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(Q.title, 512, 94);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.5), new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: c.bright ? 0.5 : 0.9 }));
  sign.position.set(bx, H - 0.2, back + 0.09);
  c.kit.root.add(sign);

  const scene = new QuestScene(c);
  c.kit.root.add(scene.group);
  const exp = new QuestExp(c, scene);
  c.kit.station({ id: Q.id, title: Q.title, pos: [bx, bz + 1.6], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.4, verb: Q.verb, experience: exp });
  return {
    stations: 1,
    update() {},
    dispose(): void {
      exp.exit();
      scene.dispose();
    }
  };
}
