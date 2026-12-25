// 카드 그림(캔버스) — 이름으로 고른다. 글자·상표 없음, 단순한 그림만.

type C2 = CanvasRenderingContext2D;

const disc = (g: C2, x: number, y: number, r: number, fill: string): void => {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
};
const line = (g: C2, color: string, w: number, pts: [number, number][]): void => {
  g.strokeStyle = color;
  g.lineWidth = w;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
};
const lump = (g: C2, x: number, y: number, r: number): void => {
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047 + 0.3;
    const q = r * (i % 2 ? 0.86 : 1.05);
    if (i) g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    else g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  g.closePath();
  g.fillStyle = '#25282e';
  g.fill();
};
const drop = (g: C2, x: number, y: number, r: number, fill: string): void => {
  g.beginPath();
  g.moveTo(x, y - r);
  g.bezierCurveTo(x + r * 0.35, y - r * 0.35, x + r * 0.75, y, x + r * 0.75, y + r * 0.35);
  g.arc(x, y + r * 0.35, r * 0.75, 0, Math.PI);
  g.bezierCurveTo(x - r * 0.75, y, x - r * 0.35, y - r * 0.35, x, y - r);
  g.fillStyle = fill;
  g.fill();
};
const arrow = (g: C2, x: number, y: number, r: number): void => {
  line(g, '#7d8a98', r * 0.13, [[x - r * 0.24, y], [x + r * 0.2, y]]);
  line(g, '#7d8a98', r * 0.13, [[x, y - r * 0.2], [x + r * 0.22, y], [x, y + r * 0.2]]);
};

const ICONS: Record<string, (g: C2, x: number, y: number, r: number) => void> = {
  '석탄 액화'(g, x, y, r) {
    lump(g, x - r * 0.68, y, r * 0.36);
    arrow(g, x - r * 0.02, y, r);
    drop(g, x + r * 0.7, y, r * 0.5, '#d2902f');
  },
  '석탄 가스화'(g, x, y, r) {
    lump(g, x - r * 0.68, y, r * 0.36);
    arrow(g, x - r * 0.02, y, r);
    for (const [dx, dy, q] of [[0.55, 0.25, 0.26], [0.88, 0.05, 0.22], [0.62, -0.2, 0.24], [0.86, -0.42, 0.16]] as const) disc(g, x + dx * r, y + dy * r, q * r, '#e9bf63');
  },
  '수소 에너지'(g, x, y, r) {
    line(g, '#1a7f77', r * 0.12, [[x - r * 0.45, y], [x + r * 0.45, y]]);
    for (const k of [-1, 1]) {
      disc(g, x + k * r * 0.48, y, r * 0.44, '#28b7ab');
      disc(g, x + k * r * 0.48 - r * 0.12, y - r * 0.13, r * 0.11, '#bff3ee');
    }
  },
  '연료 전지'(g, x, y, r) {
    for (const [dx, w, col] of [[-0.62, 0.42, '#28b7ab'], [-0.16, 0.32, '#cfd8e2'], [0.2, 0.42, '#e07793']] as const) {
      g.fillStyle = col;
      g.fillRect(x + dx * r, y - r * 0.55, w * r, r * 1.2);
    }
    line(g, '#e0a315', r * 0.1, [[x - r * 0.4, y - r * 0.55], [x - r * 0.4, y - r * 0.9], [x + r * 0.4, y - r * 0.9], [x + r * 0.4, y - r * 0.55]]);
    drop(g, x + r * 0.02, y + r * 0.92, r * 0.24, '#3d9bdc');
  },
  태양광(g, x, y, r) {
    disc(g, x - r * 0.55, y - r * 0.6, r * 0.32, '#ffc93a');
    g.fillStyle = '#1f4a8d';
    g.beginPath();
    g.moveTo(x - r * 0.45, y - r * 0.1);
    g.lineTo(x + r * 0.95, y - r * 0.1);
    g.lineTo(x + r * 0.65, y + r * 0.8);
    g.lineTo(x - r * 0.8, y + r * 0.8);
    g.closePath();
    g.fill();
    for (const k of [0.25, 0.5, 0.75]) line(g, '#c6d8ec', r * 0.05, [[x - r * 0.45 + r * 1.4 * k, y - r * 0.1], [x - r * 0.8 + r * 1.45 * k, y + r * 0.8]]);
    line(g, '#c6d8ec', r * 0.05, [[x - r * 0.62, y + r * 0.35], [x + r * 0.8, y + r * 0.35]]);
  },
  풍력(g, x, y, r) {
    line(g, '#8794a1', r * 0.12, [[x, y - r * 0.2], [x, y + r]]);
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
      line(g, '#4aa6cf', r * 0.17, [[x, y - r * 0.2], [x + Math.cos(a) * r * 0.78, y - r * 0.2 + Math.sin(a) * r * 0.78]]);
    }
    disc(g, x, y - r * 0.2, r * 0.13, '#5a6672');
  },
  수력(g, x, y, r) {
    g.fillStyle = '#4f9fd8';
    g.fillRect(x - r, y - r * 0.55, r * 0.85, r * 1.45);
    g.fillStyle = '#a9afb6';
    g.beginPath();
    g.moveTo(x - r * 0.18, y - r * 0.8);
    g.lineTo(x + r * 0.1, y - r * 0.8);
    g.lineTo(x + r * 0.5, y + r * 0.9);
    g.lineTo(x - r * 0.18, y + r * 0.9);
    g.closePath();
    g.fill();
    g.fillStyle = '#4f9fd8';
    g.fillRect(x + r * 0.45, y + r * 0.62, r * 0.55, r * 0.28);
  },
  지열(g, x, y, r) {
    g.fillStyle = '#8a6a48';
    g.fillRect(x - r, y + r * 0.15, r * 2, r * 0.4);
    g.fillStyle = '#e2552d';
    g.fillRect(x - r, y + r * 0.55, r * 2, r * 0.45);
    g.strokeStyle = '#9aa7b1';
    g.lineWidth = r * 0.13;
    g.lineCap = 'round';
    for (const k of [-0.5, 0, 0.5]) {
      g.beginPath();
      g.moveTo(x + k * r, y);
      g.bezierCurveTo(x + (k - 0.25) * r, y - r * 0.35, x + (k + 0.25) * r, y - r * 0.6, x + k * r, y - r * 0.95);
      g.stroke();
    }
  }
};

/** 이름에 맞는 그림(가운데 x·y, 반지름 r) */
export function cardIcon(g: CanvasRenderingContext2D, name: string, x: number, y: number, r: number): void {
  g.save();
  ICONS[name]?.(g, x, y, r);
  g.restore();
}
