# 176 기관 분리 장치(맞물림) — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m176.ts, 키트 src/mm507/kit/k176.ts(K176·pose176), 설계표 docs/mm507-sheets/176.md.
# 원문: 크랭크 팔 끝 고리의 홈이 176 자리(막힘)면 다른 크랭크의 손목(핀)이 팔을 함께 돌리고, 177 자리(열림)로 돌리면 핀이 홈을 그냥 지나가요.
#
# 원본 값(모델 1 단위 = 50 mm 자리)에 같은 배율 SC 를 곱해 씀: 팔 길이 1.24 가 56 mm(고리가 뒤판 안에 있고 바닥판과 사이에 손가락이 안 끼는 가장 큰 크기).
# 원본과 다르게 한 것: 핀이 굵음(속에 손잡이 꼬치), 고리 홈은 핀이 지나는 길을 따라 굽음, 핀을 홈 안에 둔 채 고리를 돌려 이음(팔이 무게로 앞서 떨어지지 않게), 고리는 꼬치로 잠금.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0).
# 앞뒤(z) 쌓기: 받침판 0~4.2 · 팔 4.6~9.2(가운데 통 ~22.5) · 고리 9.4~20.7(홈 바닥 13.4) · 핀 16.4~ · 구동 막대 22.9~28.5(통은 뒤로 4.4 까지) · 굴대 빗장 28.7~31.7 · 굴대 끝 33.5 · 손잡이 끝 58.4(놀음·기울기까지 60 안).
# 구동 크랭크의 긴 통이 굴대 위를 돌고, 팔은 그 통 위를 돎(받침 길이가 길어 덜 기울고, 핀과 고리의 앞뒤 어긋남이 마디 하나로 줄어듦).
import io
import itertools
import math
import re
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 176
NAME = "기관 분리 장치(맞물림)"
MODEL = "m176"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k176.ts K176) ═════════════════
M_L, M_RING, M_PIN, M_HUB = 1.24, 0.36, 0.03, 0.30
L = 56.0                                          # 축 ~ 고리 가운데 = 축 ~ 핀
SC = L / M_L                                      # 45.2 mm / 단위 (50 의 0.903배)
R = M_RING * SC                                   # 고리 바깥 반지름 16.26
H_O = "K9"
O = K.hole(H_O)
H_ANCH = ("G7", "O7", "K13")                      # 받침판 꼬치

# ═════════════════ 앞뒤(z) ═════════════════
Z_BASE = 4.2
D0 = 4.4                                          # 구동 크랭크 통 뒤끝
A0, A1 = 4.6, 9.2                                 # 팔 판
AH = 22.5                                         # 팔 가운데 통 앞끝
G0, GB = 9.4, 11.5                               # 고리 뒷면, 귀가 덮는 바닥(자리 파기 바닥)
FL = 13.4                                         # 홈 바닥
G1 = 20.7                                         # 고리 두 호의 앞면
P0 = 16.4                                         # 핀 뒤끝
B0, B1 = 22.9, 28.5                               # 구동 막대
SLOT0, SLOT1 = 28.6, 31.6                         # 굴대 통 빗장 홈
CAP0, CAP_T = 28.7, 3.0                           # 굴대 빗장
HEAD_TOP = 33.5                                   # 굴대 통 끝
HB0 = 18.4                                        # 손잡이 꼬치 구멍 바닥
LB0 = 6.6                                         # 잠금 꼬치 구멍 바닥(팔)
SK_HAN, SK_O, SK_LOCK, SK_AN = 40, 45, 20, 15
SK_BACK = -8.0
AN_BACK = 4.0 - SK_AN                             # 받침판 꼬치는 앞끝이 받침판 속에서 끝남(팔이 바로 앞을 지나감)
TIP = 60.0

# ═════════════════ 치수 ═════════════════
CLR = 0.2
TUBE_R = 8.4                                      # 굴대 통
DT = 11.0                                         # 구동 크랭크 통 바깥
HUB_A, HUB_F = 20.0, 15.0                         # 팔 가운데 판, 그 앞의 통 바깥
HUB_D = 18.0                                      # 구동 막대 가운데 원(손가락이 축 가까이 끼지 않게 큼)
PIN_R = 5.0
BAR_W = 12.0
H_CH = PIN_R + 1.4                                # 홈 반폭
BOSS = 5.0                                        # 고리가 도는 팔 끝 돌기
RIM = 0.8                                         # 고리 앞 모서리(홈 어귀 쪽)를 45도로 깎은 양. 틈이 모두 몰려 기울 때 막대를 안 스침
LK = 11.4                                        # 고리 가운데 ~ 잠금 구멍
CAP_R = 10.2
CAP_HW = K.FIT_D / 2 + 2.15
SLOT_HW = CAP_HW + 0.25
CONE = 50.0
TC = math.tan(CONE * DEG)
EAR_OUT, EAR_W, KEY_ALLOW = 1.4, (5.4, 4.2), 0.35    # 귀 둘(마주 봄). 폭이 달라 고리가 거꾸로는 안 끼워짐
EAR_Z = GB + 0.1
EAR_TOP = EAR_Z + EAR_OUT * TC + 0.65
CB_R = BOSS + EAR_OUT + 0.14                       # 귀 자리
CLOSED, OPEN, KEY = 0.0, -90.0, 45.0              # 고리를 돌린 각(팔에서): 막힘, 열림, 고리를 끼우는 각
EAR_A = (90.0, 270.0)                             # 돌기의 두 귀 방향(팔에서)
NOTCH = tuple(a - KEY for a in EAR_A)             # 고리 구멍의 열쇠 홈 방향(고리에서)

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
LOCK_NEED = 0.5 * 1.4 * 1.1 * 1.1
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0 * 1.1
CLOSE_NEED = FING_D * 1.1
TOL_V = 0.01
RHO = 1.24e-3                                     # 꽉 찬 PLA 그램 / 세제곱 mm


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _place(m, deg, x=0.0, y=0.0):
    return m.rotate((0.0, 0.0, deg)).translate((x, y, 0.0))


def _bb_hit(a, b, gap=0.0):
    A, B = a.bounding_box(), b.bounding_box()
    return all(A[i] - gap <= B[i + 3] and B[i] - gap <= A[i + 3] for i in range(3))


def hit(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def rot(g, deg, c=(0.0, 0.0)):
    return affinity.rotate(g, deg, origin=c)


def pol(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(deg * DEG), c[1] + r * math.sin(deg * DEG))


# ═════════════════ 입체(부품마다 자기 원점 = 축, 팔·막대는 +x) ═════════════════
@lru_cache(None)
def arm_plan():
    """팔: 가운데 통에서 끝 원판까지 좁아지는 판(원본의 사다리꼴 팔)"""
    g = unary_union([circ(HUB_A), Polygon([(0, -12.0), (L, -8.0), (L, 8.0), (0, 12.0)]), circ(R, (L, 0.0))])
    return g.buffer(3.0).buffer(-3.0).simplify(0.002)


@lru_cache(None)
def arm_local():
    """크랭크 팔(받는 쪽): 가운데 통, 끝에 고리가 도는 돌기와 귀, 잠금 꼬치가 들어가는 막힌 구멍"""
    m = K.prism(arm_plan(), A0, A1) + _cyl(HUB_F, A1 - 0.01, AH, n=96)
    m = m - _cyl(DT + CLR, A0 - 1, AH + 1, n=96)
    zb = EAR_Z - 0.5 * TC
    cone = mf.Manifold.cylinder(EAR_TOP - zb, BOSS - 0.5, BOSS - 0.5 + (EAR_TOP - zb) / TC, 96).translate((0, 0, zb))
    m = m + _cyl(BOSS, A1 - 0.01, EAR_TOP, L, 0.0)
    for w, a in zip(EAR_W, EAR_A):
        tab = mf.Manifold.cube((BOSS + EAR_OUT, w, EAR_TOP - EAR_Z + 2.0)).translate((0.0, -w / 2, EAR_Z - 1.0))
        m = m + _place(tab ^ cone ^ _cyl(BOSS + EAR_OUT, 0, 40, n=96), a, L, 0.0)
    return m - _cyl(K.TURN_D / 2, LB0, A1 + 1, L + LK, 0.0, 48)


def ear_plan():
    return unary_union([rot(box(0.0, -w / 2, BOSS + EAR_OUT, w / 2).intersection(circ(BOSS + EAR_OUT)).difference(circ(BOSS)), a) for w, a in zip(EAR_W, EAR_A)])


def key_hole():
    """고리 바닥 구멍: 돌기가 도는 구멍 + 두 귀가 지나는 열쇠 홈 둘"""
    r = BOSS + EAR_OUT + KEY_ALLOW
    g = [rot(box(0.0, -(w / 2 + KEY_ALLOW), r, w / 2 + KEY_ALLOW).intersection(circ(r)), a) for w, a in zip(EAR_W, NOTCH)]
    return unary_union([circ(BOSS + CLR)] + g)


@lru_cache(None)
def channel():
    """홈: 열린 자세에서 축을 가운데로 한 둥근 띠(핀이 지나는 길)"""
    return circ(L + H_CH, (0.0, -L), 360).difference(circ(L - H_CH, (0.0, -L), 360))


@lru_cache(None)
def ring_local():
    """홈 있는 고리(원점 = 고리 가운데, 막힌 자세): 바닥 원판 + 호 둘. 잠금 구멍 둘(막힘 = +x 홈 어귀, 열림 = +y 호 속)"""
    fine = lambda g: g.buffer(-0.02).buffer(0.02).simplify(0.002)   # noqa: E731  # 아주 얇은 조각 없애기(STL 이 새지 않게)
    disc, key = circ(R, n=128), key_hole()
    fits = unary_union([circ(K.FIT_D / 2, c) for c in ((LK, 0.0), (0.0, LK))])
    well = unary_union([circ(CB_R), key])
    m = K.prism(fine(disc.difference(unary_union([key, fits]))), G0, GB)
    m = m + K.prism(fine(disc.difference(unary_union([well, fits]))), GB - 0.01, FL)
    m = m + K.prism(fine(disc.difference(unary_union([channel(), well, circ(K.TURN_D / 2, (0.0, LK))]))), FL - 0.01, G1)
    e = 0.3
    rim = _cyl(R + 2, G1 - RIM - e, G1 + 1) - mf.Manifold.cylinder(RIM + e + 1.1, R + e, R - RIM - 1.1, 128).translate((0, 0, G1 - RIM - e))
    return m - (rim - mf.Manifold.cube((14.0, 2 * R + 9, 40.0)).translate((-7.0, -R - 4, 0.0)))      # 두 호의 끝 쪽만(잠금 구멍 옆은 살이 얇아져서 그대로 둠)


@lru_cache(None)
def drv_plan():
    return unary_union([circ(HUB_D), K.stadium((0, 0), (L, 0), BAR_W)]).buffer(4.0).buffer(-4.0).simplify(0.002)


def _seat():
    """손잡이 꼬치 구멍의 끝: 꼬치가 걸려 멈추는 50도 비탈(뒤집어 뽑을 때 천장이 뜨지 않게). 핀 끝으로 작은 숨구멍이 됨"""
    r = K.FIT_D / 2
    z1 = P0 - 0.5
    return mf.Manifold.cylinder(HB0 - z1, r - (HB0 - z1) / TC, r, 48).translate((L, 0.0, z1))


@lru_cache(None)
def drv_local():
    """구동 크랭크: 막대 + 뒤로 뻗은 긴 통 + 뒤로 뻗은 핀(속에 앞에서 꽂는 손잡이 꼬치 구멍)"""
    m = K.prism(drv_plan(), B0, B1) + _cyl(DT, D0, B0 + 0.01, n=96) + _cyl(PIN_R, P0, B0 + 0.01, L, 0.0)
    return m - _cyl(TUBE_R + CLR, D0 - 1, B1 + 1, n=96) - _cyl(K.FIT_D / 2, HB0, B1 + 1, L, 0.0, 48) - _seat()


@lru_cache(None)
def cap_local():
    g = circ(CAP_R).intersection(box(-CAP_R, -CAP_HW, CAP_R, CAP_HW))
    return K.prism(g, CAP0, CAP0 + CAP_T) - _cyl(K.FIT_D / 2, CAP0 - 1, CAP0 + CAP_T + 1, 0, 0, 48)


@lru_cache(None)
def base_plan():
    pegs = [K.hole(h) for h in H_ANCH]
    return unary_union([circ(26.0, O)] + [K.stadium(O, p, 30.0) for p in pegs]).buffer(6.0).buffer(-6.0).simplify(0.002)


def slot_plan():
    """굴대 통 빗장 홈의 단면(위아래, 앞뒤): 곧게 올라오다 50도 비탈로 좁아져 빗장이 앞으로 못 나옴(n157 과 같은 모양)"""
    dy = (HEAD_TOP + 1.0 - SLOT1) / TC
    return Polygon([(-SLOT_HW, SLOT0), (SLOT_HW, SLOT0), (SLOT_HW, SLOT1), (SLOT_HW - dy, HEAD_TOP + 1.0), (-SLOT_HW + dy, HEAD_TOP + 1.0), (-SLOT_HW, SLOT1)])


BAR_UP = SLOT1 + (SLOT_HW - CAP_HW) * TC - (CAP0 + CAP_T)      # 빗장이 앞으로 노는 양
DRV_FWD = CAP0 + BAR_UP - B1                                   # 구동 크랭크가 앞으로 노는 양


@lru_cache(None)
def base_asm():
    slot = K.prism(slot_plan(), -15.0, 15.0).rotate((90.0, 0.0, 90.0))
    m = K.prism(base_plan(), 0.0, Z_BASE) + (_cyl(TUBE_R, Z_BASE - 0.01, HEAD_TOP, n=96) - slot).translate((*O, 0.0))
    for h in (H_O,) + H_ANCH:
        m = m - _cyl(K.FIT_D / 2, -1.0, HEAD_TOP + 1, *K.hole(h), 32)
    return m


@lru_cache(None)
def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in (H_O,) + H_ANCH:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def base_floor():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 80.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


# ═════════════════ 조립 ═════════════════
PEG_NAMES = {h: f"받침 꼬치 {i + 1}" for i, h in enumerate(H_ANCH)}
STATIC = ("받침판", "굴대 꼬치", "굴대 빗장", "뒤판", "바닥판") + tuple(PEG_NAMES.values())


@lru_cache(None)
def statics():
    d = {"받침판": base_asm(), "굴대 꼬치": _sk(*O, SK_BACK, SK_BACK + SK_O)}
    for h, n in PEG_NAMES.items():
        d[n] = _sk(*K.hole(h), AN_BACK, AN_BACK + SK_AN)
    d["굴대 빗장"] = cap_local().translate((*O, 0.0))
    d["뒤판"] = board_solid()
    d["바닥판"] = base_floor()
    return d


def arm_unit(rr):
    """팔 + 고리(팔에서 rr 도 돌림) + 잠금 꼬치. 원점 = 축, 팔이 +x"""
    return {"팔": arm_local(), "고리": _place(ring_local(), rr, L, 0.0), "잠금 꼬치": _sk(L + LK, 0.0, LB0, LB0 + SK_LOCK)}


def drv_unit():
    return {"구동 크랭크": drv_local(), "손잡이 꼬치": _sk(L, 0.0, HB0, HB0 + SK_HAN)}


def movers(arm, drv, rr):
    d = {k: _place(m, arm, *O) for k, m in arm_unit(rr).items()}
    d.update({k: _place(m, drv, *O) for k, m in drv_unit().items()})
    return d


def all_solids(arm, drv, rr):
    return {**movers(arm, drv, rr), **statics()}


def overlaps(d):
    worst, who = 0.0, ""
    for a, b in itertools.combinations(d, 2):
        if {a, b} == {"뒤판", "바닥판"}:          # 무대끼리(뒤판이 바닥판 홈에 꽂힘)
            continue
        v = hit(d[a], d[b])
        if v > worst:
            worst, who = v, f"{a}~{b}"
    return worst, who


# ═════════════════ 움직임: 실제 입체의 단면을 굴려 봄 ═════════════════
Z_CUT = (P0 + G1) / 2                             # 핀과 고리 호가 만나는 높이


@lru_cache(None)
def cut_plans():
    """핀 단면(구동 크랭크에서)과 고리 단면(팔에서, 막힘·열림)을 입체에서 잘라 냄"""
    pin = K.D.man_slice(drv_local(), Z_CUT).intersection(circ(PIN_R + 2.0, (L, 0.0)))
    return pin, {rr: K.D.man_slice(_place(ring_local(), rr, L, 0.0), Z_CUT) for rr in (CLOSED, OPEN)}


def drive(rr, arm0, drv0, turns, sgn=1, step=1.0):
    """구동 크랭크를 sgn 쪽으로 turns 바퀴 돌림. 핀이 고리에 파고들면 안 파고들 때까지만 팔을 같은 쪽으로 밂(팔은 스스로 움직이지 않음).
    돌려줌: [(구동 각, 팔 각)]"""
    pin, rings = cut_plans()
    ring = rings[rr]
    bad = lambda a, d: rot(pin, d - a).intersection(ring).area > 1e-4   # noqa: E731
    out, a, d = [(drv0, arm0)], arm0, drv0
    for _ in range(int(round(turns * 360 / step))):
        d += sgn * step
        if bad(a, d):
            lo, hi = 0.0, step * 1.5
            if bad(a + sgn * hi, d):
                return out + [(d, float("nan"))]
            while hi - lo > 1e-4:
                m = (lo + hi) / 2
                lo, hi = (m, hi) if bad(a + sgn * m, d) else (lo, m)
            a += sgn * hi
        out.append((d, a))
    return out


@lru_cache(None)
def motion():
    """막힘(핀이 홈 안) 두 방향 2바퀴씩, 열림 두 방향 2바퀴씩, 막힘(핀이 고리 밖, 팔 반대쪽에서 출발) 1바퀴"""
    out = {}
    for nm, rr, d0, tn in (("안", CLOSED, 0.0, 2), ("열림", OPEN, 0.0, 2), ("밖", CLOSED, 180.0, 1)):
        for sg in (1, -1):
            s = drive(rr, 0.0, d0, tn, sg)
            out[nm, sg] = (sg * (s[-1][0] - s[0][0]), sg * (s[-1][1] - s[0][1]), sg * (s[-1][1] - s[-1][0]))
    return out


LAG = {k: abs((v[2] + 180) % 360 - 180) for k, v in motion().items() if k[0] != "열림"}
LASH = LAG["안", 1] + LAG["안", -1]                # 막힘에서 손잡이가 헛도는 각(두 쪽 합)
DELTA = LAG["밖", 1]                              # 핀이 고리 바깥을 밀 때 핀과 팔의 각 차
M_DELTA = 2 * math.asin((M_RING + M_PIN + 0.003) / (2 * M_L)) / DEG


# ═════════════════ 놀음·기울기 ═════════════════
TILT_A = 2 * CLR / (AH - A0)                      # 팔이 구동 크랭크 통 위에서 기우는 각
TILT_D = 2 * CLR / (B1 - D0)                      # 구동 크랭크가 굴대 위에서 기우는 각
FLOAT_A = B0 - AH                                 # 팔이 구동 막대 쪽으로 다가가는 양
RING_TURN = ((K.TURN_D - K.SKEWER_D) / 2 + (K.FIT_D - K.SKEWER_D) / 2) / LK / DEG   # 잠금 꼬치 틈만큼 고리가 도는 각


def tilt_solid(m, th, az, c):
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th / DEG, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


@lru_cache(None)
def ring_play():
    """고리가 돌기 위에서 노는 양을 실제 입체로 잼(잠금 꼬치는 없는 셈): (팔 방향 안팎으로 밀리는 양, 팔 판과 귀 사이에서 기우는 각)"""
    arm, ring = arm_local(), _place(ring_local(), OPEN, L, 0.0)

    def most(f, hi):
        lo = 0.0
        for _ in range(10):
            m = (lo + hi) / 2
            lo, hi = (m, hi) if f(m) <= TOL_V else (lo, m)
        return lo
    lift = EAR_Z - GB
    mv = max(most(lambda x, u=u: hit(ring.translate((u * x, 0.0, 0.0)), arm), 2.0) for u in (1, -1))
    tl = max(most(lambda t, az=az: min(hit(tilt_solid(ring, t * DEG, az, (L, 0.0, G0)).translate((0.0, 0.0, z)), arm) for z in np.linspace(-0.25, lift + 1.0, 9)), 8.0) for az in range(0, 360, 45))
    return mv, tl


@lru_cache(None)
def pass_play():
    """열린 홈을 핀이 지나는 동안(팔과 구동 크랭크의 각 차 -32~32도, 4도마다) 틈을 모두 나쁜 쪽으로 쓴 실제 입체의 겹침 최댓값과, 틈을 1.8배 썼을 때의 겹침(검사가 살아 있는지).
    팔에서 볼 때 구동 크랭크는 옆으로 CLR, 네 방향으로 TILT_A 기울고, 앞뒤로는 뒤로 FLOAT_A 만큼 다가온 때와 제자리. 고리는 돌기 위에서 안팎으로 밀리고 기울고(ring_play), 잠금 꼬치 틈만큼 돌아감"""
    dv = drv_local()
    zc = (A0 + AH) / 2
    mv, tl = ring_play()

    def worst(k, angs):
        w, at = 0.0, None
        rings = []
        for s, u, az in itertools.product((1, -1), (1, -1), (0, 90, 180, 270)):
            q = _place(ring_local(), OPEN + s * k * RING_TURN, L + u * k * mv, 0.0)
            q = tilt_solid(q, k * tl * DEG, az, (L, 0.0, (G0 + GB) / 2))
            rings.append(q)
        for az, u, dz in itertools.product((0, 90, 180, 270), (1, -1), (0.0, -k * FLOAT_A)):
            q = tilt_solid(dv, k * TILT_A, az, (0.0, 0.0, zc)).translate((*[u * k * CLR * v for v in pol(1.0, az + 90)], dz))
            for a in angs:
                p = _place(q, a)
                for r in rings:
                    v = hit(p, r)
                    if v > w:
                        w, at = v, (a, az, u)
        return w, at
    return worst(1.0, range(-32, 33, 4)), worst(1.8, range(-24, 25, 12))


@lru_cache(None)
def engage_play():
    """핀과 고리 호가 앞뒤로 물리는 깊이: (제자리, 팔과 구동 크랭크가 가장 벌어질 때). 핀 끝을 실제로 기울여 잼. 벌어짐은 팔이 받침판에, 구동 크랭크가 빗장에 닿을 때까지"""
    pin = min(tilt_solid(_cyl(PIN_R, P0, G1 + 5, L, 0.0), s * TILT_A, 90.0, (0.0, 0.0, (A0 + AH) / 2)).bounding_box()[2] for s in (1, -1))
    up = P0 + (P0 - pin) + (A0 - Z_BASE) + DRV_FWD
    return G1 - P0, G1 - up


@lru_cache(None)
def tip_worst():
    """구동 크랭크를 앞으로 끝까지 당기고 굴대 틈만큼 기울였을 때 손잡이 꼬치 끝의 가장 앞(입체)"""
    h = _sk(L, 0.0, HB0, HB0 + SK_HAN)
    return DRV_FWD + max(tilt_solid(h, TILT_D, az, (0.0, 0.0, (D0 + B1) / 2)).bounding_box()[5] for az in range(0, 360, 45))


@lru_cache(None)
def half_ring():
    """고리를 어중간한 각에 두고(잠금 꼬치 없이) 손잡이를 돌릴 때: 핀이 고리에 닿는 자리와 방향을 단면으로 찾아 힘을 풂.
    닿는 힘이 고리 가운데에서 비켜난 거리가 마찰(핀과 벽, 고리 구멍과 돌기)이 버티는 거리보다 크면 고리가 스스로 돌아 비킴. 아니면 팔을 밂 — 팔을 꼼짝 않게 붙잡으면 핀에 가장 큰 힘이 걸림.
    돌려줌: {마찰: (가장 큰 핀 힘, 그때 고리 각, 고리가 비키는 경우 수, 모든 경우 수)}"""
    pin, _ = cut_plans()
    ring0 = K.D.man_slice(ring_local(), Z_CUT)
    con = []
    for g in range(0, 91, 3):
        ring = affinity.translate(rot(ring0, -float(g)), L, 0.0)
        for sg, starts in ((1, (0.0, 180.0, -10.0, -14.0)), (-1, (0.0, 180.0, 10.0, 14.0))):
            for d0 in starts:
                if rot(pin, d0).intersects(ring):
                    continue
                for k in range(1, 721):
                    d = d0 + sg * 0.25 * k
                    if rot(pin, d).intersects(ring):
                        c = np.array(pol(L, d))
                        q = np.array(ring.exterior.interpolate(ring.exterior.project(Point(*c))).coords[0]) if ring.geom_type == "Polygon" else np.array(min((h.exterior.interpolate(h.exterior.project(Point(*c))).coords[0] for h in ring.geoms), key=lambda t: math.dist(t, c)))
                        n = (q - c) / np.linalg.norm(q - c)                         # 핀이 고리를 미는 방향
                        t = sg * np.array([-c[1], c[0]]) / L
                        con.append((g, n, t, q - np.array([L, 0.0])))
                        break
    out = {}
    for mu in (0.2, 0.3, 0.5):
        best, at, free = 0.0, 0, 0
        for g, n, t, q in con:
            cs, tn = float(n @ t), np.array([-n[1], n[0]])
            sn = float(tn @ t)
            f = n + mu * math.copysign(1.0, sn) * tn                               # 핀이 미끄러지며 고리에 주는 힘(누르는 힘 1)
            arms = [abs(q[0] * v[1] - q[1] * v[0]) for v in (n, f)]
            if min(arms) > mu * (BOSS + CLR) * math.hypot(1.0, mu):
                free += 1
                continue
            nf = HAND / max(cs + mu * abs(sn), 1e-6) * math.hypot(1.0, mu)
            if nf > best:
                best, at = nf, g
        out[mu] = (best, at, free, len(con))
    return out


@lru_cache(None)
def tilt_gaps():
    """구동 크랭크(손잡이와 함께)를 굴대 틈만큼, 팔(고리·잠금 꼬치와 함께)을 두 틈을 더한 만큼 여덟 방향으로 기울일 때 맞닿는 짝이 아닌 부품까지 거리(3 넘으면 3). 막힘·열림 자세, 구동 각 15도마다"""
    st = statics()
    out = []
    for names, th, skip in ((("구동 크랭크", "손잡이 꼬치"), TILT_D, ("받침판", "굴대 빗장", "굴대 꼬치", "팔", "고리")), (("팔", "고리", "잠금 꼬치"), TILT_A + TILT_D, ("받침판", "구동 크랭크"))):
        best = (3.0, "", 0)
        for rr, a in [(CLOSED, 0)] + [(OPEN, a) for a in range(0, 360, 15)]:
            d = movers(-90.0, -90.0 + a, rr)
            oth = {k: m for k, m in {**d, **st}.items() if k not in names and k not in skip}
            for az in range(0, 360, 45):
                for n in names:
                    m = tilt_solid(d[n], th, az, (*O, 15.0))
                    for k, q in oth.items():
                        if _bb_hit(m, q, 3.0):
                            g = float(m.min_gap(q, 3.0))
                            if g < best[0]:
                                best = (g, f"{n}~{k}", a)
        out.append((*best, th / DEG))
    return out


@lru_cache(None)
def pry_free():
    """앞으로 당겨 빗장까지 나온 채 틈만큼 다 기울어도 뒤쪽 가장자리가 받침판에 안 닿음(닿으면 지렛대가 되어 빗장 힘이 몇 배로 커짐). (구동 크랭크 뒤끝, 팔 뒷면이 받침판 앞에서 남는 거리)"""
    base, out = base_asm(), []
    for m, th, z in ((_place(drv_local(), 0.0, *O), TILT_D, DRV_FWD), (_place(arm_local(), 0.0, *O), TILT_A + TILT_D, DRV_FWD + FLOAT_A)):
        q = tilt_solid(m, th, -90.0, (*O, 15.0)), tilt_solid(m, th, 90.0, (*O, 15.0))
        q = max(q, key=lambda s: s.bounding_box()[5])              # 끝이 앞으로 들린 쪽
        q = q.translate((0.0, 0.0, z)) ^ mf.Manifold.cube((200, 200, 60)).translate((O[0] - 200, O[1] - 100, -20))
        out.append(q.bounding_box()[2] - Z_BASE)
    return out


# ═════════════════ 안 빠짐(입체를 조금씩 옮겨 봄) ═════════════════
@lru_cache(None)
def holds():
    """{이름: (처음 닿을 때까지 간 거리, 거기서 0.3 더 간 뒤 3 mm 까지 걸리는 부피의 최솟값)}"""
    st = statics()
    up = lambda m, z: m.translate((0.0, 0.0, float(z)))   # noqa: E731

    def slide(m, blk, mv):
        x = 0.0
        while hit(mv(m, x), blk) <= TOL_V and x < 8.0:
            x += 0.05
        return x, min(hit(mv(m, x + e), blk) for e in np.arange(0.3, 3.01, 0.3))
    out = {}
    bar, base, sk = st["굴대 빗장"], st["받침판"], st["굴대 꼬치"]
    out["구동 크랭크를 앞으로(빗장이 막음)"] = min((slide(_place(drv_local(), a, *O), bar, up) for a in range(0, 360, 30)), key=lambda t: t[1])
    out["빗장을 앞으로(굴대 통의 비탈 홈이 막음)"] = slide(bar, base, up)
    out["빗장을 오른쪽으로(굴대 꼬치가 막음)"] = slide(bar, sk, lambda m, x: m.translate((x, 0.0, 0.0)))
    out["빗장을 왼쪽으로(굴대 꼬치가 막음)"] = slide(bar, sk, lambda m, x: m.translate((-x, 0.0, 0.0)))
    out["팔을 앞으로(구동 크랭크가 막음)"] = min((slide(arm_local(), _place(drv_local(), a), up) for a in range(0, 360, 30)), key=lambda t: t[1])
    for rr, nm in ((CLOSED, "막힘"), (OPEN, "열림"), (-45.0, "돌리는 가운데")):
        out[f"고리를 앞으로({nm}, 돌기의 귀가 막음)"] = slide(_place(ring_local(), rr, L, 0.0), arm_local(), up)
        if rr != -45.0:
            lk = arm_unit(rr)["잠금 꼬치"]
            for s, w in ((1, "반시계"), (-1, "시계")):
                out[f"고리를 {w} 쪽으로 돌림({nm}, 잠금 꼬치가 막음)"] = slide(_place(ring_local(), rr, L, 0.0), lk, lambda m, x, s=s: _place(m.translate((-L, 0.0, 0.0)), s * x * 5.0, L, 0.0))
    return out


@lru_cache(None)
def ear_cover():
    """귀가 고리 바닥을 덮는 넓이: 끼우는 각, 막힘에서 열림까지 돌리는 동안의 최솟값"""
    floor = circ(R).difference(key_hole())
    f = lambda rr: ear_plan().intersection(rot(floor, rr)).area   # noqa: E731
    return f(KEY), min(f(-a) for a in range(0, 91, 3)), f(KEY - 180.0)


@lru_cache(None)
def ring_turn():
    """핀을 홈 안에 둔 채 고리를 막힘과 열림 사이로 돌릴 때(3도마다) 겹침 최댓값: 핀이 홈 가운데에서 비켜난 네 자리 포함. 잠금 구멍이 돌린 뒤 팔의 구멍과 어긋나는 거리도"""
    w = 0.0
    d = drv_local()
    for off in (0.0, 0.7, -0.7):
        for a in range(0, 91, 3):
            r = _place(ring_local(), -float(a), L, 0.0)
            w = max(w, hit(r, _place(d, off / L / DEG)), hit(r, arm_local()))
    h = Point(*rot(Point(0.0, LK), OPEN).coords[0]).distance(Point(LK, 0.0))
    return w, h


# ═════════════════ 힘 ═════════════════
Z_HAND = HB0 + SK_HAN - FING_L / 2                 # 손가락 끝 15 mm 의 가운데
Z_NEAR = B1 + FING_L / 2                           # 막대 가까이 쥘 때


def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


@lru_cache(None)
def masses():
    """꽉 찬 무게로: (팔·고리·잠금 꼬치 무게 뉴턴, 축에서 무게중심까지 돌림힘 뉴턴밀리미터(막힘·열림 중 작은 쪽, 큰 쪽))"""
    tq, w = [], 0.0
    for rr in (CLOSED, OPEN):
        ms = [m for m in arm_unit(rr).values()]
        x = [np.asarray(K.to_mesh(m).center_mass)[0] for m in ms]
        v = [float(m.volume()) * RHO * 9.81e-3 for m in ms]
        w = sum(v)
        tq.append(sum(a * b for a, b in zip(x, v)))
    return w, min(tq), max(tq)


def hand_lock(z, off=15.0):
    """손가락이 높이 z 에서 핀 꼬치를 옆으로 밀 때(접선에서 off 도, 앞뒤로 off 도 비스듬히) 구동 크랭크가 굴대에 끼어 잠기기 시작하는 마찰 계수.
    구멍 앞뒤 끝에만 닿는다고 보고(가장 나쁨) 두 끝 힘과 앞뒤 힘의 마찰을 모두 더함. 팔을 미는 몫은 핀과 같은 반지름이라 도로 빠짐"""
    c, s = math.cos(off * DEG), math.sin(off * DEG)
    h, zm = B1 - D0, (B1 + D0) / 2
    m = math.hypot(c * (z - zm), s * L)
    f = c
    a, b = f / 2 + m / h, abs(m / h - f / 2)
    return c * c * L / ((a + b) * (TUBE_R + CLR) + s * DT)


@lru_cache(None)
def drive_force(mu):
    """천천히 돌릴 때 손 힘(뉴턴): 팔 무게를 들어 올리는 몫 + 굴대 마찰(손 힘이 만드는 두 끝 힘까지) — 손 힘에 대해 풀음"""
    w, _, t = masses()
    wd = sum(float(m.volume()) for m in drv_unit().values()) * RHO * 9.81e-3
    load = t + wd * L + mu * (w + wd) * (TUBE_R + CLR)
    return load / (L * (1 - mu / hand_lock(Z_HAND)))


def section_width(plan, x):
    cut = LineString([(x, -60), (x, 60)]).intersection(plan)
    return cut.length


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계). 손 10 N 은 옆·앞 가운데 가장 나쁜 쪽(두 몫을 직각으로 더함). 핀과 고리 사이 힘 = 팔 끝을 손으로 붙잡거나 밀 때의 가장 큰 값(어느 쪽이든 다른 쪽은 HOLD 까지 버팀)"""
    fit = K.FIT_D
    p = HAND * (L + R) / L                          # 팔 맨 끝을 10 N 으로 밀 때 핀이 받는 힘
    tw = HAND * R / LK                              # 고리 테를 손으로 비틀 때 잠금 꼬치가 받는 힘
    fr = p * (0.5 * H_CH + (H_CH - PIN_R)) / LK      # 핀이 홈 벽을 비비며 고리를 돌리려는 몫
    m_o = math.hypot(HAND * Z_HAND, HAND * (L + R)) + p * Z_CUT
    wb = [(section_width(drv_plan(), x) if x < L - PIN_R else BAR_W - fit, x) for x in np.arange(HUB_D, L + 0.1, 2.0)]
    bar = max((HAND * max(L - x, 0) + HAND * (Z_HAND - B1)) / (b * (B1 - B0) ** 2 / 6) for b, x in wb)
    armb = max((HAND * (L + R - x) + p * (Z_CUT - A0)) / (section_width(arm_plan(), x) * (A1 - A0) ** 2 / 6) for x in np.arange(HUB_A, L - R + 1, 2.0))
    hr = max(v[0] for v in half_ring().values())     # 고리를 어중간하게 두고 억지로 돌릴 때 핀이 고리를 미는 힘
    pull = HAND * 2 * R / (R + BOSS)                 # 고리 테를 앞으로 당길 때 당긴 쪽 귀 하나가 받는 힘(반대쪽 테가 팔을 짚는 지렛대)
    ovr = p * (Z_CUT - G0) / (R + BOSS)                 # 핀이 고리를 넘어뜨리려 할 때 귀가 받는 힘
    ear = max(pull, ovr)
    seg = circ(TUBE_R).intersection(box(-20.0, SLOT_HW, 20.0, 20.0))
    y0, y1 = SLOT_HW, TUBE_R
    c = seg.centroid.y
    xs = np.linspace(y0, y1, 400)
    ii = float(np.sum([2 * math.sqrt(max(TUBE_R ** 2 - y * y, 0)) * (y - c) ** 2 for y in xs]) * (xs[1] - xs[0]))
    nb = HAND * 2                                    # 앞으로 당기는 손 10 N 이 빗장 한쪽에만 걸리고, 구멍 벽 마찰까지 더해 두 배로 봄(지렛대로 커지지 않는 것은 pry_free 로 확인)
    horn = nb / seg.area + nb * (TC * (CAP0 + CAP_T + BAR_UP - SLOT0) + c - CAP_HW) / (ii / (c - y0))
    xe = math.sqrt(TUBE_R ** 2 - SLOT_HW ** 2)
    capb = nb * (CAP_R - xe) / ((2 * CAP_HW - fit) * CAP_T ** 2 / 6)
    we = min(rot(LineString([(q, -90), (q, 90)]), t).intersection(affinity.translate(base_plan(), -O[0], -O[1])).length for t in range(0, 360, 10) for q in (TUBE_R, 14.0, 20.0))
    arc = max(p, hr) * (Z_CUT - FL) / (2 * math.sqrt(R ** 2 - H_CH ** 2) * (R - H_CH) ** 2 / 6 * 0.6)
    return [
        ("굴대 통 뿌리", m_o / _w(2 * TUBE_R, fit), LIM_X),
        ("받침판 판(굴대 둘레)", m_o / (we * Z_BASE ** 2 / 6), LIM_P),
        ("구동 크랭크 통", (HAND * Z_HAND + HAND * L) / _w(2 * DT, 2 * (TUBE_R + CLR)), LIM_X),
        ("구동 막대", bar, LIM_P),
        ("핀 뿌리", max(HAND * (Z_HAND - B0), max(p, hr) * (B0 - Z_CUT)) / _w(2 * PIN_R, fit), LIM_X),
        ("손잡이 꼬치", HAND * (Z_HAND - B1) / _w(K.SKEWER_D), LIM_SK),
        ("팔 판", armb, LIM_P),
        ("팔 끝 돌기", (max(p, hr) * (Z_CUT - A1)) / _w(2 * BOSS), LIM_X),
        ("돌기의 귀", ear * EAR_OUT / (min(EAR_W) * (EAR_OUT * TC + 0.65) ** 2 / 6), LIM_X),
        ("귀 밑 고리 바닥", ear * EAR_OUT / (min(EAR_W) * (GB - G0) ** 2 / 6), LIM_P),
        ("고리 호 뿌리", arc, LIM_X),
        ("잠금 꼬치", (max(tw, fr)) * ((FL + G0) / 2 - (LB0 + A1) / 2) / _w(K.SKEWER_D), LIM_SK),
        ("굴대 통 끝 두 뿔", horn, LIM_X),
        ("굴대 빗장", capb, LIM_P),
    ]


def peg_pull_multi(poly, pegs, loads):
    """n134 와 같은 셈: 판 둘레의 변 하나를 축으로 들리려 할 때 꼬치가 받는 뽑는 힘의 최댓값"""
    pts = list(orient(poly.convex_hull).exterior.coords)[:-1]
    fz = sum(f[2] for _, f in loads)
    best = fz / len(pegs) if fz > 0 else 0.0
    for k in range(len(pts)):
        a, b = np.array([*pts[k], 0.0]), np.array([*pts[(k + 1) % len(pts)], 0.0])
        if np.linalg.norm(b - a) < 1e-6:
            continue
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        m = sum(float(np.dot(e, np.cross(np.array(p, float) - a, np.array(f, float)))) for p, f in loads)
        if m <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
        den = sum(x * x for x in ds)
        best = max(best, m * max(ds) / den if den > 0 else float("inf"))
    return best


@lru_cache(None)
def anchor_pull():
    """손 10 N(26 방향)이 손잡이 끝에 / 손잡이를 밀며 팔 끝을 다른 손으로 그만큼 붙잡음 / 팔 맨 끝을 10 N 으로. 15도마다 한 바퀴"""
    plan = base_plan().simplify(0.2)
    pegs = [K.hole(h) for h in (H_O,) + H_ANCH]
    dirs = [np.array(v) / math.sqrt(sum(y * y for y in v)) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    out = {"손잡이": 0.0, "팔을 붙잡고 손잡이": 0.0, "팔 끝": 0.0}
    for a in range(0, 360, 15):
        ph, pt = pol(L, a, O), pol(L + R, a, O)
        tan = np.array([-math.sin(a * DEG), math.cos(a * DEG), 0.0])
        for v in dirs:
            h = ((*ph, Z_HAND), tuple(HAND * v))
            out["손잡이"] = max(out["손잡이"], peg_pull_multi(plan, pegs, [h]))
            q = -HAND * float(v @ tan) * L / (L + R)
            out["팔을 붙잡고 손잡이"] = max(out["팔을 붙잡고 손잡이"], peg_pull_multi(plan, pegs, [h, ((*pt, G1), tuple(q * tan))]))
            out["팔 끝"] = max(out["팔 끝"], peg_pull_multi(plan, pegs, [((*pt, G1), tuple(HAND * v))]))
    return out


# ═════════════════ 손가락 ═════════════════
@lru_cache(None)
def finger_scan():
    """손잡이 꼬치 끝 15 mm 를 감싼 지름 16 손가락과 나머지 모든 것 사이 거리. 막힘(함께 돎) 한 바퀴, 열림(팔이 늘어져 있음) 한 바퀴, 막힘에서 핀이 고리 밖일 때"""
    best, who = 1e9, ""
    for rr, pose in ((CLOSED, lambda a: (a, a)), (OPEN, lambda a: (-90, a)), (CLOSED, lambda a: (a + 25, a))):
        for a in range(0, 360, 10):
            arm, drv = pose(a)
            fz = _cyl(FING_D / 2, HB0 + SK_HAN - FING_L, HB0 + SK_HAN, *pol(L, drv, O), 48)
            for k, m in all_solids(arm, drv, rr).items():
                if k != "손잡이 꼬치":
                    g = float(fz.min_gap(m, 40.0))
                    if g < best:
                        best, who = g, k
    return best, who


def contact_lever(bar_hw, arm_poly, hub_r, fr, step=0.5):
    """손가락(반지름 fr)이 가운데 통 밖에서 막대 옆면과 팔 옆면에 함께 닿을 수 있는 모든 자리에서, 누르는 힘의 팔(축에서 힘의 줄까지 거리)의 최솟값(막대 쪽, 팔 쪽).
    팔 가운데 원판에 닿는 자리는 힘이 축을 지나 돌림힘이 손가락을 누르지 못하므로 팔 쪽에서 뺌"""
    import shapely
    s = np.arange(0.0, 75.0, 0.25)
    pts = shapely.points(s, np.full_like(s, bar_hw + fr))
    ok = np.hypot(s, bar_hw + fr) >= hub_r + fr
    ok &= np.abs(shapely.distance(pts, box(0, -bar_hw, L, bar_hw)) - fr) <= 0.3
    r1 = r2 = math.inf
    for a in np.arange(0.0, 180.01, step):
        arm = rot(arm_poly, a)
        h = ok & (np.abs(shapely.distance(pts, arm) - fr) <= 0.3)
        if h.any():
            r1 = min(r1, float(s[h].min()))
            q = shapely.get_coordinates(shapely.get_point(shapely.shortest_line(arm, pts[h]), 0))
            c = np.column_stack([s[h], np.full(int(h.sum()), bar_hw + fr)])
            n = (c - q) / np.linalg.norm(c - q, axis=1)[:, None]
            side = np.hypot(q[:, 0], q[:, 1]) > HUB_A + 0.5
            if side.any():
                r2 = min(r2, float(np.abs(q[:, 0] * n[:, 1] - q[:, 1] * n[:, 0])[side].min()))
    return r1, r2


@lru_cache(None)
def pinch():
    """(틈 12 로 닫히는 자리의 가장 짧은 힘의 팔, 그때 누르는 힘, 도는 것 맨 아래와 바닥판 사이). 막대에 닿으려면 막대 높이에서 구동 크랭크의 가운데 원 밖이어야 함"""
    r = min(contact_lever(BAR_W / 2, arm_plan(), min(HUB_D, HUB_A), 6.0))
    low = min(m.bounding_box()[1] for a in range(0, 360, 2) for m in movers(a, a, CLOSED).values())
    return r, HAND * L / r, low - K.BASE_TOP


# ═════════════════ 조립 길 ═════════════════
@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 있는 것과 겹치는 부피의 최댓값"""
    st, au, du = statics(), arm_unit(CLOSED), drv_unit()
    out = []
    hits = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])   # noqa: E731
    down = lambda m, oth, z0, s=1.0: max(hits(m.translate((0, 0, float(z))), oth) for z in np.arange(0.0, z0 + 0.01, s))   # noqa: E731
    stage = [st["뒤판"], st["바닥판"]]
    out.append(("받침판", down(st["받침판"], stage, 30)))
    cur = stage + [st["받침판"]]
    for n in PEG_NAMES.values():
        out.append(("받침 꼬치", down(st[n], cur, 40, 2.0)))
        cur.append(st[n])
    out.append(("고리를 돌기에(책상)", down(_place(ring_local(), KEY, L, 0.0), [au["팔"]], 10, 0.5)))
    out.append(("고리 돌리기(책상)", max(hit(_place(ring_local(), KEY * k / 45, L, 0.0), au["팔"]) for k in range(46))))
    out.append(("잠금 꼬치(책상)", down(au["잠금 꼬치"], [au["팔"], au["고리"]], 30)))
    out.append(("구동 크랭크를 팔에(책상)", max(down(m, list(au.values()), 30) for m in (du["구동 크랭크"],))))
    unit = [_place(m, 90.0, *O) for m in (*au.values(), du["구동 크랭크"])]
    out.append(("둘을 함께 굴대에", max(down(m, cur, 40) for m in unit)))
    cur += unit
    out.append(("굴대 빗장을 왼쪽에서", max(hits(st["굴대 빗장"].translate((-x, 0.0, 0.0)), cur) for x in np.arange(0.0, 40.1, 0.5))))
    cur.append(st["굴대 빗장"])
    out.append(("굴대 꼬치", down(st["굴대 꼬치"], cur, 50, 2.0)))
    cur.append(st["굴대 꼬치"])
    out.append(("손잡이 꼬치", down(_place(du["손잡이 꼬치"], 90.0, *O), cur, 45)))
    d = movers(90.0, 90.0, CLOSED)
    out.append(("다 조립한 뒤 잠금 꼬치 빼기", down(d.pop("잠금 꼬치"), list(d.values()) + list(st.values()), 30)))
    d = movers(90.0, 90.0, OPEN)
    out.append(("열린 자리에 다시 꽂기", down(d.pop("잠금 꼬치"), list(d.values()) + list(st.values()), 30)))
    return out


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


base_make = lru_cache(None)(lambda: _flat(base_asm()))
arm_make = lru_cache(None)(lambda: _flat(arm_local()))
ring_make = lru_cache(None)(lambda: _flat(ring_local()))
drv_make = lru_cache(None)(lambda: _flat(drv_local().rotate((180.0, 0.0, 0.0))))
cap_make = lru_cache(None)(lambda: _flat(cap_local()))

PARTS = [
    dict(file="176-base.stl", label="받침판(굴대 통 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 면을 바닥에 놓고 굴대 통이 위로 서게 뽑아요"),
    dict(file="176-arm.stl", label="크랭크 팔(돌려지는 쪽, 끝에 귀 둘 달린 돌기)", count=1, make=arm_make, pose="납작한 뒷면을 바닥에 놓고 뽑아요. 귀 밑면이 비탈이라 서포트 없이 뽑혀요"),
    dict(file="176-ring.stl", label="홈 있는 고리", count=1, make=ring_make, pose="납작한 면을 바닥에 놓고 홈이 위를 보게 뽑아요"),
    dict(file="176-driver.stl", label="구동 크랭크(돌리는 쪽, 통과 핀 한 몸)", count=1, make=drv_make, pose="막대의 앞면을 바닥에 놓고 통과 핀이 위로 서게 뽑아요"),
    dict(file="176-bar.stl", label="굴대 빗장(문빗장처럼 가로질러 막는 작은 막대)", count=1, make=cap_make, pose="납작하게 놓고 뽑아요"),
]
SKEWERS = [
    dict(len=SK_O, count=1, use="굴대 꼬치(빗장과 굴대 통 속을 지나 뒤판에)", at=[H_O]),
    dict(len=SK_HAN, count=1, use="손잡이(구동 크랭크의 핀 속 끝까지)", at=[]),
    dict(len=SK_LOCK, count=1, use="잠금 꼬치(고리를 지나 팔 끝 구멍에)", at=[]),
    dict(len=SK_AN, count=len(H_ANCH), use="받침판 꼬치(받침판을 지나 뒤판에)", at=list(H_ANCH)),
]
RINGS = {2: 0, 4: 0}
BUY = []
CUT_TXT = ", ".join(f"{s_['len']} mm {s_['count']}개" for s_ in SKEWERS)
HANG = {mu: math.asin(min(1.0, mu * masses()[0] * (DT + CLR) / masses()[1])) / DEG for mu in (0.2, 0.3, 0.5, 0.77)}   # 열림에서 팔이 끌려가 기우는 각

GUIDE = dict(
    principle="크랭크는 축을 가운데로 도는 팔이에요. 이 기계에는 크랭크가 두 개 있어요. 손으로 돌리는 구동 크랭크와, 그 힘을 받아 도는 크랭크 팔이에요. "
              "구동 크랭크 끝에는 손목이라고 부르는 핀(짧은 기둥)이 있고, 크랭크 팔 끝에는 홈이 파인 고리가 있어요. "
              "홈이 팔과 나란하면 핀이 홈의 벽에 막혀요. 그래서 핀이 고리를 밀고 팔이 함께 돌아요. "
              "고리를 90도 돌려 홈이 팔을 가로지르면 핀이 홈을 그냥 지나가요. 그러면 구동 크랭크만 돌고 팔은 돌지 않아요. "
              "이렇게 고리만 돌려서 엔진과 기계를 이었다 끊었다 해요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 멈춤 고리는 쓰지 않아요.",
        f"받침판을 뒤판 앞에 대요. 굴대 통(축이 되는 굵은 기둥)이 앞을 보고 {H_O} 구멍 앞에 와요. {SK_AN} mm 꼬치 {len(H_ANCH)}개를 받침판을 지나 {'·'.join(H_ANCH)} 구멍에 꽂아요. "
        "꼬치 앞 끝이 받침판 앞면보다 튀어나오지 않게 밀어요. 뒤판 뒤로 5 mm쯤 나와요. 튀어나오면 나중에 팔이 걸려요.",
        "책상에서 해요. 크랭크 팔을 눕혀요. 팔 끝 돌기에는 귀(작은 혀)가 둘 있고 고리 구멍에는 열쇠 홈(귀가 지나는 좁은 홈)이 둘 있어요. 넓은 귀는 넓은 홈에, 좁은 귀는 좁은 홈에 맞춰 고리를 끼워요. "
        "그다음 고리의 넓은 홈이 팔과 나란해질 때까지 시계 방향으로 돌려요. 이제 고리가 빠지지 않아요.",
        f"고리의 맨 바깥 구멍이 팔의 구멍과 맞으면 {SK_LOCK} mm 꼬치를 끝까지 꽂아요. 이 꼬치를 잠금 꼬치라고 불러요. 고리가 돌지 않게 잡아 줘요.",
        "계속 책상에서 해요. 구동 크랭크의 긴 통을 팔의 큰 구멍에 앞에서 끼워요. 이때 핀이 고리의 홈 속에 들어가게 해요.",
        f"두 크랭크를 함께 잡고 굴대 통에 끼워요. 굴대 빗장을 굴대 통 끝의 홈에 왼쪽에서 밀어 넣어요. 빗장 구멍이 가운데에 오면 {SK_O} mm 꼬치를 그 속으로 밀어 {H_O} 구멍에 꽂아요. "
        "꼬치가 뒤판 뒤로 2 mm 나오게 해요. 이제 빗장도 크랭크도 빠지지 않아요.",
        f"{SK_HAN} mm 꼬치를 구동 크랭크 끝 구멍에 끝까지 꽂아요. 이 꼬치가 손잡이예요. "
        "손잡이를 쥐고 천천히 돌려요. 어느 쪽으로 돌려도 크랭크 팔이 함께 돌아요. 이것이 막힘이에요. "
        f"홈이 핀보다 조금 넓어서 방향을 바꿀 때는 손잡이가 {LASH:.0f}도쯤 헛돌아요.",
        "열림: 팔이 맨 아래에 왔을 때 크랭크를 멈추고 잠금 꼬치를 뽑아요. 고리 테를 잡고 시계 방향으로 90도 돌려요. 홈이 팔을 가로지르면 다른 구멍이 맨 바깥에 와요. 거기에 잠금 꼬치를 다시 끝까지 꽂아요. 꽂기 전에는 손잡이를 돌리지 않아요. 핀이 고리를 멋대로 돌려요. "
        "손잡이를 돌리면 핀이 홈으로 빠져나가요. 팔은 제 무게로 아래에 늘어져 있고, 핀은 돌 때마다 고리의 홈을 그냥 지나가요. "
        f"통이 팔을 살짝 끌어서 팔이 {HANG[0.3]:.0f}도쯤 기울 수 있어요. 그래도 핀은 지나가요. 입체 그림은 막힘 모습이니, 열림은 앞에서 본 조립 그림에서 봐요.",
        "다시 잇기: 핀을 아래에 있는 고리의 홈 속에 멈춰요. 잠금 꼬치를 뽑고 고리를 시계 반대 방향으로 90도 돌려요. 잠금 꼬치를 다시 꽂으면 팔이 또 함께 돌아요. "
        "돌리는 동안에는 막대와 팔 사이에 손가락을 넣지 않아요.",
    ],
    ask=["막힘일 때와 열림일 때 고리의 홈은 핀이 가는 길과 어떤 방향으로 놓여 있나요?",
         "핀이 고리 밖에 있을 때 고리를 막힘으로 돌려 보세요. 손잡이를 돌리면 핀이 고리의 어디를 미나요? 팔이 맨 위를 넘어가면 어떻게 되나요? 팔이 툭 떨어지니 다른 손은 떼고 해요."],
    simplify=[
        f"크기는 이 사이트의 다른 번호보다 조금 작아요. 3D 설계의 {SC / 50:.2f}배예요. 팔 길이는 {L:.0f} mm, 고리 지름은 {2 * R:.0f} mm이고, 둘의 비율은 3D 설계 그대로예요.",
        f"핀은 3D 설계보다 굵어요. 비율대로면 지름이 {2 * M_PIN * SC:.1f} mm라서 부러지기 쉬워요. 여기서는 {2 * PIN_R:.0f} mm로 하고 속에 손잡이 꼬치를 넣었어요.",
        "3D 설계에서는 핀이 고리 바깥에 닿아 팔을 밀어요. 여기서도 그렇게 밀 수 있어요. 하지만 팔이 맨 위를 넘으면 무게 때문에 핀보다 먼저 떨어져요. "
        f"그래서 핀을 홈 속에 넣고 고리를 돌려 이어요. 그러면 핀이 앞뒤 벽 사이에 갇혀 팔이 앞서가지 못해요. 팔 반대쪽에 추를 달아 막는 방법도 있지만, 추가 조금만 가볍거나 무거워도 팔이 다시 떨어져서 쓰지 않았어요. 바깥을 밀 때 핀과 팔 사이 각은 {DELTA:.0f}도예요. 3D 설계는 {M_DELTA:.0f}도인데, 핀이 굵어져서 달라졌어요.",
        "3D 설계의 홈은 곧고, 여기 홈은 살짝 굽었어요. 핀이 축 둘레를 둥글게 돌기 때문이에요. 길을 따라 굽히면 홈이 좁아도 핀이 안 닿아요.",
        "3D 설계에서는 고리가 저절로 돌아요. 책에서는 고리를 어떻게 돌리는지 말하지 않아요. 여기서는 손으로 돌리고 꼬치로 잠가요.",
        "열림일 때 3D 설계의 팔은 멈춘 자리에 그대로 있어요. 여기서는 팔이 무게 때문에 맨 아래로 내려와 쉬어요.",
        "책의 그림에는 구동 크랭크가 없어요. 글에만 나와요. 3D 설계처럼 같은 축에 더했어요. 손잡이와 굴대 빗장도 만들려고 더한 부품이에요.",
        f"축은 3D 설계의 높이에서 {O[1] - 82.5:.1f} mm 위인 {H_O} 구멍으로 옮겼어요. 팔이 아래로 갈 때 바닥판과 사이에 손가락이 끼지 않게 하려고요.",
    ],
    note="다섯 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. 굴대 통과 핀에는 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 30퍼센트 이상으로 해요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def _walls():
    out = {}
    for p in PARTS:
        m = p["make"]()
        top, w, z = m.bounding_box()[5], 99.0, 0.25
        while z < top:
            s = K.D.man_slice(m, z)
            if not s.is_empty:
                w = min(w, K.min_wall(s) or 99.0)
            z += 0.5
        out[p["file"]] = w
    return out


def check():
    rows = []
    holes = (H_O,) + H_ANCH
    ext = [m.bounding_box() for a in range(0, 360, 5) for m in movers(a, a, CLOSED).values()] + [base_asm().bounding_box()]
    bx = (min(b[0] for b in ext), max(b[3] for b in ext), min(b[1] for b in ext), max(b[4] for b in ext))
    rows.append(K.row("자리: 꼬치가 뒤판 구멍에, 한 바퀴 도는 동안 모두 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in holes) and bx[0] >= K.BOARD_X[0] and bx[1] <= K.BOARD_X[1] and bx[2] >= K.BASE_TOP and bx[3] <= K.BOARD_Y[1],
                      f"축 {H_O}, 받침판 꼬치 {'·'.join(H_ANCH)}. 가로 {bx[0]:.1f}~{bx[1]:.1f}, 세로 {bx[2]:.1f}~{bx[3]:.1f} mm. 팔 길이와 고리 반지름의 비 {R / L:.3f}(3D 설계 {M_RING / M_L:.3f})"))
    mo = motion()
    ok = all(abs(mo["안", s][0] - 720) < 1e-6 and abs(mo["안", s][1] + LAG["안", s] - 720) < 0.01 and LAG["안", s] < 3.0 for s in (1, -1))
    rows.append(K.row("막힘: 핀이 고리를 밀어 팔이 함께 돎(입체에서 자른 핀과 고리 단면을 1도씩 굴려 봄, 두 방향)", ok and f"{LASH:.0f}도" in GUIDE["steps"][6],
                      f"구동 크랭크 720도에 팔 {mo['안', 1][1]:.1f}도·{mo['안', -1][1]:.1f}도(3D 설계는 두 바퀴에 두 바퀴). 처음 틈 {LAG['안', 1]:.2f}도·{LAG['안', -1]:.2f}도를 채운 뒤로는 뒤처지지 않음. 방향을 바꿀 때 헛도는 각 {LASH:.1f}도"))
    rows.append(K.row("열림: 핀이 홈을 지나가고 팔은 조금도 밀리지 않음(같은 방법, 두 바퀴씩 두 방향)", all(mo["열림", s][:2] == (720.0, 0.0) for s in (1, -1)), f"구동 크랭크 720도에 팔 {abs(mo['열림', 1][1]):.4f}도·{abs(mo['열림', -1][1]):.4f}도"))
    ok = all(abs(mo["밖", s][1] - (360 - 180 + LAG["밖", s])) < 0.05 for s in (1, -1))
    rows.append(K.row("막힘에서 핀이 고리 밖에 있어도 고리 바깥을 밀어 팔을 돌림(3D 설계의 방식)", ok and f"{DELTA:.0f}도예요" in GUIDE["simplify"][2],
                      f"핀이 팔 반대쪽에서 떠나 {180 - DELTA:.0f}도를 간 뒤 고리에 닿고, 그 뒤 팔 {mo['밖', 1][1]:.1f}도를 함께 돎. 닿을 때 핀과 팔의 각 차 {DELTA:.1f}도(3D 설계 {M_DELTA:.1f}도, 핀이 굵어 달라짐)"))
    w1, n1 = (0.0, ""), 0
    for rr, a, d in [(CLOSED, a, a) for a in range(0, 360, 10)] + [(OPEN, -90, a) for a in range(0, 360, 4)] + [(OPEN, 60, a) for a in range(0, 360, 12)]:
        w1, n1 = max(w1, overlaps(all_solids(a, d, rr))), n1 + 1
    rows.append(K.row("실제 입체끼리 겹침 0(막힘 한 바퀴, 열림 한 바퀴)", w1[0] <= TOL_V, f"{n1}자세 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {w1[0]:.4f} 세제곱 mm {w1[1]}"))
    (p1, _), (p2, _) = pass_play()
    rows.append(K.row("열림에서 틈이 모두 나쁜 쪽으로 몰리고 기울어도 핀이 홈에 안 닿음", p1 <= TOL_V and p2 > TOL_V,
                      f"구멍 틈 {CLR:g} mm 씩, 팔 기울기 {TILT_A / DEG:.2f}도 네 방향, 고리가 돌기 위에서 밀리는 양 {ring_play()[0]:.2f} mm 와 기우는 각 {ring_play()[1]:.1f}도(입체로 잼), 고리가 잠금 꼬치 틈만큼 도는 각 {RING_TURN:.2f}도를 함께 준 입체의 겹침 {p1:.4f}. 같은 셈을 틈의 1.8배로 하면 {p2:.2f} 세제곱 mm 겹침(검사가 살아 있음)"))
    e0, e1 = engage_play()
    rows.append(K.row("핀과 고리가 앞뒤로 가장 벌어져도 2 mm 넘게 물림", e1 >= 2.0, f"제자리 {e0:.1f}, 팔은 받침판까지·구동 크랭크는 빗장까지 벌어지고 기울 때 {e1:.1f} mm"))
    tg = tilt_gaps()
    rows.append(K.row("기울어도 이웃에 안 닿음(여덟 방향)", all(g >= 0.5 for g, *_ in tg), "; ".join(f"{n} {th:.2f}도 기울 때 가장 가까운 것 {w or '3 mm 넘음'} {g:.2f} mm" for n, (g, w, a, th) in zip(("구동 크랭크와 손잡이", "팔과 고리"), tg))))
    ho = holds()
    rows.append(K.row("손으로 당겨도 안 빠짐: 모양이 막음(입체를 0.05씩 옮겨 봄)", all(x < 1.0 and v > 0.3 for x, v in ho.values()), "; ".join(f"{k} {x * (5 if '돌림' in k else 1):.2f}{'도' if '돌림' in k else ' mm'} 가서 닿고 {v:.2f} 세제곱 mm 넘게 걸림" for k, (x, v) in ho.items())))
    c0, c1, c2 = ear_cover()
    rw, rh = ring_turn()
    rows.append(K.row("고리: 끼우는 각에서만 귀가 지나고, 막힘과 열림 사이로 핀을 품은 채 걸림 없이 돌며, 두 자리 모두 잠금 구멍이 맞음", c0 < 0.01 and c1 >= 5.0 and c2 > 0.5 and rw <= TOL_V and rh < 0.01,
                      f"끼우는 각에서 귀에 걸리는 넓이 {c0:.2f}, 막힘에서 열림까지 {c1:.1f}, 반대로 돌려 끼우려 하면 {c2:.1f} 제곱 mm(안 들어감). 핀이 홈 가운데에서 0.7 mm 비켜나도 겹침 {rw:.4f}. 90도 돌린 뒤 구멍 어긋남 {rh:.3f} mm"))
    lk = {(n, o): hand_lock(z, o) for n, z in (("막대 가까이", Z_NEAR), ("꼬치 끝", Z_HAND)) for o in (0.0, 15.0)}
    rows.append(K.row(f"안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상", min(lk.values()) >= LOCK_NEED and TILT_D < (DRV_FWD + D0 - Z_BASE) / (DT + CAP_R),
                      "손가락 하나로 옆으로만 밀 때 구멍 앞뒤 끝에만 닿는다고 봄: " + ", ".join(f"{n} {'곧게' if o == 0 else '15도 비스듬히'} {v:.2f}" for (n, o), v in lk.items())
                      + f". 구동 크랭크는 구멍 틈({TILT_D / DEG:.2f}도)에 먼저 걸리고 앞뒤 면({(DRV_FWD + D0 - Z_BASE) / (DT + CAP_R) / DEG:.2f}도)에는 안 걸림"))
    df = {mu: drive_force(mu) for mu in (0.2, 0.3, 0.5)}
    wt, tq, tq2 = masses()
    rows.append(K.row("손 10 뉴턴 안에서 천천히 돌아감", max(df.values()) < 5.0, "꽉 찬 무게로 팔과 구동 크랭크를 들어 올리며 돌릴 때 손 힘: " + ", ".join(f"마찰 {mu:g} 에서 {v:.2f}" for mu, v in df.items()) + " 뉴턴"))
    rt = {mu: tq / (mu * wt * (DT + CLR)) for mu in (0.5, 0.77)}
    acc = (4 * math.pi) ** 2 * (L + R) / 1000.0
    rows.append(K.row("열림에서 팔이 구동 크랭크에 끌려 돌지 않음: 팔 무게가 통 마찰의 5배(마찰 0.5)·1.1배(0.77) 이상", rt[0.5] >= 5.0 and rt[0.77] >= 1.1 and f"{HANG[0.3]:.0f}도쯤" in GUIDE["steps"][7],
                      f"팔·고리·잠금 꼬치 {wt:.2f} 뉴턴, 옆으로 누웠을 때 돌림힘 {tq:.1f} 뉴턴밀리미터. 마찰의 {rt[0.5]:.1f}배(0.5), {rt[0.77]:.1f}배(0.77). 끌려서 기우는 각 " + ", ".join(f"{mu:g} 에서 {v:.0f}도" for mu, v in HANG.items())
                      + ". 마찰은 빠르기와 상관없어 1초에 두 바퀴로 돌려도 같음. 팔이 어느 각이든 핀이 지나는 길은 팔에서 볼 때 같아서 통과에는 무게가 필요 없음"))
    mring = float(ring_local().volume()) * RHO / 1000.0
    rows.append(K.row("막힘에서 1초에 두 바퀴로 돌려도 이어진 채 돎", mring * acc < 1.0, f"핀이 앞뒤 벽 사이에 갇혀 팔이 앞서거나 뒤처지는 각은 {LASH:.1f}도 안. 고리가 바깥으로 나가려는 힘 {mring * acc:.2f} 뉴턴은 돌기와 잠금 꼬치가 받음(옆 방향이라 귀나 꼬치를 뽑지 않음)"))
    hr = half_ring()
    rows.append(K.row("고리를 어중간한 각에 두고 돌려도(잠금 꼬치 없이) 물려서 꼼짝 못 하는 자리 없음", all(v[0] <= HOLD for v in hr.values()) and "꽂기 전에는" in GUIDE["steps"][7],
                      "고리 각 3도마다, 핀이 홈 안과 밖에서 떠나 두 방향: " + "; ".join(f"마찰 {mu:g} 에서 {n}가지 가운데 {fr_}가지는 고리가 스스로 돌아 비키고, 나머지는 팔을 밂(팔을 붙잡으면 핀 힘 최대 {v:.1f} 뉴턴, 고리 {g}도)" for mu, (v, g, fr_, n) in hr.items()) + ". 이 힘을 아래 응력에 넣음"))
    pf, sr = pry_free(), stress_rows()
    rows.append(K.row(f"부러지지 않음: 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼 아래", all(s <= l_ for _, s, l_ in sr) and min(pf) > 0.05,
                      f"손 10 뉴턴을 손잡이 끝(옆·앞), 팔 맨 끝, 고리 테에 걸고 다른 쪽은 꼼짝 않게 붙잡은 경우(손잡이와 핀이 같은 반지름이라 홈 벽을 곧게 밀 때는 13 뉴턴, 고리가 어중간하게 비스듬할 때는 위 줄의 힘). 막힘과 억지 힘은 마찰 0.5 로 봄. "
                      + "; ".join(f"{n} {s:.1f}(한계 {l_:.1f})" for n, s, l_ in sr) + f". 앞으로 당겨 다 기울어도 뒤쪽이 받침판에서 {pf[0]:.2f}·{pf[1]:.2f} mm 떠 있어 지렛대로 빗장을 밀지 않음"))
    ap_ = anchor_pull()
    rows.append(K.row(f"받침판 꼬치가 안 뽑힘: 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f}" for k, v in ap_.items()) + " 뉴턴. 손 10 뉴턴은 26방향, 15도마다"))
    fd, fw = finger_scan()
    rows.append(K.row(f"손잡이: 축에서 18 mm 이상, 8 mm 이상 물림, 꼬치 끝은 당겨지고 기울어도 {TIP:g} mm 이내, 손가락이 다른 것과 {FING_NEED:.1f} mm 이상", L >= 18 and B1 - HB0 >= 8 and tip_worst() <= TIP and fd >= FING_NEED,
                      f"축에서 {L:g}, 물림 {B1 - HB0:.1f}, 끝 {HB0 + SK_HAN:.1f}(앞으로 당기고 기울면 {tip_worst():.1f}), 가장 가까운 것 {fw} {fd:.1f} mm(막힘 한 바퀴, 열림 한 바퀴, 고리 밖에서 밀 때 한 바퀴)"))
    pr, pf_, lo = pinch()
    rows.append(K.row(f"손가락 끼임: 막대와 팔 사이가 12 mm 로 닫힐 때 누르는 힘 {LIM_SK:.1f} 뉴턴 아래, 바닥판과는 {CLOSE_NEED:.1f} mm 이상", pf_ < LIM_SK and lo >= CLOSE_NEED,
                      f"손가락이 들어갈 수 있는 모든 자리(막대를 따라 0.25 mm, 벌어진 각 0.5도 간격)에서 축과 누르는 힘의 줄 사이가 가장 가까울 때 {pr:.1f} mm, 손 10 뉴턴이면 {pf_:.1f} 뉴턴. 도는 것 맨 아래와 바닥판 사이 {lo:.1f} mm"))
    ap = assembly_path()
    w = max(v for _, v in ap)
    rows.append(K.row("조립 순서대로 끼우고 돌릴 때, 잠금 꼬치를 옮길 때 걸리는 데 없음", w <= TOL_V, ", ".join(n for n, _ in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm"))
    wl = _walls()
    rows.append(K.row(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면, 막힌 구멍 바닥)", min(wl.values()) >= K.MIN_WALL and min(LB0 - A0, HB0 - P0, GB - G0) >= 2.0 - 1e-9,
                      ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p["file"]] < 90) + f". 바닥 두께: 팔 잠금 구멍 {LB0 - A0:.1f}, 핀 끝 비탈 {HB0 - P0:.1f}, 고리 가운데 {GB - G0:.1f}"))
    tips = dict(굴대=(SK_BACK + SK_O, CAP0 + CAP_T), 잠금=(LB0 + SK_LOCK, G1))
    ok = all(a <= TIP and a - b >= 1.0 for a, b in tips.values()) and AN_BACK + SK_AN <= Z_BASE and all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0
    rows.append(K.row("꼬치 길이 5 mm 단위·15 이상, 앞으로 알맞게 나옴", ok, f"{CUT_TXT}; 굴대 꼬치는 빗장 앞으로 {tips['굴대'][0] - tips['굴대'][1]:.1f}, 잠금 꼬치는 고리 앞으로 {tips['잠금'][0] - G1:.1f} mm. 받침판 꼬치 앞끝은 받침판 앞면보다 {Z_BASE - AN_BACK - SK_AN:.1f} mm 안, 뒤판 뒤로 {-AN_BACK - K.BOARD_T:.0f} mm"))
    msgs, ok = [], True
    for p in PARTS:
        m = p["make"]()
        b, tm = m.bounding_box(), K.to_mesh(m)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        wt_ = _watertight(m)
        ok = ok and wt_ and oh < 1.0 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 and len(m.decompose()) == 1
        msgs.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}, {b[4] - b[1]:.0f}, 높이 {b[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt_ else " 물샘"))
    rows.append(K.row("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(msgs)))
    cut = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", GUIDE["steps"][0]))
    used = [int(x) for t_ in GUIDE["steps"][1:] for x in re.findall(r"(\d+) mm 꼬치", t_)]
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and cut == sorted((q["len"], q["count"]) for q in SKEWERS) and sorted(used) == sorted(q["len"] for q in SKEWERS) and 5 <= len(GUIDE["steps"]) <= 9 and all(h in GUIDE["steps"][1] + GUIDE["steps"][5] for h in holes)
    rows.append(K.row("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}"))
    return rows


# ═════════════════ 그림 ═════════════════
SKC, RGC = ("#c8a165", "#6b4f2a"), ("#dbe3ec", "#64748b")
COL = {"받침판": ("#fde3c4", "#b45309"), "팔": ("#93c5fd", "#1e40af"), "고리": ("#fde047", "#a16207"), "구동 크랭크": ("#fca5a5", "#991b1b"), "굴대 빗장": RGC}


def front(m):
    return K.D.man_project(m)


def side(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def horns(c=None):
    c = c or O
    y = SLOT_HW - (HEAD_TOP - SLOT1) / TC
    return [circ(TUBE_R, c).intersection(box(c[0] - 20, c[1] + a, c[0] + 20, c[1] + b)) for a, b in ((y, 20.0), (-20.0, -y))]


def arcs(arm, rr):
    """앞에서 본 고리의 두 호(홈 바닥보다 앞으로 솟은 곳)"""
    return affinity.translate(rot(affinity.translate(rot(K.D.man_slice(ring_local(), Z_CUT), rr), L, 0.0), arm), *O)


def _paint_front(f, arm, drv, rr):
    d = all_solids(arm, drv, rr)
    for k in ("받침판", *PEG_NAMES.values(), "팔", "고리"):
        f.path(front(d[k]), *COL.get(k, SKC), 0.9, 0.95)
    f.path(arcs(arm, rr), "#eab308", "#854d0e", 1.0, 0.95)
    f.path(front(d["구동 크랭크"]), *COL["구동 크랭크"], 1.0, 0.6)
    f.path(circ(PIN_R, pol(L, drv, O)), "none", "#991b1b", 1.0, 1.0, dash="3 2")
    f.path(front(d["굴대 빗장"]), *RGC, 0.9, 1.0)
    for g in horns():
        f.path(g, "#fdba74", "#b45309", 0.9, 1.0)
    for k in ("굴대 꼬치", "잠금 꼬치", "손잡이 꼬치"):
        f.path(front(d[k]), *SKC, 0.9, 1.0)


def draw_assembly():
    f = K.Fig(1240, 640)
    f.text(20, 28, f"{NO:03d} {NAME} — 막힘(왼쪽), 열림(가운데), 막힘을 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "파랑 = 크랭크 팔, 노랑 = 홈 있는 고리, 빨강 = 구동 크랭크(뒤가 비치게 그렸어요), 빨간 점선 = 핀. 파란 이름 = 꼬치 구멍", "s", "start", px=True)
    for x0, arm, drv, rr, ttl in ((240, 90, 90, CLOSED, "막힘: 홈이 팔과 나란해요. 함께 돌아요"), (660, -90, -122, OPEN, "열림: 홈이 팔을 가로질러요. 핀만 지나가요")):
        f.text(x0, 78, ttl, "t", "middle", px=True)
        f.at(x0, 560, 2.5)
        f.board(cols=("D", "R"), rows=(1, 15))
        f.path(box(-80, 0, 80, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
        _paint_front(f, arm, drv, rr)
        for h in H_ANCH:
            f.skewer_end(*K.hole(h), h if not (h == "K13" and rr == CLOSED) else "", dy=6)
        if rr == CLOSED:
            f.label(4, O[1] + L, 36, 158, "손잡이와 핀", "start")
            f.label(0, O[1] + L + LK, -30, 166, "잠금 꼬치", "end")
            f.label(-13, O[1] + L + 2, -30, 150, "고리", "end")
            f.label(-10, O[1] + 22, -30, 130, "크랭크 팔", "end")
            f.label(4, O[1] + 27, 40, 134, "구동 크랭크", "start")
            f.label(-9, O[1], -30, 104, "굴대 빗장", "end")
            f.label(30, 86, 40, 96, "받침판", "start")
            f.arc_arrow(*O, 36, 200, 330)
            f.text(0, 54, "함께", "s")
        else:
            px, py = pol(L, drv, O)
            f.label(px, py, -52, 34, "핀", "end")
            f.label(0, O[1] - L - LK, 34, 22, "잠금 꼬치", "start")
            f.label(12, O[1] - L + 8, 28, 60, "고리(90도 돌림)", "start")
            f.arc_arrow(*O, L + 22, 200, 236)
            f.text(-56, 66, "핀만 돌아요", "s")
    f.text(1050, 78, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "middle", px=True)
    f.at(970, 560, 2.5)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    d = all_solids(90, 90, CLOSED)
    for k in (*PEG_NAMES.values(), "굴대 꼬치", "손잡이 꼬치", "잠금 꼬치", "받침판", "팔", "고리", "구동 크랭크", "굴대 빗장"):
        f.path(side(d[k]), *COL.get(k, SKC), 0.9, 0.75)
    f.label(52, O[1] + L, 58, 140, "손잡이", "start")
    f.label(28, O[1] + 34, 44, 128, "구동 크랭크", "start")
    f.label(7, O[1] + 30, 44, 116, "크랭크 팔", "start")
    f.label(32, O[1] - 3, 44, 90, "굴대 빗장", "start")
    f.label(2, 74, 44, 70, "받침판", "start")
    K.notes(f, 596, ["● 막힘에서는 핀이 홈의 벽에 막혀 고리를 밀어요. 두 크랭크가 함께 돌아요.", "● 잠금 꼬치를 뽑고 고리를 90도 돌린 뒤 다시 꽂으면 열림이에요. 팔은 아래로 늘어져 쉬고 핀은 홈을 지나가요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1180, 760)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    s = 2.6

    def put(m, cx, cy, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 1.3, b[5] - 0.2, 2.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * s + 42 + 15 * i, tx, "s", "middle", px=True)
    put(base_make(), 210, 230, "받침판", [f"굴대 통 지름 {2 * TUBE_R:g}, 높이 {HEAD_TOP:g}", "꼬치 구멍 넷"])
    put(arm_make(), 560, 170, "크랭크 팔", [f"축에서 돌기까지 {L:g}, 큰 구멍 지름 {2 * (DT + CLR):g}", f"돌기 지름 {2 * BOSS:g}(끝에 귀 둘), 잠금 구멍은 막힌 구멍"])
    put(ring_make(), 930, 170, "홈 있는 고리", [f"지름 {2 * R:.1f}, 홈 폭 {2 * H_CH:.1f}, 높이 {G1 - G0:.1f}", "잠금 구멍 둘, 가운데에 열쇠 홈 둘"])
    put(drv_make(), 560, 460, "구동 크랭크", [f"축에서 핀까지 {L:g}, 핀 지름 {2 * PIN_R:g}", f"통 바깥 지름 {2 * DT:g}, 안 지름 {2 * (TUBE_R + CLR):g}, 높이 {B1 - D0:.1f}"])
    put(cap_make(), 930, 460, "굴대 빗장", [f"길이 {2 * CAP_R:.1f}, 폭 {2 * CAP_HW:.1f}, 두께 {CAP_T:g}"])
    K.notes(g, 700, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.", "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    c = {k: front(m) for k, m in all_solids(90, 90, CLOSED).items()}
    o = {k: front(m) for k, m in all_solids(-90, -122, OPEN).items()}
    pegs, sks = list(H_ANCH), list(H_ANCH) + [H_O]
    base = [c["받침판"], circ(TUBE_R, O)]
    armc = [c["팔"], c["고리"], arcs(90, CLOSED)]
    opn = base + [o["팔"], o["고리"], arcs(-90, OPEN), o["구동 크랭크"], o["굴대 빗장"], o["손잡이 꼬치"]]
    dn = {k: front(m) for k, m in all_solids(-90, -90, CLOSED).items()}
    pt = pol(L, -90, O)
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, sk=pegs),
        dict(cap=T[2], new=armc, spin=[(O[0], O[1] + L, R + 5, 200, 120)], text=[(46, 24, "책상에서")]),
        dict(cap=T[3], new=[c["잠금 꼬치"]], old=armc, text=[(46, 24, "책상에서")]),
        dict(cap=T[4], new=[c["구동 크랭크"], circ(PIN_R, pol(L, 90, O))], old=armc + [c["잠금 꼬치"]], text=[(46, 24, "책상에서")]),
        dict(cap=T[5], new=[c["구동 크랭크"], c["굴대 빗장"]] + horns(), old=base + armc + [c["잠금 꼬치"]], sk=[H_O], sk_old=pegs, arrows=[(O[0] - 40, O[1], O[0] - 15, O[1])],
             stack=[("뒤판", 6.0, "board"), ("받침판", Z_BASE, "old"), ("틈", D0 - Z_BASE, "gap"), ("구동 크랭크 통", B1 - D0, "new"), ("틈", CAP0 - B1, "gap"), ("빗장", CAP_T, "new")],
             stack_title="굴대 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[6], new=[c["손잡이 꼬치"]], old=base + armc + [c["잠금 꼬치"], c["구동 크랭크"], c["굴대 빗장"]], sk_old=sks, spin=[(*O, 40, 200, 330)]),
        dict(cap=T[7], new=[arcs(-90, OPEN), o["잠금 꼬치"]], old=opn, sk_old=sks, spin=[(*pt, R + 5, 60, -30), (*O, L + 20, 180, 225)]),
        dict(cap=T[8], new=[arcs(-90, CLOSED), dn["잠금 꼬치"]], old=base + [dn[k] for k in ("팔", "고리", "구동 크랭크", "굴대 빗장", "손잡이 꼬치")], sk_old=sks, spin=[(*pt, R + 5, -30, 60)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("D", "R"), rows=(1, 15), per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요.", "3, 4, 5단계는 판 위에 그렸지만 책상에서 해요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, st, mv = GUIDE["steps"], statics(), movers(90, 90, CLOSED)
    pr = lambda f_, m: dict(kind="print", file=f"176-{f_}.stl", solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-32, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"])] + [dict(kind="skewer", len=SK_AN, at=h, solid=st[n]) for h, n in PEG_NAMES.items()]),
        dict(text=T[2], add=[pr("arm", mv["팔"]), pr("ring", mv["고리"])]),
        dict(text=T[3], add=[dict(kind="skewer", len=SK_LOCK, at="잠금", solid=mv["잠금 꼬치"])]),
        dict(text=T[4], add=[pr("driver", mv["구동 크랭크"])]),
        dict(text=T[5], add=[pr("bar", st["굴대 빗장"]), dict(kind="skewer", len=SK_O, at=H_O, solid=st["굴대 꼬치"])]),
        dict(text=T[6], add=[dict(kind="skewer", len=SK_HAN, at="손잡이", solid=mv["손잡이 꼬치"])]),
        dict(text=T[7], add=[]),
        dict(text=T[8], add=[]),
    ])
