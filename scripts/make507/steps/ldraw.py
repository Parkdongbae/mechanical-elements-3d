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

# lego_colors.py 의 키 → Studio 부품 자료의 .dat (docs/make507-lego-parts.md 의 디자인 번호를 LDraw 번호로).
# 2026-12-09 lego_colors.py 의 모든 키를 대조해 채움(.dat 첫 줄 이름으로 확인). 작업자는 이 표를 고치지 않는다 — 없는 키는 MISSING 참고.
# 디자인 번호와 LDraw 번호가 다른 것(같은 모양, 이름 같음):
#   pin 61332→2780, bush 42798→3713, half_bush 42136→32123b, beam2 40147→60483, axle_long 13927→50450(Axle 32),
#   worm_long 14925→57539(Hose Flexible 19L), gear20_bevel 32198→32198a, pin3_bush_red 65304→32054(모양 같음),
#   turntable_small 윗판 39892→99010(Turntable 28 Tooth Top), rack 53504→64781(Gear Rack 1×13), rack_short 65127→87761(Gear Rack 1×7),
#   gray_b19 65489→48989(Cross Block 1×3 with 4 Pins), gray_c18 49130→55615(Pin Connector Perpendicular 3×3 Bent 90 with 4 Pins),
#   ball_pin 66906→6628(Pin Towball with Friction).
# 한 키가 두 부품(윗판+아랫판, 타이어+테)인 것은 튜플 — 같은 원점에 함께 놓는다. 색은 KEY_COLORS.
PART_FILE = {
    # 빔(구멍 축 = 제 Y, 길이 = 제 Z, 원점 = 가운데 구멍)
    'beam2': '60483.dat', 'beam3_yellow': '32523.dat', 'beam3_white': '32523.dat', 'beam5': '32316.dat', 'beam7': '32524.dat',
    'beam9': '64289.dat', 'beam11': '64290.dat', 'beam13': '41239.dat', 'beam15': '64871.dat',
    'tbeam_dark': '60484.dat', 'tbeam_yellow': '60484.dat',
    'lbeam_yellow': '32140.dat', 'lbeam_white': '32526.dat', 'lbeam_azure': '32526.dat',
    'bent_dark': '32348.dat', 'bent_white': '6629.dat', 'bent_yellow': '32271.dat', 'bent_black_big': '32009.dat',
    'beam_tri': '99773.dat', 'link_thin': '32005.dat', 'gray_d17': '14720.dat',
    # 틀·판
    'frame5x7': '64179.dat', 'frame7x11': '39794.dat', 'frame11x15': '39790.dat',   # 64178 은 5×11 틀(상자에 없음)
    'panel11x15': '65817.dat', 'plate_big': '39369.dat', 'plate2x8_holes': '3738.dat',
    # 핀·축 핀(제 X 축 방향)
    'pin': '2780.dat', 'pin_free': '3673.dat', 'pin3': '6558.dat', 'pin3_free': '39888.dat', 'pin_short': '4274.dat',
    'axle_pin_free': '6562.dat', 'axle_pin': '43093.dat', 'axle_pin3': '11214.dat', 'axle_pin_long': '18651.dat',
    'pin3_bush': '32054.dat', 'pin3_bush_red': '32054.dat', 'ball_pin': '6628.dat',
    # 부시·이음
    'bush': '3713.dat', 'half_bush': '32123b.dat', 'tube2': '45590.dat', 'pin_conn_slot': '62462.dat',
    'joint_white76': '59443.dat', 'joint_red84': '59443.dat',
    'joint_gray78': '32013.dat', 'joint_dark79': '32034.dat', 'joint_azure82': '32016.dat', 'joint_white77': '32192.dat',
    'joint_dark81': '32015.dat', 'joint_yellow80': '32014.dat', 'joint_white83': '22961.dat', 'joint_gray85': '6553.dat',
    'perp_dark20': '6536.dat', 'perp_dark21': '32291.dat', 'perp_red22': '42003.dat', 'perp_red23': '69819.dat',
    'perp_white18': '32184.dat',
    'conn_blue30': '49283.dat', 'conn_green31': '49283.dat', 'conn_magenta32': '49283.dat', 'conn_red33': '49283.dat',
    'conn_yellow34': '49283.dat', 'conn_azure35': '49283.dat',
    'gray_a21': '63869.dat', 'gray_b19': '48989.dat', 'gray_c18': '55615.dat',
    'block5_dark': '39793.dat', 'block5_magenta': '39793.dat', 'gear_round4': '98585.dat',
    # 축(제 X 축 방향, 원점 = 가운데)
    'axle2': '32062.dat', 'axle3': '4519.dat', 'axle4': '3705.dat', 'axle5': '32073.dat',
    'axle6': '3706.dat', 'axle7': '44294.dat', 'axle8': '3707.dat', 'axle9': '60485.dat', 'axle11': '23948.dat',
    'axle12': '3708.dat', 'axle_long': '50450.dat',
    'axle4_stop': '87083.dat', 'axle5_stop': '15462.dat', 'axle8_stop': '55013.dat',
    'worm_long': '57539.dat',
    # 기어·바퀴(제 Z 축 방향, 원점 = 가운데) — 회전판은 제 Y 축
    'gear12': '32270.dat', 'gear12_bevel': '6589.dat', 'gear20': '18575.dat', 'gear20_bevel': '32198a.dat',
    'gear20_blue': '35185.dat', 'gear28': '46372.dat', 'gear36': '32498.dat',
    'turntable_big': ('18938.dat', '18939.dat'), 'turntable_small': ('99010.dat', '99009.dat'),
    'rack': '64781.dat', 'rack_short': '87761.dat',
    'disc6': '4185.dat', 'tire_small': ('61254.dat', '56903.dat'), 'wheel_big': '49295.dat',
    'band_yellow': '85546.dat', 'band_white': '85543.dat',
}

# 한 키에 두 부품·두 색인 것: 부품 차례대로 색(LDraw 번호)
KEY_COLORS = {'turntable_big': (0, 71), 'turntable_small': (0, 71), 'tire_small': (0, 15)}

# Studio 부품 자료에 없어 넣지 못한 키(비슷한 것을 억지로 넣지 않음). 이 키를 쓰는 번호는 그림 단계를 만들지 말고 보고.
MISSING = {
    'rack_curved': '디자인 43038(1/4 원 톱니 막대 11×11) — 자료에 없음',
    'joint_gray67': '디자인 44874(Beam 1m w/2 snaps) — 자료에 없음',
    'perp_dark19': '디자인 42135(Catch w/cross hole) — 자료에 없음, 대조표도 확신 「하」',
    'u_link': '디자인 87408 로 보이나 대조표 확신 「하」(확인 못 함) — 넣지 않음',
    'band_red': '디자인 85544 — 자료의 85544 는 「Train Wheel Large Traction Band」(다른 부품), 고무줄 Ø24 없음',
    'wheel_small': '디자인 39367 은 있으나 그 안에서 부르는 기본 도형 48/11-48con28·48/11-48ring20·48/1-4con69 가 Studio 자료에 없어 '
                   '그림 화면(LDrawLoader)이 부품을 통째로 못 읽음',
}

# 제 원점이 부품 가운데가 아닌 것: 「기준점」(LDU, 부품 제 좌표). lego() 의 자리는 이 기준점 자리다.
# 35185(20이 파랑 기어)는 Studio 자료의 원점이 기어 테두리에 있어(제 Y −53.3 ~ 0) 가운데로 옮겨 쓴다.
ORIGIN_FIX = {'gear20_blue': (0.0, -26.667, 0.0)}


def part_files(key):
    """키 → [(dat, LDraw 색)] — 대부분 하나, 회전판·작은 바퀴는 둘"""
    f = PART_FILE.get(key)
    if f is None:
        raise KeyError(f'PART_FILE 에 없는 키: {key}' + (f' ({MISSING[key]})' if key in MISSING else ''))
    fs = (f,) if isinstance(f, str) else tuple(f)
    cs = KEY_COLORS.get(key) or (color_of(key),) * len(fs)
    return list(zip(fs, cs))


def main_file(key):
    """키의 첫 부품 .dat (테두리 상자·구멍을 볼 때)"""
    f = PART_FILE[key]
    return f if isinstance(f, str) else f[0]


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


def origin_ldu(part):
    """부품 줄에 쓸 원점(LDU): 자리(틀 좌표 mm) − 기준점 고침(ORIGIN_FIX)"""
    pos = np.array(to_ldu(part['pos']), float)
    fix = ORIGIN_FIX.get(part.get('key'))
    return pos - part['m'] @ np.array(fix) if fix else pos


def printed(name):
    """출력 부품 하나: mNNN.PRINTS 의 이름. 메시가 이미 틀 좌표 조립 자리에 있으므로 원점·돌림 없음"""
    return dict(kind='print', name=name, pos=(0.0, 0.0, 0.0), m=np.eye(3))


# ── 자리 잡기 도우미(mNNN.py 에서 한 줄로) ──
# 방향은 틀 좌표 글자 '+x' '-x' '+y' '-y' '+z' '-z'(또는 'x' = '+x', 벡터)로 준다. 자리는 모두 틀 좌표 mm.
# 「제 축」= 부품 파일 안의 축(LDraw). 핀·축 = X, 부시·기어·바퀴 = Z, 회전판 = Y. 빔은 구멍 축 Y·길이 Z.
_X_PARTS = ('pin', 'pin_free', 'pin3', 'pin3_free', 'pin_short', 'axle_pin_free', 'axle_pin', 'axle_pin3', 'axle_pin_long',
            'pin3_bush', 'pin3_bush_red', 'ball_pin', 'pin_conn_slot', 'axle_long', 'axle4_stop', 'axle5_stop', 'axle8_stop',
            'worm_long') + tuple(f'axle{n}' for n in (2, 3, 4, 5, 6, 7, 8, 9, 11, 12))
_Z_PARTS = ('bush', 'half_bush', 'gear12', 'gear12_bevel', 'gear20', 'gear20_bevel', 'gear20_blue', 'gear28', 'gear36',
            'gear_round4', 'disc6', 'tire_small', 'wheel_small', 'wheel_big', 'band_yellow', 'band_white', 'joint_white76',
            'joint_red84', 'tube2')
OWN_AXIS = {**{k: 'X' for k in _X_PARTS}, **{k: 'Z' for k in _Z_PARTS}, 'turntable_big': 'Y', 'turntable_small': 'Y'}
_LD = {'X': np.array([1.0, 0, 0]), 'Y': np.array([0, 1.0, 0]), 'Z': np.array([0, 0, 1.0])}


def _own(a):
    s = -1.0 if a.startswith('-') else 1.0
    return s * _LD[a.lstrip('+-').upper()]


def _mm(d):
    import holes as H
    return H.vec(d)


def _clean(M):
    M = np.asarray(M, float)
    R = np.round(M)
    return np.where(np.abs(M - R) < 1e-9, R, M)


def turn(own, to, own2=None, to2=None):
    """부품 제 축 own('X'|'Y'|'Z'|'-X'…)이 틀 좌표 방향 to 를 향하게 하는 LDraw 돌림 행렬.
    own2 → to2 도 주면 둘째 축까지 맞춘다(빔·T 빔·틀처럼 돌림이 하나로 정해져야 하는 것).
    하나만 주면 가장 작게 돌린다(축 둘레 돌림은 신경 쓰지 않는 핀·축·부시·기어용)."""
    u = _own(own)
    v = A @ _mm(to)
    if own2 is not None:
        u2, v2 = _own(own2), A @ _mm(to2)
        if abs(u @ u2) > 1e-9 or abs(v @ v2) > 1e-9:
            raise ValueError('turn: 두 축은 서로 직각이어야 해요')
        P = np.column_stack([u, u2, np.cross(u, u2)])
        Q = np.column_stack([v, v2, np.cross(v, v2)])
        return _clean(Q @ P.T)
    c = float(u @ v)
    if c > 1 - 1e-9:
        return np.eye(3)
    if c < -1 + 1e-9:                      # 정반대: u 에 직각인 제 축 둘레로 180°
        k = next(_LD[a] for a in 'XYZ' if abs(_LD[a] @ u) < 0.5)
        return _clean(2 * np.outer(k, k) - np.eye(3))
    k = np.cross(u, v)
    s = np.linalg.norm(k)
    k = k / s
    K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return _clean(np.eye(3) + s * K + (1 - c) * K @ K)


def length_mm(key):
    """핀·축처럼 제 X 축으로 긴 부품의 길이 mm (테두리 상자)"""
    lo, hi = part_bbox(main_file(key))
    return float(hi[0] - lo[0]) * LDU


def along(key, c, d):
    """축 하나로 정해지는 부품(핀·축·부시·기어·바퀴·회전판)을 가운데 c 에, 제 축이 d 를 향하게.
    예) along('bush', (32, 16, 4), '+z')  — 세운 축에 끼운 부시
        along('axle11', (16, 20, 12), '-y') — y 방향으로 눕힌 11칸 축
    방향의 +/− 는 대칭 부품에서는 모양이 같지만 행렬이 달라진다(멈춤 축·반 핀처럼 한쪽이 다른 부품은 머리 쪽을 잘 보고 고른다)."""
    if key not in OWN_AXIS:
        raise KeyError(f'along: {key} 는 축이 하나로 정해지는 부품이 아니에요 — place() 를 쓰세요')
    return lego(key, c, turn(OWN_AXIS[key], d))


def span(key, a, b, tol=0.6):
    """핀·축을 끝점 a → b 에 맞춰 놓기(부품 제 X 의 작은 끝이 a, 큰 끝이 b). 길이가 부품 길이와 다르면 멈춘다.
    원점이 가운데가 아닌 부품(반 핀·공 달린 핀·휘는 축)도 끝점으로 맞추므로 이것을 쓰면 안전하다.
    예) span('axle5', (32, 16, -12), (32, 16, 28))"""
    if OWN_AXIS.get(key) != 'X':
        raise KeyError(f'span: {key} 는 핀·축이 아니에요')
    a, b = np.asarray(a, float), np.asarray(b, float)
    n = float(np.linalg.norm(b - a))
    want = length_mm(key)
    if abs(n - want) > tol:
        raise ValueError(f'span({key}): 두 끝 사이 {n:.1f} mm ≠ 부품 길이 {want:.1f} mm')
    lo, _ = part_bbox(main_file(key))
    return along(key, a + (b - a) / n * (-lo[0] * LDU), b - a)


def place(key, at, z_to, y_to, x_to=None):
    """돌림이 하나로 정해져야 하는 부품(빔·T 빔·L 빔·꺾인 빔·이음·틀): 부품 원점을 at 에,
    제 Z 축을 z_to, 제 Y 축을 y_to 로. 원점·축은 README 「부품 제 좌표」 표를 본다.
    예) T 빔을 세워 기둥 끝 구멍을 (16, -8, 12) 에, 기둥이 아래로, 구멍이 y 방향:
        place('tbeam_dark', (16, -8, 12), z_to='-z', y_to='-y')"""
    M = turn('Z', z_to, 'Y', y_to)
    if x_to is not None and np.linalg.norm(M @ _LD['X'] - A @ _mm(x_to)) > 1e-6:
        raise ValueError(f'place({key}): x_to 가 z_to·y_to 와 맞지 않아요(오른손 좌표)')
    return lego(key, at, M)


def beam(key, p0, p1, hole='z'):
    """곧은 빔을 끝 구멍 p0·p1 에 맞춰 놓기(구멍 축 = hole). 구멍 사이가 (칸 수 − 1)×8 mm 가 아니면 멈춘다.
    beam2(2칸 빔)는 p0 = 십자 구멍, p1 = 둥근 구멍.
    예) beam('beam5', (0, 0, 12), (32, 0, 12), hole='y')  — 앞을 보고 선 5칸 빔"""
    p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
    n = {'beam2': 2, 'beam3_yellow': 3, 'beam3_white': 3, 'beam5': 5, 'beam7': 7, 'beam9': 9, 'beam11': 11,
         'beam13': 13, 'beam15': 15}.get(key)
    if n is None:
        raise KeyError(f'beam: {key} 는 곧은 빔이 아니에요 — place() 를 쓰세요')
    d = float(np.linalg.norm(p1 - p0))
    if abs(d - (n - 1) * STUD) > 0.05:
        raise ValueError(f'beam({key}): 끝 구멍 사이 {d:.2f} mm ≠ {(n - 1) * STUD:.0f} mm')
    M = turn('Z', p1 - p0, 'Y', hole)
    return lego(key, p0 if key == 'beam2' else (p0 + p1) / 2, M)


def frame(F):
    """holes.Frame 으로 정한 틀을 놓기. 예) F = H.Frame('frame5x7'); add=[L.frame(F)]"""
    return lego(F.key, F.center(), turn('X', F.u, 'Z', F.v))


def pin_at(F, side, n, out, key='pin', depth=None, facing=None):
    """틀 구멍 (side, n) 에 핀(또는 축 핀·3칸 핀)을 꽂되 out 쪽으로 반이 나오게.
    out 은 구멍 축 방향이어야 한다(위아래 구멍에 '-z' = 아래로 나옴, 아랫변 옆 구멍에 '-y' = 앞으로 나옴).
    depth = 핀 가운데가 구멍 가운데에서 out 쪽으로 간 거리 mm(기본: 틀 두께의 반 4 → 2칸 핀의 반이 밖).
    facing = 부품 제 +X 가 향할 쪽(기본 out). 앞뒤가 같은 핀은 −/+ 어느 쪽이든 모양이 같다.
    구멍 방향이 out 과 다르면 멈춘다 — 옆 구멍에 세로로 꽂는 실수를 막는다."""
    import holes as H
    d = F.hole_dir(side, n)
    o = _mm(out)
    if d is None or H.axis_name(o) != d:
        raise ValueError(f'pin_at: {side} {n}번은 {d} 방향 구멍인데 {out} 쪽으로 꽂으려 해요')
    c = F.hole(side, n) + o * (H.THICK / 2 if depth is None else depth)
    return along(key, c, out if facing is None else facing)


def mesh_of(man):
    """manifold3d 입체 → trimesh"""
    import trimesh
    mm = man.to_mesh()
    return trimesh.Trimesh(vertices=np.asarray(mm.vert_properties)[:, :3], faces=np.asarray(mm.tri_verts), process=True)


# ── 부품 자료 읽기(테두리 상자·있는지 확인) ──
SEARCH = ['parts', 'p', 'parts/s', 'p/48', 'UnOfficial/parts', 'UnOfficial/p', 'UnOfficial/parts/s', 'UnOfficial/p/48']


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


# npeghol*(구멍 둘레 면 조각)은 구멍이 아니다 — 틀의 반 칸 자리에 있어 넣으면 없는 구멍이 생긴다
HOLE_PRIMS = ('peghole', 'connhole', 'beamhole', 'axlehol', 'axleho')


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
