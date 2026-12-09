# 212 제네바 스톱 — 손가락 바퀴 A 가 한 바퀴 돌 때마다 핀이 별 바퀴 B 의 홈 하나에 들어가 B 를 한 칸(72°) 민다.
# 사이에는 A 의 둥근 잠금 원판이 B 의 오목한 옆면을 받쳐 B 가 서 있다. B 의 옆면 다섯 중 하나(a~b)는 볼록해서
# 그 옆면이 A 쪽으로 오려 하면 A 의 원판에 걸려 A 가 더 못 돈다 → 감을 수 있는 바퀴 수가 정해진다(시계 태엽).
# 설계표: docs/mm507-sheets/212.md. 여기서는 핀이 홈에 비스듬하지 않게(접선으로) 들어가는 보통 제네바 비율로 만들었다.
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
from draw import *  # noqa: F401,F403

NO = 212
NAME = "제네바 스톱"

D = 5 * STUD                      # 두 축 사이 40 (9칸 빔 2번·7번 구멍)
NSL = 5                           # 홈 5개(72°)
HALF = 180.0 / NSL                # 36°
RF = D * math.sin(math.radians(HALF))   # 핀이 도는 반지름 23.51(핀이 홈에 접선으로 들어감)
SR = 2.4                          # 핀(레고 핀) 반지름
SLOT_W = 2 * SR + 0.5             # 홈 폭
RE = D * math.cos(math.radians(HALF))   # 핀이 홈에 들어가는 자리(B 중심에서) 32.36
RBO = math.hypot(RE, SLOT_W / 2) + 0.3  # 별 바퀴 바깥 반지름
SLOT_BOT = D - RF - SR - 0.6      # 홈 바닥(B 중심에서)
RL = 15.5                         # A 잠금 원판 반지름
CLR = 0.3
CONVEX = 4                        # 볼록한 옆면(a~b)의 번호
BOSS_H = 1.5                      # 빔과 띄우는 허브 높이(핀 끝이 빔에 닿지 않게)
AXLE_R = 2.56

# ── 3D 짜임(틀 좌표 mm: x 오른쪽, y 뒤(앞 = −y), z 위. 위 2D 평면의 (x, y) → (x, z), A 축 = 원점) ──
# 전에는 가로 9칸 빔 하나뿐이라 서지 못하고 B 가 빔 아래로 바닥까지 내려갔다 → 세운 5×7 틀(긴 변이 가로)의 윗변 앞에 9칸 빔을 겹쳐 댄다.
# 빔 3~9번 구멍 = 틀 윗변 1~7번(빔 1·2번은 틀 왼쪽 밖). A 축 = 빔 2번(틀 밖), B 축 = 빔 7번 = 윗변 5번(앞뒤로 뚫린 구멍).
# 빔 ↔ 틀은 빔 3번·9번(윗변 1번·7번)에 2칸 핀. 틀 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂고 7칸 빔 둘을 앞뒤로 눕혀 발.
FR_T = H.THICK
BEAM_X = [-STUD + STUD * k for k in range(9)]        # 9칸 빔 구멍 1~9번 x (y −8~0, z 0)
FRAME = H.Frame("frame5x7", at=(BEAM_X[2], FR_T / 2, -4 * STUD), i="+z", j="+x")   # 윗변 1번 = 빔 3번 (8, 4, 0)
BEAM_PINS = (3, 9)                                   # 빔 ↔ 틀 핀(빔 번호)
FRAME_BOT = -4 * STUD - FR_T / 2                     # −36
FOOT_N = (2, 6)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = FR_T / 2
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)
FOOT_TOP = FRAME_BOT
FOOT_Z = FOOT_TOP - FR_T / 2
FLOOR = FOOT_TOP - FR_T                              # −44
Y_BEAM = (-FR_T, 0.0)
Y_AB = (-FR_T - BOSS_H, -FR_T)                       # A·B 허브(빔 쪽)
Y_LOCK = (Y_AB[0] - T, Y_AB[0])                      # A 잠금 원판 = B 별 판 층
Y_FING = (Y_LOCK[0] - T, Y_LOCK[0])                  # A 손가락 판
Y_G12 = (Y_FING[0] - FR_T, Y_FING[0])                # A 앞 12이 기어 손잡이
Y_BBUSH = (Y_LOCK[0] - FR_T, Y_LOCK[0])              # B 앞 부시
Y_RB_A = (0.0, FR_T)                                 # A 뒤 부시(빔 바로 뒤, 틀 왼쪽 밖)
Y_RB_B = (FR_T, 2 * FR_T)                            # B 뒤 부시(틀 뒤)
AX_A = (FR_T, FR_T - 6 * STUD)                       # A 축 6칸 8 ~ −40
AX_B = (2 * FR_T, 2 * FR_T - 6 * STUD)               # B 축 6칸 16 ~ −32 (빔 + 틀을 지나서 전 5칸보다 한 칸 긺)


def _pol(r, a):
    return (r * math.cos(math.radians(a)), r * math.sin(math.radians(a)))


@lru_cache(None)
def star_body():
    """별 바퀴 B(로컬). 옆면 k 의 가운데가 180°+72°k, 홈은 옆면 사이(180°±36°+72°k). β = 0 이면 옆면 0 이 A(왼쪽)를 본다"""
    g = Point(0, 0).buffer(RBO, 240)
    cuts = []
    for k in range(NSL):
        sa = 180.0 + HALF + 72.0 * k
        slot = unary_union([LineString([_pol(SLOT_BOT, sa), _pol(RBO + 2, sa)]).buffer(SLOT_W / 2, 24, cap_style=2),
                            Point(*_pol(SLOT_BOT, sa)).buffer(SLOT_W / 2, 32)])
        cuts.append(slot)
        fa = 180.0 + 72.0 * k
        if k != CONVEX:
            cuts.append(Point(*_pol(D, fa)).buffer(RL + CLR, 180))
    return g.difference(unary_union(cuts))


def star_plan():
    return star_body().difference(P.cross_hole())


def ab_points():
    """볼록한 옆면 a~b 의 두 끝(로컬)"""
    fa = 180.0 + 72.0 * CONVEX
    w = math.degrees(math.asin((SLOT_W / 2) / RBO))
    return _pol(RBO, fa - HALF + w), _pol(RBO, fa + HALF - w)


@lru_cache(None)
def lock_body():
    """A 잠금 원판(로컬, 핀 쪽 = 0°): 원 − 핀 쪽 파냄(B 의 끝이 지나가는 자리)"""
    relief = Point(D, 0).buffer(RBO + 1.5, 180)   # B 의 끝이 핀을 따라 돌며 지나가는 자리 + 틈
    return Point(0, 0).buffer(RL, 180).difference(relief)


def finger_body():
    """손가락 판(앞 층): 허브 원 + 핀까지 팔"""
    arm = Polygon([(0, -5.0), (RF, -4.6), (RF, 4.6), (0, 5.0)])
    return unary_union([Point(0, 0).buffer(RL, 180), arm, Point(RF, 0).buffer(4.6, 48)])


def pin_local():
    return Point(RF, 0).buffer(SR, 32)


@lru_cache(None)
def _A_make():
    fp = finger_body().difference(unary_union([P.cross_hole(), P.round_hole(RF, 0)]))
    lk = lock_body().difference(P.cross_hole())
    boss = Point(0, 0).buffer(6.0, 48).difference(P.cross_hole())
    return CM.layers([(fp, 0, T), (lk, T - 0.01, 2 * T), (boss, 2 * T - 0.01, 2 * T + BOSS_H)])


@lru_cache(None)
def _B_make():
    boss = Point(0, 0).buffer(6.0, 48).difference(P.cross_hole())
    return CM.layers([(star_plan(), 0, T), (boss, T - 0.01, T + BOSS_H)])


# 뽑은 자세(u, v, w; w = 쌓는 쪽) → 끼운 자세: 바닥(w 0)이 앞, 윗면(허브)이 뒤(빔 쪽). (u, v, w) → (u, w + y0, −v) — 돌림(거울 아님).
# 윗면이 뒤라 앞에서 보면 뽑은 평면의 거울 꼴이 보인다. A 는 가로축(핀 쪽 선) 대칭, B 는 볼록 옆면 가운데 선(AXIS_B) 대칭이라
# 거울 꼴 = 돌린 꼴이어서 STL 을 그대로 뽑아도 된다(check 의 「거울 대칭」 줄에서 넓이로 확인). 끼운 각은 그 선으로 맞춘다.
_BACK_UP = [[1, 0, 0], [0, 0, 1], [0, -1, 0]]
AXIS_B = 180.0 + 72.0 * CONVEX


def A_at3(alpha):
    """A 가 alpha°(앞에서 반시계 +, 핀 방향) 돈 자세, 틀 좌표"""
    return _A_make().rotate((0, 0, -alpha)).transform(CM.mat(_BACK_UP, (0.0, Y_FING[0], 0.0)))


def B_at3(beta):
    return _B_make().rotate((0, 0, -beta - 2 * AXIS_B)).transform(CM.mat(_BACK_UP, (D, Y_LOCK[0], 0.0)))


PARTS = [
    dict(file="212-finger-wheel.stl", label="손가락 바퀴 A(잠금 원판 + 손가락 판)", count=1, make=_A_make, probe=None),
    dict(file="212-star.stl", label="별 바퀴 B(홈 5개, 볼록 옆면 a~b)", count=1, make=_B_make, probe=None),
]

GUIDE = dict(
    principle="손가락 바퀴 A 가 한 바퀴 돌 때마다 핀이 별 바퀴 B 의 홈에 들어가 B 를 한 칸(72도) 밀어요. 그 사이에는 A 의 둥근 원판이 B 의 오목한 옆면을 받쳐 B 가 서 있어요. "
              "B 의 옆면 하나(a~b)는 볼록해서, 그 면이 A 쪽으로 오면 A 의 원판에 걸려 A 를 더 돌릴 수 없어요. 그래서 시계 태엽을 너무 많이 감지 않게 막아요.",
    lego=[("frame5x7", 1, "받침(세움, 긴 변이 가로)"), ("beam9", 1, "축 받침(틀 윗변 앞)"), ("beam7", 2, "발(틀 밑에 앞뒤로)"),
          ("pin", 5, "손가락 핀 1, 빔 ↔ 틀 2, 발 2"), ("axle6", 2, "A 축·B 축"), ("bush", 3), ("gear12", 1, "손잡이")],
    steps=[
        "5×7 틀(검정)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~7번이고, 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 위아래로 뚫린 옆 구멍이에요. "
        "아랫변 2번·6번에 핀(검정)을 아래에서 꽂고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 두 핀에 끼워 발로 써요.",
        "틀 윗변 1번·7번 구멍에 핀(검정)을 앞에서 꽂고, 9칸 빔(검정)을 윗변 앞에 대어 빔 3번·9번 구멍을 두 핀에 끼워요. 빔 구멍은 왼쪽부터 1~9번이고, 빔 1·2번은 틀 왼쪽 밖으로 나와요.",
        "빔 2번 구멍에 6칸 축(빨강)을 뒤에서 꽂고 빔 바로 뒤에 부시(연회색)를 끼워요. 빔 7번 구멍(틀 윗변 5번과 겹침)에는 6칸 축을 틀 뒤에서 빔까지 꽂고 틀 뒤에 부시를 끼워요. 두 축 사이는 40 mm(5칸)예요.",
        "7번 축에 별 바퀴 B 를 작은 허브가 빔 쪽을 보게 끼우고, 앞에 부시를 끼워요.",
        "손가락 바퀴 A 의 손가락 끝 구멍에 핀(검정)을 꽂아 잠금 원판 쪽(뒤)으로 나오게 하고, 2번 축에 A 를 작은 허브가 빔 쪽(잠금 원판이 B 와 같은 높이, 손가락 판이 앞)을 보게 끼워요. "
        "오목한 옆면 하나가 A 의 원판에 기대게 B 를 맞춰요. 볼록한 a~b 옆면은 그 바로 위(왼쪽 위)에 오게 해요(여기서 한쪽으로 약 2바퀴 반, 반대쪽으로 약 1바퀴 반 감겨요).",
        "2번 축 앞에 12이 기어(검정)를 끼워 손잡이로 써요. 한쪽으로 끝까지 돌려 멈추면, 거꾸로 돌려 반대쪽 끝까지 몇 바퀴인지 세어 봐요.",
    ],
    ask=["A 를 몇 바퀴 돌리면 멈추나요? 오목한 옆면 수와 어떤 관계가 있을까요?",
         "볼록한 옆면 a~b 를 오목하게 깎으면 어떻게 될까요?"],
    note="A 는 손가락 판(넓은 쪽)을 바닥에 두고 뽑아요(잠금 원판과 허브가 위로 쌓임). B 는 별 판을 바닥에 두고 뽑아요. 지지대는 필요 없어요.",
    common=[],
    simplify=["책의 손가락은 B 와 같은 판에 있지만, 손가락 판은 앞 층에 두고 끝의 핀(레고 핀)만 B 의 층으로 내렸어요(같은 판이면 손가락 목이 홈 모서리에 걸려요 — 설계표와 같음).",
              "핀이 홈에 비스듬히 부딪치지 않고 부드럽게 들어가도록 보통 제네바 비율(핀 반지름 = 축 사이 × sin 36°)로 했어요. 그래서 책보다 A 의 원판이 작고 B 가 커요.",
              "손잡이·받침 빔, 빔과 띄우는 작은 허브는 책에 없는 것을 더했어요. 바퀴 수 표시등(설계표의 화면 모델)은 만들지 않았어요.",
              "B 가 바닥에 닿지 않고 서 있게, 세운 5×7 틀(발 둘)의 윗변 앞에 9칸 빔을 겹쳐 대어 축 받침으로 써요. 틀 구멍은 홀수 번만 앞뒤로 뚫려 있어 B 축은 윗변 5번을 지나요."],
)


def beta_of(alpha):
    """A 각 alpha(핀 방향, 반시계 +) → B 각(시계로 72°씩). 접선 제네바 식(멈춤은 따로 찾는다)"""
    j = math.floor((alpha + 180.0) / 360.0)
    ar = alpha - 360.0 * j
    lim = 90.0 - HALF
    if ar <= -lim:
        return -72.0 * j
    if ar >= lim:
        return -72.0 * (j + 1)
    px, py = RF * math.cos(math.radians(ar)), RF * math.sin(math.radians(ar))
    phi = math.degrees(math.atan2(py, px - D)) % 360.0
    return -72.0 * j + (phi - (180.0 + HALF))


def A_parts(alpha):
    return rot(unary_union([lock_body(), pin_local()]), alpha)


def B_at(beta):
    return mv(rot(star_body(), beta), D, 0)


@lru_cache(None)
def stops(step=0.5):
    """앞으로(반시계)·뒤로 돌려 처음 닿는 A 각. 시작은 alpha = 180(핀이 B 반대쪽), 옆면 0 이 A 를 봄"""
    out = []
    for sgn in (1, -1):
        a = 180.0
        while abs(a - 180.0) < 360 * 6:
            if A_parts(a).intersection(B_at(beta_of(a))).area > 1e-4:
                break
            a += sgn * step
        out.append(a)
    return tuple(out)


def check():
    fwd, back = stops()
    turns = (fwd - back) / 360.0
    gmin = 9e9
    for a in np.arange(back + 2, fwd - 2, 2.0):
        gmin = min(gmin, A_parts(a).distance(B_at(beta_of(a))))
    # 잠긴 동안 B 를 흔들어 본다
    pl = []
    for a in (180.0, 540.0):
        b0 = beta_of(a)
        for s in (1, -1):
            lo, hi = 0.0, 5.0
            for _ in range(18):
                m = (lo + hi) / 2
                if A_parts(a).intersection(B_at(b0 + s * m)).area > 1e-6:
                    hi = m
                else:
                    lo = m
            pl.append(lo)
    st = star_body()
    tips = thin_area(st)
    ch = P.cross_hole()
    return [
        ("A 한 바퀴에 B 한 칸(72°)", abs(beta_of(540) - beta_of(180) + 72) < 1e-6, f"{beta_of(180) - beta_of(540):.1f}°"),
        ("양 끝 멈춤 사이 A 바퀴 수(오목 옆면 4곳 → 약 4바퀴)", 3.5 < turns < 4.6, f"{turns:.2f} 바퀴 (앞 끝 {fwd:.1f}°, 뒤 끝 {back:.1f}°)"),
        ("멈춤 사이 A·핀과 B 가 겹치지 않음(가장 가까운 거리)", gmin > 0.05, f"{gmin:.2f} mm"),
        ("잠긴 동안 B 헐거움(양쪽 1° 안)", max(pl) < 1.0, f"최대 {max(pl):.2f}°"),
        ("핀 ~ 홈 바닥(가장 깊이 들어갈 때)", D - RF - SR - SLOT_BOT >= 0.5, f"{D - RF - SR - SLOT_BOT:.2f} mm"),
        ("살 두께: B 끝(2 mm 보다 얇은 곳 넓이) / 홈 바닥 ~ 십자 구멍", tips < 1.5 and SLOT_BOT - SLOT_W / 2 - P.AX_LEN / 2 >= 2.0,
         f"{tips:.2f} mm² / {SLOT_BOT - SLOT_W / 2 - P.AX_LEN / 2:.2f} mm"),
        ("살 두께: A 잠금 원판(파냄 바닥 ~ 십자 구멍)", lock_body().exterior.distance(ch) >= 2.0, f"{lock_body().exterior.distance(ch):.2f} mm"),
        ("살 두께: 핀 구멍 둘레", 4.6 - P.PIN_D / 2 >= 2.0, f"{4.6 - P.PIN_D / 2:.2f} mm"),
        ("B ~ A 축(축 반지름 2.56)", D - RBO > AXLE_R + 2.0, f"{D - RBO:.2f} mm"),
    ] + rows3d(fwd, back)


# ═════════════ 3D: 세운 틀·빔·발·축·출력 부품(solids.py) ═════════════
def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return ([(f"빔 {n}번 ↔ 틀 핀", (BEAM_X[n - 1], FR_T / 2, 0.0), "y") for n in BEAM_PINS] + [("B 축(6칸)", (D, FR_T / 2, 0.0), "y")]
            + [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N])


def _beam9():
    import solids as SD
    m = SD.box((BEAM_X[0] - 3.6, Y_BEAM[0], -3.6), (BEAM_X[-1] + 3.6, Y_BEAM[1], 3.6))
    for x in BEAM_X:
        m = m - SD.cylinder((x, Y_BEAM[0] - 1, 0), (x, Y_BEAM[1] + 1, 0), 2.45)
    return m


def _feet():
    import solids as SD
    out = []
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, FOOT_TOP - STUD), (x, FOOT_YC, FOOT_TOP + STUD), 2.4)))
        bm = SD.box((x - 3.6, FOOT_Y[0] - 3.6, FLOOR), (x + 3.6, FOOT_Y[1] + 3.6, FOOT_TOP))
        for k in range(7):
            y = FOOT_Y[0] + STUD * k
            bm = bm - SD.cylinder((x, y, FLOOR - 1), (x, y, FOOT_TOP + 1), 2.45)
        out.append((f"발 7칸 빔 x{x:.0f}", bm))
    return out


def solids3d(alpha):
    import solids as SD
    b = beta_of(alpha)
    out = [("틀", SD.frame(FRAME)), ("9칸 빔", _beam9())] + _feet()
    out += [(f"빔 {n}번 핀", SD.cylinder((BEAM_X[n - 1], -FR_T, 0), (BEAM_X[n - 1], FR_T, 0), 2.4)) for n in BEAM_PINS]
    out += [("A 축", SD.axle((0, AX_A[0], 0), (0, AX_A[1], 0))), ("B 축", SD.axle((D, AX_B[0], 0), (D, AX_B[1], 0))),
            ("A 뒤 부시", SD.tube((0, Y_RB_A[0], 0), (0, Y_RB_A[1], 0), 3.6)), ("B 뒤 부시", SD.tube((D, Y_RB_B[0], 0), (D, Y_RB_B[1], 0), 3.6)),
            ("B 앞 부시", SD.tube((D, Y_BBUSH[0], 0), (D, Y_BBUSH[1], 0), 3.6)), ("12이 기어", SD.tube((0, Y_G12[0], 0), (0, Y_G12[1], 0), 12 / 2 - 1.25))]
    px, pz = _pol(RF, alpha)
    out += [("손가락 핀", SD.cylinder((px, Y_FING[1] + T, pz), (px, Y_FING[1] - T, pz), 2.4)), ("A", A_at3(alpha)), ("B", B_at3(b))]
    return out


ALLOWED3 = {("A 축", "A"), ("B 축", "B")}   # 십자 구멍


def _slice_y(m, y):
    """입체를 y = 상수 면으로 잘라 앞에서 본 (x, z) 평면 모양"""
    cs = m.transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, -1, 0]], (0.0, 0.0, 0.0))).slice(-y)
    g = Polygon()
    for q in cs.to_polygons():        # 바깥 둘레·구멍 둘레가 섞여 나오므로 겹칠 때마다 뒤집음(짝홀)
        if len(q) >= 3:
            g = g.symmetric_difference(Polygon(q).buffer(0))
    return g


def rows3d(fwd, back):
    import solids as SD
    bad, worst, n = [], 0.0, 0
    poses = [180.0] + list(np.linspace(back + 3, fwd - 3, 7))
    for k, a in enumerate(poses):
        sol = solids3d(a)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                if k > 0 and i < len(sol) - 3 and j < len(sol) - 3:
                    continue          # 멈춘 부품끼리는 첫 자세에서만
                an, bn = sol[i][0], sol[j][0]
                if (an, bn) in ALLOWED3 or (bn, an) in ALLOWED3:
                    continue
                v, hit = SD.overlap(sol[i][1], sol[j][1])
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{an}↔{bn} {v:.2f}(A {a:.0f}°)")
    # 거울 대칭: 뽑은 평면의 거울 꼴 = 돌린 꼴
    symA = affinity.scale(finger_body(), 1, -1, origin=(0, 0)).symmetric_difference(finger_body()).area + \
        affinity.scale(lock_body(), 1, -1, origin=(0, 0)).symmetric_difference(lock_body()).area
    st = star_body()
    symB = affinity.scale(st, 1, -1, origin=(0, 0)).symmetric_difference(rot(st, -2 * AXIS_B, 0, 0)).area
    # 끼운 자세가 앞에서 2D 설계 그대로
    a0 = 180.0 + 37.0
    b0 = beta_of(a0)
    mA = _slice_y(A_at3(a0), sum(Y_LOCK) / 2).symmetric_difference(rot(lock_body().difference(P.cross_hole()), a0, 0, 0)).area
    hub = Point(D, 0).buffer(3.5, 32)      # 십자 구멍은 4겹 대칭이라 거울로 36° 돌아 끼워짐 — B 축은 B 와만 도니 상관없어 빼고 견줌
    mB = _slice_y(B_at3(b0), sum(Y_LOCK) / 2).difference(hub).symmetric_difference(mv(rot(star_body(), b0, 0, 0), D, 0).difference(hub)).area
    zmin = -max(RBO, RF + 4.6)
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    front = Y_G12[0]
    rb_gap = (FRAME.hole("윗변", 1)[0] - FR_T / 2) - 3.6      # A 뒤 부시 ↔ 틀 왼쪽 바깥 면(x)
    sqA = [("bush", *Y_RB_A), ("beam", *Y_BEAM), ("A", Y_FING[0], Y_AB[1]), ("gear12", *Y_G12)]
    sqB = [("bush", *Y_RB_B), ("frame", 0.0, FR_T), ("beam", *Y_BEAM), ("B", Y_LOCK[0], Y_AB[1]), ("bush", *Y_BBUSH)]
    def fit(sq, ax):
        top, end = max(q[2] for q in sq), min(q[1] for q in sq)
        gaps = all(abs(sq[i][1] - sq[i + 1][2]) < 0.25 for i in range(len(sq) - 1))
        return gaps and abs(top - ax[0]) < 1e-9 and ax[1] <= end + 1e-9 and end - ax[1] <= STUD
    return [
        FRAME.check_row(inserts(), "빔 핀·B 축은 틀 윗변의 앞뒤로 뚫린 구멍에, 발 핀은 아랫변의 위아래로 뚫린 옆 구멍에"),
        ("레고·출력 부품끼리 겹치지 않음(입체, A 여덟 자세)", not bad,
         "; ".join(bad[:6]) if bad else f"짝 {n}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("허브가 뒤(빔 쪽)라 거울 꼴로 보여도 같은 모양(A 가로축 대칭, B 볼록 옆면 가운데 선 대칭)", symA < 1.0 and symB < 1.0,
         f"A 거울 ↔ 그대로 {symA:.3f} mm², B 거울 ↔ {2 * AXIS_B % 360:.0f}° 돌린 것 {symB:.3f} mm²"),
        ("끼운 출력 부품이 앞에서 설계 평면 그대로", mA < 2.0 and mB < 2.0, f"A 잠금 원판 {mA:.2f} mm², B 별 판 {mB:.2f} mm² 어긋남"),
        ("A 축 6칸: 뒤 부시 → 빔 → A(허브·잠금 원판·손가락 판) → 12이 기어", fit(sqA, AX_A), f"축 y {AX_A[0]:.0f} ~ {AX_A[1]:.0f}, 앞 끝 부품 {Y_G12[0]:.1f}"),
        ("B 축 6칸: 뒤 부시 → 틀 → 빔 → B → 앞 부시(빔·틀 둘을 지나 전 5칸보다 한 칸 긺)", fit(sqB, AX_B), f"축 y {AX_B[0]:.0f} ~ {AX_B[1]:.0f}, 앞 끝 부품 {Y_BBUSH[0]:.1f}"),
        ("A 뒤 부시가 틀 왼쪽 바깥에서 돎(틀 테에 안 닿음)", rb_gap >= 0.2, f"틈 {rb_gap:.2f} mm"),
        ("B·A 가 발·바닥에 안 닿음", zmin - FOOT_TOP >= 2.0, f"가장 낮은 곳 z {zmin:.1f}, 발 빔 윗면 {FOOT_TOP:.0f}, 바닥 {FLOOR:.0f}"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음", f0 <= front - 4.0 and f1 >= FR_T + 4.0,
         f"발 y {f0:.1f} ~ {f1:.1f}(가장 앞 부품 {front:.1f}), 발 x {FOOT_X[0]:.0f}·{FOOT_X[1]:.0f}(A x 0, B x {D:.0f} — 무거운 B·틀이 두 발 사이)"),
        ("핀 길이: 빔 ↔ 틀 16 = 8 + 8, 발 핀 16 = 발 빔 8 + 틀 8", True, "2칸 핀 4개"),
    ]


def _scene(f, alpha, title, note, stop=False):
    fr, *_ = frame(7, 5, FRAME.hole("아랫변", 1)[0], FRAME.hole("아랫변", 1)[2])
    f.lego(fr, "frame5x7", 0.3, 0.9, dash="4 2")
    for x in FOOT_X:            # 발(앞에서 본 7칸 빔 끝모습, 틀 밑)
        f.lego(box(x - 3.6, FLOOR, x + 3.6, FOOT_TOP), "beam7", 0.3, 0.9, dash="4 2")
    bm, pts = beam(9, -8, 0)
    f.lego(bm, "beam9", 0.45, 0.9, dash="4 2")
    b = beta_of(alpha)
    f.printed(mv(rot(star_plan(), b), D, 0), 0.9)
    pa, pb = ab_points()
    f.path(mv(rot(LineString([pa, _pol(RBO, 180 + 72 * CONVEX), pb]).buffer(1.0), b), D, 0), C["red"], C["red"], 0.5)
    f.printed(rot(lock_body().difference(P.cross_hole()), alpha), 1.0, "hp2", 1.3)
    f.printed(rot(finger_body(), alpha), 0.35, "hp", 0.9, dash="3 2")
    f.lego(rot(pin_local(), alpha), "pin", 1.0, 0.9)
    f.axle(0, 0, alpha, key="axle6")
    f.axle(D, 0, b, key="axle5")
    hole_numbers(f, pts, dy=5.0)
    f.arc_arrow(0, 0, 30, alpha + 20, alpha + 70)
    f.text(D / 2, FLOOR - 7, title, "t")
    f.text(D / 2, FLOOR - 13, note, "s", color=C["red"] if stop else None)


def draw():
    out = []
    f = Fig(820, 520)
    f.text(20, 32, "212 제네바 스톱 — 손가락 바퀴 A 1개, 별 바퀴 B 1개 + 레고 핀 1개", "h", "start", px=True)
    f.at(250, 250, 4.2)
    f.printed(finger_body().difference(unary_union([P.cross_hole(), P.round_hole(RF, 0)])), 0.6)
    f.printed(lock_body().difference(P.cross_hole()), 1.0, "hp2", 1.3)
    cross_mark(f, 0, 0)
    round_mark(f, RF, 0)
    f.label(RF, 3, RF - 4, 22, f"핀 구멍(반지름 {RF:.1f} 자리)", "start")
    f.label(-RL * 0.7, RL * 0.7, -12, 28, f"잠금 원판 R{RL}(뒤 층)", "end")
    f.label(RL * 0.8, -6, 10, -26, "파냄(B 의 끝이 지나감)", "start")
    f.label(-6, -RL + 1, -18, -26, "손가락 판(앞 층)", "end")
    f.text(4, -36, "A: 손가락 판 7.8 + 잠금 원판 7.8 + 허브 1.5", "s")
    f.at(600, 235, 3.9)
    f.printed(star_plan())
    cross_mark(f, 0, 0)
    pa, pb = ab_points()
    f.path(LineString([pa, _pol(RBO, 180 + 72 * CONVEX), pb]).buffer(1.0), C["red"], C["red"], 0.5)
    f.text(pa[0] - 2, pa[1] + 3, "a", "t", color=C["red"])
    f.text(pb[0] + 3, pb[1] + 1, "b", "t", color=C["red"])
    f.label(*_pol(RBO - 6, 180 + HALF), -30, -40, "홈 5개", "end")
    f.label(*_pol(D - RL - CLR, 180), -40, 14, "오목한 옆면 4개", "end")
    f.label(*_pol(RBO, 180 + 72 * CONVEX), 12, 40, "볼록한 옆면 a~b(멈추개)", "start")
    f.text(0, -RBO - 8, f"B: 지름 {2 * RBO:.0f}, 두께 7.8 + 허브 1.5", "s")
    notes(f, 455, [
        f"핀이 도는 반지름 {RF:.1f} = 축 사이 40 × sin 36°: 핀이 홈 방향으로(접선으로) 들어가 부딪치지 않는다.",
        f"오목한 옆면 = A 의 잠금 원판(반지름 {RL})과 같은 원(틈 {CLR}). 볼록한 옆면은 B 의 바깥 원 그대로라 A 의 원판에 걸린다.",
    ])
    out.append(f.save("212-parts.svg", "212 제네바 스톱 부품 그림"))

    fwd, back = stops()
    f = Fig(860, 640)
    f.text(20, 32, "212 조립 — 세운 5×7 틀 윗변 앞의 9칸 빔 2번에 A, 7번(= 틀 윗변 5번)에 B. 손가락 판은 점선, 볼록 옆면 a~b 는 빨강", "h", "start", px=True)
    f.at(170, 200, 3.1)
    _scene(f, 360.0 + 10.0, "핀이 홈을 미는 자세", "A 한 바퀴에 B 한 칸(72°)")
    hole_tag(f, 0, 0, "2번", dx=0, dy=-12)
    hole_tag(f, D, 0, "7번", dx=0, dy=-12)
    f.at(560, 200, 3.1)
    _scene(f, fwd - 0.5, "끝까지 감은 자세", f"볼록 옆면이 원판에 걸려 멈춤({(fwd - back) / 360:.1f} 바퀴)", stop=True)
    y = notes(f, 430, [
        "1) 5×7 틀(검정)을 긴 변이 아래로 세우고 아랫변 2번·6번에 핀을 아래로, 7칸 빔 둘을 앞뒤로 눕혀 발로.  2) 윗변 1번·7번에 핀, 9칸 빔 3번·9번을 끼움(빔 1·2번은 틀 밖).",
        "3) 빔 2번에 6칸 축(뒤 부시), 빔 7번 = 윗변 5번에 6칸 축(틀 뒤 부시).  4) 7번에 B(허브가 빔 쪽) + 앞 부시.  5) A 손가락 끝에 핀을 뒤로, 2번에 A(허브가 빔 쪽) + 12이 기어 손잡이.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "손가락 바퀴 A", "1개", finger_body()), ("print", "별 바퀴 B", "1개", star_plan())])
    out.append(f.save("212-assembly.svg", "212 제네바 스톱 조립 그림"))
    return out
