# 291 아널드 크로노미터(자유) 탈진기 — 멈치 A 아랫면의 멈치 d 에 탈진 바퀴 B 의 이가 걸려 있다. A 위에 단 가벼운 스프링이 A 끝의 갈고리 k 밑을 지난다.
# 밸런스 축의 핀 a 가 한쪽으로 갈 때는 가벼운 스프링만 눌러 지나가고, 돌아올 때는 스프링 → 갈고리 → 멈치 A 를 함께 들어 이 하나를 놓는다.
# 풀린 바퀴의 다음 이가 롤러의 홈 g 벽을 쳐 밸런스에 힘을 돌려주고, 멈치는 곧바로 떨어져 다음 이를 막는다. 밸런스가 방해받는 곳은 한 지점뿐.
# 여기서는 멈치 A 를 휘는 판 대신 핀 b 에 걸린 레버(무게로 받침 핀에 얹힘, 「축 멈치」 꼴)로, 가벼운 스프링은 공용 908 판 스프링으로 만든다.
# 밸런스는 상자의 작은 바퀴(Ø56)를 롤러 축 뒤에 끼워 손으로 천천히 오가게 돌린다(머리카락 태엽이 없어 혼자 흔들리지 않음 — simplify).
# 설계표: docs/mm507-sheets/291.md (이 12, 바퀴 시계 방향, 롤러 홈 g, 핀이 반시계로 올 때 들어 올림) 를 약 31 배로 옮김.
# 받침: 11×15 틀을 세움. 롤러 축 A = 왼변 13번, 멈치 축 b = 오른변 13번, 바퀴 축 W = 왼변·오른변 9번에 건 11칸 빔 3번.
# 층(뒤 → 앞): 밸런스 바퀴·도르래 → 틀 → 가로 빔 → 바퀴·롤러·멈치 → 가벼운 스프링(908)·갈고리·핀 a → 핀 팔.
# 계산: 밸런스 각 ψ(t) = −200°·cos(πt). 반시계로 올 때 멈치 들림 δ = 핀이 스프링과 겹치지 않는 가장 작은 각, 시계로 갈 때 스프링 눌림 σ 도 같은 방법.
#   바퀴 각은 매 순간 「멈치 d 나 롤러에 닿을 때까지 시계 방향으로 돈 각」을 다각형 겹침으로 구한다.
import math
from functools import lru_cache

import shapely

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 291
NAME = "아널드 크로노미터(자유) 탈진기"

A = (0.0, 96.0)              # 롤러(밸런스) 축 = 틀 왼변 13번
W = (16.0, 64.0)             # 바퀴 축 = 가로 빔(왼변·오른변 9번) 3번
PB = (80.0, 96.0)            # 멈치 축 b = 틀 오른변 13번
BANK = (64.0, 88.0)          # 멈치 받침 핀 = 가로 빔(왼변·오른변 12번) 9번
S30 = 30.0                   # 롤러 홈 치수 배율(설계표 0.31 → 9.3)
R = 28.5                     # 이끝 반지름
RR = R * 0.70 / 0.90         # 이뿌리
Z = 12
PITCH = 30.0
TH0 = 69.0                   # φ = 0 일 때 이 0 끝 방향(멈치 d 에 걸림)
LEAD, BACK, BULGE = 2.0, 24.0, 0.0
RO = 0.31 * S30              # 롤러 테 반지름 9.3
XD = W[0] + R * math.cos(math.radians(TH0))   # 멈치 d 왼면(잠금면) x
YT = W[1] + R * math.sin(math.radians(TH0))   # 걸린 이끝 높이
LOCK = 3.5                   # 잠김 깊이 — 핀이 띠를 드는 동안 롤러 홈이 제자리에 왔을 때 풀리게 깊게
D_W = 3.0                    # 멈치 d 폭
ARM_Y = (94.5, 99.0)         # 멈치 팔 아래·위
ARM_X0 = 11.4                # 멈치 팔 왼끝(롤러 테와 띄움)
BAND_Y = 96.4                # 가벼운 스프링(908 띠) 가운데 높이
TIPX = A[0] + 5.0            # 908 띠 끝(공) 가운데 x
H0 = TIPX + 13.0 + CM.LS_FREE   # 908 뿌리 구멍 0 의 x(띠가 왼쪽으로 뻗게 반 바퀴 돌려 붙임)
RPP = 9.0                    # 핀 a 가 도는 반지름
PIN_R = 1.8                  # 핀 a 반지름(출력 기둥 지름 3.6)
TP0 = 24.0                   # ψ = 0 일 때 핀 a 의 방향
AMP = 200.0


def pol(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(math.radians(deg)), c[1] + r * math.sin(math.radians(deg)))


# ═════════════ 탈진 바퀴 ═════════════
@lru_cache(None)
def wheel_outline():
    """바퀴 중심 원점. 이 k 끝 각 69° + 30°·k, 끝이 시계 방향으로 앞섬(앞면이 4° 물러나 끝만 닿음)"""
    pts = []
    for k in range(Z):
        th = TH0 + PITCH * k
        T_ = pol(R, th)
        B_ = pol(RR, th + BACK)
        m = (T_[0] + B_[0], T_[1] + B_[1])
        ml = math.hypot(*m)
        for i in range(11):
            s = i / 10
            pts.append(((1 - s) * T_[0] + s * B_[0] - BULGE * 4 * s * (1 - s) * m[0] / ml,
                        (1 - s) * T_[1] + s * B_[1] - BULGE * 4 * s * (1 - s) * m[1] / ml))
        a0, a1 = th + BACK, th + PITCH + LEAD
        for i in range(1, 6):
            pts.append(pol(RR, a0 + (a1 - a0) * i / 6))
        pts.append(pol(R, th + PITCH))
    return Polygon(pts).buffer(0)


@lru_cache(None)
def wheel_plan():
    wins = [Polygon([pol(17.5, 90 * j + 15 + 60 * i / 12) for i in range(13)] + [pol(8.0, 90 * j + 75 - 60 * i / 12) for i in range(13)]).buffer(-1.2, 16).buffer(1.2, 16) for j in range(4)]
    return wheel_outline().difference(unary_union(wins)).difference(P.cross_hole())


def tips_local():
    return [pol(R, TH0 + PITCH * k) for k in range(Z)]


def wheel_world(phi):
    return mv(rot(wheel_outline(), phi, 0, 0), *W)


# ═════════════ 롤러(밸런스 축) ═════════════
@lru_cache(None)
def roller_outline():
    """A 원점. 홈 g: 테 −90.7° → 반시계로 225.3° → 뒷벽 → 바닥(반지름 4.8) → 앞벽(바깥 끝이 20° 앞섬) → 비탈"""
    s = S30
    pts = [pol(0.31 * s, -90.7 + (225.3 - (-90.7)) * i / 120) for i in range(121)]
    pts.append(pol(0.16 * s, -134.7))
    pts += [pol(0.16 * s, -134.7 + 14.0 * i / 8) for i in range(1, 9)]
    pts.append(pol(0.27 * s, -100.7))
    return Polygon(pts).buffer(0)


def roller_plan():
    return roller_outline().difference(P.cross_hole())


def pin_arm_layers():
    """(팔 층 L4, 핀 층 L3) — A 원점, ψ = 0"""
    arm = unary_union([Point(0, 0).buffer(5.0, 48), LineString([(0, 0), pol(RPP, TP0)]).buffer(2.6, 16), Point(*pol(RPP, TP0)).buffer(PIN_R + 0.8, 32)])
    return arm.difference(P.cross_hole()), Point(*pol(RPP, TP0)).buffer(PIN_R, 48)


def _pin_arm_make():
    a, p = pin_arm_layers()
    return CM.layers([(a, 0, T), (p, T, 2 * T)])


def roller_world(psi, g=None):
    return mv(rot(roller_outline() if g is None else g, psi, 0, 0), *A)


def pin_world(psi):
    return Point(*pol(RPP, TP0 + psi, A)).buffer(PIN_R, 48)


# ═════════════ 멈치(축 멈치 레버) + 가벼운 스프링(908) ═════════════
@lru_cache(None)
def detent_layers():
    """(팔 층 L2: 팔 + 멈치 d + 받침 혀, 갈고리 층 L3: 갈고리 k 입술) — 그림 좌표, δ = 0"""
    arm = box(ARM_X0, ARM_Y[0], PB[0], ARM_Y[1])
    hub = Point(*PB).buffer(6.0, 48)
    d = Polygon([(XD, YT - LOCK), (XD + D_W, YT - LOCK + 2.0), (XD + D_W, ARM_Y[0] + 0.5), (XD, ARM_Y[0] + 0.5)])
    tab = box(BANK[0] - 4.0, BANK[1] + 2.4, BANK[0] + 4.0, ARM_Y[0] + 0.5)
    root = unary_union([Point(H0, BAND_Y).buffer(5.0, 32), Point(H0 - STUD, BAND_Y).buffer(5.0, 32)])
    body = unary_union([arm, hub, d, tab, root]).buffer(0.8, 16).buffer(-0.8, 16)
    body = body.difference(unary_union([P.round_hole(*PB), P.round_hole(H0, BAND_Y), P.round_hole(H0 - STUD, BAND_Y)]))
    lip = box(ARM_X0, BAND_Y + CM.LS_T / 2, ARM_X0 + 3.0, ARM_Y[1])
    return body, lip


def d_face():
    return LineString([(XD, ARM_Y[0]), (XD, YT - LOCK)])


@lru_cache(None)
def spring_plan():
    """908 판 스프링을 반 바퀴 돌려 뿌리 구멍 0 을 (H0, BAND_Y) 에 둔 모양(띠가 왼쪽으로)"""
    return mv(rot(CM.leaf_spring_plan(), 180.0, 0, 0), H0, BAND_Y)


@lru_cache(None)
def band_only():
    return spring_plan().intersection(box(TIPX - 3.0, BAND_Y - 3.0, H0 - 13.0, BAND_Y + 3.0))


FLEX = (H0 - 13.0, BAND_Y)   # 띠가 휘는 곳(뿌리 끝) — 눌림 σ 는 이 둘레로 돈다고 본다


def _detent_make():
    body, lip = detent_layers()
    return CM.layers([(body, 0, T), (lip, T, 2 * T)])


def theta_of(t):
    return -AMP * math.cos(math.pi * t)


def ccw_going(t):
    return (t % 2.0) < 1.0


# ═════════════ 움직임 계산 ═════════════
def _track(prev, hit, top):
    """띠가 핀에 얹혀 따라가는 각: 지금 각에서 겹치면 겹치지 않을 때까지 올리고, 아니면 겹치기 직전까지(또는 0 까지) 내린다"""
    if hit(prev):
        lo, x = prev, prev
        while x < top:
            x = min(x + 0.25, top)
            if not hit(x):
                break
            lo = x
        hi = x
        for _ in range(24):
            m = (lo + hi) / 2
            if hit(m):
                lo = m
            else:
                hi = m
        return hi
    x = prev
    while x > 0.0:
        nx = max(x - 0.25, 0.0)
        if hit(nx):
            lo, hi = nx, x
            for _ in range(24):
                m = (lo + hi) / 2
                if hit(m):
                    lo = m
                else:
                    hi = m
            return hi
        x = nx
    return 0.0


def lift_step(t, prev_d, prev_s):
    """(δ 멈치 들림 — 시계 방향 PB 둘레, σ 스프링 눌림 — FLEX 둘레 반시계). 띠는 핀에 얹혀 따라가고 핀이 끝을 지나면 제자리로"""
    psi = theta_of(t)
    pin = pin_world(psi)
    band = band_only()
    if ccw_going(t):
        return _track(prev_d, lambda d: pin.intersects(rot(band, -d, *PB)), 15.0), 0.0
    return 0.0, _track(prev_s, lambda x: pin.intersects(rot(band, x, *FLEX)), 20.0)


def _overlap_fn():
    wl = Polygon(wheel_outline().exterior)
    shapely.prepare(wl)
    body, _ = detent_layers()
    near = body.intersection(Point(*W).buffer(R + 3))
    ro = roller_outline()

    def ov(phi, psi, dl):
        g = unary_union([mv(rot(near, -dl, *PB), -W[0], -W[1]), mv(rot(ro, psi, 0, 0), A[0] - W[0], A[1] - W[1])])
        return shapely.intersects(wl, rot(g, -phi, 0, 0))
    return ov


@lru_cache(None)
def simulate():
    """t 0~4.6. [(t, ψ, δ, σ, φ, 닿은 곳 'd'|'g'|'')], 걸림, 헛돎"""
    ov = _overlap_fn()
    dt = 0.0015
    t, phi = 0.0, 0.0
    while ov(phi, theta_of(0.0), 0.0):
        phi += 0.25
    rows, jam, run = [], False, False
    dl, sg = 0.0, 0.0
    while t <= 4.6 + 1e-9:
        psi = theta_of(t)
        dl, sg = lift_step(t, dl, sg)
        if ov(phi, psi, dl):
            b, hi = 0.0, None
            while b < 15.0:
                b += 0.05
                if not ov(phi + b, psi, dl):
                    hi = b
                    break
            if hi is None:
                jam, hi = True, 0.0
            else:
                lo = hi - 0.05
                for _ in range(12):
                    m = (lo + hi) / 2
                    if ov(phi + m, psi, dl):
                        lo = m
                    else:
                        hi = m
            phi += hi
        else:
            d, lo, hi = 0.0, 0.0, None
            while d < PITCH:
                d = min(d + 0.25, PITCH)
                if ov(phi - d, psi, dl):
                    hi = d
                    break
                lo = d
            if hi is None:
                run = True
                phi -= PITCH
            else:
                for _ in range(12):
                    m = (lo + hi) / 2
                    if ov(phi - m, psi, dl):
                        hi = m
                    else:
                        lo = m
                phi -= lo
        wl = wheel_world(phi)
        body, _ = detent_layers()
        who = "d" if wl.distance(rot(body, -dl, *PB)) < 0.02 else ("g" if wl.distance(roller_world(psi)) < 0.05 else "")
        rows.append((round(t, 6), psi, dl, sg, phi, who))
        t += dt
    return tuple(rows), jam, run


# ═════════════ 레고·조립 ═════════════
PARTS = [
    dict(file=f"{NO}-escape-wheel.stl", label="탈진 바퀴 B(이 12)", count=1, make=lambda: CM.layers([(wheel_plan(), 0, T)]), probe=None),
    dict(file=f"{NO}-roller.stl", label="충격 롤러(홈 g)", count=1, make=lambda: CM.layers([(roller_plan(), 0, T)]), probe=None),
    dict(file=f"{NO}-pin-arm.stl", label="핀 a 팔", count=1, make=_pin_arm_make, probe=None),
    dict(file=f"{NO}-detent.stl", label="멈치 A(멈치 d·갈고리 k)", count=1, make=_detent_make, probe=[PB, (H0, BAND_Y), (H0 - STUD, BAND_Y)]),
]

GUIDE = dict(
    principle=("멈치 A 아래의 멈치 d 에 바퀴 이가 걸려 있어요. 밸런스 축의 핀 a 가 한쪽(시계 방향)으로 갈 때는 가벼운 판 스프링만 눌러 휘게 하고 지나가요. "
               "반대로 돌아올 때는 핀이 스프링을 밑에서 들어 올리고, 스프링이 갈고리 k 를 밀어 멈치 A 전체가 들려 이 하나가 풀려요. "
               "풀린 바퀴의 다음 이가 롤러의 홈 g 벽을 쳐 밸런스에 힘을 돌려주고, 핀이 스프링 끝을 지나면 멈치가 떨어져 다음 이를 막아요. "
               "밸런스가 한 번 오갈 때 바퀴는 이 하나(30°)씩 나아가고, 밸런스가 방해받는 곳은 그 한 곳뿐이에요."),
    lego=[("frame11x15", 1, "세운 받침"), ("beam11", 2, "바퀴 축 빔·멈치 받침 빔"), ("wheel_small", 1, "밸런스(손으로 돌림)"),
          ("axle7", 1, "롤러 축"), ("axle5", 1, "바퀴 축"), ("axle3", 1, "멈치 축"), ("bush", 6),
          ("pin", 7, "가로 빔 4·908 뿌리 2·고무줄 걸이 1"), ("pin3", 1, "멈치 받침 핀"), ("band_white", 1, "바퀴를 돌리는 힘")],
    buy=[("끈", "30 cm")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 왼변·오른변 구멍은 아래부터 1~15번이에요. 11칸 빔(자홍) 두 개를 틀 앞에 가로로 대고 1번·11번 구멍을 왼변·오른변 9번, 12번에 핀(검정)으로 꽂아요. 위 빔(12번 높이) 9번 구멍에 3칸 핀(파랑)을 앞으로 꽂아 멈치 받침으로 해요.",
        "5칸 축(연회색)을 뒤에서 부시 → 901 큰 도르래(틀 뒤) → (틀 안 빈칸) → 아래 빔 3번 → 탈진 바퀴 차례로 꽂아요. 이끝이 시계 방향으로 앞서게(앞에서 볼 때) 끼워요.",
        "908 판 스프링의 뿌리 두 구멍을 멈치의 두 구멍에 핀(검정)으로 붙여요(띠가 왼쪽으로, 갈고리 k 입술 밑을 지나게). 3칸 축(노랑)을 틀 오른변 13번에 앞으로 꽂고 부시 → 멈치 → 부시 차례로 끼워, 멈치가 받침 핀에 얹히고 멈치 d 가 바퀴 맨 위 오른쪽 이를 막게 해요.",
        "7칸 축(노랑)을 뒤에서 작은 바퀴(밸런스) → 틀 왼변 13번 → 부시 → 롤러 → (빈칸) → 핀 a 팔(핀이 뒤로) → 부시 차례로 꽂아요. 핀 a 가 판 스프링 끝 가까이에서 돌게 돼요.",
        "끈을 도르래에 묶어 앞에서 볼 때 반시계로 3바퀴 감고(끈이 도르래 왼쪽에서 위로), 끝을 흰 고무줄에 묶어 틀 윗변 1번 구멍에 뒤로 꽂은 핀에 걸어요. 뒤의 작은 바퀴를 손으로 반 바퀴씩 천천히 오가게 돌려 봐요.",
    ],
    ask=["밸런스를 시계 방향으로 돌릴 때와 반시계로 돌릴 때 판 스프링은 각각 어떻게 되나요? 멈치는 언제 들리나요?",
         "바퀴가 풀릴 때 롤러(밸런스)가 손에 톡 하고 밀리는 느낌이 나요. 그 힘은 어디서 왔을까요?"],
    note="바퀴·롤러는 그대로 눕혀 뽑아요. 핀 a 팔은 팔 층을 바닥에 두면 핀이 위로 서고, 멈치도 팔 층을 바닥에 두면 갈고리 입술이 위에 서서 지지대가 필요 없어요. 가벼운 스프링은 공용 908 을 써요.",
    common=["901", "908"],
    simplify=["책의 밸런스는 머리카락처럼 가는 태엽으로 혼자 오가요. 상자 부품으로는 그런 태엽을 만들 수 없어, 롤러 축 뒤에 작은 바퀴를 끼워 손으로 천천히 오가게 돌리며 보게 했어요(혼자 계속 흔들리지는 않아요).",
              "책의 멈치 A 는 판에 나사로 박은 휘는 판이에요. 여기서는 핀 b 에 걸린 레버로 바꾸고, 무게로 받침 핀에 얹혀 쉬게 했어요(시계에서도 쓰는 「축 멈치」 꼴). 하는 일은 같아요.",
              "가벼운 스프링은 공용 908 판 스프링이에요. 계산에서는 눌릴 때 띠 뿌리 끝을 축으로 돈다고 보았어요.",
              "판화의 바퀴 이는 13개쯤이에요. 설계표대로 12개(30°)로, 바퀴는 원문 화살표에 맞춰 시계 방향으로 돌게 했어요.",
              "핀 a 는 설계표보다 롤러 축에서 멀리(반지름 9) 두었어요. 축과 띠 끝이 부딪지 않게 하려고요.",
              "책의 태엽통 대신 도르래에 감은 끈을 약한 흰 고무줄이 당겨 바퀴를 돌려요."],
)


# ═════════════ 그림 ═════════════
def _scene(f, t, title):
    rows, _, _ = simulate()
    r = min(rows, key=lambda x: abs(x[0] - t))
    _, psi, dl, sg, phi, _ = r
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    hole_numbers(f, right, dx=7.0, dy=-1.2, every=2)
    for y in (64.0, 88.0):
        g, _ = beam(11, 0, y)
        f.lego(g, "beam11", 0.4, 0.8)
    f.path(Point(*W).buffer(16, 64), "none", LC.PRINT_STROKE, 1.0, dash="3 2")
    f.polyline([(W[0] - 14.3, W[1]), (W[0] - 14.3, 100), (0, 112)], C["ink"], 1.0, dash="4 2")
    f.lego(LineString([(W[0] - 14.3, 102), (0, 110)]).buffer(1.1), "band_white", 1.0, 0.6)
    f.pin(0, 112)
    f.path(Point(*A).buffer(28, 96), "none", C["dim"], 0.8, dash="2 2")
    f.printed(wheel_world(phi).difference(Point(*W).buffer(2.4)), 1.0, "hp2")
    f.axle(*W, phi, key="axle5")
    f.printed(roller_world(psi, roller_plan()), 1.0, "hp2")
    body, lip = detent_layers()
    f.printed(rot(body, -dl, *PB), 0.9)
    f.printed(rot(lip, -dl, *PB), 1.0, "hp2")
    sp = rot(spring_plan(), -dl, *PB)
    if sg > 0:
        sp = unary_union([sp.difference(rot(band_only(), 0, 0, 0)), rot(band_only(), sg, *FLEX)])
    f.path(sp, "#e5e7eb", "#374151", 1.0)
    f.pin(*BANK, "pin3")
    a, p = pin_arm_layers()
    f.printed(roller_world(psi, a), 0.55, sw=0.8)
    f.path(pin_world(psi), "#111827", "#111827", 0.8)
    f.axle(*A, psi, key="axle7")
    f.axle(*PB, -dl, key="axle3")
    X, _ = f.xy(40, 0)
    f.text(X, f.oy + f.s * 14, title, "t", px=True)


def _chart(f, x0, y0, w, h):
    rows, _, _ = simulate()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    ph0 = sec[0][4]
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="#f8fafc" stroke="#cbd5e1"/>')
    mid = y0 + h * 0.5
    sx = w / 2.0
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{mid - r[1] / AMP * h * 0.42:.1f}" for r in sec[::8])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="#64748b" stroke-width="1.4"/>')
    sy = (h - 16) / 34.0
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{y0 + h - 8 - (ph0 - r[4] + 2) * sy:.1f}" for r in sec[::4])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{LC.PRINT_STROKE}" stroke-width="2"/>')
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{y0 + h - 4 - r[2] * 5:.1f}" for r in sec[::4])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{C["blue"]}" stroke-width="1.4"/>')
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{y0 + 4 + r[3] * 3:.1f}" for r in sec[::4])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="#16a34a" stroke-width="1.4"/>')
    f.text(x0, y0 - 8, f"회색: 밸런스 각(±{AMP:.0f}°)  주황: 바퀴(한 번 오갈 때 30°)  파랑: 멈치 들림(반시계로 올 때만)  초록: 스프링만 눌림(시계로 갈 때)", "s", "start", px=True)
    f.text(x0 + w / 2, y0 + h + 14, "시간(밸런스가 한 번 오가는 동안)", "s", px=True)


def draw():
    out = []
    f = Fig(880, 700)
    f.text(20, 32, f"{NO} 탈진 바퀴 + 롤러 + 핀 a 팔 + 멈치(+ 공용 908 판 스프링)", "h", "start", px=True)
    f.at(120, 210, 2.6)
    f.printed(wheel_plan(), 1.0, "hp2")
    cross_mark(f, 0, 0)
    f.dimension(-R, -R - 5, R, -R - 5, f"이끝 지름 {2 * R:.0f}", (0, 14))
    f.label(*tips_local()[0], 10, R + 10, "이 12(끝이 시계 방향으로 앞섬)", "start")
    f.at(300, 160, 4.0)
    f.printed(roller_plan(), 1.0, "hp2")
    cross_mark(f, 0, 0)
    f.label(*pol(0.2 * S30, -115), 14, 4, "홈 g(앞벽을 이가 침)", "start")
    a, p = pin_arm_layers()
    f.at(300, 290, 4.0)
    f.printed(a, 0.6)
    f.printed(p, 1.0, "hp2")
    cross_mark(f, 0, 0)
    f.label(*pol(RPP, TP0), 10, 14, f"핀 a(지름 {2 * PIN_R:.1f}, 반지름 {RPP:.0f})", "start")
    body, lip = detent_layers()
    f.at(470 - 2.6 * 10, 420 + 2.6 * 80, 2.6)
    f.printed(body, 0.8)
    f.printed(lip, 1.0, "hp2")
    f.path(spring_plan(), "#e5e7eb", "#374151", 1.0)
    f.polyline(list(d_face().coords), C["red"], 2.4)
    for q in (PB, (H0, BAND_Y), (H0 - STUD, BAND_Y)):
        round_mark(f, *q)
    f.label(XD, YT - 1, 18, 78, "멈치 d(왼면에 이가 걸림)", "end")
    f.label(ARM_X0 + 1.5, ARM_Y[1] - 1, 4, 118, "갈고리 k(띠가 이 밑을 지남)", "end")
    f.label(TIPX + 20, BAND_Y, 30, 114, "가벼운 스프링 = 공용 908(회색)", "start")
    f.label(*PB, 92, 88, "축 b", "start")
    f.label(BANK[0], BANK[1] + 2.4, 66, 76, "받침 혀", "start")
    notes(f, 470, [
        "핀 a 가 시계 방향으로 갈 때는 띠만 눌러 휘고, 반시계로 올 때는 띠 → 갈고리 k → 멈치를 함께 들어 이 하나를 놓아요.",
        f"멈치 d 의 잠김 깊이 {LOCK:.1f} mm. 롤러 테 반지름 {RO:.1f}, 홈 깊이 {0.15 * S30:.1f}.",
    ], x=20)
    _chart(f, 20, 548, 840, 100)
    f.h = 690
    out.append(f.save(f"{NO}-parts.svg", f"{NO} {NAME} 부품 그림"))

    rows, _, _ = simulate()
    sec = [r for r in rows if 2.0 <= r[0] <= 4.0]
    t_lift = max(sec, key=lambda r: r[2])[0]
    t_sig = max(sec, key=lambda r: r[3])[0]
    f = Fig(880, 820)
    f.text(20, 32, f"{NO} 조립 — 앞에서 본 모습(틀은 뒤라 흐리게, 도르래·밸런스 바퀴는 틀 뒤라 점선)", "h", "start", px=True)
    f.at(70, 430, 2.4)
    _scene(f, t_lift, "반시계로 올 때: 핀이 띠를 들어 멈치가 들림")
    f.label(0, 96, -6, 120, "왼변 13번", "start")
    f.label(80, 96, 94, 104, "오른변 13번", "start")
    hole_tag(f, 16, 64, "3번", dx=-10, dy=-9)
    f.at(500, 430, 2.4)
    _scene(f, t_sig, "시계로 갈 때: 띠만 눌려 휨(멈치는 그대로)")
    y = notes(f, 500, [
        "층(뒤 → 앞): 밸런스 바퀴·도르래 → 틀 → 가로 빔 둘 → 바퀴·롤러·멈치 → 908 띠·갈고리 입술·핀 a → 핀 a 팔.",
        f"롤러 축 A = 왼변 13번, 멈치 축 b = 오른변 13번, 바퀴 축 W = 9번 높이 가로 빔 3번(A 에서 오른쪽 {W[0] - A[0]:.0f}·아래 {A[1] - W[1]:.0f}).",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "탈진 바퀴", "1개", wheel_plan()), ("print", "롤러", "1개", roller_plan()), ("print", "핀 a 팔", "1개", a),
             ("print", "멈치", "1개", body), ("print", "908 판 스프링", "1개", CM.leaf_spring_plan()),
             ("print", "901 큰 도르래", "1개", CM.pulley_plan("big")), ("buy", "끈", "30 cm")])
    out.append(f.save(f"{NO}-assembly.svg", f"{NO} {NAME} 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    rows, jam, run = simulate()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    per = sec[0][4] - sec[-1][4]
    dmax = max(r[2] for r in sec)
    smax = max(r[3] for r in sec)
    lift_ok = all(ccw_going(r[0]) for r in sec if r[2] > 0)
    sig_ok = all((not ccw_going(r[0])) for r in sec if r[3] > 0)
    still_cw = max((r[4] for r in sec if not ccw_going(r[0])), default=0) - min((r[4] for r in sec if not ccw_going(r[0])), default=0)
    imp = [r for r in sec if r[5] == "g"]
    imp_deg = (max(r[4] for r in imp) - min(r[4] for r in imp)) if imp else 0.0
    body, lip = detent_layers()
    ovmax, free_r = 0.0, 9e9
    for r in sec[::4]:
        _, psi, dl, sg, phi, who = r
        wl = wheel_world(phi)
        ovmax = max(ovmax, wl.intersection(rot(body, -dl, *PB)).area, wl.intersection(roller_world(psi)).area)
        if who == "d":
            free_r = min(free_r, wl.distance(roller_world(psi)))
    # 멈치 팔 왼끝 ~ 롤러 테, 띠 끝 ~ 롤러 축(축 반지름 2.4)
    arm_roll = rot(body, 0, *PB).distance(roller_world(0.0, Point(0, 0).buffer(RO, 96)))
    tip_axle = min(rot(band_only(), s, *FLEX).distance(Point(*A)) for s in (0.0, smax)) - 2.4
    k908, s10 = CM.leaf_numbers()
    tip_defl = math.radians(smax) * (FLEX[0] - TIPX)
    ring = Point(0, 0).buffer(R - 2.0, 360).exterior.buffer(0.05)
    tooth_w = min(p.length / 2 for p in polys(wheel_outline().intersection(ring)) if p.length < 30)
    a, p = pin_arm_layers()
    cg = body.centroid.x - PB[0]
    lipd = min(pin_world(r[1]).distance(rot(lip, -r[2], *PB)) for r in sec[::2])
    return [
        ("밸런스가 한 번 오갈 때 바퀴가 이 하나(시계 방향)", abs(per - PITCH) < 0.05, f"{per:.3f}° (이 간격 {PITCH:.0f}°)"),
        ("걸림·헛돎 없음", not jam and not run, "없음" if not (jam or run) else f"걸림 {jam}, 헛돎 {run}"),
        ("멈치는 반시계로 올 때만 들림", lift_ok and dmax > 0.5, f"들림 최대 {dmax:.2f}°"),
        ("시계로 갈 때는 스프링만 눌리고 바퀴는 꼼짝 않음", sig_ok and smax > 0.5 and still_cw < 0.02, f"눌림 최대 {smax:.2f}°, 그동안 바퀴 움직임 {still_cw:.4f}°"),
        ("풀린 이가 롤러 홈 g 를 쳐 밸런스에 힘을 줌", imp_deg > 3.0, f"홈을 밀며 바퀴 {imp_deg:.1f}° 나아감"),
        ("바퀴 × 멈치·롤러 겹침", ovmax < 1e-3, f"최대 {ovmax:.5f} mm²"),
        ("잠긴 동안 바퀴 ~ 롤러", free_r >= 0.3, f"{free_r:.2f} mm"),
        ("멈치 팔 왼끝 ~ 롤러 테", arm_roll >= 1.0, f"{arm_roll:.2f} mm"),
        ("908 띠 끝 ~ 롤러 축", tip_axle >= 0.5, f"{tip_axle:.2f} mm"),
        ("908 띠 끝 눌림(끝 휨)", tip_defl < 12.0, f"{tip_defl:.1f} mm (끝을 1 mm 미는 힘 {k908 * 1000:.0f} mN 꼴)"),
        ("908 띠 굽힘 응력(눌림 최대, PLA 항복 약 50 N/mm²)", s10 * tip_defl / 10.0 < 35.0, f"{s10 * tip_defl / 10.0:.0f} N/mm²"),
        ("핀 a ~ 갈고리 입술(같은 층)", lipd >= 0.3, f"{lipd:.2f} mm"),
        ("멈치 무게 중심이 축 b 왼쪽(받침 핀에 얹혀 쉼)", cg < -5.0, f"{cg:+.1f} mm"),
        ("이 굵기(이끝 2 mm 안쪽)", tooth_w >= 2.0, f"{tooth_w:.2f} mm"),
        ("살 두께: 바퀴·롤러·멈치·핀 팔", min_wall(wheel_plan()) >= 2.0 and min_wall(roller_plan()) >= 2.0 and thin_area(body) < 1.0 and min_wall(body) >= 2.0 and thin_area(a) < 1.0 and D_W >= 2.0,
         f"바퀴 {min_wall(wheel_plan()):.2f}, 롤러 {min_wall(roller_plan()):.2f}, 멈치 {min_wall(body):.2f}/{thin_area(body):.2f} mm², 핀 팔 {thin_area(a):.2f} mm², d {D_W:.1f}"),
        ("바퀴 아래 ~ 책상", W[1] - R + 4.0 >= 3.0, f"{W[1] - R + 4.0:.1f} mm"),
    ]
