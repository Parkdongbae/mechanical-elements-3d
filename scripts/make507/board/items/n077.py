# 077 두 개의 폴 래칫 구동(핀 바퀴) — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m077.ts(kit/k077.ts), 설계표 docs/mm507-sheets/077.md 를 따라 만듦.
# 레버가 받침점에서 흔들리면, 레버의 위·아래에 매달린 폴 두 개가 번갈아 바퀴 테 앞면의 핀(기둥)을 밀어 바퀴가 늘 반시계로 돌아요.
#   · 핀 바퀴: 테 + 살 4개 + 허브 + 테 앞면의 핀 24개(15° 간격). 허브는 꼬치 둘레를 돌아요.
#   · 레버: 받침점 꼬치 둘레를 흔들려요. 받침점 위·아래에 폴 꼬치 받침이 있고, 아래쪽에 손잡이 기둥이 있어요.
#   · 폴 둘(길이가 달라요): 레버의 받침에 꽂은 꼬치 둘레를 돌아요. 끝에 핀 하나를 품는 오목한 자리(밀면)와 지붕이 있어요.
#     폴은 제 무게로 핀 위에 얹히고, 레버가 제 쪽으로 가면 핀을 밀고, 물러날 때는 핀을 타 넘어요.
# 한 폴이 물러나는 동안 다른 폴이 밀어서 바퀴가 거의 쉬지 않고 돌아요. 레버 한 번 왕복 = 핀 2칸(30°).
#
# 좌표(mm): x 오른쪽 +, y 위 +, z 앞 +. 이 파일의 입체는 모두 조립 좌표: 뒤판 앞면 z = 0(뒤판은 z −6~0).
# 바퀴 가운데·레버 받침점의 3D 모델 자리(−27.5, 77.5), (52.0, 101.25)를 가장 가까운 구멍 H7(−30, 80), P9(50, 100)으로 옮겼어요.
# 레버 흔들림 각과 아래 폴 길이는 3D 모델의 풀이(두 폴이 한 주기에 핀 정확히 2칸 + 위상)를 새 자리에서 다시 풀었어요(아래 solve).
# 움직임 검사는 폴·핀의 실제 윤곽을 움직여 가며 재요(미는 폴이 핀을 밀면 바퀴가 돌고, 물러나는 폴은 핀 위로 올라타요).
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 77
NAME = "두 개의 폴 래칫 구동(핀 바퀴)"
MODEL = "m077"

DEG = math.pi / 180
TAU = 2 * math.pi

# ── 3D 모델 값(k077.ts, × 50 mm) ──
M_O = (-27.5, 77.5)         # 바퀴 가운데
M_A = (52.0, 101.25)        # 레버 받침점
M_RP, M_PR, M_ROUT, M_RIN = 43.0, 2.0, 47.5, 36.5
M_AU, M_AL, M_LU, M_LL = 15.25, 17.0, 56.6, 43.95
M_PHI = 16.90
M_HAND = 62.5               # 레버 손잡이 끝(받침점 아래)
M_STEPS = 2                 # 레버 한 왕복에 도는 핀 칸 수

# ── 구멍판 위 자리 ──
WHEEL_H = "H7"
LEVER_H = "P9"
O = K.hole(WHEEL_H)         # (−30, 80)
AP = K.hole(LEVER_H)        # (50, 100)
REL_A = (AP[0] - O[0], AP[1] - O[1])     # 바퀴 가운데에서 받침점까지 (80, 20)

# ── 핀 바퀴 ──
N_PIN = 24
PITCH = 360.0 / N_PIN       # 15°
RP = 43.0                   # 핀 원 반지름
PR = 2.7                    # 핀 반지름(지름 5.4)
RIM_OUT, RIM_IN = 49.5, 36.5
HUB_R = 9.0
SPOKE_W = 8.0
SPOKE_A0 = PITCH / 2        # 살은 핀 사이에
Z_RING0 = (0.0, 2.0)
Z_WP = (2.0, 6.0)           # 테·살 판
Z_WH = (2.0, 8.0)           # 허브
Z_RING1 = (8.0, 10.0)
Z_PIN = (6.0, 21.0)         # 핀(판 위로 15): 폴이 꼬치에서 앞뒤로 기울어도 핀을 놓치지 않게 넉넉히
Z_PIN_MARK = 25.0           # 6칸마다 키 큰 핀(눈금)

# ── 레버·폴 ──
AU, AL = 16.0, 17.0         # 받침점에서 위·아래 폴 꼬치 받침까지(모델 15.25, 17)
LU = M_LU                   # 위 폴 길이(핀 자리 중심까지)
HD = 45.0                   # 받침점에서 손잡이 기둥까지(모델 손잡이 끝 62.5)
LEV_W = 12.0                # 레버 판 폭
BOSS_R = 6.5                # 폴 꼬치 받침·손잡이 기둥 반지름
Z_LV = (2.0, 8.0)
Z_BOSS = (8.0, 12.0)        # 폴 꼬치 받침
Z_POST = (8.0, 22.0)        # 손잡이 기둥
Z_PEG_HOLE = 4.0            # 폴 꼬치 구멍 바닥(구멍 z 4 ~ 12, 바닥 살 2)
Z_HAND_HOLE = 12.0          # 손잡이 구멍 바닥(구멍 z 12 ~ 22, 깊이 10)
Z_PAWL = (12.5, 16.5)       # 폴 막대(받침 위 0.5 mm 띄움)
Z_PHUB = (12.5, 18.5)       # 폴 고리(허브)는 6 mm 길이: 꼬치에서 덜 기울어요
Z_RING_P = (18.5, 20.5)     # 폴 꼬치 앞 고리
Z_RING_A = ((0.0, 2.0), (8.0, 10.0))     # 바퀴·레버 꼬치 고리(뒤, 앞)

# ── 폴 모양 ──
WB = 5.4                    # 폴 막대 폭
ROOF = 2.0                  # 지붕이 핀 중심 너머로 뻗은 길이
LIP = 1.2                   # 미는 면이 폴 축선(피벗 ~ 핀 자리 중심) 아래로 내려온 턱: 미는 힘이 폴을 들지 않고 핀 쪽으로 눌러요
HR = 5.5                    # 폴 고리(허브) 반지름
RC = PR + 0.2               # 핀 자리(오목한 면) 반지름
SEAT_GAP = 0.05             # 미는 면과 핀 사이 틈(출력 오차 몫)
CLR = 0.03                  # 올라탈 때 핀과 띄우는 틈

# ── 꼬치(길이 mm, 앞끝 z) ──
SK_AX = (20, 14.0)          # H7·P9: 뒤판 −6 ~ 14
SK_PEG = (20, 24.0)         # 폴 꼬치: 레버 받침 속 z 4 ~ 24(앞 고리 앞으로 3.5)
SK_HAND = (30, 42.0)        # 손잡이: 기둥 속 z 12 ~ 42
HAND_Z0 = Z_HAND_HOLE

SKEWERS = [
    dict(len=SK_AX[0], count=4, use="핀 바퀴 축과 레버 받침점 축(뒤판에 꼭 끼워요) 2개, 폴 꼬치(레버의 위·아래 받침 구멍에 앞에서 꽂아요) 2개", at=[WHEEL_H, LEVER_H]),
    dict(len=SK_HAND[0], count=1, use="손잡이(레버 손잡이 기둥 구멍에 꽂아요)", at=[]),
]
RINGS = {2: 6, 4: 0}        # 바퀴 축 2 + 받침점 축 2 + 폴 꼬치 2
BUY = []

G_ACC = 9.81e-3             # N/g
RHO_PLA = 1.24e-3           # g/mm³
FILL = 0.55                 # 채움 20 %·벽 3겹일 때 실제 무게 / 꽉 찬 무게(어림)
MU = 0.3                    # PLA 끼리·꼬치 마찰 계수(넉넉하게)


# ═════════════════ 풀이(k077.ts 의 meet·solvePair 를 옮김) ═════════════════
def _meet(r1, c2, r2, side):
    d = math.hypot(*c2)
    base = math.atan2(c2[1], c2[0])
    cs = max(-1.0, min(1.0, (d * d + r1 * r1 - r2 * r2) / (2 * d * r1)))
    a = base + side * math.acos(cs)
    return (r1 * math.cos(a), r1 * math.sin(a))


def _bisect(f, lo, hi, n=70):
    a, b = lo, hi
    fa = f(a)
    for _ in range(n):
        m = (a + b) / 2
        if f(m) * fa > 0:
            a = m
        else:
            b = m
    return (a + b) / 2


def _seat(p, L):
    """폴(피벗 p, 핀 자리까지 L)이 바퀴 위 핀 원의 핀을 품었을 때 그 핀의 각(도, 바퀴 가운데 기준)"""
    q = _meet(RP, p, L, 1)
    return math.degrees(math.atan2(q[1], q[0]))


def _pivots(phi, a=REL_A, au=AU, al=AL):
    """레버 각 phi(도, 반시계 +)일 때 위·아래 폴 피벗(바퀴 가운데 기준)"""
    s, c = math.sin(phi * DEG), math.cos(phi * DEG)
    return (a[0] - au * s, a[1] + au * c), (a[0] + al * s, a[1] - al * c)


@lru_cache(None)
def solve():
    """레버 진폭 PHI(도)와 아래 폴 길이 LL: 한 주기에 정확히 핀 2칸 + 두 폴의 위상(헛걸음 0.1칸)"""
    lost = 0.1 * PITCH
    amp_rng = (0.05, 0.6)

    def pv(phi_rad):
        return _pivots(phi_rad / DEG)

    def dU(amp):
        return _seat(pv(amp)[0], LU) - _seat(pv(-amp)[0], LU)

    def dL(amp, L):
        return _seat(pv(-amp)[1], L) - _seat(pv(amp)[1], L)

    def amp_for(L):
        return _bisect(lambda a: dU(a) + dL(a, L) - (M_STEPS * PITCH + 2 * lost) * DEG * 0 - (M_STEPS * PITCH + 2 * lost), amp_rng[0], amp_rng[1])

    def res(L):
        amp = amp_for(L)
        ph = _seat(pv(amp)[0], LU) - _seat(pv(amp)[1], L)
        x = (ph - lost) / PITCH
        return x - round(x)

    L0, half = 44.0, 0.12 * 50
    step = half / 200
    best = None
    for i in range(200):
        for s in (1, -1):
            a = L0 + s * i * step
            b = a + s * step
            ra, rb = res(a), res(b)
            if ra * rb <= 0 and abs(ra - rb) < 0.3:
                best = _bisect(res, min(a, b), max(a, b), 60)
                break
        if best is not None:
            break
    L = best if best is not None else L0
    return amp_for(L) / DEG, L


def _amp_deg():
    return solve()[0]


PHI = None  # 아래에서 채움


def _init_consts():
    global PHI
    PHI = _amp_deg()


# solve 의 amp 는 도(= 위 식이 도 단위로 계산)이므로 PHI 는 도
_init_consts()
LL = solve()[1]
LOST_DEG = 0.1 * PITCH


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _ring(x, y, z0, t=2.0):
    return _cyl(K.RING_OD / 2, z0, z0 + t, x, y, 48) - _cyl(K.RING_D / 2, z0 - 1, z0 + t + 1, x, y, 48)


def rot_about(m, c, deg):
    return m.translate((-c[0], -c[1], 0.0)).rotate((0.0, 0.0, deg)).translate((c[0], c[1], 0.0))


def vol(m):
    return float(m.volume())


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지(048·049 방식)"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _place(m):
    """출력 자세: 바닥 z = 0, 가운데를 원점 가까이"""
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def _com(m):
    c = K.to_mesh(m).center_mass
    return float(c[0]), float(c[1]), float(c[2])


# ═════════════════ 핀 바퀴 ═════════════════
def _spokes():
    s = []
    for k in range(4):
        a = SPOKE_A0 + 90 * k
        s.append(affinity.rotate(box(0, -SPOKE_W / 2, RIM_IN + 1.0, SPOKE_W / 2), a, origin=(0, 0)))
    return unary_union(s)


def pin_xy0(i):
    """핀 i 의 자리(바퀴 가운데 기준, 바퀴 각 0)"""
    return (RP * math.cos(i * PITCH * DEG), RP * math.sin(i * PITCH * DEG))


@lru_cache(None)
def wheel_local():
    """바퀴(가운데 원점, 각 0): 판 z 2~6 + 허브 z 2~8 + 핀 24개"""
    rim = circ(RIM_OUT, n=128).difference(circ(RIM_IN, n=128))
    plate = unary_union([rim, _spokes(), circ(HUB_R)]).difference(K.turn_hole())
    m = K.prism(plate, *Z_WP)
    hub = K.prism(circ(HUB_R - 0.6).difference(K.turn_hole()), Z_WP[1] - 0.5, Z_WH[1])
    m = m + hub
    for i in range(N_PIN):
        x, y = pin_xy0(i)
        top = Z_PIN_MARK if i % 6 == 0 else Z_PIN[1]
        m = m + _cyl(PR, Z_PIN[0] - 0.5, top, x, y, 48)
    return m


def wheel_solid(w):
    """바퀴가 반시계로 w 도 돈 자세(조립 자리)"""
    return wheel_local().rotate((0.0, 0.0, w)).translate((O[0], O[1], 0.0))


def wheel_print():
    return _place(wheel_local())


@lru_cache(None)
def wheel_plan0():
    return K.D.man_plan(wheel_local())


# ═════════════════ 레버 ═════════════════
U_PEG = (AP[0], AP[1] + AU)
L_PEG = (AP[0], AP[1] - AL)
HANDLE = (AP[0], AP[1] - HD)


@lru_cache(None)
def lever_plan0():
    """레버 판(받침점 가운데, 수직) — 위 폴 받침에서 손잡이 기둥까지"""
    bar = K.stadium(U_PEG, HANDLE, LEV_W)
    discs = unary_union([circ(BOSS_R, U_PEG), circ(BOSS_R, L_PEG), circ(BOSS_R, HANDLE)])
    return unary_union([bar, discs]).buffer(0)


@lru_cache(None)
def lever_asm():
    m = K.prism(lever_plan0(), *Z_LV)
    for c in (U_PEG, L_PEG):
        m = m + K.prism(circ(BOSS_R, c), Z_LV[1] - 0.5, Z_BOSS[1])
    m = m + K.prism(circ(BOSS_R, HANDLE), Z_LV[1] - 0.5, Z_POST[1])
    m = m - K.prism(K.turn_hole(*AP), Z_LV[0] - 1, Z_LV[1] + 1)
    for c in (U_PEG, L_PEG):
        m = m - K.prism(K.fit_hole(*c), Z_PEG_HOLE, Z_BOSS[1] + 1)
    m = m - K.prism(K.fit_hole(*HANDLE), Z_HAND_HOLE, Z_POST[1] + 1)
    return m


def lever_solid(phi):
    return rot_about(lever_asm(), AP, phi)


def lever_print():
    return _place(lever_asm())


def lever_plan(phi):
    return affinity.rotate(K.D.man_plan(lever_asm()), phi, origin=AP)


def peg_xy(phi):
    """위·아래 폴 꼬치 자리(조립 좌표)"""
    u = affinity.rotate(Point(*U_PEG), phi, origin=AP)
    l = affinity.rotate(Point(*L_PEG), phi, origin=AP)
    return (u.x, u.y), (l.x, l.y)


def handle_xy(phi):
    h = affinity.rotate(Point(*HANDLE), phi, origin=AP)
    return (h.x, h.y)


# ═════════════════ 폴 ═════════════════
@lru_cache(None)
def pawl_local(L):
    """폴 윤곽(수학 좌표: 원점 = 피벗 구멍, +x = 끝 쪽, 몸은 y ≥ −LIP 쪽, 핀 자리 중심 = (L, 0)).
    밑면이 축선보다 LIP 만큼 아래라 미는 면(핀 자리의 피벗 쪽 벽)이 축선 아래까지 내려와요(모서리를 둥글게 깎아도)."""
    body = box(0, -LIP, L + ROOF, WB).difference(Point(L, 0).buffer(RC, 48))
    body = body.buffer(-0.9, 16).buffer(0.9, 16)
    hub = Point(0, 0).buffer(HR, 48)
    return unary_union([body, hub]).buffer(0)


def pawl_flat(L, hole=True):
    """출력·조립에 쓰는 평면 모양(몸이 −y 쪽으로 뒤집힌 틀: 왼쪽을 보는 폴에서 몸이 위로 가게)"""
    g = affinity.scale(pawl_local(L), 1, -1, origin=(0, 0))
    return g.difference(K.turn_hole()).buffer(0) if hole else g


def pawl_world(L, piv, psi):
    g = affinity.rotate(affinity.scale(pawl_local(L), 1, -1, origin=(0, 0)), psi, origin=(0, 0))
    return affinity.translate(g, *piv)


def pawl_body(L, piv_abs, psi):
    """조립 좌표에서의 폴 평면(구멍 없음) — piv_abs 는 조립 좌표 피벗"""
    return pawl_world(L, piv_abs, psi)


@lru_cache(None)
def pawl_asm(L):
    hub = circ(HR).difference(K.turn_hole()).buffer(0)
    return K.prism(pawl_flat(L), *Z_PAWL) + K.prism(hub, Z_PAWL[1] - 0.5, Z_PHUB[1])


def pawl_solid(L, piv_abs, psi):
    return pawl_asm(L).rotate((0.0, 0.0, psi)).translate((piv_abs[0], piv_abs[1], 0.0))


def pawl_print(L):
    return _place(pawl_asm(L))


# ═════════════════ 움직임 흉내(평면, 실제 윤곽) ═════════════════
def _pin_xy(w, i):
    a = (w + i * PITCH) * DEG
    return (RP * math.cos(a), RP * math.sin(a))


def _near(piv, L, w):
    out = []
    for i in range(N_PIN):
        x, y = _pin_xy(w, i)
        if math.hypot(x - piv[0], y - piv[1]) < L + 12:
            out.append(i)
    return out


def _free(L, piv, psi, pl, w, clr=CLR):
    g = pawl_world(L, piv, psi)
    for i in pl:
        x, y = _pin_xy(w, i)
        if g.distance(Point(x, y)) < PR + clr:
            return False
    return True


def _rest(L, piv, w, psi_ref, start=-8.0, step=1.0, maxd=70):
    """폴이 위에서 제 무게로 내려앉아 처음 닿는 각(핀 위에 얹힌 자세)"""
    pl = _near(piv, L, w)
    psi = psi_ref + start
    k = 0
    while not _free(L, piv, psi, pl, w):
        psi -= 2.0
        k += 1
        if k > 40:
            return None
    n = 0
    while n * step < maxd and _free(L, piv, psi + step, pl, w):
        psi += step
        n += 1
    lo, hi = psi, psi + step
    for _ in range(12):
        m = (lo + hi) / 2
        if _free(L, piv, m, pl, w):
            lo = m
        else:
            hi = m
    return lo


def simulate(phi_amp, l_low, ncyc=2, dv=0.5, l_up=LU, pre=1, jig=(0.0, 0.0), eps=0.7):
    """레버를 사인 왕복시키며 바퀴·폴을 움직인다.
    jig = 받침점의 바퀴 가운데에 대한 어긋남(놀음, mm).
    규칙: 미는 폴은 핀 자리(오목한 면)에 핀이 들어오면 그 핀을 따라가며 밀고(자리 거리를 지키도록 바퀴가 돌고, 폴은 핀 중심을 가리킴),
          물러나는 폴과 아직 핀을 못 품은 폴은 제 무게로 핀 위에 내려앉는 자세(올라타기)를 취한다. 바퀴는 거꾸로 가지 않는다."""
    Ls = {"U": l_up, "L": l_low}
    a = (REL_A[0] + jig[0], REL_A[1] + jig[1])
    pv0 = _pivots(-phi_amp, a)
    w = (_seat(pv0[0], l_up - 0.2 + SEAT_GAP) + LOST_DEG) % PITCH
    eng = {"U": None, "L": None}
    psi = {}
    log = []
    for i in range(int(round(360 * (ncyc + pre) / dv)) + 1):
        v = i * dv
        vm = v % 360
        phi = -phi_amp * math.cos(vm * DEG)
        pU, pL = _pivots(phi, a)
        pv = {"U": pU, "L": pL}
        push = "U" if vm < 180 else "L"
        ret = "L" if push == "U" else "U"
        eng[ret] = None
        if eng[push] is not None:
            e = eng[push]
            sa = _seat(pv[push], Ls[push] - 0.2 + SEAT_GAP)
            wn = sa - e * PITCH
            wn += 360 * round((w - wn) / 360)
            if wn > w:
                w = wn
        for k in ("U", "L"):
            piv = pv[k]
            if eng[k] is not None:
                x, y = _pin_xy(w, eng[k])
                psi[k] = math.degrees(math.atan2(y - piv[1], x - piv[0]))
            else:
                ref = psi[k] if psi.get(k) is not None else math.degrees(math.atan2(-piv[1], -piv[0]))
                psi[k] = _rest(Ls[k], piv, w, ref)
                if psi[k] is None:
                    return dict(fail=("nofree", v, k), log=log, pl=Ls)
        if eng[push] is None:
            cc = (pv[push][0] + Ls[push] * math.cos(psi[push] * DEG), pv[push][1] + Ls[push] * math.sin(psi[push] * DEG))
            for j in range(N_PIN):
                x, y = _pin_xy(w, j)
                if math.hypot(x - cc[0], y - cc[1]) <= eps:
                    eng[push] = j
                    break
        log.append(dict(v=v, phi=phi, w=w, psiU=psi["U"], psiL=psi["L"], push=push, eU=eng["U"], eL=eng["L"]))
    return dict(log=log, pl=Ls)


@lru_cache(None)
def cycle():
    """레버를 세 번 왕복(첫 번은 준비) 시킨 기록. 두 번째·세 번째를 쓴다"""
    return simulate(PHI, LL, ncyc=2, dv=0.5)


def cyc_rows(k=1):
    """k 번째(0 = 준비) 한 주기 기록"""
    lg = cycle()["log"]
    return [r for r in lg if 360 * k <= r["v"] < 360 * (k + 1) + 1e-9]


# ═════════════════ 자리(입체) ═════════════════
def pivots_abs(phi):
    """조립 좌표에서 위·아래 폴 피벗"""
    u, l = peg_xy(phi)
    return u, l


def board_solid():
    holes = _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *O, 32) + _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *AP, 32)
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T)) - holes


def statics():
    s = []
    s.append(("바퀴 축 꼬치", _sk(*O, -K.BOARD_T, SK_AX[1])))
    s.append(("바퀴 축 고리(뒤)", _ring(*O, Z_RING_A[0][0])))
    s.append(("바퀴 축 고리(앞)", _ring(*O, Z_RING1[0])))
    s.append(("받침점 꼬치", _sk(*AP, -K.BOARD_T, SK_AX[1])))
    s.append(("받침점 고리(뒤)", _ring(*AP, Z_RING_A[0][0])))
    s.append(("받침점 고리(앞)", _ring(*AP, Z_RING1[0])))
    s.append(("뒤판", board_solid()))
    s.append(("바닥판", mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))))
    return s


def movers(r):
    """한 자세 r(기록 한 줄)의 움직이는 부품들(이름, 입체)"""
    phi = r["phi"]
    pu, pl = pivots_abs(phi)
    hx, hy = handle_xy(phi)
    return [
        ("핀 바퀴", wheel_solid(r["w"])),
        ("레버", lever_solid(phi)),
        ("위 폴", pawl_solid(LU, pu, r["psiU"])),
        ("아래 폴", pawl_solid(LL, pl, r["psiL"])),
        ("위 폴 꼬치", _sk(pu[0], pu[1], Z_PEG_HOLE, SK_PEG[1])),
        ("아래 폴 꼬치", _sk(pl[0], pl[1], Z_PEG_HOLE, SK_PEG[1])),
        ("위 폴 꼬치 고리", _ring(pu[0], pu[1], Z_RING_P[0])),
        ("아래 폴 꼬치 고리", _ring(pl[0], pl[1], Z_RING_P[0])),
        ("손잡이 꼬치", _sk(hx, hy, HAND_Z0, SK_HAND[1])),
    ]


def _bb_hit(a, b):
    ba, bb = a.bounding_box(), b.bounding_box()
    return not (ba[3] < bb[0] or bb[3] < ba[0] or ba[4] < bb[1] or bb[4] < ba[1] or ba[5] < bb[2] or bb[5] < ba[2])


def overlaps(states):
    st = statics()
    worst, bad, n = 0.0, [], 0
    for r in states:
        mv = movers(r)
        for i in range(len(mv)):
            for j in range(i + 1, len(mv)):
                if not _bb_hit(mv[i][1], mv[j][1]):
                    n += 1
                    continue
                v = vol(mv[i][1] ^ mv[j][1])
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {mv[j][0]}(레버 {r['phi']:.1f}°) {v:.2f}")
            for sn, sm in st:
                if not _bb_hit(mv[i][1], sm):
                    n += 1
                    continue
                v = vol(mv[i][1] ^ sm)
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {sn}(레버 {r['phi']:.1f}°) {v:.2f}")
    return bad, worst, n


def sample_states():
    """한 주기(두 번째 왕복): 레버 15°(주기 각)마다 + 바퀴가 서고 가는 때(미는 폴이 바뀌는 때 앞뒤)"""
    rows = cyc_rows(1)
    pick = [r for r in rows if abs(r["v"] / 15.0 - round(r["v"] / 15.0)) < 1e-6]
    prevw = rows[0]["w"]
    ev = []
    for a, b in zip(rows, rows[1:]):
        if (a["w"] - prevw < 1e-9) != (b["w"] - a["w"] < 1e-9):
            ev += [a, b]
        prevw = a["w"]
    for r in rows:
        if abs(r["v"] % 180) < 3.0 or abs(r["v"] % 180) > 177.0:
            ev.append(r)
    seen, out = set(), []
    for r in pick + ev:
        if r["v"] not in seen:
            seen.add(r["v"])
            out.append(r)
    return out


PARTS = [
    dict(file="077-wheel.stl", label="핀 바퀴(바깥 테·바퀴살 4개·가운데 굵은 통(허브) + 핀 24개, 한 몸)", count=1, make=wheel_print,
         pose="뒤판 쪽 평평한 면을 바닥에 놓고 핀이 위로 서게 뽑아요(서포트 없음)"),
    dict(file="077-lever.stl", label="레버(폴 꼬치 받침 둘 + 손잡이 기둥)", count=1, make=lever_print,
         pose="뒤판 쪽 평평한 면을 바닥에 놓고 받침과 기둥이 위로 서게 뽑아요(서포트 없음)"),
    dict(file="077-pawl-up.stl", label="위 폴(긴 폴)", count=1, make=lambda: pawl_print(LU), pose="납작하게 눕혀 뽑아요(서포트 없음)"),
    dict(file="077-pawl-low.stl", label="아래 폴(짧은 폴)", count=1, make=lambda: pawl_print(LL), pose="납작하게 눕혀 뽑아요(서포트 없음)"),
]


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="레버(손잡이가 달린 막대)를 오른쪽 왼쪽으로 흔들어요. 레버에는 폴(핀을 미는 막대) 두 개가 매달려 있고, 바퀴 앞면에는 핀 24개가 서 있어요. "
              "레버가 한쪽으로 기울 때는 위 폴이 핀 하나를 밀어 바퀴를 돌리고, 그동안 아래 폴은 핀 위를 타 넘어 물러나요. 반대쪽으로 기울 때는 거꾸로 아래 폴이 밀고 위 폴이 물러나요. "
              "한 폴이 돌아오는 동안 다른 폴이 밀기 때문에 바퀴는 거의 쉬지 않고 늘 같은 쪽(반시계, 왼쪽)으로만 돌아요. 이렇게 한쪽으로만 돌게 하는 장치를 래칫이라고 해요. "
              "레버를 한 번 오가면 핀이 2칸(30°) 가요.",
    steps=[
        f"꼬치를 표대로 잘라요. {SK_AX[0]} mm 4개, {SK_HAND[0]} mm 1개예요. 자른 끝은 사포로 매끈하게 다듬어요.",
        f"{WHEEL_H} 구멍에 {SK_AX[0]} mm 꼬치를 뒤에서 꼭 끼워요. 앞으로 {SK_AX[1]:g} mm 나와요. 얇은 고리(2 mm) 1개를 뒤판까지 밀어 넣어요.",
        "핀 바퀴를 핀이 앞으로 오게 끼운 뒤, 얇은 고리 1개를 앞에 끼워요. 키 큰 핀이 6칸마다 하나씩 있어요.",
        f"{LEVER_H} 구멍에 {SK_AX[0]} mm 꼬치를 꼭 끼워요. 얇은 고리 1개를 뒤판까지 밀어 넣고, 레버(손잡이 기둥이 아래로 가게)를 끼운 뒤 얇은 고리 1개를 앞에 끼워요. 레버가 가볍게 돌아야 해요.",
        f"{SK_PEG[0]} mm 꼬치 2개를 레버의 위쪽 둥근 받침과 받침점 바로 아래 둥근 받침 구멍에 앞에서 끝까지 밀어 넣어요. 꼭 끼어요.",
        "긴 폴(위 폴)을 위 꼬치에, 짧은 폴(아래 폴)을 아래 꼬치에 끼워요. 폴 끝의 오목한 쪽이 바퀴 쪽(왼쪽)을 보게 하고, 앞에 얇은 고리를 하나씩 끼워요. 폴 끝이 핀 위에 사뿐히 얹히고, 손을 떼면 제 무게로 핀 사이에 내려앉아야 해요.",
        f"{SK_HAND[0]} mm 꼬치를 손잡이 기둥 구멍에 바닥에 닿을 때까지 꽂아요. 손에 잡히는 부분이 20 mm 나와요.",
        "손잡이를 오른쪽 왼쪽으로 천천히 흔들어요. 오른쪽으로 밀 때는 위 폴이, 왼쪽으로 당길 때는 아래 폴이 핀을 밀어요. 한 번 오가면 핀 2칸 가요. 바퀴가 거꾸로 가려 하면 핀을 품은 폴이 막아요.",
    ],
    ask=["레버를 한 번 오가면 바퀴는 핀 몇 칸, 몇 도 돌까요? 바퀴가 한 바퀴 돌려면 레버를 몇 번 흔들어야 할까요?",
         "폴을 하나만 달면 어떻게 될까요? 레버가 돌아오는 동안 바퀴는 어떻게 될지 생각해 봐요.",
         "폴이 제 무게로 핀 사이에 내려앉지 못하면 바퀴는 어떻게 될까요? 폴 꼬치를 너무 꽉 끼우면 어떻게 될지 돌려 보며 알아봐요."],
    simplify=[
        f"모델에서 바퀴 가운데와 레버 받침점은 구멍판 구멍에 딱 맞지 않아서 가장 가까운 구멍 {WHEEL_H}(모델에서 {math.dist(O, M_O):.1f} mm 옮김), {LEVER_H}(모델에서 {math.dist(AP, M_A):.1f} mm 옮김)로 옮겼어요. "
        f"받침점이 바퀴 가운데에서 가로 {REL_A[0]:.0f} mm, 세로 {REL_A[1]:.0f} mm 떨어지게 되어(모델은 79.5 mm, 23.75 mm), 모델과 같은 방법(한 주기에 핀 정확히 2칸 + 두 폴의 위상)으로 다시 풀어 "
        f"레버가 한쪽으로 흔들리는 각을 {PHI:.1f}°(모델 {M_PHI:.1f}°), 아래 폴 길이를 {LL:.1f} mm(모델 {M_LL:.1f} mm)로 했어요. 위 폴 길이는 {LU:.1f} mm 로 같아요.",
        f"핀은 모델처럼 24개(15° 간격), 핀 원 반지름 {RP:.0f} mm 로 같아요. 대신 출력으로 단단하게 하려고 핀 지름을 4 mm 에서 {2 * PR:.1f} mm 로 굵게 하고 판 위로 {Z_PIN[1] - Z_PIN[0]:.0f} mm 서게 했어요. "
        f"모델의 폴 막대는 두께 2 mm 의 얇은 막대라서, 출력 폴은 폭 {WB + LIP:g} mm, 두께 {Z_PAWL[1] - Z_PAWL[0]:g} mm 로 굵게 하고, 꼬치에서 덜 기울게 고리 부분을 {Z_PHUB[1] - Z_PHUB[0]:g} mm 로 길게 했어요. 폴 끝 오목한 자리 반지름은 핀보다 0.2 mm 커요. "
        f"모델은 미는 면이 폴의 가운데 선(고리 가운데와 핀 자리 가운데를 잇는 선)에서 끝나지만, 출력 폴은 모서리가 둥글어 그대로면 미는 힘이 폴을 들어 올려요. 그래서 미는 면을 축선 아래로 {LIP:g} mm 더 내려서, 핀을 받치는 작은 턱(계단 모양 면)을 만들었어요.",
        "모델에서는 폴이 핀 위에 얹힌 자세를 식으로 정해 주지만, 여기서는 폴이 제 무게로 핀 위에 내려앉아요. 폴 고리는 뒤판이 아니라 레버에 꽂은 꼬치(폴 꼬치) 둘레를 돌아요. 모델의 폴 핀(받침점에서 위·아래)과 같은 자리예요.",
        f"레버 손잡이는 모델에서 받침점 아래로 {M_HAND:.1f} mm 까지 가는 나무 손잡이예요. 여기서는 받침점 아래 {HD:.0f} mm 에 손잡이 기둥을 세우고 30 mm 꼬치를 꽂아 손으로 잡게 했어요(손가락 자리를 위해 꼬치가 뒤판에서 12 mm 이상 떨어져 시작해요).",
        "모델에는 바퀴가 거꾸로 가지 못하게 하는 따로 된 걸쇠가 없어요. 여기서도 만들지 않았어요. 물러나는 폴이 핀을 타 넘을 때 바퀴를 뒤로 끄는 힘이 축 마찰보다 클 때가 있지만, "
        "계산해 보면 그때는 늘 다른 폴이 핀을 밀고 있어서 바퀴가 뒤로 가지 않아요. 바퀴가 거꾸로 가려 하면 핀을 품은 폴이 막아요.",
        "모델의 바퀴 테 위의 노란 표시 핀 대신, 6칸마다 키 큰 핀을 세워 바퀴가 몇 칸 돌았는지 보게 했어요.",
    ],
    note="핀 바퀴는 뒤판 쪽 평평한 면, 레버는 뒤판 쪽 평평한 면을 바닥에 놓고 뽑아요. 폴은 납작하게 눕혀 뽑아요. 채움 20% 이상, 벽 3겹으로 해요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요. 폴은 꼬치 둘레를 아주 가볍게 돌아야 해요. 안 돌면 구멍을 꼬치로 한 번 돌려 다듬어요.",
)


# ═════════════════ 그림 ═════════════════
def _state(v):
    """기록 두 번째 주기에서 레버 주기 각 v 에 가장 가까운 자세"""
    rows = cyc_rows(1)
    return min(rows, key=lambda r: abs(r["v"] - 360 - v))


def _scene(f, r, op_new=0.95, dashed=True):
    C_ = K.D.C
    phi = r["phi"]
    pu, pl = pivots_abs(phi)
    wp = affinity.rotate(wheel_plan0(), r["w"], origin=(0, 0))
    wp = affinity.translate(wp, *O)
    f.printed(wp, 0.9)
    for i in range(N_PIN):
        x, y = _pin_xy(r["w"], i)
        mark = i % 6 == 0
        f.path(circ(PR, (O[0] + x, O[1] + y), 24), "#d97706" if mark else "#f59e0b", C_["part_s"], 1.0)
    if dashed:
        for a in (-PHI, PHI):
            f.path(lever_plan(a), "none", C_["part_s"], 0.8, 1.0, "5 3")
    f.printed(lever_plan(phi), 0.9)
    f.printed(pawl_body(LU, pu, r["psiU"]).difference(K.turn_hole(*pu)), op_new)
    f.printed(pawl_body(LL, pl, r["psiL"]).difference(K.turn_hole(*pl)), op_new)
    return pu, pl


def draw():
    C_ = K.D.C
    r0 = _state(120.0)      # 위 폴이 한창 밀 때(레버가 오른쪽 위로 기울기 시작해 가운데 가까이)
    pu, pl = pivots_abs(r0["phi"])
    hx, hy = handle_xy(r0["phi"])
    # ───── 조립 그림 ─────
    f = K.Fig(1100, 900)
    f.at(600, 840, 5.2)
    f.text(20, 28, f"{NO:03d} 두 개의 폴 래칫 구동 조립 — 뒤판 정면도(구멍 이름 = 꽂는 자리)", "h", "start", px=True)
    f.board(cols=("B", "S"), rows=(2, 13))
    _scene(f, r0)
    f.skewer_end(*O, name=WHEEL_H, dy=-12)
    f.skewer_end(*AP, name=LEVER_H, dy=-12)
    f.skewer_end(*pu, name="")
    f.skewer_end(*pl, name="")
    f.skewer_end(hx, hy, name="")
    f.arc_arrow(O[0], O[1], RIM_OUT + 5, 150, 205)       # 바퀴는 반시계(왼쪽 가장자리가 아래로)
    f.arc_arrow(AP[0], AP[1], HD + 9, 255, 300)          # 레버는 오른쪽 왼쪽으로 오가요
    f.arc_arrow(AP[0], AP[1], HD + 9, 300, 255)
    f.label(O[0] - 25, O[1] + 43, -112, 152, "핀 바퀴(핀 24개)", "start")
    f.label(pu[0] - 30, pu[1] + 1, 12, 153, "위 폴(긴 폴)", "start")
    lc = pawl_body(LL, pl, r0["psiL"]).centroid
    f.label(lc.x, lc.y, 30, 28, "아래 폴(짧은 폴)", "start")
    f.label(AP[0] + 3, AP[1] + 8, 62, 153, "레버(받침점 P9)", "start")
    f.label(hx, hy, 70, 30, "손잡이 꼬치", "start")
    tall = min((_pin_xy(r0["w"], i) for i in range(0, N_PIN, 6)), key=lambda q: q[1])
    f.label(O[0] + tall[0], O[1] + tall[1] - PR, -50, 14, "키 큰 핀(6칸마다)", "end")
    K.notes(f, 830, [
        "● 파란 글자 = 꼬치를 꽂는 구멍. 주황 빗금 = 출력 부품. 점선 = 레버가 가장 많이 기운 두 자리. 굵은 주황 원 = 핀.",
        f"● 바퀴 축 {WHEEL_H}·레버 축 {LEVER_H}(둘 다 {SK_AX[0]} mm), 폴 꼬치 {SK_PEG[0]} mm 2개(레버에 꽂음), 손잡이 {SK_HAND[0]} mm. 손잡이를 오른쪽으로 밀면 위 폴이, 왼쪽으로 당기면 아래 폴이 핀을 밀어요.",
        f"● 레버 한 번 오가면 핀 2칸(30°), 늘 반시계 방향이에요. 레버는 ±{PHI:.1f}° 흔들려요.",
    ])
    a1 = f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 두 개의 폴 래칫 구동 조립 그림")

    # ───── 부품 그림 ─────
    g = K.Fig(1100, 1060)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 4가지 + 꼬치 자르기 표", "h", "start", px=True)
    # 핀 바퀴
    g.at(250, 290, 2.4)
    g.printed(wheel_plan0(), 1.0)
    for i in range(N_PIN):
        g.path(circ(PR, pin_xy0(i), 20), "#f59e0b", C_["part_s"], 1.0)
    g.dimension(-RIM_OUT, -RIM_OUT - 7, RIM_OUT, -RIM_OUT - 7, f"지름 {2 * RIM_OUT:.0f}", (0, 14))
    g.text(0, RIM_OUT + 7, f"핀 바퀴 1개 — 핀 {N_PIN}개(지름 {2 * PR:.1f}, 판 위로 {Z_PIN[1] - Z_PIN[0]:.0f}), 판 두께 {Z_WP[1] - Z_WP[0]:.0f}", "s")
    g.text(0, RIM_OUT + 19, f"허브 구멍 Ø{K.TURN_D:g}(도는 구멍)", "s")
    # 레버
    g.at(720, 360, 3.0)
    lp = affinity.translate(K.D.man_plan(lever_asm()), -AP[0], -AP[1])
    g.printed(lp, 1.0)
    g.text(26, AU + 2, f"폴 꼬치 구멍 Ø{K.FIT_D:g}(막힌 구멍)", "s", "start")
    g.text(26, -AL - 1, f"폴 꼬치 구멍 Ø{K.FIT_D:g}", "s", "start")
    g.text(26, -HD - 2, f"손잡이 구멍 Ø{K.FIT_D:g}(깊이 {Z_POST[1] - Z_HAND_HOLE:.0f})", "s", "start")
    for c_ in ((0, AU), (0, -AL), (0, -HD)):
        g.path(circ(K.FIT_D / 2, c_, 24), "#fff", C_["part_s"], 1.0)
    g.text(9, -3, f"축 구멍 Ø{K.TURN_D:g}", "s", "start")
    g.dimension(-14, AU, -14, 0, f"{AU:g}", (-10, 0))
    g.dimension(-14, 0, -14, -AL, f"{AL:g}", (-10, 0))
    g.dimension(-14, -AL, -14, -HD, f"{HD - AL:g}", (-10, 0))
    g.text(0, AU + 12, f"레버 1개 — 판 {Z_LV[1] - Z_LV[0]:.0f}, 받침 {Z_BOSS[1] - Z_LV[0]:.0f}, 기둥 {Z_POST[1] - Z_LV[0]:.0f}", "s")
    # 폴 둘
    g.at(140, 620, 3.0)
    g.printed(pawl_flat(LU), 1.0)
    g.text(LU / 2, 12, f"위 폴 1개 — 길이 {LU:.1f}(고리 가운데 ~ 핀 자리 중심)", "s")
    g.dimension(0, -9, LU, -9, f"{LU:.1f}", (0, 12))
    g.at(140, 740, 3.0)
    g.printed(pawl_flat(LL), 1.0)
    g.text(LL / 2, 12, f"아래 폴 1개 — 길이 {LL:.1f}", "s")
    g.dimension(0, -9, LL, -9, f"{LL:.1f}", (0, 12))
    g.text(LU + 12, 10, f"두께 {Z_PAWL[1] - Z_PAWL[0]:g}(고리는 {Z_PHUB[1] - Z_PHUB[0]:g}), 막대 폭 {WB + LIP:g}", "s", "start")
    # 꼬치 표
    y0 = 850
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s['len']} mm {s['count']}개 — {s['use']}" + (f"  ({', '.join(s['at'])})" if s["at"] else "") for s in SKEWERS]
    K.notes(g, y0 + 22, rows)
    K.notes(g, y0 + 22 + 18 * len(rows) + 6, [f"얇은 멈춤 고리(2 mm) {RINGS[2]}개(공용 부품 000-ring2). 더 살 것은 없어요."])
    a2 = g.save(f"{NO:03d}-parts.svg", f"{NO:03d} 두 개의 폴 래칫 구동 부품 그림")
    return [a1, a2, draw_steps()]


def draw_steps():
    r0 = _state(120.0)
    phi = r0["phi"]
    pu, pl = pivots_abs(phi)
    wp = affinity.translate(affinity.rotate(wheel_plan0(), r0["w"], origin=(0, 0)), *O)
    lv = lever_plan(phi)
    pg_u = pawl_body(LU, pu, r0["psiU"])
    pg_l = pawl_body(LL, pl, r0["psiL"])
    hx, hy = handle_xy(phi)
    steps = [
        dict(cap=f"꼬치를 표대로 잘라요: {SK_AX[0]} mm 4개, {SK_HAND[0]} mm 1개. 무대는 똑바로 세워요."),
        dict(cap=f"{WHEEL_H} 에 {SK_AX[0]} mm 꼬치(앞으로 {SK_AX[1]:g} mm), 얇은 고리, 핀 바퀴, 얇은 고리 차례로 끼워요.",
             new=[wp], sk=[WHEEL_H],
             stack=[("뒤판", K.BOARD_T, "board"), ("고리2", 2, "ring"), ("바퀴", 6, "new"), ("고리2", 2, "ring")], stack_title=f"{WHEEL_H} 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap=f"{LEVER_H} 에 {SK_AX[0]} mm 꼬치, 얇은 고리, 레버, 얇은 고리 차례로 끼워요. 손잡이 기둥이 아래로 가요.",
             new=[lv], old=[wp], sk=[LEVER_H], sk_old=[WHEEL_H],
             stack=[("뒤판", K.BOARD_T, "board"), ("고리2", 2, "ring"), ("레버", 6, "new"), ("고리2", 2, "ring")], stack_title=f"{LEVER_H} 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap=f"{SK_PEG[0]} mm 꼬치 2개를 레버의 위쪽 받침과 받침점 아래 받침 구멍에 앞에서 끝까지 밀어 넣어요.",
             old=[wp, lv], sk_old=[WHEEL_H, LEVER_H],
             text=[(pu[0] + 8, pu[1] + 8, f"꼬치 {SK_PEG[0]}"), (pl[0] + 8, pl[1] - 12, f"꼬치 {SK_PEG[0]}")],
             stack=[("레버 판 6", 6, "old"), ("받침 4", 4, "old"), (f"앞으로 {SK_PEG[1] - Z_BOSS[1]:g}", SK_PEG[1] - Z_BOSS[1], "new")], stack_title="폴 꼬치 옆모습(왼쪽이 레버 뒷면)", rod=False),
        dict(cap="긴 폴을 위 꼬치에, 짧은 폴을 아래 꼬치에 끼우고 앞에 얇은 고리를 하나씩 끼워요. 오목한 끝이 바퀴를 봐요.",
             new=[pg_u, pg_l], old=[wp, lv], sk_old=[WHEEL_H, LEVER_H],
             stack=[("받침", 4, "old"), ("틈", 0.5, "gap"), (f"폴 허브 {Z_PHUB[1] - Z_PHUB[0]:g}", Z_PHUB[1] - Z_PHUB[0], "new"), ("고리2", 2, "ring")], stack_title="폴 꼬치 옆모습(왼쪽이 레버)"),
        dict(cap=f"{SK_HAND[0]} mm 꼬치를 손잡이 기둥 구멍에 바닥까지 꽂아요. 앞으로 20 mm 나와 손으로 잡아요.",
             old=[wp, lv, pg_u, pg_l], sk_old=[WHEEL_H, LEVER_H],
             text=[(hx + 8, hy - 3, f"꼬치 {SK_HAND[0]}")],
             stack=[("레버 판 6", 6, "old"), ("기둥 14", 14, "old"), ("잡는 곳 20", 20, "new")], stack_title="손잡이 옆모습(왼쪽이 레버 뒷면)", rod=False),
        dict(cap="손잡이를 오른쪽 왼쪽으로 천천히 흔들어요. 한 번 오가면 핀이 2칸 가요. 바퀴는 늘 왼쪽(반시계)으로만 돌아요.",
             old=[wp, lv, pg_u, pg_l], sk_old=[WHEEL_H, LEVER_H],
             spin=[(O[0], O[1], RIM_OUT + 5, 150, 205), (AP[0], AP[1], HD + 9, 255, 300), (AP[0], AP[1], HD + 9, 300, 255)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 두 개의 폴 래칫 구동 — 만드는 순서", steps,
                        cols=("B", "S"), rows=(2, 14), per_row=4, pw=280,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 힘 따지기(폴·핀 접촉) ═════════════════
def _rot(p, deg):
    c, s = math.cos(deg * DEG), math.sin(deg * DEG)
    return (p[0] * c - p[1] * s, p[0] * s + p[1] * c)


def _cross(a, b):
    return a[0] * b[1] - a[1] * b[0]


@lru_cache(None)
def pawl_mass_com(L):
    """폴 무게(g)와 무게 중심(피벗 원점, 평면 출력 틀)"""
    m = pawl_asm(L)
    c = _com(m)
    return vol(m) * RHO_PLA * FILL, (c[0], c[1])


def _contacts(r, rn, k):
    """자세 r 에서 폴 k 가 닿은 핀들(바퀴 가운데 기준): 닿는 점, 핀 쪽 법선, 미끄럼 방향 속도"""
    L = LU if k == "U" else LL
    pv = _pivots(r["phi"])[0 if k == "U" else 1]
    pvn = _pivots(rn["phi"])[0 if k == "U" else 1]
    psi, psin = r["psi" + k], rn["psi" + k]
    g = pawl_world(L, pv, psi)
    m, c = pawl_mass_com(L)
    mg = -m * G_ACC * _rot(c, psi)[0]              # 무게가 피벗 둘레로 거는 돌림힘(+ = 코가 핀 쪽으로 내려감)
    out = []
    for i in range(N_PIN):
        pc = _pin_xy(r["w"], i)
        if g.distance(Point(pc)) > PR + 0.12:
            continue
        q = g.boundary.interpolate(g.boundary.project(Point(pc)))
        cp = (q.x, q.y)
        d = math.dist(cp, pc)
        n = ((pc[0] - cp[0]) / d, (pc[1] - cp[1]) / d)
        loc = _rot((cp[0] - pv[0], cp[1] - pv[1]), -psi)
        cpn = _rot(loc, psin)
        cpn = (cpn[0] + pvn[0], cpn[1] + pvn[1])
        cpw = _rot(cp, rn["w"] - r["w"])
        vr = (cpn[0] - cp[0] - (cpw[0] - cp[0]), cpn[1] - cp[1] - (cpw[1] - cp[1]))
        t = (-n[1], n[0])
        out.append(dict(i=i, pc=pc, cp=cp, n=n, t=t, vt=vr[0] * t[0] + vr[1] * t[1], pv=pv, mg=mg))
    return out


def _drag(c, mu):
    """물러나는(얹힌) 폴이 핀 하나를 누르는 힘: 폴 무게 돌림힘 = 접촉 힘 돌림힘. 돌려주는 값 (바퀴 돌림힘 N·mm, 접촉 힘 N, 팔 mm)
    마찰은 폴이 핀에 대해 미끄러지는 쪽으로 핀을 끌어요(미끄럼이 거의 없으면 마찰 없음으로)"""
    s = 0.0 if abs(c["vt"]) < 1e-3 else (1.0 if c["vt"] > 0 else -1.0)
    F = (c["n"][0] + mu * s * c["t"][0], c["n"][1] + mu * s * c["t"][1])
    arm = _cross((c["cp"][0] - c["pv"][0], c["cp"][1] - c["pv"][1]), (-F[0], -F[1]))
    if abs(arm) < 1e-9:
        return -math.inf, math.inf, arm
    N = -c["mg"] / arm
    return (_cross(c["pc"], F) * N if N > 0 else 0.0), N, arm


def _hold_capacity(c, mu):
    """미는 폴이 핀을 놓치지(들려서 빠지지) 않고 바퀴에 줄 수 있는 가장 큰 돌림힘(N·mm). 마찰 mu 는 버티는 쪽으로"""
    a = (c["cp"][0] - c["pv"][0], c["cp"][1] - c["pv"][1])
    A1, A2 = -_cross(a, c["n"]), -_cross(a, c["t"])
    B1, B2 = _cross(c["pc"], c["n"]), _cross(c["pc"], c["t"])
    best = 0.0
    for j in range(41):
        lam = -mu + 2 * mu * j / 40 if mu > 0 else 0.0
        den = B1 + lam * B2
        if den <= 0:
            continue
        lift = -(A1 + lam * A2) / den              # 바퀴 돌림힘 1 마다 폴을 드는 돌림힘
        best = max(best, math.inf if lift <= 0 else c["mg"] / lift)
    return best


def _back_limit(r, step=0.05, most=8.0):
    """폴 둘을 그 자리에 두고 바퀴를 거꾸로 돌려 핀이 폴에 처음 닿는 각(도)"""
    pU, pL = _pivots(r["phi"])
    gs = [pawl_world(LU, pU, r["psiU"]), pawl_world(LL, pL, r["psiL"])]
    k = 0
    while k * step < most:
        k += 1
        for g in gs:
            for i in range(N_PIN):
                if g.distance(Point(_pin_xy(r["w"] - k * step, i))) < PR - 1e-6:
                    return k * step
    return most


@lru_cache(None)
def force_stats():
    rows = cyc_rows(1)
    mw = vol(wheel_local()) * RHO_PLA * FILL
    out = dict(mw=mw)
    for mu in (0.3, 0.5):
        t_ax = mu * mw * G_ACC * K.TURN_D / 2
        back, free_back, hold, nmax, arm_min, n_ret = 0.0, [], math.inf, 0.0, math.inf, 0
        for r, rn in zip(rows, rows[1:]):
            push = r["push"]
            ret = "L" if push == "U" else "U"
            d_ret = 0.0
            if r["e" + ret] is None:
                for c in _contacts(r, rn, ret):
                    tq, N, arm = _drag(c, mu)
                    n_ret += 1
                    d_ret = min(d_ret, tq)
                    nmax = max(nmax, N)
                    arm_min = min(arm_min, abs(arm))
            back = min(back, d_ret)
            pushing = r["e" + push] is not None and rn["w"] > r["w"] + 1e-9
            if -d_ret > t_ax and not pushing:
                free_back.append(_back_limit(r))
            if pushing:
                load = t_ax + max(0.0, -d_ret)
                for c in _contacts(r, rn, push):
                    if c["i"] == r["e" + push]:
                        hold = min(hold, _hold_capacity(c, 0.0) / load)
        out[mu] = dict(t_ax=t_ax, back=-back, free_back=free_back, hold0=hold, nmax=nmax, arm_min=arm_min, n_ret=n_ret)
    return out


def coast_overshoot(f_hz, mu=0.3):
    """레버를 1초에 f_hz 번 왕복할 때, 미는 폴이 느려져도 바퀴가 기세로 앞서 나가는 가장 큰 각(도). 지붕이 막는 것은 빼고(넉넉하게) 축 마찰만으로 멈춤"""
    rows = cyc_rows(1)
    vs = np.array([r["v"] for r in rows])
    ws = np.array([r["w"] for r in rows]) * DEG
    mw = vol(wheel_local()) * RHO_PLA * FILL
    I = K.to_mesh(wheel_local()).moment_inertia[2][2] * RHO_PLA * FILL * 1e-9      # kg·m²
    alpha = mu * mw * 1e-3 * 9.81 * (K.TURN_D / 2) * 1e-3 / I                      # rad/s²
    n = 20000
    t = np.linspace(0.0, 1.0 / f_hz, n)
    wg = np.interp(vs[0] + 360.0 * t * f_hz, vs, ws)
    dt = t[1] - t[0]
    omg = np.gradient(wg, dt)
    w, om, worst = wg[0], 0.0, 0.0
    for i in range(1, n):
        om = max(0.0, om - alpha * dt)
        w += om * dt
        if w < wg[i]:
            w, om = wg[i], max(om, omg[i])
        worst = max(worst, w - wg[i])
    return worst / DEG


# ═════════════════ 검사 ═════════════════
def _hole_r(m, z, xy):
    """부품을 z 높이에서 잘라, 자리 xy 에서 가장 가까운 살까지 거리(= 구멍 반지름)"""
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if sec.contains(Point(*xy)) is False else 0.0


def _advances(rows):
    """주기 기록에서 반주기마다 바퀴가 돈 각"""
    half = {}
    for a, b in zip(rows, rows[1:]):
        key = int(a["v"] // 180)
        half[key] = half.get(key, 0.0) + b["w"] - a["w"]
    return half


def check():
    rows = []
    cyc = cycle()
    lg = cyc["log"]
    one = cyc_rows(1)
    two = cyc_rows(2)
    # 1. 자리
    names = [K.name_of(*p) for p in (O, AP)]
    rows.append(K.row("꼬치 자리가 모두 뒤판 구멍 위", all(names) and REL_A == (80.0, 20.0),
                      f"바퀴 축 {WHEEL_H}, 레버 받침점 {LEVER_H}. 모델 자리에서 바퀴 {math.dist(O, M_O):.1f} mm, 받침점 {math.dist(AP, M_A):.1f} mm 옮김(받침점이 바퀴 가운데에서 가로 {REL_A[0]:.0f}, 세로 {REL_A[1]:.0f}이 되어 레버 각·아래 폴 길이를 다시 풀었어요)"))
    # 2. 한 왕복에 핀 2칸, 가는 쪽·오는 쪽 모두 같은 방향, 번갈아
    mono = all(b["w"] >= a["w"] - 1e-9 for a, b in zip(lg, lg[1:]))
    starts = [r for r in lg if abs(r["v"] % 360) < 1e-9 and r["v"] >= 360]
    cyc_adv = [b["w"] - a["w"] for a, b in zip(starts, starts[1:])]
    adv = _advances(one + [two[0]])
    pushers = []
    for r in one:
        pass
    movers_u = [a for a, b in zip(lg, lg[1:]) if b["w"] - a["w"] > 1e-9 and a["push"] == "U"]
    movers_l = [a for a, b in zip(lg, lg[1:]) if b["w"] - a["w"] > 1e-9 and a["push"] == "L"]
    ok2 = mono and len(cyc_adv) >= 2 and all(abs(x - M_STEPS * PITCH) < 1e-6 for x in cyc_adv) and movers_u and movers_l
    rows.append(K.row("레버 한 왕복에 핀 2칸(30°), 가는 쪽·오는 쪽 모두 같은 방향(반시계)으로 돎", ok2,
                      f"레버를 {len(starts)} 번 왕복시켜 보면 바퀴가 한 왕복마다 {', '.join(f'{x:.3f}°' for x in cyc_adv)}(핀 간격 {PITCH:g}°의 2배). "
                      f"가는 쪽(위 폴이 밂) {adv.get(2, adv.get(0, 0)):.2f}°({adv.get(2, adv.get(0, 0)) / PITCH:.2f}칸), 오는 쪽(아래 폴이 밂) {adv.get(3, adv.get(1, 0)):.2f}°({adv.get(3, adv.get(1, 0)) / PITCH:.2f}칸). "
                      f"바퀴는 한 번도 거꾸로 가지 않아요"))
    # 3. 번갈아 일함 + 쉼
    still = sum(1 for a, b in zip(one, one[1:]) if b["w"] - a["w"] < 1e-9)
    frac = still / max(len(one) - 1, 1)
    lone_u = {a["push"] for a, b in zip(lg, lg[1:]) if b["w"] - a["w"] > 1e-9 and a["v"] >= 360}
    rows.append(K.row("두 폴이 번갈아 밂(한 폴이 물러나는 동안 다른 폴이 밂), 바꿀 때 잠깐 쉼", lone_u == {"U", "L"} and 0.05 < frac < 0.4,
                      f"한 주기에서 위 폴 {sum(1 for a, b in zip(one, one[1:]) if b['w'] - a['w'] > 1e-9 and a['push'] == 'U') * 0.5:.0f}° 동안, 아래 폴 "
                      f"{sum(1 for a, b in zip(one, one[1:]) if b['w'] - a['w'] > 1e-9 and a['push'] == 'L') * 0.5:.0f}° 동안(레버 주기 각) 바퀴가 돌고, 주기의 {frac * 100:.0f} % 는 바퀴가 서요(바꿀 때 헛걸음 {LOST_DEG:.1f}°)"))
    # 4. 놀음 ±0.3 mm 에서도 되는지(받침점·폴 길이 어긋남 조합)
    bad_j, njig = [], 0
    for jx in (-0.3, 0.3):
        for jy in (-0.3, 0.3):
            for du in (-0.3, 0.3):
                for dl in (-0.3, 0.3):
                    r = simulate(PHI, LL + dl, ncyc=2, dv=1.0, l_up=LU + du, jig=(jx, jy))
                    njig += 1
                    ls = [x for x in r["log"] if abs(x["v"] % 360) < 1e-9 and x["v"] >= 360]
                    d = [b["w"] - a["w"] for a, b in zip(ls, ls[1:])]
                    if "fail" in r or len(d) < 2 or any(abs(x - M_STEPS * PITCH) > 1e-6 for x in d):
                        bad_j.append((jx, jy, du, dl, [round(x, 2) for x in d]))
    rows.append(K.row("꼬치 놀음 ±0.3 mm(바퀴 가운데·받침점·폴 길이가 0.3 mm 어긋나도) 한 왕복에 핀 2칸", not bad_j,
                      f"{njig} 가지 어긋남을 조합해 레버를 두 번 왕복시킴: 모두 한 왕복에 {M_STEPS * PITCH:g}°" if not bad_j else f"어긋난 조합 {bad_j[:3]}"))
    # 5. 거꾸로 못 돎: 폴을 그 자리에 두고 바퀴를 거꾸로 돌려 핀이 폴 윤곽에 처음 닿는 각(실제 윤곽)
    lims = []
    for r in one[::3]:
        pU, pL = _pivots(r["phi"])
        gs = [pawl_world(LU, pU, r["psiU"]), pawl_world(LL, pL, r["psiL"])]
        lim = None
        for k in range(0, 33):
            back = k * 0.25
            hit = False
            for g in gs:
                for i in range(N_PIN):
                    x, y = _pin_xy(r["w"] - back, i)
                    if g.distance(Point(x, y)) < PR - 1e-6:
                        hit = True
                        break
                if hit:
                    break
            if hit:
                lim = back
                break
        lims.append(8.5 if lim is None else lim)
    ok5 = max(lims) < 0.4 * PITCH
    rows.append(K.row("바퀴가 거꾸로 못 돎(폴이 핀을 막음)", ok5,
                      f"레버 자세 {len(lims)}가지에서 폴을 두고 바퀴를 거꾸로 돌려 보면 핀이 폴에 닿기까지 최대 {max(lims):.2f}°(핀 간격의 {max(lims) / PITCH:.2f}), 밀 때는 거의 0°"))
    # 6. 폴이 제 무게로 핀 위에 내려앉는 힘
    mU = vol(pawl_asm(LU)) * RHO_PLA * FILL
    mL = vol(pawl_asm(LL)) * RHO_PLA * FILL
    cU = _com(pawl_asm(LU))
    cL = _com(pawl_asm(LL))
    fr_r = K.TURN_D / 2
    arms = {"U": [], "L": []}
    for r in one:
        pU, pL = _pivots(r["phi"])
        for k, L_, c_, psi_, pv_ in (("U", LU, cU, r["psiU"], pU), ("L", LL, cL, r["psiL"], pL)):
            # 폴을 피벗(원점) 기준으로 psi 만큼 돌린 무게 중심의 가로 위치(피벗보다 왼쪽이면 코가 내려가는 쪽)
            cx, cy = c_[0], c_[1]
            wx = cx * math.cos(psi_ * DEG) - cy * math.sin(psi_ * DEG)
            arms[k].append(-wx)
    gmin = {k: min(v) for k, v in arms.items()}
    ratio = {k: gmin[k] / (MU * fr_r) for k in gmin}
    ok6 = min(ratio.values()) >= 3.0 and min(gmin.values()) > 0
    rows.append(K.row("폴이 제 무게로 핀 사이에 내려앉음(무게 돌림힘이 꼬치 마찰의 3배 이상)", ok6,
                      f"위 폴 약 {mU:.1f} g, 아래 폴 약 {mL:.1f} g. 무게 중심이 폴 꼬치보다 늘 바퀴 쪽으로 {gmin['U']:.1f}~{max(arms['U']):.1f}(위), {gmin['L']:.1f}~{max(arms['L']):.1f}(아래) mm 나가 있어 코가 내려가는 쪽으로 돌려요. "
                      f"무게 돌림힘 대 구멍 마찰(마찰 계수 {MU:g}, 반지름 {fr_r:.2f} mm)은 위 폴 {ratio['U']:.0f}배, 아래 폴 {ratio['L']:.0f}배"))
    # 7. 힘: 물러나는 폴이 핀을 타 넘으며 바퀴를 뒤로 끄는 힘 ↔ 축 마찰·미는 폴, 미는 폴이 들려 핀을 놓치지 않음, 걸림 없음
    fs = force_stats()
    f3, f5 = fs[0.3], fs[0.5]
    fb = f3["free_back"] + f5["free_back"]
    back_max = max(fb) if fb else 0.0
    ok7 = (back_max <= LOST_DEG + 0.5 and min(f3["hold0"], f5["hold0"]) >= 3.0
           and min(f3["arm_min"], f5["arm_min"]) >= 5.0 and f5["n_ret"] > 50)
    rows.append(K.row("힘: 물러나는 폴이 핀을 타 넘으며 바퀴를 뒤로 끌어도 미는 폴이 잡고, 미는 폴은 들리지 않고, 걸리는 자세 없음", ok7,
                      f"한 주기 {len(one)} 자세에서 물러나는 폴과 핀이 닿는 곳({f5['n_ret']}곳)마다 폴 무게로 누르는 힘과 미끄럼 마찰(마찰 계수 0.3·0.5)을 풀었어요. "
                      f"뒤로 끄는 돌림힘은 가장 클 때 {f3['back']:.2f}·{f5['back']:.2f} N·mm 로 바퀴 축 마찰({f3['t_ax']:.2f}·{f5['t_ax']:.2f} N·mm)보다 클 때도 있지만, "
                      f"그때는 거의 늘 다른 폴이 핀을 밀고 있고, 아무 폴도 바퀴를 밀지 않는 {len(fb)} 자세(바꿀 때 헛걸음)에서도 바퀴는 거꾸로 {back_max:.2f}° 안에 다른 폴의 미는 면에 닿아 멈춰요"
                      f"(헛걸음 {LOST_DEG:.1f}° + 0.5° 아래면 됨: 그 폴이 그만큼 일찍 밀기 시작할 뿐 한 왕복에 핀 2칸은 같아요). "
                      f"미는 폴은 핀 자리 미는 면이 축선 아래까지 {LIP:g} mm 내려와, 마찰이 하나도 없다고 해도 축 마찰과 끄는 힘을 합친 짐의 {min(f3['hold0'], f5['hold0']):.0f}배까지 들리지 않고 버텨요(3배 이상이면 됨). "
                      f"얹힌 폴이 핀에 밀리는 힘의 팔은 가장 짧을 때 {min(f3['arm_min'], f5['arm_min']):.0f} mm(0 에 가까우면 걸려요, 5 mm 이상이면 됨) — 접촉 힘은 가장 클 때 {max(f3['nmax'], f5['nmax']) * 1000 / 9.81:.1f} gf"))
    # 7b. 바퀴가 기세로 넘쳐 돌지 않음
    ov = {f_: coast_overshoot(f_) for f_ in (1.0, 2.0)}
    lim = PITCH - LOST_DEG - 2.0
    rows.append(K.row("레버를 빨리 흔들어도 바퀴가 기세로 넘쳐 다음 핀까지 가지 않음", max(ov.values()) < lim,
                      f"바퀴(관성은 STL 로 잼)가 미는 폴보다 앞서 나가 축 마찰(0.3)로만 멈춘다고 하고(지붕이 막는 것은 빼고) 시간 흉내: 레버를 1초에 1번 왕복하면 {ov[1.0]:.1f}°, 2번이면 {ov[2.0]:.1f}° 앞서 나가요. "
                      f"다음 폴이 엉뚱한 핀을 잡으려면 {PITCH - LOST_DEG:.1f}° 넘게 앞서야 해서(여유 2° 를 빼고 {lim:.1f}° 아래면 됨) 한 왕복에 핀 2칸은 그대로예요"))
    # 7c. 핀 휨, 폴이 꼬치에서 앞뒤로 기울어도 핀을 놓치지 않음
    f_hand = 1.5                                             # 손으로 레버를 미는 힘(어림, N)
    f_push = f_hand * HD / AU                                # 폴에 걸리는 힘(받침 위쪽 AU 가 가장 짧은 팔) N
    arm_pin = (Z_PAWL[0] + Z_PAWL[1]) / 2 - Z_WP[1]
    sig = f_push * arm_pin / (math.pi * (2 * PR) ** 3 / 32)
    bore = Z_PHUB[1] - Z_PHUB[0]
    tilt = min((K.TURN_D - K.SKEWER_D) / bore, (Z_PAWL[0] - Z_BOSS[1]) / (HR - 0.5))       # 구멍 놀음 ÷ 허브 길이, 받침과의 틈 ÷ 허브 반지름
    wander = tilt * (LU + ROOF)
    z_lo, z_hi = Z_PAWL[0] - wander, Z_PAWL[1] + wander
    ok7c = sig < 20.0 and z_hi <= Z_PIN[1] and z_lo >= Z_WP[1] + 1.0
    rows.append(K.row("핀이 휘지 않고, 폴이 꼬치에서 앞뒤로 기울어도 폴 끝이 핀 높이 안에 있음", ok7c,
                      f"손힘 {f_hand:g} N 이면 폴이 {f_push:.1f} N 로 미는데 핀(지름 {2 * PR:.1f}, 폴 가운데 높이 판 위 {arm_pin:.1f} mm)의 휨 응력은 {sig:.1f}(한계 20, 1제곱 mm 당 뉴턴). "
                      f"폴 허브 길이 {bore:g} mm, 구멍 놀음 {K.TURN_D - K.SKEWER_D:.2f} mm 라 폴이 가장 많이 {math.degrees(tilt):.1f}° 기울면 폴 끝이 앞뒤로 {wander:.1f} mm 움직여요: "
                      f"폴 z {z_lo:.1f}~{z_hi:.1f} 가 핀 z {Z_PIN[0] + 1:g}~{Z_PIN[1]:g}(판 위) 안"))
    # 8. 겹침 0(입체)
    states = sample_states()
    bad, worst, n = overlaps(states)
    rows.append(K.row(f"한 주기 입체로 움직여 겹침 0({len(states)} 자세: 15° 마다 + 폴이 바뀌는 때 앞뒤, 부품 쌍마다 따로)", not bad,
                      "; ".join(bad[:5]) if bad else f"{n}쌍 재어 겹친 부피 최대 {worst:.4f} 세제곱 mm(바퀴·레버·폴·꼬치·고리·뒤판·바닥판)"))
    # 9. 꼬치가 구멍에 실제로 들어감
    hr = {}
    hr["바퀴 허브(도는)"] = (_hole_r(wheel_local(), 4.0, (0.0, 0.0)), K.TURN_D / 2)
    hr["레버 축(도는)"] = (_hole_r(lever_asm(), 5.0, AP), K.TURN_D / 2)
    hr["폴(도는)"] = (_hole_r(pawl_asm(LU), 14.0, (0.0, 0.0)), K.TURN_D / 2)
    hr["폴 꼬치 받침(꼭 낌)"] = (_hole_r(lever_asm(), 8.0 + 2.0, U_PEG), K.FIT_D / 2)
    hr["손잡이 기둥(꼭 낌)"] = (_hole_r(lever_asm(), 16.0, HANDLE), K.FIT_D / 2)
    ok9 = all(abs(a - b) < 0.06 and a > K.SKEWER_D / 2 for a, b in hr.values())
    rows.append(K.row("꼬치가 구멍에 들어감(부품을 잘라 구멍 크기를 잼)", ok9,
                      ", ".join(f"{k} Ø{2 * a:.2f}" for k, (a, b) in hr.items()) + f" — 꼬치 Ø{K.SKEWER_D:g}"))
    # 10. 앞뒤 쌓기
    stacks = [
        ("바퀴 축", [(*Z_RING_A[0], "고리"), (*Z_WH, "바퀴 허브"), (Z_WH[1], Z_RING1[1], "고리")], SK_AX[1]),
        ("받침점 축", [(*Z_RING_A[0], "고리"), (*Z_LV, "레버"), (Z_LV[1], Z_RING1[1], "고리")], SK_AX[1]),
    ]
    ok10, txt = True, []
    for nm, lst, zend in stacks:
        for (a0_, a1_, _), (b0_, b1_, _) in zip(lst, lst[1:]):
            if nm == "바퀴 축":
                ok10 &= abs(a1_ - b0_) < 1e-9 or b0_ >= a1_
            else:
                ok10 &= abs(a1_ - b0_) < 1e-9
        ok10 &= zend - lst[-1][1] >= 1.0
        txt.append(f"{nm}: " + " · ".join(f"{c} {a:g}~{b:g}" for a, b, c in lst) + f", 꼬치 끝 {zend:g}")
    ok10 &= Z_PIN[0] < Z_PAWL[0] and Z_PIN[1] >= Z_PAWL[1] + 1.0 and Z_BOSS[1] + 0.5 <= Z_PAWL[0] + 1e-9 and Z_PAWL[1] <= Z_RING_P[0] + 1e-9 and abs(Z_PHUB[1] - Z_RING_P[0]) < 1e-9
    ok10 &= SK_PEG[1] - Z_RING_P[1] >= 2.0 and SK_PEG[1] > Z_PAWL[1] and Z_PAWL[0] - Z_BOSS[1] >= 0.4 and Z_WP[1] < Z_PAWL[0] - 5
    ok10 &= SK_PEG[0] == SK_PEG[1] - Z_PEG_HOLE and SK_HAND[0] == SK_HAND[1] - HAND_Z0 and Z_POST[1] - Z_HAND_HOLE >= 8.0
    rows.append(K.row("앞뒤(z) 쌓기: 폴이 핀 높이에 걸치고, 고리·꼬치 끝이 맞음", ok10,
                      "; ".join(txt) + f"; 핀 z {Z_PIN[0]:g}~{Z_PIN[1]:g}(키 큰 핀 {Z_PIN_MARK:g}), 폴 z {Z_PAWL[0]:g}~{Z_PAWL[1]:g}(레버 받침 z {Z_BOSS[0]:g}~{Z_BOSS[1]:g} 에서 {Z_PAWL[0] - Z_BOSS[1]:.1f} 띄움), "
                      f"폴 허브 z {Z_PHUB[0]:g}~{Z_PHUB[1]:g}, 폴 꼬치 z {Z_PEG_HOLE:g}~{SK_PEG[1]:g}(받침 속 {Z_BOSS[1] - Z_PEG_HOLE:g}, 고리 {Z_RING_P[0]:g}~{Z_RING_P[1]:g} 앞으로 {SK_PEG[1] - Z_RING_P[1]:.1f})"))
    # 11. 손잡이
    hz0 = HAND_Z0
    hz1 = SK_HAND[1]
    swing = [handle_xy(a) for a in np.linspace(-PHI, PHI, 25)]
    y_low = min(p[1] for p in swing) - K.SKEWER_D / 2
    # 손가락 자리: 손잡이 꼬치(보이는 부분 z 기둥 앞 ~ 끝)가 다른 부품의 평면 자리에서 12 mm 이상
    near = 1e9
    for r in states:
        hx_, hy_ = handle_xy(r["phi"])
        others = unary_union([wheel_plan_at(r["w"]), pawl_body(LU, pivots_abs(r["phi"])[0], r["psiU"]), pawl_body(LL, pivots_abs(r["phi"])[1], r["psiL"])])
        near = min(near, Point(hx_, hy_).distance(others) - K.SKEWER_D / 2)
    ok11 = HD >= 18 and hz1 <= 60 and Z_POST[1] - hz0 >= 8.0 and y_low - K.BASE_TOP >= 12 and hz0 >= 12 and near >= 12 and hz1 > SK_AX[1] and hz1 - Z_POST[1] >= 15
    rows.append(K.row("손잡이: 받침점에서 18 mm 이상, 8 mm 이상 물림, 가장 앞, 꼬치 끝 60 mm 이내, 손가락 자리 12 mm 이상", ok11,
                      f"손잡이 기둥이 받침점 아래 {HD:g} mm, 꼬치 {SK_HAND[0]} mm 가 z {hz0:g}~{hz1:g}(기둥 속 {Z_POST[1] - hz0:g} mm, 잡는 곳 {hz1 - Z_POST[1]:g} mm, 바퀴·폴 앞면 최대 z {max(Z_PIN_MARK, Z_RING_P[1]):g} 보다 앞). "
                      f"가장 낮을 때 바닥판 위 {y_low - K.BASE_TOP:.0f} mm, 뒤판에서 꼬치 시작까지 {hz0:g} mm, 바퀴·폴과 평면 거리 최소 {near:.0f} mm"))
    # 12. 꼬치 길이·외팔
    sk_list = [(SK_AX, -K.BOARD_T), (SK_PEG, Z_PEG_HOLE), (SK_HAND, HAND_Z0)]
    ok12 = all(s["len"] % 5 == 0 for s in SKEWERS) and all(abs((z1 - z0) - L) < 1e-9 for (L, z1), z0 in sk_list) and max(z1 for (L, z1), z0 in sk_list) <= 60
    rows.append(K.row("꼬치 길이 5 mm 단위, 뒤판 앞으로 60 mm 이내", ok12,
                      f"축 둘 {SK_AX[0]}(앞 {SK_AX[1]:g}), 폴 꼬치 {SK_PEG[0]}(받침에 꽂음, 앞 {SK_PEG[1]:g}), 손잡이 {SK_HAND[0]}(앞 끝 {SK_HAND[1]:g})"))
    # 13. 살 두께
    thin = {}
    thin["핀 바퀴 판"] = K.D.thin_area(K.D.man_slice(wheel_local(), 4.0), 2.0)
    thin["레버 판"] = K.D.thin_area(K.D.man_slice(lever_asm(), 5.0), 2.0)
    thin["레버 기둥"] = K.D.thin_area(K.D.man_slice(lever_asm(), 16.0), 2.0)
    thin["위 폴"] = K.D.thin_area(pawl_flat(LU), 2.0)
    thin["아래 폴"] = K.D.thin_area(pawl_flat(LL), 2.0)
    walls = {}
    walls["핀 바퀴 허브"] = K.min_wall(K.D.man_slice(wheel_local(), 4.0))
    walls["레버"] = K.min_wall(K.D.man_slice(lever_asm(), 5.0))
    walls["폴 고리"] = K.min_wall(pawl_flat(LU))
    walls = {k: v for k, v in walls.items() if v is not None}
    floor_ = Z_PEG_HOLE - Z_LV[0]
    ok13 = min(walls.values()) >= K.MIN_WALL - 1e-6 and max(thin.values()) < 3.0 and floor_ >= 2.0 and 2 * PR >= 5.0 and WB >= 2.0
    rows.append(K.row("살 두께 2 mm 이상, 핀 지름 5 mm 이상", ok13,
                      ", ".join(f"{k} {v:.1f}" for k, v in walls.items()) + f"; 구멍 바닥 살 {floor_:g}; 핀 지름 {2 * PR:.1f}; 폴 막대 폭 {WB + LIP:g}, 지붕 {WB - RC:.1f}; "
                      + "얇은 곳 넓이(제곱 mm) " + ", ".join(f"{k} {v:.1f}" for k, v in thin.items())))
    # 14. 서포트
    rep, ok_ov = [], True
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        badf = (nz < -0.72) & (zc > 0.05)
        a = float(ar[badf].sum())
        ok_ov &= a < 40.0
        rep.append(f"{p['file'][4:-4]} {a:.0f}")
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 아래를 보는 가파른 면이 거의 없음)", ok_ov, "넓이(제곱 mm): " + ", ".join(rep)))
    wt = {p["file"][4:-4]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k} {'예' if v else '아니오'}" for k, v in wt.items())))
    sizes = []
    for p in PARTS:
        b = p["make"]().bounding_box()
        sizes.append((p["file"][4:-4], max(b[3] - b[0], b[4] - b[1]), b[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s <= K.BED - 6 and abs(z) < 1e-6 for _, s, z in sizes), ", ".join(f"{n} {s:.0f}" for n, s, _ in sizes) + " mm"))
    # 15. 무대 안
    lows, xs_lo, xs_hi, ys_hi = [], [], [], []
    for r in states:
        for nm, m in movers(r):
            b = m.bounding_box()
            lows.append(b[1])
            xs_lo.append(b[0])
            xs_hi.append(b[3])
            ys_hi.append(b[4])
    rows.append(K.row("무대 안(바닥판 위·뒤판 안)", min(lows) > K.BASE_TOP + 5 and min(xs_lo) > K.BOARD_X[0] and max(xs_hi) < K.BOARD_X[1] and max(ys_hi) < K.BOARD_Y[1] - 3,
                      f"가장 낮은 부품이 바닥판 위 {min(lows) - K.BASE_TOP:.1f} mm, 가로 {min(xs_lo):.0f} ~ {max(xs_hi):.0f}(뒤판 {K.BOARD_X[0]:.0f} ~ {K.BOARD_X[1]:.0f}), 가장 높은 곳 y {max(ys_hi):.0f}"))
    return rows


def wheel_plan_at(w):
    return affinity.translate(affinity.rotate(wheel_plan0(), w, origin=(0, 0)), *O)


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    r0 = _state(120.0)
    phi = r0["phi"]
    pu, pl = pivots_abs(phi)
    hx, hy = handle_xy(phi)
    return dict(
        turn=0,
        view=dict(az=-24, el=18, zoom=1.0),
        steps=[
            dict(text=f"꼬치를 표대로 잘라요({SK_AX[0]} mm 4개, {SK_HAND[0]} mm 1개). 무대는 똑바로 세워요.", add=[]),
            dict(text=f"{WHEEL_H} 구멍에 {SK_AX[0]} mm 꼬치를 뒤에서 꼭 끼워 앞으로 {SK_AX[1]:g} mm 나오게 해요. 얇은 고리 1개를 뒤판까지 밀어 넣고 핀 바퀴를 끼운 뒤, 앞에 얇은 고리 1개를 끼워요.",
                 add=[dict(kind="skewer", len=SK_AX[0], at=WHEEL_H, solid=_sk(*O, -K.BOARD_T, SK_AX[1])),
                      dict(kind="ring", t=2, solid=_ring(*O, Z_RING_A[0][0])),
                      dict(kind="print", file="077-wheel.stl", solid=wheel_solid(r0["w"])),
                      dict(kind="ring", t=2, solid=_ring(*O, Z_RING1[0]))]),
            dict(text=f"{LEVER_H} 구멍에 {SK_AX[0]} mm 꼬치를 꼭 끼우고 얇은 고리, 레버, 얇은 고리 차례로 끼워요. 손잡이 기둥이 아래로 가고, 레버가 가볍게 돌아야 해요.",
                 add=[dict(kind="skewer", len=SK_AX[0], at=LEVER_H, solid=_sk(*AP, -K.BOARD_T, SK_AX[1])),
                      dict(kind="ring", t=2, solid=_ring(*AP, Z_RING_A[0][0])),
                      dict(kind="print", file="077-lever.stl", solid=lever_solid(phi)),
                      dict(kind="ring", t=2, solid=_ring(*AP, Z_RING1[0]))]),
            dict(text=f"{SK_PEG[0]} mm 꼬치 2개를 레버의 위쪽 받침과 받침점 아래 받침 구멍에 앞에서 끝까지 밀어 넣어요. 꼭 끼어요.",
                 add=[dict(kind="skewer", len=SK_PEG[0], solid=_sk(pu[0], pu[1], Z_PEG_HOLE, SK_PEG[1])),
                      dict(kind="skewer", len=SK_PEG[0], solid=_sk(pl[0], pl[1], Z_PEG_HOLE, SK_PEG[1]))]),
            dict(text="긴 폴을 위 꼬치에, 짧은 폴을 아래 꼬치에 끼워요. 오목한 끝이 바퀴를 보게 하고, 앞에 얇은 고리를 하나씩 끼워요. 폴 끝이 핀 위에 사뿐히 얹혀요.",
                 add=[dict(kind="print", file="077-pawl-up.stl", solid=pawl_solid(LU, pu, r0["psiU"])),
                      dict(kind="ring", t=2, solid=_ring(pu[0], pu[1], Z_RING_P[0])),
                      dict(kind="print", file="077-pawl-low.stl", solid=pawl_solid(LL, pl, r0["psiL"])),
                      dict(kind="ring", t=2, solid=_ring(pl[0], pl[1], Z_RING_P[0]))]),
            dict(text=f"{SK_HAND[0]} mm 꼬치를 손잡이 기둥 구멍에 바닥에 닿을 때까지 꽂아요. 앞으로 20 mm 나와 손으로 잡아요.",
                 add=[dict(kind="skewer", len=SK_HAND[0], solid=_sk(hx, hy, HAND_Z0, SK_HAND[1]))]),
            dict(text="손잡이를 오른쪽 왼쪽으로 천천히 흔들어요. 한 번 오가면 핀이 2칸 가요. 바퀴는 늘 왼쪽(반시계)으로만 돌아요.", add=[]),
        ])
