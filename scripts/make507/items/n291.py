# 291 아널드 크로노미터(자유) 탈진기 — 멈치 A 아랫면의 멈치 d 에 탈진 바퀴 B 의 이가 걸려 있다. A 위에 단 가벼운 스프링이 A 끝의 갈고리 k 밑을 지난다.
# 밸런스 축의 핀 a 가 한쪽으로 갈 때는 가벼운 스프링만 눌러 지나가고, 돌아올 때는 스프링 → 갈고리 → 멈치 A 를 함께 들어 이 하나를 놓는다.
# 풀린 바퀴의 다음 이가 롤러의 홈 g 벽을 쳐 밸런스에 힘을 돌려주고, 멈치는 곧바로 떨어져 다음 이를 막는다. 밸런스가 방해받는 곳은 한 지점뿐.
# 여기서는 멈치 A 를 휘는 판 대신 핀 b 에 걸린 레버(무게로 받침 핀에 얹힘, 「축 멈치」 꼴)로, 가벼운 스프링은 공용 908 판 스프링으로 만든다.
# 밸런스는 상자의 작은 바퀴(Ø56)를 롤러 축 뒤에 끼워 손으로 천천히 오가게 돌린다(머리카락 태엽이 없어 혼자 흔들리지 않음 — simplify).
# 설계표: docs/mm507-sheets/291.md (이 12, 바퀴 시계 방향, 롤러 홈 g, 핀이 반시계로 올 때 들어 올림) 를 약 31 배로 옮김.
# 받침: 11×15 틀을 세움. 롤러 축 A = 왼변 13번, 멈치 축 b = 오른변 13번, 바퀴 축 W = 틀 아랫변·윗변 3번에 세운 15칸 빔 9번,
#   멈치 받침 핀 = 아랫변·윗변 9번에 세운 15칸 빔 12번. 틀 구멍(Studio 자료 39790)은 네 변 홀수 번만 앞뒤로 뚫려 있어,
#   전에 쓰던 가로 11칸 빔(왼변·오른변 12번 = 옆 구멍)을 세로 15칸 빔 둘로 바꿨다(W·받침 핀 자리는 그대로).
#   밸런스 바퀴(Ø56)와 도르래(Ø32)가 같은 층이면 겹쳐서 밸런스 바퀴를 한 층 뒤로(롤러 축 8칸), 멈치 축은 부시 둘이 들어가게 4칸 축.
#   세운 틀은 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 7칸 빔 두 개를 앞뒤로 눕혀 발로 단다.
# 층(뒤 → 앞): 밸런스 바퀴 → 도르래 → 틀 → 세로 빔 → 바퀴·롤러·멈치 → 가벼운 스프링(908)·갈고리·핀 a → 핀 팔.
# 계산: 밸런스 각 ψ(t) = −200°·cos(πt). 반시계로 올 때 멈치 들림 δ = 핀이 스프링과 겹치지 않는 가장 작은 각, 시계로 갈 때 스프링 눌림 σ 도 같은 방법.
#   바퀴 각은 매 순간 「멈치 d 나 롤러에 닿을 때까지 시계 방향으로 돈 각」을 다각형 겹침으로 구한다.
import math
from functools import lru_cache

import shapely

import common as CM
import holes as HOL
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
    """뽑는 자세: 팔 층이 바닥, 핀이 위. 조립하면 뒤집혀 핀이 뒤로 가므로 앞에서 본 모양(pin_arm_layers)의 거울 모양으로 뽑는다"""
    a, p = pin_arm_layers()
    return CM.layers([(affinity.scale(a, -1, 1, origin=(0, 0)), 0, T), (affinity.scale(p, -1, 1, origin=(0, 0)), T, 2 * T)])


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
    lego=[("frame11x15", 1, "세운 받침"), ("beam15", 2, "바퀴 축 빔·멈치 받침 빔(세로)"), ("wheel_small", 1, "밸런스(손으로 돌림)"),
          ("axle8", 1, "롤러 축"), ("axle5", 1, "바퀴 축"), ("axle4", 1, "멈치 축"), ("bush", 6),
          ("pin", 9, "세로 빔 4·908 뿌리 2·고무줄 걸이 1·발 2"), ("pin3", 1, "멈치 받침 핀"), ("beam7", 2, "발"), ("band_white", 1, "바퀴를 돌리는 힘")],
    buy=[("끈", "30 cm")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번이에요(홀수 번은 앞뒤로 뚫린 구멍). 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래로 꽂고 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 끼워 발로 써요. 15칸 빔(검정) 두 개를 틀 앞에 세로로 대고 1번·15번 구멍을 아랫변·윗변 3번, 9번에 핀으로 꽂아요. 오른쪽 빔 12번 구멍(아래부터)에 3칸 핀(파랑)을 앞으로 꽂아 멈치 받침으로 해요.",
        "5칸 축(연회색)을 뒤에서 부시 → 901 큰 도르래(틀 뒤) → (틀 안 빈칸) → 왼쪽 세로 빔 9번 → 탈진 바퀴 차례로 꽂아요. 이끝이 시계 방향으로 앞서게(앞에서 볼 때) 끼워요.",
        "908 판 스프링의 뿌리 두 구멍을 멈치의 두 구멍에 핀(검정)으로 붙여요(띠가 왼쪽으로, 갈고리 k 입술 밑을 지나게). 4칸 축(검정)을 틀 오른변 13번에 뒤에서 앞으로 꽂고 부시 → 멈치 → 부시 차례로 끼워, 멈치가 받침 핀에 얹히고 멈치 d 가 바퀴 맨 위 오른쪽 이를 막게 해요.",
        "8칸 축(검정)을 뒤에서 작은 바퀴(밸런스) → 부시 → 틀 왼변 13번 → 부시 → 롤러 → (빈칸) → 핀 a 팔(핀이 뒤로) → 부시 차례로 꽂아요. 핀 a 가 판 스프링 끝 가까이에서 돌게 돼요.",
        "끈을 도르래에 묶어 앞에서 볼 때 시계 방향으로 3바퀴 감고(끈이 도르래 오른쪽에서 아래로), 끝을 흰 고무줄에 묶어 틀 아랫변 5번 구멍에 뒤로 꽂은 핀에 걸어요. 뒤의 작은 바퀴를 손으로 반 바퀴씩 천천히 오가게 돌려 봐요.",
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


# ═════════════ 조립 자리(입체·단계 그림용) ═════════════
# 틀 좌표 mm: x 오른쪽(= 위 그림 x), y 뒤(앞 = −y), z 위(= 위 그림 y). 세운 틀 [y 0, 8], 구멍 (0, 0) = 왼쪽 아래 모서리.
# 층(뒤 → 앞): 밸런스 바퀴 [16, 30] → 롤러 축 뒤 부시·바퀴 축 뒤 부시 [8~16, 16~24] → 도르래 [8, 16] → 틀 [0, 8]
#             → 세로 빔 둘·축 부시 [−8, 0] → L2 바퀴·롤러·멈치 [−15.8, −8] → L3 908 띠·갈고리 입술·핀 a [−24, −16] → L4 핀 a 팔 [−32, −24] → 앞 부시
FRAME = HOL.Frame("frame11x15", at=(0.0, 4.0, 0.0), i="+x", j="+z")   # 세운 11×15 틀(구멍 축 y)
COLS = (3, 9)                       # 세로 15칸 빔 둘: 틀 아랫변·윗변 3번 줄(x 16, 바퀴 축 W)·9번 줄(x 64, 멈치 받침 핀)
COL_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in COLS)
W_HOLE = int(round(W[1] / STUD)) + 1          # 바퀴 축 = 왼쪽 세로 빔 9번
BANK_HOLE = int(round(BANK[1] / STUD)) + 1    # 멈치 받침 핀 = 오른쪽 세로 빔 12번
Y2, Y3, Y4 = (-8.0, -8.0 - T), (-16.0, -24.0), (-24.0, -32.0)
Y_PUL = (8.1, 15.9)
AXW_Y = (24.0, -16.0)               # 바퀴 축 5칸: 뒤 부시 [16, 24] ~ 바퀴 앞면
AXA_Y = (24.0, -40.0)               # 롤러 축 8칸: 밸런스 바퀴 속 8 mm ~ 앞 부시 [−40, −32]
AXB_Y = (8.0, -24.0)                # 멈치 축 4칸: 틀 뒷면 ~ 앞 부시 [−24, −16]
Y_BAL = (16.0, 30.0)                # 밸런스 바퀴(작은 바퀴 Ø56, 폭 14) — 도르래와 겹치지 않게 도르래 층 뒤에
FOOT_N = (2, 10)
BAND_N = 5                          # 고무줄 핀: 아랫변 5번(앞뒤로 뚫린 구멍) — 밸런스 바퀴에서 멀어 바퀴를 돌리는 손에 걸리지 않음
BAND_PIN = (float(FRAME.hole("아랫변", BAND_N)[0]), 0.0)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = 4.0
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)
FOOT_Z = -8.0
DESK = -12.0
def _front(m, cx, cz, y_back):
    """평면 모양(제 x, y, 두께 z 0~)을 앞에서 보이게 세움: 제 (u, v, w) → (cx + u, y_back − w, cz + v) (돌림, 거울 아님)"""
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (cx, y_back, cz)))


def _beam_solid(p0, p1, hole):
    """곧은 빔(끝 구멍 p0·p1, 두 점은 한 축으로만 다름), 구멍 축 hole('y'|'z')"""
    import solids as SD
    p0, p1 = [float(v) for v in p0], [float(v) for v in p1]
    k = [i for i in range(3) if abs(p0[i] - p1[i]) > 1e-9][0]
    h = "xyz".index(hole)
    lo, hi = list(p0), list(p0)
    for i in range(3):
        if i == k:
            lo[i], hi[i] = min(p0[k], p1[k]) - 3.6, max(p0[k], p1[k]) + 3.6
        elif i == h:
            lo[i], hi[i] = p0[i] - 4.0, p0[i] + 4.0
        else:
            lo[i], hi[i] = p0[i] - 3.6, p0[i] + 3.6
    m = SD.box(lo, hi)
    n = int(round(abs(p1[k] - p0[k]) / STUD)) + 1
    for j in range(n):
        c = list(p0)
        c[k] = min(p0[k], p1[k]) + STUD * j
        a, b = list(c), list(c)
        a[h], b[h] = c[h] - 5, c[h] + 5
        m = m - SD.cylinder(a, b, 2.45, 24)
    return m


def _axle_y(x, z, y0, y1, deg=0.0):
    """y 방향 십자 축(팔 4.8 × 1.8, 바깥 r 2.4 로 깎음) — 출력 부품 십자 구멍(4.9 × 1.9)에 맞춰 deg 만큼 돌림"""
    import solids as SD
    lo, hi = min(y0, y1), max(y0, y1)
    cr = SD.box((-2.4, -0.9, 0), (2.4, 0.9, hi - lo)) + SD.box((-0.9, -2.4, 0), (0.9, 2.4, hi - lo))
    cr = cr ^ SD.cylinder((0, 0, 0), (0, 0, hi - lo), 2.4, 32)
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    # 제 (u, v, w) → (x + u·c − v·s, hi − w, z + u·s + v·c)
    return cr.transform([[c, -s, 0, x], [0, 0, -1, hi], [s, c, 0, z]])


def show_pose():
    """그림·겹침 검사 자세: 두 번째 주기에서 멈치·스프링이 쉬고(δ = σ = 0) 밸런스가 가운데에 가장 가까울 때 — (ψ, φ)"""
    rows, _, _ = simulate()
    r = min((q for q in rows if 2.0 <= q[0] <= 4.0 and q[2] == 0.0 and q[3] == 0.0), key=lambda q: abs(q[1]))
    return r[1], r[4]


def wheel_at(phi):
    return _front(CM.layers([(rot(wheel_plan(), phi, 0, 0), 0, T)]), W[0], W[1], Y2[0])


def roller_at(psi):
    return _front(CM.layers([(rot(roller_plan(), psi, 0, 0), 0, T)]), A[0], A[1], Y2[0])


def detent_at():
    body, lip = detent_layers()
    return _front(CM.layers([(mv(body, -PB[0], -PB[1]), 0, T), (mv(lip, -PB[0], -PB[1]), T, 2 * T)]), PB[0], PB[1], Y2[0])


def spring_at():
    return _front(CM.layers([(spring_plan(), 0, T)]), 0.0, 0.0, Y3[0] - 0.1)


def pin_arm_at(psi):
    """핀 층이 뒤(L3), 팔 층이 앞(L4) — 앞에서 본 모양이 위 그림과 같다(뽑을 때는 거울 모양 STL 을 팔 층이 바닥에 오게)"""
    a, p = pin_arm_layers()
    return _front(CM.layers([(rot(p, psi, 0, 0), 0, T), (rot(a, psi, 0, 0), T, 2 * T)]), A[0], A[1], Y3[0] - 0.1)


def pulley_at(phi):
    c, s = math.cos(math.radians(phi)), math.sin(math.radians(phi))
    return _front(CM.pulley("big").transform(CM.mat([[c, -s, 0], [s, c, 0], [0, 0, 1]])), W[0], W[1], Y_PUL[1])


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return ([(f"세로 빔 아래 핀 {n}번", ("아랫변", n), "y") for n in COLS] + [(f"세로 빔 위 핀 {n}번", ("윗변", n), "y") for n in COLS] +
            [("롤러 축 A(8칸 축)", ("왼변", 13), "y"), ("멈치 축 b(4칸 축)", ("오른변", 13), "y"), ("고무줄 핀", ("아랫변", BAND_N), "y")] +
            [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N])


def solids_at(psi, phi):
    """[(이름, 입체)] — 멈치·스프링은 쉬는 자세(δ = σ = 0)"""
    import solids as SD
    out = [("틀", SD.frame(FRAME))]
    for x in COL_X:
        out.append((f"세로 빔 x{x:.0f}", _beam_solid((x, -4, 0), (x, -4, 112), "y")))
        out += [(f"세로 빔 핀 x{x:.0f} z{z:.0f}", SD.cylinder((x, 8, z), (x, -8, z), 2.4)) for z in (0.0, 112.0)]
    out += [("바퀴 축", _axle_y(W[0], W[1], *AXW_Y, deg=phi)), ("바퀴 축 뒤 부시", SD.tube((W[0], 16, W[1]), (W[0], 24, W[1]), 3.6)),
            ("901 큰 도르래", pulley_at(phi)), ("탈진 바퀴", wheel_at(phi)),
            ("롤러 축", _axle_y(A[0], A[1], *AXA_Y, deg=psi)), ("롤러 축 뒤 부시", SD.tube((A[0], 8, A[1]), (A[0], 16, A[1]), 3.6)),
            ("밸런스 바퀴", SD.tube((A[0], Y_BAL[0], A[1]), (A[0], Y_BAL[1], A[1]), 28.0)),
            ("롤러 축 부시(틀 앞)", SD.tube((A[0], -8, A[1]), (A[0], 0, A[1]), 3.6)), ("롤러", roller_at(psi)),
            ("핀 a 팔", pin_arm_at(psi)), ("롤러 축 앞 부시", SD.tube((A[0], -40, A[1]), (A[0], -32, A[1]), 3.6)),
            ("멈치 축", _axle_y(PB[0], PB[1], *AXB_Y)), ("멈치 축 부시(틀 앞)", SD.tube((PB[0], -8, PB[1]), (PB[0], 0, PB[1]), 3.6)),
            ("멈치", detent_at()), ("멈치 축 앞 부시", SD.tube((PB[0], -24, PB[1]), (PB[0], -16, PB[1]), 3.6)),
            ("908 판 스프링", spring_at()),
            ("멈치 받침 3칸 핀", SD.cylinder((BANK[0], 0, BANK[1]), (BANK[0], -24, BANK[1]), 2.4)),
            ("고무줄 핀", SD.cylinder((BAND_PIN[0], 0, 0), (BAND_PIN[0], 16, 0), 2.4))]
    out += [(f"908 뿌리 핀 x{x:.0f}", SD.cylinder((x, -8, BAND_Y), (x, -24, BAND_Y), 2.4)) for x in (H0, H0 - STUD)]
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, 4.0), (x, FOOT_YC, -12.0), 2.4)))
        out.append((f"발 7칸 빔 x{x:.0f}", _beam_solid((x, FOOT_Y[0], FOOT_Z), (x, FOOT_Y[1], FOOT_Z), "z")))
    return out


def overlaps():
    psi, phi = show_pose()
    sol = solids_at(psi, phi)
    bad, worst, n = [], 0.0, 0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            v = (sol[i][1] ^ sol[j][1]).volume()
            n += 1
            worst = max(worst, v)
            if v > 0.5:
                bad.append(f"{sol[i][0]}↔{sol[j][0]} {v:.2f}")
    return bad, worst, n


def stand_rows():
    bad, worst, n = overlaps()
    bal_pul = math.hypot(A[0] - W[0], A[1] - W[1]) - 28.0 - 16.0
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    return [
        FRAME.check_row(inserts()),
        ("레고·출력 부품끼리 겹치지 않음(쉬는 자세, 입체)", not bad,
         "; ".join(bad[:6]) if bad else f"짝 {n}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("세로 빔: 바퀴 축 W = 왼쪽 빔 9번, 멈치 받침 핀 = 오른쪽 빔 12번(설계 자리 그대로)",
         abs(COL_X[0] - W[0]) < 1e-9 and abs(COL_X[1] - BANK[0]) < 1e-9 and abs((W_HOLE - 1) * STUD - W[1]) < 1e-9 and abs((BANK_HOLE - 1) * STUD - BANK[1]) < 1e-9,
         f"빔 x {COL_X[0]:.0f}·{COL_X[1]:.0f}, W 빔 {W_HOLE}번, 받침 빔 {BANK_HOLE}번"),
        ("밸런스 바퀴(Ø56)는 도르래(Ø32) 뒤 층 — 앞에서 보면 둘이 겹쳐서", Y_BAL[0] >= Y_PUL[1] and bal_pul < 0,
         f"두 축 사이 {math.hypot(A[0] - W[0], A[1] - W[1]):.1f} < 28 + 16, 바퀴 y {Y_BAL[0]:.0f}~{Y_BAL[1]:.0f} / 도르래 y {Y_PUL[0]:.1f}~{Y_PUL[1]:.1f}"),
        ("축 길이: 바퀴 축 5칸·롤러 축 8칸·멈치 축 4칸(부시가 앞뒤에서 잡음)",
         abs(AXW_Y[0] - AXW_Y[1] - 5 * STUD) < 1e-9 and abs(AXA_Y[0] - AXA_Y[1] - 8 * STUD) < 1e-9 and abs(AXB_Y[0] - AXB_Y[1] - 4 * STUD) < 1e-9,
         f"바퀴 y {AXW_Y[0]:.0f}~{AXW_Y[1]:.0f}, 롤러 y {AXA_Y[0]:.0f}~{AXA_Y[1]:.0f}(밸런스 바퀴 속 8), 멈치 y {AXB_Y[0]:.0f}~{AXB_Y[1]:.0f}"),
        ("멈치 받침 3칸 핀 위 ~ 908 뿌리(같은 L3 층)", BAND_Y - 5.0 - (BANK[1] + 2.4) >= 0.5, f"{BAND_Y - 5.0 - (BANK[1] + 2.4):.1f} mm"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음", f0 <= Y4[1] - 4.0 and f1 >= 12.0, f"발 y {f0:.1f} ~ {f1:.1f}(가장 앞 부품 y −40, 밸런스 바퀴 뒤 끝 {Y_BAL[1]:.0f} 은 z {A[1] - 28:.0f} 위)"),
    ]


# ═════════════ 그림 ═════════════
def _scene(f, t, title):
    rows, _, _ = simulate()
    r = min(rows, key=lambda x: abs(x[0] - t))
    _, psi, dl, sg, phi, _ = r
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    hole_numbers(f, right, dx=7.0, dy=-1.2, every=2)
    for x in COL_X:             # 세로 15칸 빔 둘(틀 아랫변·윗변 3번·9번)
        g, _ = beam(15, x, 0, 90)
        f.lego(g, "beam15", 0.4, 0.8)
    for x in FOOT_X:            # 발(앞에서 본 7칸 빔 끝모습, 틀 밑)
        f.lego(box(x - 3.6, DESK, x + 3.6, -4.0), "beam7", 0.45, 0.9)
    f.path(Point(*W).buffer(16, 64), "none", LC.PRINT_STROKE, 1.0, dash="3 2")
    f.polyline([(W[0] + 14.3, W[1]), (W[0] + 14.3, 30), (BAND_PIN[0], 0)], C["ink"], 1.0, dash="4 2")
    f.lego(LineString([(W[0] + 14.3, 28), (BAND_PIN[0], 2)]).buffer(1.1), "band_white", 1.0, 0.6)
    f.pin(BAND_PIN[0], 0)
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
    f.axle(*A, psi, key="axle8")
    f.axle(*PB, -dl, key="axle4")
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
    hole_tag(f, 16, 64, "9번", dx=-10, dy=-9)
    f.at(500, 430, 2.4)
    _scene(f, t_sig, "시계로 갈 때: 띠만 눌려 휨(멈치는 그대로)")
    y = notes(f, 500, [
        "층(뒤 → 앞): 밸런스 바퀴 → 도르래 → 틀 → 세로 빔 둘(아랫변·윗변 3번·9번) → 바퀴·롤러·멈치 → 908 띠·갈고리 입술·핀 a → 핀 a 팔. 틀 밑 아랫변 2번·10번에 발(7칸 빔).",
        f"롤러 축 A = 왼변 13번, 멈치 축 b = 오른변 13번, 바퀴 축 W = 왼쪽 세로 빔 9번(A 에서 오른쪽 {W[0] - A[0]:.0f}·아래 {A[1] - W[1]:.0f}), 멈치 받침 핀 = 오른쪽 세로 빔 12번.",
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
        ("바퀴 아래 ~ 책상(발 빔 아랫면)", W[1] - R - DESK >= 3.0, f"{W[1] - R - DESK:.1f} mm"),
    ] + stand_rows()
