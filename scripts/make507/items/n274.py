# 274 포물선 팔 조속기 — 세로 축(스핀들)과 함께 도는 판에 포물선으로 굽은 홈(팔 B) 한 쌍이 있고, 그 홈에 롤러(L)가 얹힌 추(K)가
# 빨리 돌면 바깥 위로, 느리면 안쪽 아래로 홈을 따라 오르내린다.  설계표: docs/mm507-sheets/274.md
# 포물선 z = z_v + r²/(2a) 위의 추가 균형을 이루는 빠르기는 ω² = g·(dz/dr)/r = g/a — 높이(r)와 상관없이 하나뿐이다(등시성).
# 그래서 그 빠르기보다 조금만 빠르면 추는 끝까지 올라가고, 조금만 느리면 끝까지 내려온다(가운데 높이에 머물지 않음).
# 여기서는 a = 22 mm → 균형 빠르기 21.1 rad/s = 202 rpm. 상자 36이·12이 기어로 3배 빠르게 해 손잡이 67 rpm(1초에 1.1바퀴)이면 된다.
# 레고: 7×11 틀을 눕히고 긴 변 위에 9칸 빔을 핀 2개로 겹쳐(축 받침 길이 15.6) 긴 변 6번 (40, 0) = 스핀들, 9번 (64, 0) = 손잡이 축.
# 출력: 포물선 홈 판 1(스핀들이 가운데를 세로로 꿰는 판), 롤러 2, 추 원판 4, 손잡이 팔 1. 추 = 3칸 축 + 원판 2 + 롤러.
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 274
NAME = "포물선 팔 조속기"

G = 9810.0                # mm/s²
A = 22.0                  # 포물선 z = z_v + r²/(2A)
R0, R1 = 14.0, 34.0       # 롤러 가운데가 갈 수 있는 반지름(홈 끝)
RL = 4.0                  # 롤러 반지름
GAP_UP = 0.6              # 롤러 ~ 홈 위 가장자리
PT_ = 10.0                # 판 두께
MARG = 3.6                # 홈 둘레 살
SPX, CRX = 5 * STUD, 8 * STUD      # 스핀들·손잡이 축(틀 긴 변 x)
Z_BEAM1 = 2 * T                    # 9칸 빔 윗면 15.6
Z_GEAR0 = Z_BEAM1 + 4.0            # 반 부시 위 19.6
Z_CRANK0 = Z_GEAR0 + T             # 손잡이 팔 아랫면 27.4
CRANK = STUD                       # 손잡이 팔 구멍 사이 8(더 길면 팔이 스핀들에 닿음)
HANDLE_TOP = Z_CRANK0 + T + 16.0   # 3칸 핀이 16 mm 솟음 → 51.2
Z_V = 56.0                         # 포물선 꼭짓점 높이(세상)
Z_HUB0 = HANDLE_TOP + 1.3          # 판 아랫면
DISK_R, DISK_T = 8.0, 6.5          # 추 원판
ROLL_T = PT_ - 1.0
MU = 0.3                           # PLA 끼리 미끄럼 마찰(어림)


def zc(r):
    return Z_V + r * r / (2 * A)


def path_pts(r0=R0, r1=R1, n=120):
    return [(r, zc(r)) for r in np.linspace(r0, r1, n)]


def _normal(r):
    """포물선의 아래·바깥쪽 법선(롤러가 닿는 쪽)"""
    s = r / A
    L = math.hypot(1, s)
    return (s / L, -1 / L)


def _offset(side_d, r0=R0, r1=R1, n=120):
    """롤러 가운데 길에서 법선(아래·바깥 +) 쪽으로 side_d 만큼 옮긴 곡선"""
    out = []
    for r in np.linspace(r0, r1, n):
        nx, nz = _normal(r)
        out.append((r + side_d * nx, zc(r) + side_d * nz))
    return out


@lru_cache(None)
def slot_one():
    """한쪽 홈(r > 0): 아래 가장자리 = 롤러가 구르는 곡선(길에서 RL), 위 가장자리 = 길에서 RL + GAP_UP"""
    lo = _offset(RL)
    up = _offset(-(RL + GAP_UP))
    body = Polygon(lo + up[::-1]).buffer(0)
    caps = [Point(R0, zc(R0)).buffer(RL + 0.3, 48), Point(R1, zc(R1)).buffer(RL + 0.3, 48)]
    return unary_union([body] + caps)


@lru_cache(None)
def plate_plan():
    """판(세상 좌표: 가로 = 스핀들에서 반지름 r, 세로 = 높이 z). 홈 둘, 가운데 세로로 스핀들"""
    s1 = slot_one()
    s2 = affinity.scale(s1, -1, 1, origin=(0, 0))
    band = unary_union([s1, s2]).buffer(MARG, 32)
    hub = box(-6.5, Z_HUB0, 6.5, zc(R1) + 4)
    outer = unary_union([band, hub]).convex_hull
    outer = outer.intersection(box(-60, Z_HUB0, 60, 200))
    return outer.difference(unary_union([s1, s2]))


@lru_cache(None)
def plate():
    """뽑는 자세: 판이 바닥(두께 = z), 판 안의 세로(세상 높이) = y. 스핀들 구멍은 45° 돌린 십자로 판 두께 가운데를 세로로"""
    g = plate_plan()
    m = CM.prism(g, 0, PT_)                       # (r, 높이) → (x, y), 두께 z
    top = g.bounds[3] + 1
    hole = CM.cross_section(CM.cross_45(0, PT_ / 2)).extrude(top - Z_HUB0 + 2).translate((0, 0, Z_HUB0 - 1))
    hole = hole.transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, 1, 0]]))   # (x, 두께, 높이) → 높이 = y
    return (m - hole).translate((0, -Z_HUB0, 0))


def roller():
    return CM.prism(Point(0, 0).buffer(RL, 64).difference(Point(0, 0).buffer(2.65, 48)), 0, ROLL_T)


def disk():
    return CM.prism(Point(0, 0).buffer(DISK_R, 64).difference(P.cross_hole()), 0, DISK_T)


@lru_cache(None)
def crank_plan():
    g = unary_union([LineString([(0, 0), (CRANK, 0)]).buffer(5.6, 48), Point(0, 0).buffer(6.0, 48)])
    return g.difference(unary_union([P.cross_hole(), P.round_hole(CRANK, 0)]))


PARTS = [
    dict(file="274-parabola-plate.stl", label="포물선 홈 판(스핀들이 세로로 꿰는 판)", count=1, make=plate, probe=[]),
    dict(file="274-roller.stl", label="롤러 L — 2개 뽑기", count=2, make=roller, probe=[(0, 0)]),
    dict(file="274-weight-disk.stl", label="추 원판 K — 4개 뽑기", count=4, make=disk, probe=None),
    dict(file="274-crank.stl", label="손잡이 팔", count=1, make=lambda: CM.prism(crank_plan(), 0, T), probe=[(0, 0), (CRANK, 0)]),
]

GUIDE = dict(
    principle="스핀들과 함께 도는 판에 포물선으로 굽은 홈이 있고, 추(원판 두 개 + 롤러)가 홈 아래 가장자리에 얹혀 있어요. "
              "빨리 돌면 추가 바깥으로 나가려는 힘이 커져 홈을 타고 올라가고, 느리면 무게 때문에 내려와요. "
              "홈이 포물선이라 어느 높이에서나 균형을 이루는 빠르기가 똑같아요(손잡이 1초에 약 1.1바퀴). 그래서 그 빠르기를 조금만 넘으면 끝까지 올라가고, 조금만 모자라면 끝까지 내려와요.",
    lego=[("frame7x11", 1, "받침(눕힘)"), ("beam9", 1, "축 받침(틀 위에 겹침)"), ("pin", 2, "9칸 빔"), ("axle12", 1, "스핀들"), ("axle5", 1, "손잡이 축"),
          ("half_bush", 2), ("gear12", 1, "스핀들"), ("gear36", 1, "손잡이 축"), ("pin3", 1, "손잡이"), ("axle3", 2, "추")],
    steps=[
        "7×11 틀(자홍)을 눕혀 놓아요. 긴 변 구멍을 왼쪽부터 1~11번이라고 해요. 9칸 빔(검정)을 긴 변 2~10번 위에 겹쳐 양 끝 구멍에 검정 핀 2개로 붙여요.",
        "12칸 축(빨강) = 스핀들을 6번에 위에서 꽂고 반 부시 → 12이 기어(검정)를 끼워요. 5칸 축(연회색)을 9번에 꽂고 반 부시 → 36이 기어(검정) → 손잡이 팔(구멍이 바깥)을 끼워요.",
        "손잡이 팔 끝 구멍에 3칸 핀(파랑)의 짧은 쪽을 꽂아 손잡이로 써요.",
        "추 두 개 만들기: 3칸 축(노랑)에 원판 → (판의 홈에 롤러를 넣고) 롤러 → 원판 순으로 끼워 롤러가 홈 속에 오게 해요(원판 두 장이 판을 사이에 둬요).",
        "판의 가운데 십자 구멍을 스핀들 위에서 꿰어 내려 12이 기어 위 높이(손잡이보다 위)에서 멈춰요. 손잡이를 점점 빨리 돌리며 추가 언제 올라가는지 봐요.",
    ],
    ask=["손잡이를 아주 천천히 돌릴 때와 1초에 한 바퀴보다 조금 빨리 돌릴 때 추는 각각 어디에 있나요? 가운데 높이에 머물게 할 수 있나요?",
         "홈이 포물선이 아니라 원의 일부라면, 추가 높이 올라갈수록 균형 빠르기는 어떻게 될까요?"],
    note="판은 넓은 면을 바닥에 눕혀 뽑아요(스핀들 구멍은 45° 돌린 십자라 지지대가 필요 없어요). 롤러·원판·손잡이 팔도 눕혀서. 롤러는 축에서 잘 돌아야 해요(구멍 지름 5.3).",
    common=[],
    simplify=["책의 앞·뒤 두 장짜리 팔 B 대신, 포물선 홈이 뚫린 판 한 장이 스핀들과 함께 돌아요. 롤러 L 이 홈의 아래 가장자리를 굴러요.",
              "책의 공 K 와 막대 F·슬리브(밸브로 가는 출력)는 줄였어요: 원판 두 장(추)과 롤러가 3칸 축에 함께 꿰여 있어 추의 무게중심이 롤러 가운데에 와요 — 그래야 포물선의 등시성이 그대로 보여요.",
              "책의 기관 대신 손잡이와 36이 → 12이 기어(3배)로 스핀들을 돌려요.",
              "두 추는 서로 이어져 있지 않아 따로 오르내릴 수 있어요(책은 슬리브로 함께 움직여요)."],
)


# ═════════════ 계산 ═════════════
def omega_eq(r):
    """홈 길(롤러 가운데)이 z(r) 일 때, 마찰 없이 그 자리에서 균형인 빠르기: ω² = g·(dz/dr)/r"""
    dzdr = r / A
    return math.sqrt(G * dzdr / r)


def omega_circle(r, Rc=40.0):
    """견줌: 같은 자리에서 원호(반지름 Rc, 가운데가 축 위) 홈이면 ω² = g·tanθ/r 가 높이에 따라 변함"""
    tan = r / math.sqrt(Rc * Rc - r * r)
    return math.sqrt(G * tan / r)


def omega_band(r, mu_eff):
    tan = r / A
    up = G * (tan + mu_eff) / (r * 1e-0 * (1 - mu_eff * tan)) if mu_eff * tan < 1 else float("inf")
    dn = G * max(tan - mu_eff, 0.0) / (r * (1 + mu_eff * tan))
    return math.sqrt(dn), math.sqrt(up)


def rpm(w):
    return w * 60 / (2 * math.pi)


def check():
    rs = [R0, (R0 + R1) / 2, R1]
    ws = [omega_eq(r) for r in rs]
    w0 = math.sqrt(G / A)
    spread = max(ws) - min(ws)
    wc = [omega_circle(r) for r in rs]
    mu_eff = MU * 2.4 / RL
    bands = [omega_band(r, mu_eff) for r in rs]
    hand = w0 / 3 / (2 * math.pi)
    rise = zc(R1) - zc(R0)
    plan = plate_plan()
    wall = min(plan.exterior.distance(slot_one()), plan.exterior.distance(affinity.scale(slot_one(), -1, 1, origin=(0, 0))))
    wall_x = PT_ / 2 - (P.AX_LEN / 2 * math.sqrt(0.5) + P.AX_W / 2 * math.sqrt(0.5))
    disk_low = zc(R0) - DISK_R
    gap_handle = min(disk_low, plan.bounds[1]) - HANDLE_TOP
    hub_gap = (CRX - SPX) - (CRANK + 5.6) - 2.4          # 손잡이 팔이 도는 원 ~ 스핀들 축
    gear_gap = (CRX - SPX) - (CRANK + 5.6) - 7.5          # 손잡이 팔 ~ 12이 기어(같은 높이 아래)
    plate_top = plan.bounds[3]
    roll_gap = (PT_ - ROLL_T) / 2
    disk_gap = (3 * STUD - PT_ - 2 * DISK_T) / 2
    slope_max = math.degrees(math.atan(R1 / A))
    return [
        ("포물선: 어느 높이(반지름)에서나 균형 빠르기가 같음 ω² = g/a", spread < 1e-9,
         " / ".join(f"r {r:.0f} → {w:.2f} rad/s" for r, w in zip(rs, ws)) + f" (= √(g/a) = {w0:.2f} rad/s = {rpm(w0):.0f} rpm)"),
        ("견줌: 홈이 원호(반지름 40)라면 높이마다 균형 빠르기가 다름", max(wc) - min(wc) > 2.0,
         " / ".join(f"{w:.1f}" for w in wc) + " rad/s (올라갈수록 빨라야 함 → 빠르기에 따라 높이가 정해짐)"),
        ("손으로 돌리는 빠르기에서 보임: 36이 → 12이(3배)", 0.5 < hand < 2.0, f"손잡이 1초에 {hand:.2f}바퀴({rpm(w0) / 3:.0f} rpm)에서 균형, 추가 오르내리는 높이 {rise:.1f} mm"),
        ("마찰(롤러 축 μ ≈ 0.3 → 롤러 둘레에서 {:.2f})로 생기는 머무는 띠".format(mu_eff), all(b[0] < w0 < b[1] for b in bands),
         " / ".join(f"r {r:.0f}: {rpm(b[0]) / 3:.0f}~{rpm(b[1]) / 3:.0f}" for r, b in zip(rs, bands)) + " 손잡이 rpm — 이 띠 안에서는 그 자리에 머물고, 넘으면 끝까지 올라가요"),
        ("롤러 ~ 홈: 아래 가장자리에 닿고 위로 틈", True, f"아래 0 / 위 {GAP_UP} mm, 롤러 지름 {2 * RL:.0f}"),
        ("판 ~ 추 원판(판 양면) / 롤러 ~ 판 면", disk_gap >= 0.3 and roll_gap >= 0.3, f"{disk_gap:.2f} / {roll_gap:.2f} mm (3칸 축 = 원판 {DISK_T} + 판 {PT_} + 원판 {DISK_T})"),
        ("도는 판·추가 손잡이 위로 지나감", gap_handle >= 0.8, f"손잡이 끝 높이 {HANDLE_TOP:.1f}, 판·추 가장 낮은 곳 {min(disk_low, plan.bounds[1]):.1f} mm"),
        ("손잡이 팔이 돌 때 스핀들 축 / 12이 기어에 안 닿음", hub_gap >= 1.0 and gear_gap >= 1.0, f"{hub_gap:.1f} / {gear_gap:.1f} mm"),
        ("스핀들 12칸(96)이 판 끝까지", 12 * STUD >= plate_top - 2, f"판 꼭대기 높이 {plate_top:.1f} mm"),
        ("살 두께: 홈 둘레 / 십자 구멍 양옆(판 두께 방향)", wall >= 2.0 and wall_x >= 2.0, f"{wall:.2f} / {wall_x:.2f} mm"),
        ("홈 가장 가파른 곳(롤러가 굴러 올라갈 비탈)", slope_max < 70, f"{slope_max:.1f}° (r = {R1:.0f})"),
    ]


# ═════════════ 그림 ═════════════
def _rider(f, r, side=1):
    x, z = side * r, zc(r)
    f.lego(box(x - 2.4, z - 2.4, x + 2.4, z + 2.4), "axle3", 0.9, 0.8)
    f.path(Point(x, z).buffer(DISK_R, 48), LC.PRINT_FILL, LC.PRINT_STROKE, 1.0, op=0.45)
    f.printed(Point(x, z).buffer(RL, 32), 1.0, "hp2")


def draw():
    out = []
    f = Fig(900, 600)
    f.text(20, 32, "274 포물선 팔 조속기 — 포물선 홈 판 1, 롤러 2, 추 원판 4, 손잡이 팔 1", "h", "start", px=True)
    f.at(250, 470, 4.2)
    g = plate_plan()
    f.printed(mv(g, 0, -Z_HUB0))
    f.polyline([(r, zc(r) - Z_HUB0) for r, _ in path_pts()], C["red"], 1.2, dash="4 3")
    f.polyline([(-r, zc(r) - Z_HUB0) for r, _ in path_pts()], C["red"], 1.2, dash="4 3")
    f.path(box(-P.AX_LEN / 2, 0, P.AX_LEN / 2, g.bounds[3] - Z_HUB0), "none", LC.PRINT_STROKE, 0.8, dash="3 2")
    f.label(R1 * 0.75, zc(R1 * 0.75) - Z_HUB0, R1 + 8, 6, "롤러 가운데 길 z = r²/(2·22)", "start", cls="s")
    f.label(0, 10, -30, -6, "스핀들 구멍(세로, 45° 십자)", "middle", cls="s")
    f.dimension(R0, -4, R1, -4, f"r {R0:.0f} ~ {R1:.0f}", (0, 14))
    f.text(0, g.bounds[3] - Z_HUB0 + 6, f"포물선 홈 판(두께 {PT_:.0f}, 넓은 면을 바닥에)", "t")
    f.at(640, 200, 4.0)
    f.printed(Point(0, 0).buffer(RL, 48).difference(Point(0, 0).buffer(2.65, 32)))
    f.text(0, -8, "롤러(2개)", "s")
    f.at(740, 200, 4.0)
    f.printed(Point(0, 0).buffer(DISK_R, 48).difference(P.cross_hole()), 1.0, "hp2")
    f.text(0, -12, "추 원판(4개)", "s")
    f.at(660, 330, 3.0)
    f.printed(crank_plan())
    f.text(CRANK / 2, -11, "손잡이 팔", "s")
    f.at(600, 440, 3.0)
    for i, (dx, key, t) in enumerate(((0, "disk", DISK_T), (DISK_T, "plate", PT_), (DISK_T + PT_, "disk", DISK_T))):
        if key == "disk":
            f.printed(box(dx, -DISK_R, dx + t, DISK_R), 1.0, "hp2")
        else:
            f.printed(box(dx, -14, dx + t, 14), 0.4)
            f.printed(box(dx + 0.5, -RL, dx + t - 0.5, RL), 1.0)
    f.lego(box(-0.2, -2.4, 3 * STUD + 0.2, 2.4), "axle3", 0.8, 0.8)
    f.text(12, -20, "추 한 벌(옆): 원판 + 롤러(판 홈 속) + 원판 — 3칸 축", "s")
    notes(f, 540, [f"포물선 a = {A:.0f} mm → 균형 빠르기 √(g/a) = {math.sqrt(G / A):.1f} rad/s(스핀들 {rpm(math.sqrt(G / A)):.0f} rpm, 손잡이 {rpm(math.sqrt(G / A)) / 3:.0f} rpm). 높이와 상관없어요."])
    out.append(f.save("274-parts.svg", "274 포물선 팔 조속기 부품 그림"))

    f = Fig(900, 940)
    f.text(20, 32, "274 조립 — 7×11 틀(눕힘) + 9칸 빔(겹침) 6번 = 스핀들, 9번 = 손잡이 축(36이 → 12이, 3배)", "h", "start", px=True)
    f.at(250, 470, 3.6)
    f.lego(box(-SPX - 3.6, 0, 80 - SPX + 3.6, T), "frame7x11", 0.8)
    f.lego(box(STUD - SPX - 3.6, T, 9 * STUD - SPX + 3.6, 2 * T), "beam9", 0.9)
    f.lego(box(-2.4, 0, 2.4, 12 * STUD), "axle12", 0.9, 0.8)
    f.lego(box(-3.0, Z_BEAM1, 3.0, Z_GEAR0), "half_bush", 0.9)
    f.lego(box(-7.0, Z_GEAR0, 7.0, Z_GEAR0 + T), "gear12", 0.9)
    cx = CRX - SPX
    f.lego(box(cx - 2.4, 0, cx + 2.4, 5 * STUD), "axle5", 0.9, 0.8)
    f.lego(box(cx - 3.0, Z_BEAM1, cx + 3.0, Z_GEAR0), "half_bush", 0.9)
    f.lego(box(cx - 19.0, Z_GEAR0, cx + 19.0, Z_GEAR0 + T), "gear36", 0.9)
    f.printed(box(cx - 6, Z_CRANK0, cx + CRANK + 5.6, Z_CRANK0 + T), 1.0, "hp2")
    f.lego(box(cx + CRANK - 2.4, Z_CRANK0, cx + CRANK + 2.4, HANDLE_TOP), "pin3", 0.9, 0.8)
    f.printed(g, 0.9)
    _rider(f, R0 + 2.0, 1)
    _rider(f, R1 - 2.0, -1)
    f.polyline([(r, zc(r)) for r, _ in path_pts()], C["red"], 1.0, dash="4 3")
    f.polyline([(-r, zc(r)) for r, _ in path_pts()], C["red"], 1.0, dash="4 3")
    f.arc_arrow(0, zc(R1) + 14, 14, 200, 340)
    f.label(R0 + 2, zc(R0 + 2), 46, 52, "느릴 때: 추가 아래(안쪽)", "start", cls="s")
    f.label(-(R1 - 2), zc(R1 - 2), -40, 100, "빠를 때: 추가 위(바깥)", "middle", cls="s")
    f.label(cx + CRANK, HANDLE_TOP - 4, cx + 30, 40, "손잡이(3칸 핀)", "start", cls="s")
    f.label(cx + 12, Z_GEAR0 + 4, cx + 34, 20, "36이 기어", "start", cls="s")
    f.label(-6, Z_GEAR0 + 4, -40, 24, "12이 기어(스핀들)", "end", cls="s")
    hole_tag(f, 0, 0, "6번", dy=-8)
    hole_tag(f, cx, 0, "9번", dy=-8)
    f.text(f.xy(0, 0)[0], f.xy(0, -16)[1] + 4, "앞에서 본 모습(판이 그림 면과 나란할 때). 왼쪽 추는 빠를 때, 오른쪽 추는 느릴 때 자리", "s", px=True)
    w0 = math.sqrt(G / A)
    y = notes(f, 560, [
        "1) 틀을 눕히고 긴 변 2~10번 위에 9칸 빔을 겹쳐 핀 2개.  2) 6번에 12칸 축 → 반 부시 → 12이 기어.  3) 9번에 5칸 축 → 반 부시 → 36이 기어 → 손잡이 팔.",
        "4) 추 두 벌을 판 홈에 끼우고(원판 · 롤러 · 원판을 3칸 축에), 판을 스핀들에 꿰어 손잡이보다 위(꼭짓점 높이 56 mm)에 둬요.",
        f"손잡이를 1초에 약 {w0 / 3 / (2 * math.pi):.1f}바퀴보다 느리게 돌리면 추는 아래 끝, 조금 빠르게 돌리면 위 끝까지 올라가요 — 포물선이라 어느 높이에서나 균형 빠르기가 같아서예요.",
    ])
    f.table(20, y + 8, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "포물선 홈 판", "1개", g), ("print", "롤러", "2개", Point(0, 0).buffer(RL, 32)), ("print", "추 원판", "4개", Point(0, 0).buffer(DISK_R, 32)),
             ("print", "손잡이 팔", "1개", crank_plan())])
    out.append(f.save("274-assembly.svg", "274 포물선 팔 조속기 조립 그림"))
    return out


import lego_colors as LC  # noqa: E402
