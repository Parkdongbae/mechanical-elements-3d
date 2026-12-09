# 249 관용 볼 앤드 소켓 이음 — 위 관 끝에 붙은 속 빈 공이 아래 관에 붙은 소켓(위·아래 두 쪽) 속에서 돈다.
# 위 관을 기울여도 공 아래 구멍이 아래 관 구멍을 늘 덮어 관 속 길(물길)이 끊기지 않는다.  설계표: docs/mm507-sheets/249.md
# 크기: 공 바깥 반지름 16(설계표 0.6786 → 1 = 23.6 mm), 소켓 안 16.25(틈 0.25), 소켓 바깥 18.75, 위 구멍 반지름 12.9, 볼트 자리 ±24(= 3칸).
# 뽑기(지지대 없음): 공+위 관은 세워서 한 번에 — 공 겉면은 위에서 위도 −45° 까지 구면, 그 아래는 45° 원뿔. 속은 적도 위가 45° 깔때기.
#   소켓 위쪽은 적도 면을 바닥에, 소켓 아래쪽(+아래 관·받침판)은 받침판을 바닥에 세워서. 귀 밑은 45° 버팀.
# 볼트 대신 레고 핀 2개가 두 귀를 꿴다. 받침판은 핀 2개로 5×7 틀(눕힘) 왼변 1·5번에, 아래 관 구멍은 왼변 3번 구멍 위.
# (2026-12-10 3D 로 옮기며 고침: 전에는 받침판을 짧은 변 1·5번에 달아 아래 관 구멍이 아랫변 3번 위에 왔는데, 그 구멍은 앞뒤로 뚫린 옆 구멍이라
#  끈이 틀을 위아래로 지나갈 수 없었다. 이음 전체를 z 둘레로 90° 돌려 긴 변(왼변) 1·3·5번 — 모두 위아래로 뚫린 구멍 — 을 쓴다.)
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
from draw import *  # noqa: F401,F403

NO = 249
NAME = "관용 볼 앤드 소켓 이음"

RB = 16.0                 # 공 바깥
CL = 0.25                 # 공 ~ 소켓 틈
RS = RB + CL              # 소켓 안
RO = 18.75                # 소켓 바깥
RI = 13.7                 # 공 속(적도 아래 구면)
RT, RBORE = 6.8, 4.05     # 위 관 바깥 반지름, 관 속 반지름
Y_TOP = 34.0              # 위 관 끝(공 가운데에서)
Y_CUT = -12.0             # 공 아래를 자른 높이
R_OPEN = 7.5              # 공 아래 구멍 반지름
R_HOLE = 12.9             # 소켓 위 구멍 반지름
RLT = 7.9                 # 아래 관 바깥 반지름
Y_FL0, Y_FL1 = -36.0, -36.0 + T   # 받침판(아래·위)
R_FL = 21.0
EAR_X, EAR_W, EAR_T = 3 * STUD, 10.0, T   # 핀 자리, 귀 폭(깊이), 귀 두께(위·아래 쪽 각각)
EAR_END = EAR_X + 5.0
FL_PINS = 2 * STUD        # 받침판 핀(±16)
BETA_MAX = 16.0           # 설계표의 흔드는 폭
S45 = math.sqrt(0.5)
# 조립 자리(틀 좌표 mm: x 오른쪽, y 뒤, z 위, 틀 윗면 z 0): 이음 가운데 축 = 왼변 3번 (0, 16), 받침판 아랫면이 틀 윗면에 닿음.
# 부품을 만든 좌표(가로 x, 깊이 y, 높이 z, 공 가운데 원점)를 z 둘레로 90° 돌려 놓으므로 받침판 핀·귀 핀이 y 방향(왼변을 따라)으로 늘어선다.
FRAME = H.Frame("frame5x7")
CEN = (0.0, 16.0)
BALL_Z = -Y_FL0           # 공 가운데 높이 36


def _arc(r, y0, y1, n=40):
    return [(math.sqrt(max(r * r - y * y, 0.0)), y) for y in np.linspace(y0, y1, n)]


def ball_profile():
    """(반지름, 높이) — 공 가운데가 (0,0)"""
    y45 = -RB * S45
    xc = RB * S45 - (y45 - Y_CUT)            # 45° 원뿔이 자른 높이에 닿는 반지름
    yj = math.sqrt(RB * RB - RT * RT)
    yf = RI - RBORE                          # 깔때기 꼭대기(관 속과 만남)
    yc = -math.sqrt(RI * RI - R_OPEN * R_OPEN)
    pts = [(R_OPEN, Y_CUT), (xc, Y_CUT)] + _arc(RB, y45, yj) + [(RT, Y_TOP), (RBORE, Y_TOP), (RBORE, yf), (RI, 0.0)]
    pts += _arc(RI, 0.0, yc, 24)[1:] + [(R_OPEN, yc)]
    return Polygon(pts)


def upper_profile():
    yh = math.sqrt(RS * RS - R_HOLE * R_HOLE)
    yo = math.sqrt(RO * RO - R_HOLE * R_HOLE)
    return Polygon(_arc(RS, 0.0, yh, 24) + _arc(RO, yo, 0.0, 30))


def lower_profile():
    yb = -math.sqrt(RS * RS - RBORE * RBORE)
    y45 = -RO * S45
    yc = y45 - (RO * S45 - RLT)
    pts = _arc(RS, 0.0, yb, 30) + [(RBORE, Y_FL0), (R_FL, Y_FL0), (R_FL, Y_FL1), (RLT, Y_FL1), (RLT, yc)] + _arc(RO, y45, 0.0, 24)
    return Polygon(pts)


def lower_outer():
    """소켓 아래쪽 바깥 윤곽(속을 채운 것) — 그릇·관 속은 따로 뺀다(같은 면이 겹치면 STL 이 깨진다)"""
    y45 = -RO * S45
    yc = y45 - (RO * S45 - RLT)
    return Polygon([(0.0, 0.0), (0.0, Y_FL0), (R_FL, Y_FL0), (R_FL, Y_FL1), (RLT, Y_FL1), (RLT, yc)] + _arc(RO, y45, 0.0, 24))


def upper_outer():
    yo = math.sqrt(RO * RO - R_HOLE * R_HOLE)
    return Polygon([(0.0, 0.0), (0.0, yo)] + _arc(RO, yo, 0.0, 30))


def _rev(prof):
    """(반지름, 높이) 윤곽을 돌린 입체 — 축 = z(높이)"""
    return CM.cross_section(prof).revolve(160)


def _box(x0, x1, y0, y1, z0, z1):
    import manifold3d as mf
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def _pinz(x, z0, z1):
    return CM.prism(P.round_hole(x, 0.0), z0, z1)


@lru_cache(None)
def ball():
    return _rev(ball_profile())


@lru_cache(None)
def upper():
    ears = _box(RS - 2, EAR_END, -EAR_W / 2, EAR_W / 2, 0, EAR_T) + _box(-EAR_END, -(RS - 2), -EAR_W / 2, EAR_W / 2, 0, EAR_T)
    hollow = _rev(Polygon([(0, -1), (RS, -1)] + _arc(RS, 0.0, math.sqrt(RS * RS - R_HOLE * R_HOLE), 24)[0:] + [(R_HOLE, 40), (0, 40)]))
    m = _rev(upper_outer()) + ears - hollow
    return m - _pinz(EAR_X, -1, EAR_T + 1) - _pinz(-EAR_X, -1, EAR_T + 1)


def _fin_plan():
    """귀 + 45° 버팀(옆모습 x·높이)"""
    return Polygon([(0, 0), (EAR_END, 0), (EAR_END, -EAR_T), (0, -EAR_T - EAR_END)])


@lru_cache(None)
def lower():
    fin = CM.cross_section(_fin_plan()).extrude(EAR_W).translate((0, 0, -EAR_W / 2))
    fin = fin.rotate((90, 0, 0))                    # (x, 높이, 깊이) → (x, −깊이?, 높이)
    fin = fin + fin.rotate((0, 0, 180))
    yb = -math.sqrt(RS * RS - RBORE * RBORE)
    hollow = _rev(Polygon([(0, 1), (RS, 1)] + _arc(RS, 0.0, yb, 30) + [(RBORE, Y_FL0 - 1), (0, Y_FL0 - 1)]))
    m = _rev(lower_outer()) + fin
    m = m ^ CM.prism(Point(0, 0).buffer(60, 8), Y_FL0, 0.0)   # 적도 위로 나간 것 자르기
    m = m - hollow
    m = m - _pinz(EAR_X, -EAR_T - 0.01, 1) - _pinz(-EAR_X, -EAR_T - 0.01, 1)
    m = m - _pinz(FL_PINS, Y_FL0 - 1, Y_FL1 + 0.01) - _pinz(-FL_PINS, Y_FL0 - 1, Y_FL1 + 0.01)
    return m


def ball_at(beta):
    """공을 깊이 축(y) 둘레로 beta 기울인 것(+ 면 관 끝이 왼쪽으로)"""
    return ball().rotate((0, -beta, 0))


def placed(m):
    """부품 좌표(공 가운데 원점) → 틀 좌표 조립 자리(z 둘레 90°, 왼변 3번 위)"""
    return m.rotate((0, 0, 90)).translate((CEN[0], CEN[1], BALL_Z))


def world_xy(x):
    """부품 좌표 가로 x(핀 자리) → 틀 좌표 (x, y)"""
    return (CEN[0], CEN[1] + x)


def inserts():
    """틀 구멍에 꽂는 것: 받침판 핀 2개(세로)"""
    return [("받침판 핀 왼변 1번", ("왼변", 1), "z"), ("받침판 핀 왼변 5번", ("왼변", 5), "z")]


def solids3d(beta=0.0):
    import solids as S
    out = [("틀", S.frame(FRAME)), ("공 + 위 관", placed(ball_at(beta))), ("소켓 위쪽", placed(upper())), ("소켓 아래쪽", placed(lower()))]
    for x in (-FL_PINS, FL_PINS):
        px, py = world_xy(x)
        out.append((f"받침판 핀 {x:+.0f}", S.axle((px, py, -H.THICK), (px, py, H.THICK))))
    for x in (-EAR_X, EAR_X):
        px, py = world_xy(x)
        out.append((f"귀 핀 {x:+.0f}", S.axle((px, py, BALL_Z - EAR_T), (px, py, BALL_Z + EAR_T))))
    return out


def overlaps():
    import solids as S
    bad, worst, n = [], 0.0, 0
    for b in (0.0, BETA_MAX):
        sol = solids3d(b)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                v, hit = S.overlap(sol[i][1], sol[j][1])
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{sol[i][0]}↔{sol[j][0]} {v:.2f} mm³")
    return bad, worst, n


def string_hole_ok():
    """아래 관 구멍 바로 밑이 틀의 위아래로 뚫린 구멍인가"""
    return FRAME.dir_at(CEN) == "z" and all(FRAME.dir_at(world_xy(x)) == "z" for x in (-FL_PINS, FL_PINS))


PARTS = [
    dict(file="249-ball-pipe.stl", label="속 빈 공 + 위 관(세워 뽑기)", count=1,
         make=lambda: ball().translate((0, 0, -Y_CUT)), probe=[]),
    dict(file="249-socket-top.stl", label="소켓 위쪽(귀 2개)", count=1,
         make=lambda: upper(), probe=[(EAR_X, 0), (-EAR_X, 0)]),
    dict(file="249-socket-bottom.stl", label="소켓 아래쪽 + 아래 관 + 받침판", count=1,
         make=lambda: lower().translate((0, 0, -Y_FL0)), probe=[(FL_PINS, 0), (-FL_PINS, 0), (0, 0)]),
]

GUIDE = dict(
    principle="위 관 끝에 속이 빈 공이 붙어 있고, 아래 관에 붙은 소켓 두 쪽이 그 공을 감싸요. 위 관을 기울이면 공이 소켓 속에서 돌 뿐이라 빠지지 않아요. "
              "공 아래에는 넓은 구멍이 있어서 위 관을 기울여도 아래 관 구멍을 늘 덮어요. 그래서 관 속 길이 끊기지 않아요.",
    lego=[("frame5x7", 1, "받침(눕힘)"), ("pin", 4, "귀 2개 + 받침판 2개")],
    buy=[("끈", "30 cm(관 속 길 확인용)")],
    steps=[
        "5×7 틀(검정)을 눕혀 놓고 긴 변(왼변) 구멍을 앞쪽부터 1~7번이라고 해요. 왼변 1번과 5번(위아래로 뚫린 구멍)에 아래에서 검정 핀을 꽂아요.",
        "소켓 아래쪽의 받침판 구멍 2개를 그 핀에 끼워 눌러요. 아래 관 구멍이 왼변 3번 구멍(위아래로 뚫린 구멍) 바로 위에 와요.",
        "공 + 위 관을 소켓 아래쪽 그릇에 얹고, 소켓 위쪽을 위 관에 꿰어 내려 공을 덮어요. 위·아래 귀 구멍을 맞춰요.",
        "검정 핀 2개를 위에서 귀 구멍에 끝까지 꽂아 두 쪽을 죄어요(책의 볼트 노릇).",
        "위 관을 기울이며 끈을 위 관 끝에서 넣어 틀 아래 왼변 3번 구멍으로 나오는지 봐요.",
    ],
    ask=["위 관을 많이 기울이면 무엇이 먼저 닿을까요? 소켓 위 구멍을 더 좁게 만들면 어떻게 될까요?",
         "공 아래 구멍이 작으면 위 관을 기울였을 때 관 속 길이 어떻게 될까요?"],
    note="세 부품 모두 지지대 없이 뽑아요. 공 + 위 관은 공 쪽을 바닥에 세워서(공 아래는 45° 원뿔), 소켓 위쪽은 넓은 적도 면을 바닥에, "
         "소켓 아래쪽은 받침판을 바닥에 세워서 뽑아요. 공과 소켓 사이 틈은 0.25 mm 라 뽑은 뒤 공이 잘 돌지 않으면 공 겉면을 사포로 살짝 다듬어요.",
    common=[],
    simplify=["책의 볼트·너트 대신 레고 핀 2개가 소켓 두 쪽의 귀를 꿰어 죄요.",
              "지지대 없이 뽑으려고 공의 아랫부분(위도 −45° 아래)과 소켓 아래쪽의 바깥을 45° 원뿔로, 공 속 천장을 45° 깔때기로 바꿨어요. "
              "공이 소켓에 닿는 곳은 모두 구면이라 도는 데는 차이가 없어요.",
              "책의 소켓 위 구멍은 관 굵기와 거의 같아 관을 기울일 수 없어서, 설계표대로 구멍을 넓혀 ±16° 넘게 기울게 했어요.",
              "아래 관 밑에 받침판을 더해 5×7 틀에 핀으로 세웠어요. 물 대신 끈을 넣어 관 속 길이 이어지는지 봐요."],
)


# ═════════════ 계산 ═════════════
def tilt_limit():
    """위 관이 소켓 위 구멍 테(안쪽·바깥 모서리)에 닿는 기울기"""
    yh = math.sqrt(RS * RS - R_HOLE * R_HOLE)
    yo = math.sqrt(RO * RO - R_HOLE * R_HOLE)
    best = 90.0
    for y in (yh, yo):
        lo, hi = 0.0, 60.0
        for _ in range(50):
            b = (lo + hi) / 2
            d = R_HOLE * math.cos(math.radians(b)) - y * math.sin(math.radians(b))
            if d > RT:
                lo = b
            else:
                hi = b
        best = min(best, lo)
    return best


def passage(beta):
    """공 아래 구멍(공과 함께 기울어짐)이 아래 관 구멍을 덮는 여유: 구멍 반지름 − (가운데 어긋남 + 관 구멍 반지름)"""
    shift = abs(Y_CUT) * math.sin(math.radians(beta))
    return R_OPEN - (shift + RBORE)


def pass_limit():
    return math.degrees(math.asin((R_OPEN - RBORE) / abs(Y_CUT)))


def _walls_ball():
    """공 윤곽(옆모습)의 가장 얇은 살"""
    return thin_area(ball_profile(), 2.0)


def check():
    tl = tilt_limit()
    pl = pass_limit()
    ovs = []
    gaps = []
    for b in (-BETA_MAX, -8.0, 0.0, 8.0, BETA_MAX):
        bm = ball_at(b)
        ovs.append(max((bm ^ upper()).volume(), (bm ^ lower()).volume()))
        gaps.append(min(bm.min_gap(upper(), 3.0), bm.min_gap(lower(), 3.0)))
    tube_gap = R_HOLE * math.cos(math.radians(BETA_MAX)) - math.sqrt(RO * RO - R_HOLE * R_HOLE) * math.sin(math.radians(BETA_MAX)) - RT
    # 공 아래 모서리(자른 면 바깥 끝)가 소켓 안 구면 안쪽에 머무는지
    y45 = -RB * S45
    xc = RB * S45 - (y45 - Y_CUT)
    corner = math.hypot(xc, Y_CUT)
    th_ball = _walls_ball()
    th_up = thin_area(upper_profile(), 2.0)
    th_lo = thin_area(lower_profile(), 2.0)
    wall_ear = min((EAR_W - P.PIN_D) / 2, EAR_END - EAR_X - P.PIN_D / 2)
    wall_fl = R_FL - FL_PINS - P.PIN_D / 2
    funnel = 45.0
    lat_up = math.degrees(math.asin(math.sqrt(RS * RS - R_HOLE * R_HOLE) / RS))
    bad_ov, worst, nov = overlaps()
    return [
        ("공이 빠지지 않음: 위 구멍 반지름 < 공 반지름, 소켓이 공 적도 위·아래를 감쌈", R_HOLE < RB - 2.0,
         f"위 구멍 {R_HOLE} < 공 {RB} mm(위 쪽은 적도 ~ 위도 {lat_up:.1f}°, 아래 쪽은 적도 ~ 아래 관까지)"),
        ("기울 수 있는 각(위 관이 위 구멍 테에 닿을 때까지)", tl > BETA_MAX + 3, f"±{tl:.1f}° (설계표의 흔드는 폭 ±{BETA_MAX:.0f}°, 그때 틈 {tube_gap:.2f} mm)"),
        ("관 속 길이 이어짐: ±16° 에서 공 아래 구멍이 아래 관 구멍을 덮음", passage(BETA_MAX) >= 0.0,
         f"여유 {passage(BETA_MAX):.2f} mm (구멍 {R_OPEN} ≥ 어긋남 {abs(Y_CUT) * math.sin(math.radians(BETA_MAX)):.2f} + 관 구멍 {RBORE}), 길이 이어지는 한계 ±{pl:.1f}°"),
        ("공 ~ 소켓 겹침 없음(−16°·−8°·0°·8°·16°)", max(ovs) < 1e-3, f"겹친 부피 최대 {max(ovs):.4f} mm³"),
        ("공 ~ 소켓 틈", min(gaps) > 0.15, f"{min(gaps):.2f} mm(설계 {CL})"),
        ("공 아래 모서리가 소켓 안 구면 안쪽(어느 쪽으로 돌아도 안 닿음)", corner < RS - 0.1, f"가운데에서 {corner:.2f} < {RS} mm"),
        ("살 두께: 공·소켓 위·아래 옆모습에서 2 mm 보다 얇은 넓이", max(th_ball, th_up, th_lo) < 0.3, f"{th_ball:.2f} / {th_up:.2f} / {th_lo:.2f} mm²"),
        ("살 두께: 귀·받침판 핀 구멍 둘레", min(wall_ear, wall_fl) >= 2.0, f"{wall_ear:.2f} / {wall_fl:.2f} mm"),
        ("지지대 없이 뽑힘: 공 겉면·속 깔때기 / 소켓 위쪽 안 구면 / 아래쪽 원뿔·귀 버팀", lat_up <= 45 and funnel <= 45,
         f"45°·{funnel:.0f}° / {lat_up:.1f}° / 45°·45°"),
        ("핀 길이: 위 귀 + 아래 귀 = 핀(16)", abs(2 * EAR_T - 15.6) < 0.05, f"{EAR_T} + {EAR_T} mm"),
        FRAME.check_row(inserts()),
        ("끈 길: 아래 관 구멍 밑 = 왼변 3번(위아래로 뚫린 구멍), 받침판 핀 = 왼변 1·5번", string_hole_ok(),
         f"관 축 {CEN} 의 틀 구멍 방향 {FRAME.dir_at(CEN)}"),
        ("틀·공·소켓·핀끼리 겹치지 않음(곧게·{:.0f}° 기울여)".format(BETA_MAX), not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
    ]


# ═════════════ 그림 ═════════════
def _sec(m):
    """깊이 0 에서 자른 모습(x, 높이)"""
    g = man_slice(m.rotate((90, 0, 0)), 0.0)
    return affinity.scale(g, 1, -1, origin=(0, 0))


def _scene(f, beta, title, flow=True):
    fr = box(-FL_PINS - 3.6, Y_FL0 - T, FL_PINS + 3.6, Y_FL0)
    f.lego(fr, "frame5x7", 0.9)
    for x in (-FL_PINS, FL_PINS):
        f.lego(box(x - 2.4, Y_FL0 - T, x + 2.4, Y_FL1), "pin", 0.9, 0.8)
    for x in (-EAR_X, EAR_X):
        f.lego(box(x - 2.4, -EAR_T, x + 2.4, EAR_T), "pin", 0.95, 0.8)
    f.printed(_sec(lower()), 1.0)
    f.printed(_sec(upper()), 1.0, "hp2")
    f.printed(_sec(ball_at(beta)), 1.0, "hp", 1.6)
    if flow:
        b = math.radians(beta)
        pts = [(-Y_TOP * math.sin(b), Y_TOP * math.cos(b)), (0.0, 0.0), (0.0, Y_FL0 - T)]
        f.polyline(pts, C["blue"], 2.0, dash="5 3")
    X, _ = f.xy(0, 0)
    f.text(X, f.oy - f.s * (Y_FL0 - T - 9), title, "s", px=True)


def draw():
    out = []
    f = Fig(880, 600)
    f.text(20, 32, "249 관용 볼 앤드 소켓 이음 — 출력 3개(공 + 위 관, 소켓 위쪽, 소켓 아래쪽)", "h", "start", px=True)
    f.at(170, 300, 4.0)
    bp = ball_profile()
    f.printed(unary_union([bp, affinity.scale(bp, -1, 1, origin=(0, 0))]))
    f.dimension(-RB, -16, RB, -16, f"공 지름 {2 * RB:.0f}", (0, 15))
    f.label(RI * S45 * 0.8, RI * S45 * 1.1, 20, 30, "속 천장 45° 깔때기", "start", cls="s")
    f.label(11.0, -11.4, 21, -20, "아래 45° 원뿔", "start", cls="s")
    f.label(-R_OPEN + 1, Y_CUT, -24, -24, f"아래 구멍 지름 {2 * R_OPEN:.0f}", "middle", cls="s")
    f.text(0, Y_TOP + 6, "공 + 위 관(자른 모습) — 세워 뽑기", "t")
    f.at(420, 260, 4.0)
    f.printed(_sec(upper()), 1.0, "hp2")
    f.dimension(-R_HOLE, 18, R_HOLE, 18, f"위 구멍 지름 {2 * R_HOLE:.1f}", (0, -8))
    f.label(EAR_X, EAR_T / 2, EAR_X + 2, 16, "귀(핀 구멍, 가운데에서 24)", "middle", cls="s")
    f.text(0, -8, "소켓 위쪽(적도 면을 바닥에)", "t")
    f.at(650, 330, 4.0)
    f.printed(_sec(lower()), 1.0)
    f.label(-EAR_END + 6, -EAR_T - 6, -36, -26, "귀 밑 45° 버팀", "end", cls="s")
    f.label(-R_FL + 2, Y_FL1 - 3, -34, -40, "받침판(핀 구멍 ±16)", "end", cls="s")
    f.dimension(-RS, 4, RS, 4, f"안 지름 {2 * RS:.1f}", (0, -8))
    f.text(0, Y_FL0 - 9, "소켓 아래쪽 + 아래 관(받침판을 바닥에)", "t")
    notes(f, 530, [
        f"공 바깥 지름 {2 * RB:.0f}, 소켓 안 지름 {2 * RS:.1f}(틈 {CL}). 관 바깥 지름 {2 * RT:.1f}, 관 속 지름 {2 * RBORE:.1f}.",
        "공이 소켓에 닿는 곳(적도 위아래)은 모두 구면이에요. 45° 로 바꾼 곳은 소켓에 닿지 않는 자리예요.",
    ])
    out.append(f.save("249-parts.svg", "249 관용 볼 앤드 소켓 이음 부품 그림"))

    f = Fig(880, 640)
    f.text(20, 32, "249 조립 — 5×7 틀(눕힘) 왼변 1·5번에 받침판, 귀 2개에 핀. 옆에서 본 단면, 파란 점선 = 관 속 길", "h", "start", px=True)
    for i, (b, t) in enumerate(((BETA_MAX, f"위 관을 왼쪽으로 {BETA_MAX:.0f}°"), (0.0, "곧게"), (-BETA_MAX, f"오른쪽으로 {BETA_MAX:.0f}°"))):
        f.at(150 + 290 * i, 220, 3.6)
        _scene(f, b, t)
    f.at(150, 220, 3.6)
    f.label(-EAR_X, EAR_T + 0.5, -22, 44, "핀(볼트 대신)", "middle", cls="s")
    f.at(440, 220, 3.6)
    f.label(FL_PINS, Y_FL0 - T / 2, 30, -50, "5×7 틀(눕힘) 왼변 5번", "start", cls="s")
    y = notes(f, 460, [
        "1) 5×7 틀을 눕혀 왼변 1·5번에 아래에서 핀.  2) 소켓 아래쪽 받침판을 그 핀에 끼워요(아래 관 구멍 = 왼변 3번 구멍 위).",
        "3) 공 + 위 관을 그릇에 얹고 소켓 위쪽을 위 관에 꿰어 덮어요.  4) 핀 2개를 위에서 귀 구멍에 꽂아 죄어요.",
        "위 관을 기울여도 공 아래 구멍(지름 15)이 아래 관 구멍(지름 8.1)을 덮어서 끈이 막힘 없이 지나가요.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("buy", "끈", "30 cm")] +
            [("print", "공 + 위 관", "1개", Point(0, 0).buffer(RB, 64)), ("print", "소켓 위쪽", "1개", man_project(upper())),
             ("print", "소켓 아래쪽", "1개", man_project(lower()))])
    out.append(f.save("249-assembly.svg", "249 관용 볼 앤드 소켓 이음 조립 그림"))
    return out
