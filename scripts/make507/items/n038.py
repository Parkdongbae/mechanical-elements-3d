# 038 일정·변속 기어 — 똑같은 바퀴 두 개가 세 구간으로 되어 있다. ① 둘레 약 235° 는 보통 원호 이(1 : 1, 일정),
# ② 약 31° 는 반지름이 긴 부채꼴, ③ 약 94° 는 허브 가까이의 짧은 반지름 이. 구동의 ② 가 피동의 ③ 을 밀면 피동이 3배 빠르고,
# 구동의 ③ 이 피동의 ② 를 밀면 1/3 로 느리다. 세 구간의 호 길이가 맞아 구동 한 바퀴에 피동도 정확히 한 바퀴.
# 설계표: docs/mm507-sheets/038.md 의 「사용자 지적 후 다시 만듦(Fable)」 절(중심 거리 1.2, 반지름 0.6 / 0.9 / 0.3,
# 원호 이 20개 자리, 긴·짧은 구간 4개 자리). 여기서는 중심 거리 48(6칸), 모듈 1.565 의 인벌류트 이.
# 앞 작업(wip/n038.py)은 끝 이를 덜어 「빠르기가 바뀌는 순간 피동이 아무 이에도 밀리지 않아 서 버림」으로 걸렸다.
# 223번과 같은 방법으로 다시 풀었다 — 빠르기 비(3·1·1/3)는 그대로 두고, 이 자리(첫 이를 피치의 1/4 에 둠)와
# 끝 이를 덜지 않고 모두 남긴 뒤, 구간이 바뀌는 앞뒤 ±10° 동안 두 바퀴가 지나는 자리를 서로 깎아(창성 깎기)
# 반지름이 바뀌는 계단 면이 상대 이에 걸리지 않게 했다. 검사는 피동을 「밀릴 때만 움직임(관성 없음)」으로 두 바퀴 넘게 돌린다.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 38
NAME = "일정·변속 기어"

CD = 6 * STUD                  # 중심 거리 48
R0, RB, RS = CD / 2, 0.75 * CD, 0.25 * CD   # 원호 24, 긴 부채꼴 36, 짧은 이 12 (설계표 0.6 / 0.9 / 0.3 의 40배)
N0, NS = 20, 4                 # 원호 이 자리 20, 긴·짧은 구간 이 자리 4
NT = N0 + 2 * NS
TAU = 2 * math.pi
AB = (R0 * TAU) / N0 / (RB / NS + (4 * R0) / N0)   # 긴 부채꼴 각 31.3°
AS = AB * RB / RS                                   # 짧은 구간 각 93.9°
A0 = TAU - AB - AS                                  # 원호 구간 각 234.8°
PITCH = R0 * A0 / N0                                # 이 간격(호 길이) 4.918
M = PITCH / math.pi                                 # 모듈 1.565
BL = 0.15                                           # 이 두께에서 뺀 틈
DELTA = 0.25                                        # 구동 이 = (k + 1/4) 피치, 피동 이 = (k + 3/4) 피치 자리
CUT_WIN, CUT_BUF = 10.0, 0.10                       # 구간이 바뀌는 곳 앞뒤 ±10°, 깎을 때 0.1 mm 더
BOUNDS = (0.0, math.degrees(AB), math.degrees(AB + A0))   # 구동 각: 3배→1배 끝, 1배 시작 … (도)
STEP = 0.25


def _inv(a):
    return math.tan(a) - a


@lru_cache(None)
def _tooth(rp):
    """피치 반지름 rp 인 곳의 인벌류트 이 하나(가운데가 각 0). 잇수가 정수가 아니어도 이 간격 = PITCH"""
    ap = math.radians(20)
    rb, s = rp * math.cos(ap), PITCH / 2 - BL
    ra, rf = rp + M, rp - 1.25 * M

    def psi(r):
        r = max(r, rb)
        return s / (2 * rp) + _inv(ap) - _inv(math.acos(min(1.0, rb / r)))
    radii = np.linspace(max(rf, rb), ra, 16)
    pol = lambda r, a: (r * math.cos(a), r * math.sin(a))  # noqa: E731
    pts = [pol(rf - 0.3, -psi(rb))] + [pol(r, -psi(r)) for r in radii]
    pa = psi(ra)
    pts += [pol(ra, t) for t in np.linspace(-pa, pa, 5)[1:-1]]
    pts += [pol(r, psi(r)) for r in radii[::-1]] + [pol(rf - 0.3, psi(rb))]
    return Polygon(pts).buffer(0)


def tip_width(rp):
    ap = math.radians(20)
    rb, s, ra = rp * math.cos(ap), PITCH / 2 - BL, rp + M
    return 2 * ra * (s / (2 * rp) + _inv(ap) - _inv(math.acos(rb / ra)))


def _rf(r):
    return r - 1.25 * M + 0.15


def _sec_drv(s):
    """구동 바퀴: 맞닿는 길이 s → (로컬 각, 반지름). 긴 부채꼴 → 원호 → 짧은 이 차례로 맞닿음(반시계로 돎)"""
    s %= NT * PITCH
    if s < NS * PITCH:
        return -s / RB, RB
    if s < (NS + N0) * PITCH:
        return -(AB + (s - NS * PITCH) / R0), R0
    return -(AB + A0 + (s - (NS + N0) * PITCH) / RS), RS


def _sec_dvn(s):
    """피동 바퀴: 짧은 이 → 원호 → 긴 부채꼴 차례(시계로 돎). 로컬 각 π 가 구동 쪽"""
    s %= NT * PITCH
    if s < NS * PITCH:
        return math.pi + s / RS, RS
    if s < (NS + N0) * PITCH:
        return math.pi + AS + (s - NS * PITCH) / R0, R0
    return math.pi + AS + A0 + (s - (NS + N0) * PITCH) / RB, RB


def _wedge(a0, a1, r):
    n = max(4, int(abs(a1 - a0) / 0.01))
    return Polygon([(0, 0)] + [(r * math.cos(a), r * math.sin(a)) for a in np.linspace(a0, a1, n)])


def _roots(driver):
    """이를 뺀 바퀴 몸통(구간마다 이뿌리 반지름의 부채꼴)"""
    if driver:
        return [_wedge(-AB, 0, _rf(RB)), _wedge(-(AB + A0), -AB, _rf(R0)), _wedge(-TAU, -(AB + A0), _rf(RS))]
    pi = math.pi
    return [_wedge(pi, pi + AS, _rf(RS)), _wedge(pi + AS, pi + AS + A0, _rf(R0)), _wedge(pi + AS + A0, pi + TAU, _rf(RB))]


@lru_cache(None)
def _raw(driver):
    root = _roots(driver)
    f, off = (_sec_drv, DELTA) if driver else (_sec_dvn, DELTA + 0.5)
    teeth = []
    for k in range(NT):
        a, r = f((k + off) * PITCH)
        teeth.append(rot(_tooth(r), math.degrees(a), 0, 0))
    return unary_union(root + teeth).buffer(0.01, 8).buffer(-0.01, 8)   # 부채꼴 이음매의 틈 메우기


def nominal(th):
    """구동 각 th(라디안, 반시계) → 피동 각(시계라 음수), 설계표의 식"""
    q = math.floor(th / TAU)
    t = th - q * TAU
    if t < AB:
        k = 3 * t
    elif t < AB + A0:
        k = AS + (t - AB)
    else:
        k = AS + A0 + (t - AB - A0) / 3
    return -(q * TAU + k)


def nom_deg(th_deg):
    return math.degrees(nominal(math.radians(th_deg)))


@lru_cache(None)
def wheels():
    """구간이 바뀌는 곳 앞뒤에서 두 바퀴가 설계표대로 돌 때 지나는 자리를 서로 깎는다(창성 깎기).
    (구동, 피동, 구동에서 깎은 넓이, 피동에서 깎은 넓이)"""
    A, B = _raw(True), _raw(False)
    sa, sb = [], []
    for b in BOUNDS:
        for th in np.arange(b - CUT_WIN, b + CUT_WIN + 1e-9, 0.25):
            ps = nom_deg(th)
            Bw, Aw = mv(rot(B, ps, 0, 0), CD, 0), rot(A, th, 0, 0)
            if Aw.intersection(Bw).area > 1e-6:
                sa.append(rot(Bw, -th, 0, 0))
                sb.append(rot(mv(Aw, -CD, 0), -ps, 0, 0))
    A2 = A.difference(unary_union(sa).buffer(CUT_BUF, 8)).buffer(-0.01).buffer(0.01)
    B2 = B.difference(unary_union(sb).buffer(CUT_BUF, 8)).buffer(-0.01).buffer(0.01)
    return A2, B2, A.area - A2.area, B.area - B2.area


def wheel_a():
    return wheels()[0]


def wheel_b():
    return wheels()[1]


def plan(w):
    return w.difference(P.cross_hole())


PARTS = [
    dict(file="038-wheel-driver.stl", label="구동 바퀴", count=1, make=lambda: CM.layers([(plan(wheel_a()), 0, T)]), probe=None),
    dict(file="038-wheel-driven.stl", label="피동 바퀴", count=1, make=lambda: CM.layers([(plan(wheel_b()), 0, T)]), probe=None),
]


def placed(th_deg, ps_deg=None):
    ps = nom_deg(th_deg) if ps_deg is None else ps_deg
    return rot(wheel_a(), th_deg, 0, 0), mv(rot(wheel_b(), ps, 0, 0), CD, 0)


def _ov(th, ps):
    a, b = placed(th, ps)
    return a.intersection(b).area


@lru_cache(None)
def push_run(turns=2.1, step=STEP, start=-25.0, lim=8.0):
    """피동은 밀릴 때만 돈다(관성 없음): 구동을 step 씩 반시계로 돌리고, 겹치면 피동을 시계로 겹치지 않을 만큼만 민다.
    거꾸로(반시계로) 밀어야 하거나 한 번에 lim 넘게 밀어야 하면 걸림. [(구동 각, 피동 각, 설계표보다 뒤처진 각)], 걸림, 한 걸음 최대"""
    th, ps = start, nom_deg(start)
    rows, jams, mx, d0 = [], [], 0.0, 0.1
    while th <= start + 360.0 * turns + 1e-9:
        if _ov(th, ps) > 1e-5:
            hi = max(d0, 0.02)
            while _ov(th, ps - hi) > 1e-5:
                hi *= 2
                if hi > lim:
                    break
            if hi > lim:
                jams.append(th)
            else:
                lo = 0.0
                for _ in range(11):
                    m = (lo + hi) / 2
                    if _ov(th, ps - m) > 1e-5:
                        lo = m
                    else:
                        hi = m
                ps -= hi
                mx, d0 = max(mx, hi), hi
        rows.append((th, ps, ps - nom_deg(th)))
        th = round(th + step, 6)
    return tuple(rows), tuple(jams), mx


GUIDE = dict(
    principle="두 바퀴는 똑같이 세 구간으로 되어 있어요. 원호 이끼리 물리면 1 : 1 로 같은 빠르기, 구동의 긴 부채꼴(반지름 36)이 피동의 짧은 이(반지름 12)를 "
              "밀면 피동이 3배 빨라지고, 구동의 짧은 이가 피동의 긴 부채꼴을 밀면 1/3 로 느려져요. 긴 반지름 + 짧은 반지름 = 원호 + 원호 = 두 축 사이(48)라서 "
              "늘 맞물리고, 세 구간의 이 간격이 같아서 구동이 한 바퀴 돌면 피동도 정확히 한 바퀴 돌아요.",
    lego=[("frame7x11", 1, "뒤판(가로로 세움)"), ("axle4", 2), ("bush", 3), ("gear12", 1, "손잡이"),
          ("pin", 2, "발"), ("beam7", 2, "발(뒤판 밑에 앞뒤로)")],
    steps=[
        "7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 윗변 구멍을 왼쪽부터 1~11번이라고 해요. 3번이 구동 축, 9번이 피동 축이에요(6칸 = 48 mm).",
        "아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 하고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 두 핀에 끼워 발로 써요.",
        "4칸 축(검정) 두 개를 뒤에서 부시를 끼워 윗변 3번·9번(앞뒤로 뚫린 구멍)에 꽂아요.",
        "구동 바퀴를 3번 축에, 피동 바퀴를 9번 축에 끼워요. 구동의 긴 부채꼴 가운데가 피동의 짧은 이 가운데와 두 축 사이에서 물리게 돌려 맞춰요(그림 왼쪽 자세).",
        "구동 축 앞에 12이 기어 손잡이, 피동 축 앞에 부시를 끼워요.",
        "손잡이를 반시계로 아주 천천히 돌려도 피동 바퀴가 걸리지 않고 빨라졌다 느려지는지 봐요.",
    ],
    ask=["구동이 한 바퀴 도는 동안 피동은 몇 바퀴 도나요? 빨라졌다 느려져도 왜 바퀴 수는 같을까요?",
         "긴 부채꼴의 반지름을 더 크게 하면 짧은 이의 반지름은 어떻게 되어야 할까요?"],
    note="두 바퀴 모두 그대로 눕혀 뽑아요(지지대 없음). 이가 작아서(모듈 1.57) 0.2 mm 층으로 뽑으면 좋아요.",
    common=[],
    simplify=["설계표의 해석(사용자 지적 후 다시 만든 것)대로 세 구간(원호 1 : 1, 긴 부채꼴 3배, 짧은 이 1/3배)과 각(31° · 235° · 94°)을 그대로 두었어요.",
              "설계표는 구간이 바뀔 때 부딪치지 않게 끝 이를 덜었지만, 그러면 바뀌는 순간 피동을 미는 이가 없어 손을 천천히 돌리면 피동이 서 버렸어요. "
              "그래서 끝 이를 모두 남기고, 첫 이를 이 간격의 1/4 자리에 두고, 구간이 바뀌는 앞뒤 ±10° 동안 두 바퀴가 지나는 자리만 서로 조금 깎았어요(이끝 모서리와 "
              "반지름이 바뀌는 계단 면). 바퀴마다 깎인 넓이는 약 18 mm² 예요.",
              "그래서 구간이 바뀌는 순간 피동이 설계표의 각보다 잠깐(많아야 약 4°) 뒤처졌다가 다시 따라잡아요. 아주 천천히 돌려도 걸리지 않아요(관성 없이 계산).",
              "책 그림의 두 중심을 잇는 연결대 대신 레고 틀이 두 축 거리를 잡아요. 손잡이는 12이 기어예요.",
              "세운 틀은 두께 8 mm 모서리로만 서면 넘어지므로, 틀 밑에 7칸 빔 두 개를 앞뒤로 눕혀 발로 달았어요."],
)

# ═════════════ 3D 자리(단계 그림·겹침 검사) ═════════════
# 단계 좌표: x 오른쪽(그림의 x), y 뒤, z 위(그림의 y). 구동 축 = 윗변 3번 = (0, ·, 0).
# 층(y): 손잡이·피동 부시 [−16, −8] → 두 바퀴 [−8, −0.2] → 세운 7×11 틀 [0, 8] → 뒤 부시 [8, 16]. 4칸 축 y −16 ~ 16.
# 세운 7×11 틀은 네 변 홀수 번만 앞뒤로 뚫려 있고 짝수 번은 옆 구멍이다(holes.py) — 아랫변 짝수 번은 위아래로 뚫려 발 핀을 꽂는다.
import holes as H
import solids as SD

FR_T = H.THICK
FRAME = H.Frame("frame7x11", at=(-16.0, FR_T / 2, -48.0), i="+z", j="+x")      # 긴 변을 아래로 세운 틀(구멍 축 = 앞뒤)
AX_Y = (-2 * FR_T, 2 * FR_T)                     # 4칸 축
WHEEL_Y = (-FR_T, -FR_T + T)                     # 바퀴(두께 7.8, 틀 앞면과 0.2 틈)
FRONT_Y = (-2 * FR_T, -FR_T)                     # 손잡이(12이 기어)·피동 앞 부시
BACK_Y = (FR_T, 2 * FR_T)                        # 뒤 부시
FRAME_BOT = -52.0
FOOT_N = (2, 10)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = FR_T / 2
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)      # 7칸 빔 끝 구멍(앞으로 다섯 칸, 뒤로 한 칸)
FOOT_TOP = FRAME_BOT
FOOT_Z = FOOT_TOP - 4.0
FOOT_PIN = (FOOT_TOP - STUD, FRAME_BOT + STUD)     # 발 핀(2칸): 발 빔 8 + 틀 아랫변 8
TH_SHOW = math.degrees(AB) / 2                    # 그림 자세: 긴 부채꼴이 짧은 이를 밂


def wheel3d(driver=True, th=TH_SHOW):
    """바퀴 입체(앞에서 본 평면 모양 × y 두께). 앞에서 본 (x, 그림 y) = 단계 (x, z)"""
    a, b = placed(th)
    g = plan(a) if driver else b.difference(mv(P.cross_hole(), CD, 0))
    m = CM.layers([(g, 0, T)])                   # 제 (u, v, w) → (u, WHEEL_Y[0] + T − w, v): 돌림(거울 아님)
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0.0, WHEEL_Y[0] + T, 0.0)))


def inserts():
    return [("구동 4칸 축", ("윗변", 3), "y"), ("피동 4칸 축", ("윗변", 9), "y")]


def feet_inserts():
    return [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N]


def _yax(x, y0, y1, r=2.4):
    return SD.cylinder((x, y0, 0.0), (x, y1, 0.0), r)


def solids3d(th=TH_SHOW):
    out = [("틀", SD.frame(FRAME))]
    for x, nm in ((0.0, "구동"), (CD, "피동")):
        out += [(f"{nm} 4칸 축", _yax(x, *AX_Y)), (f"{nm} 뒤 부시", SD.tube((x, BACK_Y[0], 0), (x, BACK_Y[1], 0), 3.6))]
    out += [("손잡이 12이 기어", SD.tube((0, FRONT_Y[0], 0), (0, FRONT_Y[1], 0), 6.8)),
            ("피동 앞 부시", SD.tube((CD, FRONT_Y[0], 0), (CD, FRONT_Y[1], 0), 3.6)),
            ("구동 바퀴", wheel3d(True, th)), ("피동 바퀴", wheel3d(False, th))]
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, FOOT_PIN[0]), (x, FOOT_YC, FOOT_PIN[1]), 2.4)))
        bm = SD.box((x - 3.6, FOOT_Y[0] - 3.6, FOOT_TOP - STUD), (x + 3.6, FOOT_Y[1] + 3.6, FOOT_TOP))
        for k in range(7):
            y = FOOT_Y[0] + STUD * k
            bm = bm - SD.cylinder((x, y, FOOT_TOP - STUD - 1), (x, y, FOOT_TOP + 1), 2.45)
        out.append((f"발 7칸 빔 x{x:.0f}", bm))
    return out


ALLOWED3 = {("구동 4칸 축", "구동 바퀴"), ("피동 4칸 축", "피동 바퀴")}   # 바퀴 십자 구멍에 꽂힌 축(입체는 둥근 축으로 어림)


def overlaps3d():
    sol = solids3d()
    bad, worst, n = [], 0.0, 0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, b = sol[i][0], sol[j][0]
            if (a, b) in ALLOWED3 or (b, a) in ALLOWED3:
                continue
            v, hit = SD.overlap(sol[i][1], sol[j][1])
            n += 1
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f}")
    return bad, worst, n


def rows3d():
    bad, worst, n = overlaps3d()
    low = -(RB + M)                               # 바퀴 가장 낮은 곳(긴 부채꼴 이끝)
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    pin_len = FOOT_PIN[1] - FOOT_PIN[0]
    return [
        FRAME.check_row(inserts(), "틀 면에 수직으로 꽂는 축은 앞뒤로 뚫린 구멍(홀수 번)에만"),
        FRAME.check_row(feet_inserts(), "발 핀은 아랫변의 위아래로 뚫린 옆 구멍(짝수 번)에"),
        ("4칸 축 길이 = 손잡이 8 + 바퀴 7.8(+틈 0.2) + 틀 8 + 부시 8", abs((AX_Y[1] - AX_Y[0]) - 4 * STUD) < 1e-9 and WHEEL_Y[1] <= 0.0,
         f"축 y {AX_Y[0]:.0f} ~ {AX_Y[1]:.0f}, 바퀴 {WHEEL_Y[0]:.1f} ~ {WHEEL_Y[1]:.1f}, 틀 0 ~ 8"),
        ("틀·축·바퀴·발끼리 겹치지 않음(입체)", not bad, ("; ".join(bad[:6])) if bad else f"짝 {n}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음", f0 <= FRONT_Y[0] + 4.0 and f1 >= FR_T + 4.0 and FOOT_X[1] - FOOT_X[0] >= 4 * STUD and abs(pin_len - 2 * STUD) < 1e-9,
         f"발 y {f0:.1f} ~ {f1:.1f}(틀 0 ~ 8, 가장 앞 손잡이 {FRONT_Y[0]:.0f}), 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm, 발 핀 2칸"),
        ("바퀴가 틀 아랫변·발에 닿지 않음", low > FRAME_BOT + 2, f"바퀴 가장 낮은 곳 z {low:.1f}, 틀 아래 끝 {FRAME_BOT:.0f}"),
    ]


def _scene(f, th, title):
    fr, bot, left, right, top = frame(11, 7, -16, -48)
    f.lego(fr, "frame7x11", 0.45, 0.9, dash="4 2")
    for x in FOOT_X:            # 발(앞에서 본 7칸 빔 끝모습, 틀 밑)
        f.lego(box(x - 3.6, FOOT_TOP - STUD, x + 3.6, FOOT_TOP), "beam7", 0.35, 0.9, dash="4 2")
    a, b = placed(th)
    f.printed(a.difference(P.cross_hole()), 0.95)
    f.printed(b.difference(mv(P.cross_hole(), CD, 0)), 0.95, "hp2")
    f.lego(Point(0, 0).buffer(6.4, 32), "gear12", 0.8, 0.8)
    f.axle(0, 0, th, key="axle4")
    f.lego(Point(CD, 0).buffer(3.75, 32), "bush", 1.0, 0.7)
    f.axle(CD, 0, nom_deg(th), key="axle4")
    f.arc_arrow(0, 0, 9, 200, 280)
    f.arc_arrow(CD, 0, 9, 340, 260)
    X, _ = f.xy(CD / 2, 0)
    f.text(X, f.oy + f.s * 64, title, "t", px=True)


def _graph(f, x0, y0, w, h, rows):
    """구동 각(가로) ↔ 피동 빠르기(세로): 설계표 값(회색)과 밀릴 때만 도는 계산(빨강)"""
    f.path(box(x0, y0 - h, x0 + w, y0), "#f8fafc", C["dim"], 0.8)
    sy = h / 3.6
    for v, s in ((1 / 3, "1/3"), (1, "1"), (3, "3")):
        Y = y0 - v * sy
        f.raw(f'<line x1="{x0:.1f}" y1="{Y:.1f}" x2="{x0 + w:.1f}" y2="{Y:.1f}" stroke="#cbd5e1" stroke-width="0.8" stroke-dasharray="3 3"/>')
        f.text(x0 - 6, Y + 4, s, "s", "end", px=True)
    pts = []
    for i in range(0, 361):
        th = i - 10
        r = 3.0 if 0 <= th % 360 < math.degrees(AB) else (1.0 if th % 360 < math.degrees(AB + A0) else 1 / 3)
        pts.append(f"{x0 + w * i / 360:.1f},{y0 - r * sy:.1f}")
    f.raw(f'<polyline points="{" ".join(pts)}" fill="none" stroke="#94a3b8" stroke-width="3"/>')
    pr = []
    d = {round(r[0], 2): r[1] for r in rows}
    for i in range(0, 361):
        th0 = i - 10
        a, b = d.get(round(th0 - 1, 2)), d.get(round(th0 + 1, 2))
        if a is None or b is None:
            continue
        r = max(0.0, min(3.5, -(b - a) / 2.0))
        pr.append(f"{x0 + w * i / 360:.1f},{y0 - r * sy:.1f}")
    f.raw(f'<polyline points="{" ".join(pr)}" fill="none" stroke="{C["red"]}" stroke-width="1.4"/>')
    for v in (0, 90, 180, 270, 360):
        X = x0 + w * (v + 10) / 360
        if X <= x0 + w:
            f.text(X, y0 + 15, f"{v}°", "n", px=True)
    f.text(x0 + w / 2, y0 + 30, "구동 각(손잡이를 돌린 각)", "s", px=True)
    f.text(x0, y0 - h - 8, "피동 빠르기(구동의 몇 배) — 회색: 설계표, 빨강: 밀릴 때만 도는 계산", "s", "start", px=True)


def draw():
    out = []
    A, B = wheel_a(), wheel_b()
    f = Fig(860, 500)
    f.text(20, 32, "038 일정·변속 기어 — 바퀴 2개 뽑기(두께 7.8, 모듈 1.57)", "h", "start", px=True)
    for cx, w, nm in ((210, A, "구동 바퀴"), (630, B, "피동 바퀴")):
        f.at(cx, 225, 3.6)
        f.printed(plan(w))
        cross_mark(f, 0, 0)
        for r in (R0, RB, RS):
            f.path(Point(0, 0).buffer(r, 180).exterior.buffer(0.15), C["red"], "none", 0, 0.35)
        f.text(0, RB + M + 6, nm, "t")
    f.at(210, 225, 3.6)
    f.label(RB * math.cos(-AB / 2), RB * math.sin(-AB / 2), 44, -30, f"긴 부채꼴(반지름 {RB:.0f}, {math.degrees(AB):.0f}°, 이 4)", "start")
    f.label(RS * math.cos(AS / 2), RS * math.sin(AS / 2), 30, 44, f"짧은 이(반지름 {RS:.0f}, {math.degrees(AS):.0f}°, 이 4)", "start")
    f.label(-R0, 0, -26, -44, f"원호 이(반지름 {R0:.0f}, {math.degrees(A0):.0f}°, 이 20)", "middle")
    notes(f, 420, [f"중심 거리 {CD:.0f}(6칸) = 원호 {R0:.0f} + {R0:.0f} = 긴 부채꼴 {RB:.0f} + 짧은 이 {RS:.0f}. 빨간 선 = 세 피치 반지름.",
                   f"이 간격(호 길이)은 세 구간 모두 {PITCH:.2f} mm(모듈 {M:.3f}). 구간이 바뀌는 곳의 이끝·계단 면은 서로 지나가게 조금 깎았어요.",
                   "피동 바퀴는 구동 바퀴와 같은 세 구간을 거꾸로 돌린 차례예요(짧은 이 → 원호 → 긴 부채꼴)."], x=20)
    out.append(f.save("038-parts.svg", "038 일정·변속 기어 부품 그림"))

    rows, _, _ = push_run(turns=1.1, step=STEP)
    f = Fig(860, 900)
    f.text(20, 32, "038 조립 — 앞에서 본 모습(뒤판은 흐리게)", "h", "start", px=True)
    f.at(130, 210, 2.6)
    _scene(f, math.degrees(AB) / 2, "긴 부채꼴이 밂: 피동 3배 빠름")
    f.label(0, 0, -20, 50, "구동: 윗변 3번", "middle")
    f.label(CD, 0, 70, 50, "피동: 윗변 9번", "middle")
    f.at(560, 210, 2.6)
    _scene(f, math.degrees(AB + A0 + AS / 2), "짧은 이가 밂: 피동 1/3 로 느림")
    _graph(f, 70, 590, 740, 150, rows)
    y = notes(f, 655, [
        "층(뒤 → 앞): 7×11 틀(뒤에 부시) → 두 바퀴 → 12이 기어 손잡이(구동) / 부시(피동). 두 축 모두 4칸 축, 틀의 둥근 구멍에서 헛돌아요.",
        f"구동 한 바퀴: 1 : 1 로 {math.degrees(A0):.0f}°, 3배로 {math.degrees(AB):.0f}°(피동 {3 * math.degrees(AB):.0f}°), 1/3 로 {math.degrees(AS):.0f}°(피동 {math.degrees(AS) / 3:.0f}°).",
        "빨간 선이 빠르기가 바뀌는 곳에서 잠깐 출렁여요: 피동이 조금 늦었다가 다음 이에 잡혀 따라잡는 거예요. 손잡이는 반시계로, 피동은 시계로 돌아요.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "구동 바퀴", "1개", plan(A)), ("print", "피동 바퀴", "1개", plan(B))])
    out.append(f.save("038-assembly.svg", "038 일정·변속 기어 조립 그림"))
    return out


def check():
    A, B, cutA, cutB = wheels()
    rows, jams, mx = push_run()
    th = np.array([r[0] for r in rows])
    ps = np.array([r[1] for r in rows])
    lag = np.array([r[2] for r in rows])

    def at(x):
        return ps[np.searchsorted(th, x - 1e-6)]
    turn1 = at(335.0) - at(-25.0)
    turn2 = at(695.0) - at(335.0)
    per = max(abs(at(x + 360.0) - at(x) + 360.0) for x in np.arange(0.0, 330.0, 0.5))

    def rate(a, b):
        return -(at(b) - at(a)) / (b - a)
    rates = [("긴 부채꼴", rate(368, 386), 3.0), ("원호", rate(420, 600), 1.0), ("짧은 이", rate(640, 705), 1 / 3)]
    # 피동이 서 있는 곳(한 걸음에 안 움직임이 1° 넘게 이어짐)
    still, cur = 0.0, 0.0
    for i in range(1, len(rows)):
        if rows[i][0] < 335 or rows[i][0] > 695:
            continue
        if abs(ps[i] - ps[i - 1]) < 1e-9:
            cur += STEP
            still = max(still, cur)
        else:
            cur = 0.0
    lag2 = lag[(th >= 335) & (th <= 695)]
    ov = max(_ov(r[0], r[1]) for r in rows[::8])
    nom_ov = max(_ov(t, None) for t in np.arange(0, 360, 1.0))
    w = Point(0, 0).buffer(_rf(RS) - 0.15, 128).exterior.distance(P.cross_hole())
    thin = max(thin_area(plan(g).intersection(unary_union(_roots(d)).buffer(-0.3))) for g, d in ((A, True), (B, False)))
    tips = (tip_width(RS), tip_width(R0), tip_width(RB))
    return [
        ("피동이 밀릴 때만 돌아도(관성 없음) 두 바퀴 넘게 걸림 없음", not jams and mx < 8.0,
         f"걸림 {len(jams)}곳" + (f"(처음 구동 각 {jams[0]:.1f}°)" if jams else "") + f", 구동 {STEP}° 마다 피동이 밀린 양 최대 {mx:.2f}° (3배 구간 {3 * STEP:.2f}°)"),
        ("구동 한 바퀴 → 피동 꼭 한 바퀴, 두 바퀴째가 첫 바퀴와 똑같음", abs(turn2 + 360) < 0.05 and per < 0.05,
         f"첫 바퀴 {turn1:.2f}°, 두 바퀴째 {turn2:.3f}°, 한 바퀴 뒤 어긋남 최대 {per:.3f}°"),
        ("구간마다 빠르기 비(3 · 1 · 1/3)", all(abs(a - b) < 0.02 for _, a, b in rates), " / ".join(f"{n} {a:.3f}" for n, a, _ in rates)),
        ("구간이 바뀔 때 피동이 뒤처지는 각(설계표보다)", lag2.max() < 6.0 and still < 2.0,
         f"{lag2.min():.2f} ~ {lag2.max():.2f}°, 피동이 서 있는 가장 긴 동안 구동 {still:.2f}°(서지 않고 다음 이에 잡힘)"),
        ("겹침 없음(밀고 난 뒤 / 설계표 각 그대로 돌려도)", ov < 1e-4 and nom_ov < 1e-4, f"{ov:.5f} / {nom_ov:.5f} mm²"),
        ("세 구간 호 길이가 같음(순수 구름)", abs(RB * AB - RS * AS) < 1e-9 and abs(PITCH - RB * AB / NS) < 1e-9,
         f"긴 부채꼴 {RB * AB:.2f} = 짧은 이 {RS * AS:.2f} mm, 이 간격 {PITCH:.3f}"),
        ("구간이 바뀌는 곳만 깎음", cutA < 40 and cutB < 40, f"구동 {cutA:.1f} mm², 피동 {cutB:.1f} mm²(구간마다 ±{CUT_WIN:.0f}°, 더 깎기 {CUT_BUF} mm)"),
        ("살 두께: 십자 구멍 ~ 짧은 이 이뿌리 / 바퀴 몸통(이 빼고, 깎은 곳 포함)", w >= 2.0 and thin < 1.0, f"{w:.2f} mm / 2 mm 보다 얇은 곳 {thin:.2f} mm²"),
        ("이끝 폭(짧은 이 / 원호 / 긴 부채꼴)", min(tips) >= 0.6, " / ".join(f"{t:.2f}" for t in tips) + " mm"),
    ] + rows3d()
