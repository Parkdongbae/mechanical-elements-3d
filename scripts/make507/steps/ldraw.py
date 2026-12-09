# -*- coding: utf-8 -*-
"""LDraw 도우미 — 색·부품 번호 표, 단위 바꾸기(mm → LDU), 부품 줄 쓰기, STL → .dat, 부품 테두리 상자.

좌표 약속
- 번호 파일(items/nNNN.py)의 「틀 좌표」(mm): x 오른쪽, y 안쪽(뒤), z 위. 틀 윗면 z = 0.
- LDraw(LDU, 1 LDU = 0.4 mm): X = x/0.4, Y = −z/0.4(−Y 가 위), Z = y/0.4.
  (행렬식 +1 인 돌림이라 거울이 되지 않는다. 오른나사 웜은 그대로 오른나사.)
- Studio 부품 자료(C:/Program Files/Studio 2.0/ldraw)는 읽기만 한다.
"""
import math
import os
import pathlib
from functools import lru_cache

import numpy as np

LDRAW = pathlib.Path(os.environ.get('LDRAW_DIR', 'C:/Program Files/Studio 2.0/ldraw'))
LDU = 0.4          # mm
STUD = 8.0         # 구멍 간격 mm = 20 LDU

# lego_colors.py 의 색 이름 → LDraw 색 번호
COLOR_CODE = {
    '검정': 0, '파랑': 1, '빨강': 4, '노랑': 14, '하양': 15, '황갈색': 19, '자홍': 26,
    '연회색': 71, '진회색': 72, '하늘색': 322, '갈색': 70, '초록': 2, '은색': 80,
}
PRINT_COLOR = 25   # 출력 부품 = 주황

# lego_colors.py 의 키 → Studio 부품 자료의 .dat (docs/make507-lego-parts.md 의 디자인 번호를 LDraw 번호로)
# 디자인 번호와 LDraw 번호가 다른 것: pin 61332 → 2780, bush 42798 → 3713, half_bush 42136 → 32123b
PART_FILE = {
    'frame5x7': '64179.dat', 'frame7x11': '39794.dat', 'frame11x15': '39790.dat',   # 64178 은 5×11 틀(상자에 없음)
    'tbeam_dark': '60484.dat', 'tbeam_yellow': '60484.dat',
    'pin': '2780.dat', 'bush': '3713.dat', 'half_bush': '32123b.dat',
    'axle2': '32062.dat', 'axle3': '4519.dat', 'axle4': '3705.dat', 'axle5': '32073.dat',
    'axle6': '3706.dat', 'axle7': '44294.dat', 'axle8': '3707.dat', 'axle9': '60485.dat', 'axle11': '23948.dat',
    'axle12': '3708.dat',
    'gear12': '32270.dat',
}


def color_of(key):
    import lego_colors as LC
    return COLOR_CODE[LC.LEGO[key][1].split('·')[0]]


# ── 단위·좌표 ──
def to_ldu(p):
    """틀 좌표 mm (x, y, z) → LDraw (X, Y, Z)"""
    x, y, z = p
    return (x / LDU, -z / LDU, y / LDU)


# 틀 좌표 축 → LDraw 축 (열벡터 기준 행렬): v_ld = A @ v_mm / 0.4
A = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], dtype=float)


def rot(axis, deg):
    """LDraw 좌표에서 축 'x'|'y'|'z' 둘레로 deg 돌림 행렬"""
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    if axis == 'x':
        return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
    if axis == 'y':
        return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


I3 = np.eye(3)


def _f(v):
    v = float(v)
    if abs(v - round(v)) < 1e-6:
        return str(int(round(v)))
    return f'{v:.4f}'.rstrip('0').rstrip('.')


def line1(color, pos_ldu, m, file):
    m = np.asarray(m, dtype=float)
    vals = list(pos_ldu) + [m[0, 0], m[0, 1], m[0, 2], m[1, 0], m[1, 1], m[1, 2], m[2, 0], m[2, 1], m[2, 2]]
    vals = [0.0 if abs(v) < 1e-9 else v for v in vals]
    return f'1 {color} ' + ' '.join(_f(v) for v in vals) + f' {file}'


# ── mNNN.py 에서 쓰는 부품 적기 ──
def lego(key, xyz_mm, m=None):
    """상자 부품 하나: 키(lego_colors.py), 가운데 자리(틀 좌표 mm), LDraw 돌림 행렬(없으면 그대로)"""
    return dict(kind='lego', key=key, pos=tuple(float(v) for v in xyz_mm), m=np.eye(3) if m is None else np.asarray(m, float))


def printed(name):
    """출력 부품 하나: mNNN.PRINTS 의 이름. 메시가 이미 틀 좌표 조립 자리에 있으므로 원점·돌림 없음"""
    return dict(kind='print', name=name, pos=(0.0, 0.0, 0.0), m=np.eye(3))


def mesh_of(man):
    """manifold3d 입체 → trimesh"""
    import trimesh
    mm = man.to_mesh()
    return trimesh.Trimesh(vertices=np.asarray(mm.vert_properties)[:, :3], faces=np.asarray(mm.tri_verts), process=True)


# ── 부품 자료 읽기(테두리 상자·있는지 확인) ──
SEARCH = ['parts', 'p', 'parts/s', 'p/48', 'UnOfficial/parts', 'UnOfficial/p']


@lru_cache(None)
def find_file(name):
    name = name.replace('\\', '/').lower()
    for d in SEARCH:
        f = LDRAW / d / name
        if f.exists():
            return f
    return None


def exists(name):
    return find_file(name) is not None


@lru_cache(None)
def _points(name):
    """부품의 모든 꼭짓점(제 좌표, LDU) — 하위 파일을 따라 내려간다"""
    f = find_file(name)
    if f is None:
        return np.zeros((0, 3))
    pts = []
    for ln in f.read_text(encoding='utf-8', errors='replace').splitlines():
        t = ln.split()
        if not t:
            continue
        if t[0] == '1' and len(t) >= 15:
            v = list(map(float, t[2:14]))
            sub = _points(' '.join(t[14:]))
            if len(sub):
                M = np.array(v[3:12]).reshape(3, 3)
                pts.append(sub @ M.T + np.array(v[0:3]))
        elif t[0] in ('3', '4'):
            n = int(t[0])
            pts.append(np.array(list(map(float, t[2:2 + 3 * n]))).reshape(n, 3))
    return np.vstack(pts) if pts else np.zeros((0, 3))


HOLE_PRIMS = ('peghole', 'connhole', 'npeghol', 'beamhole', 'axlehol', 'axleho')


@lru_cache(None)
def holes(name):
    """부품 안의 구멍(핀·축 구멍 기본 도형)의 (가운데, 축 방향) 목록(제 좌표, LDU). 기본 도형의 축은 제 Y."""
    f = find_file(name)
    out = []
    if f is None:
        return out
    for ln in f.read_text(encoding='utf-8', errors='replace').splitlines():
        t = ln.split()
        if not t or t[0] != '1' or len(t) < 15:
            continue
        sub = ' '.join(t[14:]).replace('\\', '/').lower()
        v = list(map(float, t[2:14]))
        M = np.array(v[3:12]).reshape(3, 3)
        o = np.array(v[0:3])
        base = sub.rsplit('/', 1)[-1]
        if base.startswith(HOLE_PRIMS):
            d = M[:, 1]
            out.append((o, d / np.linalg.norm(d)))
        elif not base.startswith(('1-', '2-', '3-', '4-', '5-', '6-', '7-', '8-', 'rect', 'box', 'stud', 'edge', 'ndis', 'disc', 'ring', 'cyl', 'con')):
            for c, d in holes(sub):
                dd = M @ d
                out.append((M @ c + o, dd / np.linalg.norm(dd)))
    return out


def part_bbox(name):
    p = _points(name)
    return p.min(0), p.max(0)


def title_of(name):
    f = find_file(name)
    return f.read_text(encoding='utf-8', errors='replace').splitlines()[0][2:].strip() if f else None


# ── STL → LDraw 부품(.dat) ──
def mesh_to_dat(mesh, name, title, edge_deg=30.0, edge=None, lines=()):
    """trimesh 메시(틀 좌표 mm, 이미 조립 자리에 놓인 것)를 LDraw 부품 글로 바꾼다.
    색은 16(부를 때 정하는 색), 날카로운 모서리(edge_deg 넘게 꺾인 곳)와 열린 테두리는 2번 선으로.
    edge(a, b) 를 주면 그 함수가 True 인 모서리(틀 좌표 mm 두 점)만 선으로 넣는다.
    lines 는 따로 더 그을 선 [(점, 점), ...](틀 좌표 mm) — 예: 웜 나사산 마루의 나선."""
    vm = np.asarray(mesh.vertices, dtype=float)
    v = vm @ A.T / LDU
    out = [f'0 {title}', f'0 Name: {name}', '0 Author: make507 build_steps.py', '0 !LDRAW_ORG Unofficial_Part',
           '0 BFC CERTIFY CCW', '']
    # 틀 좌표가 오른손이고 A 의 행렬식이 +1 이라 감김 방향이 그대로다. LDraw 는 −Y 가 위라 화면에서는 뒤집혀 보이지만
    # 돌림이므로 바깥 면은 그대로 바깥이다.
    for a, b, c in mesh.faces:
        out.append('3 16 ' + ' '.join(_f(round(x, 3)) for x in (*v[a], *v[b], *v[c])))
    adj = mesh.face_adjacency
    ang = mesh.face_adjacency_angles
    sharp = mesh.face_adjacency_edges[ang > math.radians(edge_deg)]
    for a, b in sharp:
        if edge is not None and not edge(vm[a], vm[b]):
            continue
        out.append('2 24 ' + ' '.join(_f(round(x, 3)) for x in (*v[a], *v[b])))
    # 짝이 없는 모서리(열린 테두리)
    import trimesh
    open_e = trimesh.grouping.group_rows(mesh.edges_sorted, require_count=1)
    for a, b in mesh.edges_sorted[open_e]:
        out.append('2 24 ' + ' '.join(_f(round(x, 3)) for x in (*v[a], *v[b])))
    for a, b in lines:
        pa, pb = A @ np.asarray(a, float) / LDU, A @ np.asarray(b, float) / LDU
        out.append('2 24 ' + ' '.join(_f(round(x, 3)) for x in (*pa, *pb)))
    del adj
    return '\n'.join(out) + '\n'


def color_lines(codes):
    """MPD 안에 넣을 색 정의(LDConfig.ldr 에서 그대로 베낌) — Studio·LDrawLoader 둘 다 읽는다"""
    want = set(codes)
    got = []
    for ln in (LDRAW / 'LDConfig.ldr').read_text(encoding='utf-8', errors='replace').splitlines():
        t = ln.split()
        if len(t) > 4 and t[1] == '!COLOUR' and 'CODE' in t:
            code = int(t[t.index('CODE') + 1])
            if code in want:
                got.append(ln.strip())
    return got
