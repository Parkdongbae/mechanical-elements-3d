# 095 경사 원판 캠 — 세로 축에 기울어진 면을 붙여 돌리면, 그 면에 얹힌 세로 막대가 제 무게로 따라 오르내린다(한 바퀴에 한 번 왕복).
# 설계표: docs/mm507-sheets/095.md (기울기 14°, 막대 자리 = 원판 반지름의 0.8배, lift = rc·tanα·cosψ)
# 책상에 눕힌(축이 세로인) 받침: 9칸 빔 바닥 → 3칸 빔 기둥 둘 → 9칸 빔 두 겹 다리. 출력은 기운 윗면을 가진 원통 캠 하나.
import math
from functools import lru_cache

import common as CM
import manifold3d as mf
import parts as P
from draw import *  # noqa: F401,F403

NO = 95
NAME = "경사 원판 캠"

RC = 22.0                 # 캠 반지름
ALPHA = 15.0              # 윗면 기울기(책 14°, 레고 칸에 맞춰 15°)
TA = math.tan(math.radians(ALPHA))
H0 = 9.0                  # 축 자리의 캠 높이
RF = 2 * STUD             # 막대(축) 자리: 캠 축에서 16(다리 빔 5번 → 7번 구멍)
L = T                     # 레고 한 층 7.8
Z_CAM = 2 * L             # 캠 바닥 높이(바닥 빔 + 부시 위) 15.6
Z_BR = 4 * L              # 다리 빔 아래면 31.2
FOL_LEN = 6 * STUD        # 막대 = 6칸 축 48


def cam_height(x, y, psi=0.0):
    """캠 윗면 높이(캠 바닥 기준). 캠이 ψ 반시계(위에서 볼 때) 돌았을 때, 높은 쪽이 ψ 방향"""
    return H0 + TA * (x * math.cos(math.radians(psi)) + y * math.sin(math.radians(psi)))


def _make():
    hmax = H0 + RC * TA + 1.0
    cyl = CM.prism(Point(0, 0).buffer(RC, 180).difference(P.cross_hole()), 0, hmax)
    n = np.array([TA, 0.0, -1.0])
    k = float(np.linalg.norm(n))
    return cyl.trim_by_plane((float(n[0] / k), 0.0, float(n[2] / k)), float(-H0 / k))


def cam_plan():
    return Point(0, 0).buffer(RC, 180).difference(P.cross_hole())


PARTS = [dict(file="095-swash-cam.stl", label="기운 윗면 캠", count=1, make=_make, probe=None)]

GUIDE = dict(
    principle="세로 축에 붙은 캠의 윗면이 기울어져 있어요. 축을 돌리면 막대 밑의 윗면이 높아졌다 낮아졌다 해서, 그 위에 얹힌 막대가 제 무게로 따라 오르내려요. 축 한 바퀴에 막대는 한 번 오르내려요.",
    lego=[("beam9", 3, "바닥 1, 다리 2"), ("beam3_yellow", 6, "기둥"), ("pin", 2), ("pin3", 6), ("axle7", 1, "캠 축"),
          ("axle6", 1, "오르내리는 막대"), ("bush", 1), ("gear12", 2, "손잡이·막대 머리")],
    steps=[
        "9칸 빔(검정) 하나를 책상에 눕혀 바닥으로 써요. 왼쪽부터 1~9번 구멍이에요. 5번이 캠 축, 1번·9번이 기둥 자리예요.",
        "기둥 두 개를 세워요: 3칸 빔(노랑)을 바닥 1번 구멍 위에 가로질러(빔과 직각으로) 놓고 가운데 구멍을 핀(검정)으로 이어요. 그 위에 3칸 빔 두 개를 더 쌓고, 양 끝 구멍을 3칸 핀(파랑)으로 세 장을 꿰어요. 9번 구멍 위에도 똑같이 쌓아요.",
        "9칸 빔 두 개를 겹쳐 기둥 위에 다리로 놓고, 1번·9번 구멍을 3칸 핀(파랑)으로 기둥 맨 위 3칸 빔의 가운데 구멍과 함께 꿰어요.",
        "7칸 축(노랑)을 다리 5번 → (캠·부시 자리) → 바닥 5번 구멍으로 꽂으면서, 바닥 위에 부시(연회색), 그 위에 캠을 끼워요(기운 면이 위). 축 위 끝에 12이 기어(검정) 손잡이를 끼워요.",
        "6칸 축(빨강)을 다리 7번 구멍에 위에서 넣어 아래 끝이 캠 윗면에 얹히게 하고, 위 끝에 12이 기어를 끼워요(무게와 표시). 손잡이를 돌리며 막대가 오르내리는 것을 봐요.",
    ],
    ask=["손잡이를 한 바퀴 돌리는 동안 막대는 몇 번 올라갔다 내려올까요? 가장 높을 때 캠의 어느 쪽이 막대 밑에 있나요?",
         "막대를 다리 6번 구멍(축에 더 가까운 곳)으로 옮기면 오르내리는 폭은 어떻게 될까요?"],
    note="캠은 평평한 바닥을 프린터 바닥에 두고 기운 면이 위로 오게 뽑아요(지지대 없음). 기운 면은 15° 라 층 무늬가 조금 보여요.",
    common=[],
    simplify=["책 그림은 얇은 원판을 축에 기울여 붙였어요. 여기서는 같은 기운 윗면을 가진 통 모양으로 뽑았어요(지지대 없이 뽑으려고). 막대가 닿는 면은 같아요.",
              "책 그림의 롤러 대신 축 끝이 면 위를 미끄러져요. 축 끝이 십자 모양이라 막대가 0.6 mm 쯤 높이 얹히지만, 오르내리는 모양은 거의 같아요(차이 0.1 mm 아래).",
              "책 그림의 벽과 축 받침 대신 레고 기둥과 다리가 축과 막대를 세로로 잡아요. 기울기는 14° 대신 15° 예요."],
)


@lru_cache(None)
def _cross_pts():
    c = P.cross_hole(0, 0, 4.8, 1.8)
    return list(c.exterior.coords)


def follower_bottom(psi):
    """막대 아래 끝 높이(캠 바닥 기준): 축 끝 십자 모양 아래의 캠 면 가장 높은 곳"""
    return max(cam_height(RF + x, y, psi) for x, y in _cross_pts())


def _side(f, psi, title):
    """옆에서 본 모습(x 오른쪽, 위가 높이). 캠은 높은 쪽이 ψ 방향(위에서 볼 때)"""
    f.lego(box(-35.6, 0, 35.6, L), "beam9", 0.95)
    for xp in (-32, 32):
        for k in (1, 2, 3):
            f.lego(box(xp - 3.6, k * L, xp + 3.6, (k + 1) * L), "beam3_yellow", 0.95, 0.9)
    for k in (4, 5):
        f.lego(box(-35.6, k * L, 35.6, (k + 1) * L), "beam9", 0.95)
    xs = np.linspace(-RC, RC, 121)
    top = [(x, Z_CAM + H0 + TA * (x * math.cos(math.radians(psi)) + abs(math.sin(math.radians(psi))) * math.sqrt(max(RC * RC - x * x, 0)))) for x in xs]
    cam = Polygon([(-RC, Z_CAM)] + top + [(RC, Z_CAM)])
    f.lego(box(-3.9, L, 3.9, 2 * L), "bush", 1.0, 0.8)
    f.printed(cam, 0.95)
    f.lego(box(-2.4, 0, 2.4, 7 * STUD - 0.2), "axle7", 1.0, 0.8)
    f.lego(box(-6.5, 6 * L, 6.5, 7 * L), "gear12", 1.0, 0.8)
    zb = Z_CAM + follower_bottom(psi)
    f.lego(box(RF - 2.4, zb, RF + 2.4, zb + FOL_LEN - 0.2), "axle6", 1.0, 0.8)
    f.lego(box(RF - 6.5, zb + FOL_LEN - 8, RF + 6.5, zb + FOL_LEN), "gear12", 1.0, 0.8)
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + 26, title, "t", px=True)
    return zb


def draw():
    out = []
    f = Fig(780, 430)
    f.text(20, 32, "095 기운 윗면 캠 — 1개 뽑기(지름 44, 윗면 기울기 15°)", "h", "start", px=True)
    f.at(170, 220, 3.6)
    f.printed(cam_plan())
    cross_mark(f, 0, 0)
    f.path(Point(RF, 0).buffer(2.4, 24), "none", C["red"], 1.2, dash="3 2")
    f.label(RF, 2.4, 18, 34, "막대가 닿는 자리(축에서 16)", "start")
    f.label(RC * 0.7, -RC * 0.7, 26, -30, "높은 쪽", "start")
    f.label(-RC * 0.7, -RC * 0.7, -30, -30, "낮은 쪽", "end")
    f.text(0, -RC - 8, "위에서 본 모습", "s")
    f.at(520, 250, 4.0)
    side = Polygon([(-RC, 0), (-RC, H0 - RC * TA), (RC, H0 + RC * TA), (RC, 0)])
    side = side.difference(box(-P.AX_LEN / 2, -1, P.AX_LEN / 2, 30))
    f.printed(side)
    f.dimension(-RC - 4, 0, -RC - 4, H0 - RC * TA, f"{H0 - RC * TA:.1f}", (-18, 4))
    f.dimension(RC + 4, 0, RC + 4, H0 + RC * TA, f"{H0 + RC * TA:.1f}", (20, 4))
    f.dimension(-RC, -4, RC, -4, f"지름 {2 * RC:.0f}", (0, 16))
    f.text(0, H0 + RC * TA + 7, "옆에서 본 모습(높은 쪽이 오른쪽) — 윗면 15°", "s")
    notes(f, 360, [f"윗면은 한 평면: 축 자리 높이 {H0:.0f} mm, 축에서 16 mm 떨어진 막대 자리에서 {H0 - RF * TA:.1f}~{H0 + RF * TA:.1f} mm.",
                   f"그래서 한 바퀴 돌 때 막대가 2 × 16 × tan15° ≈ {2 * RF * TA:.1f} mm 오르내린다. 가운데에 십자 구멍(위아래로 뚫림).",
                   "뽑기: 평평한 바닥이 프린터 바닥, 기운 면이 위. 지지대 없음."], x=20)
    out.append(f.save("095-parts.svg", "095 경사 원판 캠 부품 그림"))

    f = Fig(820, 700)
    f.text(20, 32, "095 조립 — 옆에서 본 모습(책상에 눕혀 세움)과 위에서 본 구멍 자리", "h", "start", px=True)
    f.at(245, 300, 3.0)
    z_hi = _side(f, 0.0, "높은 쪽이 막대 밑: 막대가 가장 높음")
    f.label(-35, 3.9, -44, 10, "바닥 9칸 빔", "end")
    f.label(-35, 2.5 * L, -44, 26, "기둥(3칸 빔 3장)", "end")
    f.label(-35, 5 * L, -44, 44, "다리(9칸 빔 2장)", "end")
    f.at(600, 300, 3.0)
    z_lo = _side(f, 180.0, "낮은 쪽이 막대 밑: 가장 낮음")
    f.label(RF + 2.4, z_lo + 30, 44, 70, "6칸 축(막대)", "start")
    f.label(0, 6.5 * L, -20, 82, "7칸 축 + 12이 기어 손잡이", "middle")
    f.label(-15, Z_CAM + 3, -44, 12, "캠(출력)", "end")
    f.line(42, Z_CAM + follower_bottom(180), 42, Z_CAM + follower_bottom(0), "arr", True, True)
    f.text(45, 21, f"막대 {z_hi - z_lo:.1f} mm", "s", "start")
    # 위에서 본 모습(구멍 번호)
    f.at(200, 430, 2.6)
    g, pts = beam(9, -32, 0)
    f.lego(g, "beam9", 0.9)
    hole_numbers(f, pts, dy=-7.5)
    for xp in (-32, 32):
        gb, _ = beam(3, xp, -8, 90)
        f.lego(gb, "beam3_yellow", 0.5, 0.9, dash="3 2")
    f.path(Point(0, 0).buffer(RC, 96), "none", LC.PRINT_STROKE, 1.0, dash="4 3")
    f.axle(0, 0, 0, key="axle7")
    f.axle(RF, 0, 0, key="axle6")
    hole_tag(f, 0, 0, "캠 축", dy=9)
    hole_tag(f, RF, 0, "막대", dy=9)
    f.text(200, 430 + 2.6 * 30, "위에서 본 구멍 자리(바닥 빔과 다리 빔은 같은 구멍 번호)", "s", px=True)
    y = notes(f, 530, [
        "층(아래 → 위): 바닥 9칸 빔 → 기둥(가로지른 3칸 빔 3장씩, 1번·9번 위) → 다리 9칸 빔 2장. 바닥 위 5번 자리에 부시 → 캠 → (다리) → 12이 기어 손잡이.",
        "기둥 잇기: 바닥 ↔ 1장째 가운데 구멍 핀, 1~3장째 양 끝 구멍 3칸 핀 둘, 3장째 가운데 ↔ 다리 2장 3칸 핀.",
        "캠 축: 7칸 축이 바닥 5번·다리 5번 구멍에서 돈다. 막대: 6칸 축이 다리 7번 구멍(두 겹)을 지나 캠 윗면에 얹힌다.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("print", "기운 윗면 캠", "1개", cam_plan())])
    out.append(f.save("095-assembly.svg", "095 경사 원판 캠 조립 그림"))
    return out


def check():
    zs = [follower_bottom(p) for p in range(0, 360, 2)]
    stroke = max(zs) - min(zs)
    ideal = [H0 + RF * TA * math.cos(math.radians(p)) for p in range(0, 360, 2)]
    dev = max(abs((z - zs[0]) - (i - ideal[0])) for z, i in zip(zs, ideal))
    m = _make()
    bb = m.bounding_box() if hasattr(m, "bounding_box") else None
    top_cam = Z_CAM + H0 + RC * TA
    reach = RF + math.hypot(2.4, 0.9)
    low_edge = H0 - RC * TA
    fol_bot_max = Z_CAM + max(zs)
    rows = [
        ("막대 오르내림 = 2 × 16 × tan15°", abs(stroke - 2 * RF * TA) < 1.0, f"{stroke:.2f} mm (식 {2 * RF * TA:.2f})"),
        ("한 바퀴에 한 번 오르내림(코사인 모양)", dev < 0.8, f"코사인에서 벗어남 최대 {dev:.2f} mm (축 끝 십자 때문)"),
        ("막대 끝이 늘 캠 면 위", reach < RC - 1.0, f"막대 끝 바깥 {reach:.1f} < 캠 반지름 {RC:.0f}"),
        ("캠 가장 높은 곳 ~ 다리 빔 아래면", Z_BR - top_cam >= 0.5, f"{Z_BR - top_cam:.2f} mm"),
        ("캠 가장자리 ~ 기둥", 32 - 3.6 - RC >= 1.0, f"{32 - 3.6 - RC:.1f} mm"),
        ("살 두께: 캠 낮은 쪽 가장자리", low_edge >= 2.0, f"{low_edge:.2f} mm"),
        ("막대가 늘 다리 구멍 두 겹에 걸침", fol_bot_max < Z_BR and fol_bot_max + FOL_LEN > Z_BR + 2 * L + 8, f"아래 끝 최고 {fol_bot_max:.1f} mm, 위 끝 최저 {Z_CAM + min(zs) + FOL_LEN:.1f} mm"),
        ("윗면 기울기(지지대 없이 뽑힘)", ALPHA <= 45, f"{ALPHA:.0f}°"),
    ]
    if bb is not None:
        rows.append(("STL 높이 = 높은 쪽 끝", abs(bb[5] - (H0 + RC * TA)) < 0.05, f"{bb[5]:.2f} mm"))
    return rows
