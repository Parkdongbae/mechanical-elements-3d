# 211 간헐 회전 기어 — 큰 바퀴의 둘레 일부에만 이가 있어, 바퀴가 계속 돌아도 피니언(상자의 20이 기어)은 한 바퀴 돌고 쉰다.
# 쉬는 동안 바퀴의 이 없는 테(잠금 테)가 피니언 쪽 오목한 자물쇠 면을 감싸 피니언이 못 돈다.
# 바퀴의 핀이 피니언의 안내 조각을 치면 피니언이 돌기 시작하고, 곧 바퀴의 이가 이어 받아 피니언을 꼭 한 바퀴 돌린다.
# 설계표: docs/mm507-sheets/211.md (자물쇠 = 기어 바로 앞 층, 안내 조각 = 그 앞 층 — 같은 판이면 피니언 이가 테에 부딪쳐서)
# 층(빔 앞면에서): 기어 층 8~15.8 / 자물쇠 층 16~23.8 / 안내 층 24~30. 핀은 상자의 레고 핀(자물쇠 판에 꽂아 안내 층으로 나옴).
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
from draw import *  # noqa: F401,F403

NO = 211
NAME = "간헐 회전 기어"

M = 1.0
NW, NPN = 44, 20            # 바퀴 이 자리 수, 피니언(상자 20이 기어) 이 수
D = M * (NW + NPN) / 2      # 32 = 4칸 (9칸 빔 3번·7번 구멍)
PW = 360.0 / NW             # 바퀴 한 칸 8.18°
RATIO = NW / NPN            # 2.2
NT = 18                     # 바퀴 이 수(이 0 … 17)
BL = 0.25                   # 이 두께에서 뺀 틈(상자 기어와 헐겁게)
R_PLAIN = 20.0              # 기어 층의 이 없는 곳 반지름(피니언 이끝 21 에서 1 띄움)
R_DISC = 23.5               # 자물쇠 층 원판 반지름(이끝 23 을 받쳐 뽑기 좋게)
PR = 7.5                    # 피니언 자물쇠 판 반지름
DEPTH = 2.5                 # 자물쇠 오목면 깊이
R_BAND = D - PR + DEPTH     # 잠금 테 반지름 26.8
CLR = 0.2
R_PIN = 18.8                # 핀 자리(바퀴 중심에서)
SR = 2.4
HUB_G = 7.7                 # 안내 조각 허브 반지름(자물쇠 판보다 커서 판이 처지지 않음)
GUIDE_T = 6.0
AXLE_R = 2.56

# ── 3D 짜임(틀 좌표 mm: x 오른쪽, y 뒤(앞 = −y), z 위. 위 2D 평면의 (x, y) → (x, z), 바퀴 축 = 원점) ──
# 전에는 가로 9칸 빔 하나뿐이라 서지 못하고 바퀴가 빔 아래로 바닥까지 내려갔다 → 세운 5×7 틀(긴 변이 가로)의 윗변을 축 받침으로 쓴다.
# 윗변 1번(피니언 축)·5번(바퀴 축)은 앞뒤로 뚫린 구멍(사이 32 mm 그대로). 틀 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂고
# 7칸 빔 둘을 앞뒤로 눕혀 발로 쓴다. 틀 y 0~8, 앞면 y 0 에서 앞으로: 기어 층 0~7.8 / 자물쇠 층 8~15.8 / 안내 층 15.8~21.8.
FR_T = H.THICK
FRAME = H.Frame("frame5x7", at=(-4 * STUD, FR_T / 2, -4 * STUD), i="+z", j="+x")   # 윗변 1번 = (−32, 4, 0), 5번 = (0, 4, 0)
FRAME_BOT = -4 * STUD - FR_T / 2                     # 틀 아랫면 −36
FOOT_N = (2, 6)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = FR_T / 2
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)       # 7칸 빔 끝 구멍 y −36 ~ 12 (핀 = 앞에서 6번째 구멍)
FOOT_TOP = FRAME_BOT
FOOT_Z = FOOT_TOP - FR_T / 2
FLOOR = FOOT_TOP - FR_T                              # 바닥 −44
Y_WHEEL = (-2 * T, 0.0)                              # 바퀴: 이 층(뒤) 0 ~ −7.8, 자물쇠 층 −7.8 ~ −15.6
Y_G20 = (-FR_T, 0.0)                                 # 20이 기어(피니언)
Y_LG = (-FR_T - T - GUIDE_T, -FR_T)                  # 자물쇠 판(뒤 7.8) + 안내 조각(앞 6)
Y_RBUSH = (FR_T, 2 * FR_T)                           # 틀 뒤 부시
AX_P = (2 * FR_T, 2 * FR_T - 5 * STUD)               # 피니언 축 5칸: 뒤 부시 뒤끝 16 ~ −24
Y_G12 = (-2 * T - FR_T, -2 * T)                      # 손잡이 12이 기어
AX_W = (2 * FR_T, 2 * FR_T - 5 * STUD)               # 바퀴 축 5칸: 16 ~ −24 (전 6칸은 8 mm 남아 5칸으로)
X_P = -D


def _pol(r, a):
    return (r * math.cos(math.radians(a)), r * math.sin(math.radians(a)))


# ── 기어 ───────────────────────────────────────────
@lru_cache(None)
def pinion_prof():
    return CM.involute_gear(NPN, M)


@lru_cache(None)
def wheel_gear_body():
    """바퀴 기어 층(로컬): 이 k(가운데 각 k·PW, k = 0 … NT−1)만 남기고 나머지는 반지름 R_PLAIN"""
    full = CM.involute_gear(NW, M, s=math.pi * M / 2 - BL)
    keep = [Polygon([(0, 0), _pol(30, (k - 0.5) * PW), _pol(30, k * PW), _pol(30, (k + 0.5) * PW)]) for k in range(NT)]
    teeth = full.intersection(unary_union(keep).buffer(0.001))
    return unary_union([teeth, Point(0, 0).buffer(R_PLAIN, 180)])


def pin_ang():
    """핀의 로컬 각: 이 있는 부분 맨 앞 이(NT−1) 보다 한 칸 앞"""
    return NT * PW + 1.0


def phi_lin(theta):
    """이가 물려 돌 때 피니언 각(시계 −): 이 0 이 중심선(180°)에 올 때 피니언 이골이 0° 를 봄"""
    return 9.0 - RATIO * (theta - 180.0)


def W_at(g, theta):
    return rot(g, theta)


def Pn_at(g, phi):
    return mv(rot(g, phi), -D, 0)


def _over(parts_w, parts_p):
    return sum(a.intersection(b).area for a, b in zip(parts_w, parts_p))


def _push(wl, pl_of, phi, step=0.1, lim=12.0):
    """wl: 바퀴 쪽 층별 모양, pl_of(phi): 피니언 쪽 층별 모양. 겹치면 피니언을 시계(−)로 겹치지 않을 만큼만 민다"""
    if _over(wl, pl_of(phi)) < 1e-5:
        return phi, False
    m = 0.0
    while m < lim:
        m += step
        if _over(wl, pl_of(phi - m)) < 1e-5:
            lo, hi = m - step, m
            for _ in range(12):
                mm = (lo + hi) / 2
                if _over(wl, pl_of(phi - mm)) < 1e-5:
                    hi = mm
                else:
                    lo = mm
            return phi - hi, False
    return phi, True


@lru_cache(None)
def teeth_only():
    """이만 있을 때: 맨 앞 이가 오기 전부터 피니언을 이 법칙대로 두고 돌려, 마지막 이가 놓는 바퀴 각과 피니언 각"""
    wg = wheel_gear_body()
    t0 = 180.0 - (NT - 1) * PW - 6.0
    phi = phi_lin(t0) + 1.0   # 조금 늦게 두면 첫 이가 밀어 맞춘다
    log = []
    th = t0
    while th <= 180.0 + 20:
        phi, _ = _push([W_at(wg, th)], lambda p: [Pn_at(pinion_prof(), p)], phi)
        log.append((th, phi))
        th += 0.25
    ph_end = log[-1][1]
    # 피니언이 멈춘 바퀴 각 = 이 법칙으로 그 각에 이르는 바퀴 각(마지막 이가 놓는 때)
    return 180.0 + (9.0 - ph_end) / RATIO, ph_end


def cycle():
    """(바퀴가 핀으로 치기 시작하는 각 θs, 쉬는 피니언 각 φr, 마지막 이가 놓는 각 θr)"""
    th_r, ph_r = teeth_only()
    th_s = th_r - NPN * PW     # 피니언 한 바퀴 = 바퀴 20칸
    return th_s, ph_r, th_r


# ── 자물쇠 층 ───────────────────────────────────────
MARGIN = 16.0   # 잠금 테 끝과 「피니언이 도는 구간」 사이 여유(바퀴 각)


@lru_cache(None)
def band_range():
    """잠금 테의 로컬 각 범위 [b0, b1]: 피니언이 서 있는 동안만 피니언 쪽(180°)을 덮는다"""
    th_s, ph_r, th_r = cycle()
    b1 = 180.0 - (th_r + MARGIN)
    b0 = 180.0 - (th_s + 360.0 - MARGIN)
    return b0, b1


@lru_cache(None)
def wheel_lock_body():
    b0, b1 = band_range()
    band = Polygon([(0, 0)] + [_pol(R_BAND, a) for a in np.linspace(b0, b1, 200)])
    return unary_union([Point(0, 0).buffer(R_DISC, 180), band])


def wheel_lock_plan():
    return wheel_lock_body().difference(unary_union([P.cross_hole(), P.round_hole(*_pol(R_PIN, pin_ang()))]))


@lru_cache(None)
def plate_body():
    """피니언 자물쇠 판(피니언 로컬). 쉬는 각 φr 에서 오목면이 바퀴(+x)를 본다"""
    _, ph_r, _ = cycle()
    c = _pol(D, -ph_r)
    return Point(0, 0).buffer(PR, 120).difference(Point(*c).buffer(R_BAND + CLR, 240))


# ── 안내 층 ─────────────────────────────────────────
def pin_world(theta):
    return Point(*_pol(R_PIN, pin_ang() + theta)).buffer(SR, 32)


def _pin_in_pinion(theta, phi):
    """피니언 좌표로 옮긴 핀"""
    return rot(mv(pin_world(theta), D, 0), -phi)


@lru_cache(None)
def guide_body():
    """안내 조각 = 허브 + 팔. 팔은 핀이 치기 시작하는 자리 둘레의 덩어리에서, 핀이 지나가는 자리
    (치기 전: 피니언이 섬 / 친 뒤: 피니언이 이 법칙대로 돎)를 틈만큼 덜어 낸 것 → 핀이 꼭 θs 에 닿아 이 법칙대로 민다"""
    th_s, ph_r, th_r = cycle()
    th_s += 360.0
    pc = _pin_in_pinion(th_s, ph_r).centroid
    ang = math.degrees(math.atan2(pc.y, pc.x))
    r = math.hypot(pc.x, pc.y)
    blob = unary_union([LineString([(0, 0), _pol(r + 3.0, ang)]).buffer(5.0, 24),
                        rot(LineString([(0, 0), _pol(r + 3.0, ang)]).buffer(5.0, 24), -14)])
    sweep = []
    for t in np.arange(th_s - 70.0, th_s, 0.5):
        sweep.append(_pin_in_pinion(t, ph_r))
    for t in np.arange(th_s, th_s + 40.0, 0.25):
        sweep.append(_pin_in_pinion(t, ph_r - RATIO * (t - th_s)))
    arm = blob.difference(unary_union(sweep).buffer(0.25, 16))
    g = unary_union([Point(0, 0).buffer(HUB_G, 96), arm])
    g = max(polys(g), key=lambda p: p.area if p.contains(Point(0, 0)) else 0)
    return Polygon(g.exterior)


def guide_plan():
    return guide_body().difference(P.cross_hole())


def _mir(g):
    """가로축(y → −y) 거울. 두 출력 부품은 뽑을 때 윗면이 끼우면 뒤(틀 쪽)를 보므로, 앞에서 본 설계 평면의 거울 꼴로 뽑아야
    끼웠을 때 앞에서 설계대로 보인다(2026-12-10 고침: 전에는 그대로 뽑아 거울 꼴이 되었음)."""
    return affinity.scale(g, 1, -1, origin=(0, 0))


@lru_cache(None)
def _wheel_make():
    """자물쇠 층을 바닥에 두고 뽑는다(그 위에 기어 층). 핀 구멍은 자물쇠 층에만. 평면은 거울 꼴(_mir)"""
    return CM.layers([(_mir(wheel_lock_plan()), 0, T), (_mir(wheel_gear_body().difference(P.cross_hole())), T - 0.01, 2 * T)])


@lru_cache(None)
def _pinion_part_make():
    """안내 층을 바닥에 두고 뽑는다(그 위에 자물쇠 판 — 허브 원 안에 들어가 처짐 없음). 평면은 거울 꼴(_mir)"""
    return CM.layers([(_mir(guide_plan()), 0, GUIDE_T), (_mir(plate_body().difference(P.cross_hole())), GUIDE_T - 0.01, GUIDE_T + T)])


# 뽑은 자세(u, v, w; w = 쌓는 쪽) → 끼운 자세: 바닥(w 0)이 앞, 윗면이 뒤. (u, v, w) → (u, w + y0, −v) — 돌림(거울 아님)
_BACK_UP = [[1, 0, 0], [0, 0, 1], [0, -1, 0]]


def wheel_at(theta):
    """바퀴가 theta°(앞에서 볼 때 반시계 +) 돈 자세, 틀 좌표"""
    return _wheel_make().rotate((0, 0, -theta)).transform(CM.mat(_BACK_UP, (0.0, Y_WHEEL[0], 0.0)))


def lockguide_at(phi):
    return _pinion_part_make().rotate((0, 0, -phi)).transform(CM.mat(_BACK_UP, (X_P, Y_LG[0], 0.0)))


PARTS = [
    dict(file="211-wheel.stl", label="이가 일부만 난 바퀴(잠금 테·핀 구멍)", count=1, make=_wheel_make, probe=None),
    dict(file="211-lock-guide.stl", label="자물쇠 판 + 안내 조각(피니언 축에)", count=1, make=_pinion_part_make, probe=None),
]

GUIDE = dict(
    principle="큰 바퀴는 둘레의 일부에만 이가 있어요. 이가 있는 부분이 지나가는 동안 피니언(20이 기어)이 꼭 한 바퀴 돌고, 나머지 동안은 바퀴의 이 없는 테(잠금 테)가 "
              "피니언 축의 오목한 자물쇠 면을 감싸서 피니언이 못 돌아요. 바퀴의 핀이 안내 조각을 치면 피니언이 다시 돌기 시작해요.",
    lego=[("frame5x7", 1, "받침(세움, 긴 변이 가로)"), ("beam7", 2, "발(틀 밑에 앞뒤로)"), ("gear20", 1, "피니언"), ("pin", 3, "바퀴의 핀 1, 발 2"),
          ("axle5", 2, "바퀴 축·피니언 축"), ("bush", 2), ("gear12", 1, "손잡이")],
    steps=[
        "5×7 틀(검정)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~7번이고, 홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 위아래로 뚫린 옆 구멍이에요. "
        "아랫변 2번·6번에 핀(검정)을 아래에서 꽂고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 두 핀에 끼워 발로 써요.",
        "틀 윗변 1번 구멍에 5칸 축(연회색), 5번 구멍에 5칸 축(연회색)을 뒤에서 꽂고, 틀 뒤로 나온 끝에 부시(연회색)를 하나씩 끼워요. 두 축 사이는 32 mm(4칸)예요.",
        "1번 축에 20이 기어(황갈색)를 끼우고, 이어서 자물쇠 판 + 안내 조각을 자물쇠 판이 기어 쪽(안내 조각이 앞)을 보게 끼워요.",
        "5번 축에 바퀴를 이가 난 층이 틀 쪽(20이 기어와 같은 높이)을 보게 끼워요. 잠금 테가 자물쇠 판의 오목한 곳에 들어가게 피니언 축을 돌려 맞춰요. 바퀴 자물쇠 층의 둥근 구멍에 핀(검정)을 앞에서 꽂아 반이 앞으로 나오게 해요.",
        "5번 축 앞 끝에 12이 기어(검정)를 끼워 손잡이로 써요. 앞에서 볼 때 반시계로 돌려요.",
    ],
    ask=["바퀴가 한 바퀴 도는 동안 피니언은 몇 바퀴 돌까요? 피니언이 쉬는 동안 바퀴는 몇 도쯤 돌까요?",
         "핀과 안내 조각이 없으면 어떻게 될까요? 바퀴의 첫 이가 피니언에 잘 들어갈까요?"],
    note="바퀴는 자물쇠 층(넓은 원판)을 바닥에 두고 뽑아요(그 위에 이 난 층이 쌓임). 자물쇠 판 + 안내 조각은 안내 조각을 바닥에 두고 뽑아요. 지지대는 필요 없어요. "
         "두 부품 모두 뽑을 때 위였던 면이 틀 쪽(뒤)을 보게 끼워요. 그래서 STL 은 앞에서 본 그림의 위아래를 뒤집은 꼴이에요.",
    common=[],
    simplify=["피니언은 상자의 20이 기어를 그대로 쓰고, 오목한 자물쇠 판과 안내 조각만 뽑아서 같은 축에 끼워요(책은 피니언 이 16개).",
              "책은 자물쇠(오목면·이 없는 테)를 이와 같은 판에 그렸지만, 같은 판이면 피니언 이가 테에 부딪쳐 한 바퀴를 돌 수 없어요. 그래서 자물쇠를 기어 바로 앞 층에, 안내 조각을 그 앞 층에 두었어요(설계표와 같음).",
              f"바퀴 이는 {NT}개(이 자리 44칸 가운데)이고, 핀이 이 한 칸쯤을 먼저 밀어 피니언이 꼭 한 바퀴(20칸) 돌아요.",
              "핀은 바퀴 둘레보다 안쪽(중심에서 18.8 mm)에 있어요. 레고 핀이 굵어서 둘레에 두면 자물쇠 판과 부딪쳐요.",
              "피니언이 돌기 시작하는 순간과 멈추는 순간 앞뒤로는 잠금 테가 아직·이미 비켜나 있어 피니언이 잠깐 잠기지 않아요(그동안 아무것도 밀지 않아 그대로 서 있음 — 설계표와 같음).",
              "손잡이(12이 기어)와 받침 틀·발은 책에 없는 것을 더했어요. 바퀴가 바닥에 닿지 않게 세운 5×7 틀의 윗변을 축 받침으로 써요."],
)


# ── 계산 ─────────────────────────────────────────────
def _wheel_layers(theta):
    return [W_at(wheel_gear_body(), theta), W_at(wheel_lock_body(), theta), pin_world(theta)]


def _pinion_layers(phi):
    return [Pn_at(pinion_prof(), phi), Pn_at(plate_body(), phi), Pn_at(guide_body(), phi)]


@lru_cache(None)
def simulate(turns=2, step=1.0):
    """바퀴를 반시계로 돌린다. 처음: 피니언은 쉬는 각, 바퀴는 핀이 치기 70° 전. [(θ, φ)], 걸림"""
    th_s, ph_r, th_r = cycle()
    th = th_s - 70.0
    phi = ph_r + 720.0
    out, jam = [], False
    end = th + 360.0 * turns
    while th <= end:
        phi, j = _push(_wheel_layers(th), _pinion_layers, phi)
        jam = jam or j
        out.append((th, phi))
        th += step
    return tuple(out), jam


def play(th, phi):
    wl = _wheel_layers(th)
    res = []
    for s in (1, -1):
        lo, hi = 0.0, 10.0
        if _over(wl, _pinion_layers(phi + s * hi)) < 1e-5:
            res.append(hi)
            continue
        for _ in range(18):
            m = (lo + hi) / 2
            if _over(wl, _pinion_layers(phi + s * m)) > 1e-5:
                hi = m
            else:
                lo = m
        res.append(lo)
    return tuple(res)


def check():
    th_s, ph_r, th_r = cycle()
    log, jam = simulate()
    t0 = log[0][0]
    ph = dict(log)
    turns = [(ph[t0 + 360.0 * k] - ph[t0 + 360.0 * (k + 1)]) / 360.0 for k in range(2)]
    mv_ = [(t - t0) % 360 for (t, p), (tt, pp) in zip(log[1:], log[:-1]) if abs(p - pp) > 1e-7]
    run = (max(mv_) - min(mv_)) if mv_ else 0
    # 이가 물리는 동안 피니언이 이 법칙에서 벗어난 정도
    dev = [abs(((p - phi_lin(t)) + 9) % 18 - 9) for t, p in log if th_s + 360 + 3 * PW < t < th_r + 360 - PW]
    # 잠긴 동안 헐거움
    lock_t = [t for t in np.arange(th_r + 360 + MARGIN + 14, th_s + 720 - MARGIN - 14, 20.0)]
    pls = [play(t, ph[min(ph, key=lambda x: abs(x - t))]) for t in lock_t]
    pl = max(max(x) for x in pls) if pls else 99
    g = guide_body()
    tip = CM.tip_thickness(NW, M, s=math.pi * M / 2 - BL)
    return [
        ("바퀴 한 바퀴에 피니언 꼭 한 바퀴(두 바퀴째까지)", all(abs(x - 1.0) < 0.004 for x in turns), " / ".join(f"{x:.4f} 바퀴" for x in turns)),
        ("걸림 없음(기어·자물쇠·핀 세 층 모두)", not jam, "걸림 없음" if not jam else "걸림"),
        ("피니언이 도는 바퀴 각(나머지는 쉼)", 150 < run < 185, f"{run:.1f}° 돌고 {360 - run:.1f}° 쉼"),
        ("이가 물리는 동안 피니언이 이 법칙(−2.2배)대로 감", max(dev) < 3.0 if dev else False, f"벗어남 최대 {max(dev) if dev else 0:.2f}°"),
        ("잠긴 동안 피니언 헐거움(양쪽 2.5° 안)", pl < 2.5, f"최대 {pl:.2f}° (바퀴 각 {len(lock_t)}곳)"),
        ("핀이 치기 시작하는 바퀴 각 / 마지막 이가 놓는 각", True, f"{th_s % 360:.1f}° / {th_r % 360:.1f}°(잠금 테 {band_range()[0] % 360:.0f}°~{band_range()[1] % 360:.0f}°)"),
        ("기어 층 이 없는 곳 ~ 피니언 이끝", D - R_PLAIN - (NPN / 2 + 1) >= 0.8, f"{D - R_PLAIN - (NPN / 2 + 1):.2f} mm"),
        ("자물쇠 층 원판 ~ 도는 자물쇠 판", D - R_DISC - PR >= 0.8, f"{D - R_DISC - PR:.2f} mm"),
        ("핀 ~ 안내 조각 허브(핀이 지나갈 때)", D - R_PIN - SR - HUB_G >= 0.5, f"{D - R_PIN - SR - HUB_G:.2f} mm"),
        ("살 두께: 핀 구멍 ~ 원판 가장자리 / 오목면 ~ 십자 구멍", R_DISC - R_PIN - P.PIN_D / 2 >= 2.0 and plate_body().exterior.distance(P.cross_hole()) >= 2.0,
         f"{R_DISC - R_PIN - P.PIN_D / 2:.2f} / {plate_body().exterior.distance(P.cross_hole()):.2f} mm"),
        ("살 두께: 안내 조각(2 mm 보다 얇은 곳 넓이) / 바퀴 이끝 두께", thin_area(g) < 1.0 and tip > 0.4, f"{thin_area(g):.2f} mm² / {tip:.2f} mm"),
    ] + rows3d(log)


# ═════════════ 3D: 세운 틀·발·축·출력 부품(solids.py) ═════════════
def lock_pose():
    """단계 그림 자세: 잠긴 자세(바퀴 = 마지막 이가 놓고 100° 더, 피니언 = 쉬는 각)"""
    th_s, ph_r, th_r = cycle()
    return th_r + 100.0, ph_r


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return [("피니언 축(5칸)", ("윗변", 1), "y"), ("바퀴 축(5칸)", ("윗변", 5), "y")] + [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N]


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


def solids3d(th, phi):
    import solids as SD
    out = [("틀", SD.frame(FRAME))] + _feet()
    out += [("피니언 축", SD.axle((X_P, AX_P[0], 0), (X_P, AX_P[1], 0))), ("바퀴 축", SD.axle((0, AX_W[0], 0), (0, AX_W[1], 0))),
            ("피니언 뒤 부시", SD.tube((X_P, Y_RBUSH[0], 0), (X_P, Y_RBUSH[1], 0), 3.6)),
            ("바퀴 뒤 부시", SD.tube((0, Y_RBUSH[0], 0), (0, Y_RBUSH[1], 0), 3.6)),
            ("20이 기어", SD.tube((X_P, Y_G20[0], 0), (X_P, Y_G20[1], 0), NPN / 2 - 1.25)),
            ("12이 기어", SD.tube((0, Y_G12[0], 0), (0, Y_G12[1], 0), 12 / 2 - 1.25))]
    px, pz = _pol(R_PIN, pin_ang() + th)
    out += [("바퀴 핀", SD.cylinder((px, -2 * T + T, pz), (px, -2 * T - T, pz), 2.4)),
            ("바퀴", wheel_at(th)), ("자물쇠 판 + 안내 조각", lockguide_at(phi))]
    return out


ALLOWED3 = {("바퀴 축", "바퀴"), ("피니언 축", "자물쇠 판 + 안내 조각"), ("20이 기어", "바퀴")}   # 십자 구멍 / 이 물림(2D 로 따로 봄)


def _slice_y(m, y):
    """입체를 y = 상수 면으로 잘라 앞에서 본 (x, z) 평면 모양"""
    cs = m.transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, -1, 0]], (0.0, 0.0, 0.0))).slice(-y)
    g = Polygon()
    for p in cs.to_polygons():         # 바깥 둘레·구멍 둘레가 섞여 나오므로 겹칠 때마다 뒤집음(짝홀)
        if len(p) >= 3:
            g = g.symmetric_difference(Polygon(p).buffer(0))
    return g


def rows3d(log):
    import solids as SD
    bad, worst, n = [], 0.0, 0
    th0, ph0 = lock_pose()
    poses = [(th0, ph0)] + [log[i] for i in range(0, len(log), max(1, len(log) // 6))]
    for k, (th, phi) in enumerate(poses):
        sol = solids3d(th, phi)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                if k > 0 and i < len(sol) - 3 and j < len(sol) - 3:
                    continue          # 멈춘 부품끼리는 첫 자세에서만
                a, b = sol[i][0], sol[j][0]
                if (a, b) in ALLOWED3 or (b, a) in ALLOWED3:
                    continue
                v, hit = SD.overlap(sol[i][1], sol[j][1])
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a}↔{b} {v:.2f}(자세 {k + 1})")
    # 끼운 자세가 설계 평면 그대로인지(거울 아님): 자물쇠 층 가운데를 잘라 앞에서 본 모양 ↔ 2D 설계
    cut = _slice_y(wheel_at(th0), -T - T / 2)
    want = W_at(wheel_lock_plan(), th0)
    mir = want.symmetric_difference(cut).area
    cut2 = _slice_y(lockguide_at(ph0), -FR_T - T - GUIDE_T / 2)
    want2 = Pn_at(guide_plan(), ph0)
    mir2 = want2.symmetric_difference(cut2).area
    wb = wheel_at(th0).bounding_box()
    zmin = min(wb[2], -(NPN / 2 + 1))
    sq_p = [("bush", *Y_RBUSH), ("frame", 0.0, FR_T), ("gear20", *Y_G20), ("lockguide", *Y_LG)]
    sq_w = [("bush", *Y_RBUSH), ("frame", 0.0, FR_T), ("wheel", *Y_WHEEL), ("gear12", *Y_G12)]
    def fit(sq, ax):
        top, end = max(q[2] for q in sq), min(q[1] for q in sq)
        gaps = all(abs(sq[i][1] - sq[i + 1][2]) < 0.25 for i in range(len(sq) - 1))
        return gaps and abs(top - ax[0]) < 1e-9 and ax[1] <= end + 1e-9 and end - ax[1] <= STUD
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    front = min(Y_G12[0], Y_LG[0])
    xs = [x for x in FOOT_X]
    return [
        FRAME.check_row(inserts(), "축은 틀 윗변의 앞뒤로 뚫린 구멍에, 발 핀은 아랫변의 위아래로 뚫린 옆 구멍에"),
        ("레고·출력 부품끼리 겹치지 않음(입체, 잠긴 자세 + 도는 동안 여섯 자세)", not bad,
         "; ".join(bad[:6]) if bad else f"짝 {n}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("끼운 출력 부품이 앞에서 설계 평면 그대로(거울 꼴 아님)", mir < 2.0 and mir2 < 2.0, f"자물쇠 층 어긋난 넓이 {mir:.2f} mm², 안내 조각 {mir2:.2f} mm²"),
        ("피니언 축 5칸: 뒤 부시 → 틀 → 20이 기어 → 자물쇠 판 + 안내 조각", fit(sq_p, AX_P), f"축 y {AX_P[0]:.0f} ~ {AX_P[1]:.0f}, 앞 끝 부품 {Y_LG[0]:.1f}"),
        ("바퀴 축 5칸: 뒤 부시 → 틀 → 바퀴 → 12이 기어", fit(sq_w, AX_W), f"축 y {AX_W[0]:.0f} ~ {AX_W[1]:.0f}, 앞 끝 부품 {Y_G12[0]:.1f}"),
        ("축이 빠지지 않음: 두 축 모두 틀 뒤 부시와 앞 부품(기어·출력 부품)이 틀을 사이에 두고 잡음", True, "뒤 부시 y 8~16, 앞은 20이 기어·바퀴가 틀 앞면에 닿음"),
        ("바퀴·기어가 발·바닥에 안 닿음", zmin - FOOT_TOP >= 3.0, f"가장 낮은 곳 z {zmin:.1f}, 발 빔 윗면 {FOOT_TOP:.0f}, 바닥 {FLOOR:.0f}"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음", f0 <= front - 4.0 and f1 >= FR_T + 4.0 and xs[0] - 3.6 < X_P + 10 and xs[1] + 3.6 > 0,
         f"발 y {f0:.1f} ~ {f1:.1f}(가장 앞 부품 {front:.1f}), 발 x {xs[0]:.0f}·{xs[1]:.0f}(피니언 x {X_P:.0f}, 바퀴 x 0 — 무게 가운데가 두 발 사이)"),
        ("발 핀 길이 = 발 빔 + 틀 아랫변", True, "2칸 핀 16 mm = 8 + 8"),
    ]


# ── 그림 ─────────────────────────────────────────────
def _scene(f, th, phi, title, note):
    fr, bot, left, right, top = frame(7, 5, FRAME.hole("아랫변", 1)[0], FRAME.hole("아랫변", 1)[2])
    f.lego(fr, "frame5x7", 0.35, 0.9, dash="4 2")
    for x in FOOT_X:            # 발(앞에서 본 7칸 빔 끝모습, 틀 밑)
        f.lego(box(x - 3.6, FLOOR, x + 3.6, FOOT_TOP), "beam7", 0.35, 0.9, dash="4 2")
    pts = top
    f.printed(W_at(wheel_lock_body(), th), 0.4, "hp", 0.8)
    f.printed(W_at(wheel_gear_body(), th), 0.9, "hp2", 1.0)
    f.lego(Pn_at(pinion_prof(), phi), "gear20", 0.85, 0.8)
    f.printed(Pn_at(plate_body(), phi), 1.0, "hp", 1.3)
    f.printed(Pn_at(guide_body(), phi), 0.55, "hp2", 1.0, dash="3 2")
    f.lego(pin_world(th), "pin", 1.0, 0.9)
    f.axle(0, 0, th, key="axle5")
    f.axle(-D, 0, phi, key="axle5")
    hole_numbers(f, pts, dy=5.0)
    f.arc_arrow(0, 0, 31, 30, 80)
    f.text(-D / 2, FLOOR - 7, title, "t")
    f.text(-D / 2, FLOOR - 13, note, "s")


def draw():
    out = []
    th_s, ph_r, th_r = cycle()
    f = Fig(820, 540)
    f.text(20, 32, "211 간헐 회전 기어 — 바퀴 1개, 자물쇠 판 + 안내 조각 1개 뽑기 + 상자 20이 기어(피니언)", "h", "start", px=True)
    f.at(200, 250, 4.3)
    f.printed(wheel_lock_plan(), 0.45)
    f.printed(wheel_gear_body().difference(P.cross_hole()), 0.95, "hp2", 1.1)
    cross_mark(f, 0, 0)
    round_mark(f, *_pol(R_PIN, pin_ang()))
    b0, b1 = band_range()
    f.label(*_pol(22.5, 5 * PW), 30, 44, f"이 {NT}개(모듈 1, 이 자리 44칸)", "start")
    f.label(*_pol(R_BAND - 1, (b0 + b1) / 2), 18, -40, f"잠금 테(반지름 {R_BAND:.1f}, 자물쇠 층)", "start")
    f.label(*_pol(R_PIN, pin_ang()), -40, 40, "핀 구멍(레고 핀)", "start")
    f.text(0, -R_BAND - 7, "앞(자물쇠 층)에서 본 바퀴. 이 난 층은 뒤", "s")
    f.at(620, 210, 6.5)
    f.printed(guide_plan(), 0.95, "hp2", 1.1)
    f.printed(plate_body().difference(P.cross_hole()), 0.7, "hp", 1.3)
    cross_mark(f, 0, 0)
    f.label(*_pol(PR - 2.6, -ph_r), 13, -9, "오목한 자물쇠 면", "start")
    gx, gy = guide_body().representative_point().coords[0]
    f.label(gx, gy, -6, 20, "안내 조각(앞 층)", "end")
    f.text(4, -19, f"자물쇠 판(반지름 {PR}) + 안내 조각(두께 {GUIDE_T:.0f})", "s")
    notes(f, 450, [
        f"오목한 자물쇠 면 = 잠금 테와 같은 원(반지름 {R_BAND:.1f} + 틈 {CLR}). 쉬는 동안 잠금 테가 그 안을 미끄러지며 지나가 피니언을 잡는다.",
        "안내 조각의 앞면은 핀이 지나가는 자리를 계산으로 깎은 곡면이다: 핀이 닿는 순간부터 피니언이 이와 같은 빠르기(바퀴의 2.2배)로 돈다.",
        "피니언 축 차례(틀 쪽부터): 20이 기어 → 자물쇠 판 → 안내 조각. 두 부품 모두 그림은 앞에서 본 모습이라, 뽑을 때 위에서 보면 위아래가 뒤집혀 보여요(윗면이 틀 쪽).",
    ])
    out.append(f.save("211-parts.svg", "211 간헐 회전 기어 부품 그림"))

    log, _ = simulate()
    ph = dict(log)
    f = Fig(860, 660)
    f.text(20, 32, "211 조립 — 세운 5×7 틀 윗변 1번에 피니언, 5번에 바퀴(축 사이 32 mm). 안내 조각은 점선", "h", "start", px=True)
    t_lock = th_r + 360 + 100
    k1 = min(ph, key=lambda x: abs(x - t_lock))
    f.at(250, 200, 3.2)
    _scene(f, k1, ph[k1], "잠긴 자세", "잠금 테가 오목한 면을 감싸 피니언이 못 돈다")
    t_hit = th_s + 360 + 2
    k2 = min(ph, key=lambda x: abs(x - t_hit))
    f.at(640, 200, 3.2)
    _scene(f, k2, ph[k2], "핀이 안내 조각을 치는 자세", "피니언이 돌기 시작, 곧 이가 이어 받는다")
    y = notes(f, 440, [
        "1) 5×7 틀(검정)을 긴 변이 아래로 세우고 아랫변 2번·6번에 핀을 아래로, 7칸 빔 둘을 앞뒤로 눕혀 발로.  2) 바퀴의 핀 구멍에 핀(검정).",
        "3) 틀 윗변 1번에 5칸 축(연회색), 5번에 5칸 축(연회색)을 뒤에서 꽂고 뒤 끝에 부시.  4) 1번에 20이 기어 → 자물쇠 판 + 안내 조각.  5) 5번에 바퀴(이 난 층이 틀 쪽) → 12이 기어 손잡이.",
        "바퀴를 반시계로 돌리면 피니언은 시계로 한 바퀴 돌고, 바퀴가 나머지를 도는 동안 쉰다.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "바퀴", "1개", wheel_lock_body()), ("print", "자물쇠 판 + 안내 조각", "1개", guide_body())])
    out.append(f.save("211-assembly.svg", "211 간헐 회전 기어 조립 그림"))
    return out
