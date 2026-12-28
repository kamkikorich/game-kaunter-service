"""Fictional, synthetic character specs for all 17 staff and 4 customer prototypes.

All names, badges, appearances and roles are fictional. Base meshes, rigs, clothing topology and
skin/clothing source textures come from MPFB / MakeHuman system assets (CC0); diffuse textures are
recoloured by tools/textures/make_character_textures.py into original uniforms.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TEX = ROOT / "assets/source/textures/characters"


def _spec(id, kind, display_name, role, gender, age=0.45, weight=0.5, muscle=0.42, proportions=0.52,
          skin_mhmat="young_asian_female.mhmat", skin_tex="skin_f_warm.jpg", hair="bob02.mhclo",
          hair_tex="hair_bob_dark.png", outfit="female_elegantsuit01.mhclo", outfit_tex="f_suit_cream.jpg",
          shoes="shoes04.mhclo", visibility="skirt", lanyard=True, songkok=False, badge=None, scale=1.0):
    return dict(id=id, kind=kind, display_name=display_name, role=role, gender=gender, age=age, height=0.50,
                weight=weight, muscle=muscle, proportions=proportions, skin_mhmat=skin_mhmat, skin_tex=skin_tex,
                hair=hair, hair_tex=hair_tex, outfit=outfit, outfit_tex=outfit_tex, shoes=shoes,
                visibility=visibility, lanyard=lanyard, songkok=songkok, badge=badge, scale=scale)


def _f(**kw):
    return _spec(**kw, gender="female")


def _m(**kw):
    return _spec(**kw, gender="male")


MALE_DEFAULT = dict(skin_mhmat="young_asian_male.mhmat", skin_tex="skin_m_warm.jpg", hair="short03.mhclo",
                    hair_tex="hair_short03_black.png", outfit="male_casualsuit03.mhclo", outfit_tex="m_shirt_lightblue.jpg",
                    visibility="long_sleeve")

ARCHETYPES = [
    # ---------------- 17 staff (each with their own badge / synthetic identity)
    _f(id="staff_diana", kind="staff", display_name="Puan Diana L.", role="Pengurus", age=0.64, weight=0.54, muscle=0.36,
       skin_mhmat="middleage_asian_female.mhmat", skin_tex="skin_f_mid.jpg", hair_tex="hair_bob_dark.png",
       outfit_tex="f_suit_navy.jpg", badge="staff_diana.png", scale=0.985),
    _m(id="staff_adrian", kind="staff", display_name="Encik Adrian J.", role="Ketua Unit Penguatkuasaan", age=0.60, weight=0.60, muscle=0.56,
       skin_mhmat="middleage_asian_male.mhmat", skin_tex="skin_m_mid.jpg", outfit_tex="m_shirt_lightblue.jpg",
       badge="staff_adrian.png", scale=1.0, **{k: v for k, v in MALE_DEFAULT.items() if k not in ("skin_mhmat", "skin_tex", "outfit_tex")}),
    _m(id="staff_farhan", kind="staff", display_name="Encik Farhan I.", role="Pegawai Penguatkuasaan", age=0.36, weight=0.52, muscle=0.50,
       skin_tex="skin_m_warm.jpg", hair="short02.mhclo", outfit_tex="m_shirt_mint.jpg", badge="staff_farhan.png", scale=0.98,
       **{k: v for k, v in MALE_DEFAULT.items() if k not in ("skin_tex", "hair", "outfit_tex")}),
    _m(id="staff_johan", kind="staff", display_name="Encik Johan T.", role="Pegawai Penguatkuasaan", age=0.42, weight=0.54, muscle=0.52,
       skin_tex="skin_m_tan.jpg", outfit_tex="m_shirt_lightblue.jpg", badge="staff_johan.png", scale=0.995,
       **{k: v for k, v in MALE_DEFAULT.items() if k not in ("skin_tex", "outfit_tex")}),
    _m(id="staff_rizal", kind="staff", display_name="Encik Rizal A.", role="Kerani Pendaftaran Majikan", age=0.40, weight=0.50, muscle=0.42,
       skin_tex="skin_m_tan.jpg", hair="short02.mhclo", outfit_tex="m_shirt_cream.jpg", badge="staff_rizal.png", scale=0.975,
       **{k: v for k, v in MALE_DEFAULT.items() if k not in ("skin_tex", "hair", "outfit_tex")}),
    _m(id="staff_daniel", kind="staff", display_name="Encik Daniel M.", role="Pegawai Kanan Faedah", age=0.58, weight=0.56, muscle=0.45,
       skin_tex="skin_m_warm.jpg", outfit="male_elegantsuit01.mhclo", outfit_tex="m_suit_navy.jpg", visibility="suit",
       badge="staff_daniel.png", scale=1.0,
       **{k: v for k, v in MALE_DEFAULT.items() if k not in ("skin_tex", "outfit", "outfit_tex", "visibility")}),
    _f(id="staff_melissa", kind="staff", display_name="Puan Melissa R.", role="Pegawai Faedah & EI", age=0.44, weight=0.50, muscle=0.38,
       skin_tex="skin_f_light.jpg", hair_tex="hair_bob_brown.png", outfit_tex="f_suit_lightblue.jpg", badge="staff_melissa.png", scale=0.99),
    _f(id="staff_nadia", kind="staff", display_name="Puan Nadia S.", role="Pegawai Faedah & EI", age=0.35, weight=0.48, muscle=0.38,
       skin_tex="skin_f_tan.jpg", hair_tex="hair_bob_dark.png", outfit_tex="f_suit_teal.jpg", badge="staff_nadia.png", scale=0.965),
    _f(id="staff_amira", kind="staff", display_name="Puan Amira K.", role="Pegawai Faedah Synergy", age=0.38, weight=0.49, muscle=0.38,
       skin_tex="skin_f_warm.jpg", hair_tex="hair_bob_brown.png", outfit_tex="f_suit_cream.jpg", badge="staff_amira.png", scale=0.975),
    _f(id="staff_farah", kind="staff", display_name="Puan Farah N.", role="Kerani Kanan Faedah", age=0.47, weight=0.50, muscle=0.36,
       skin_tex="skin_f_warm.jpg", hair_tex="hair_bob_brown.png", outfit_tex="f_suit_cream.jpg", badge="staff_farah.png", scale=0.97),
    _m(id="staff_azlan", kind="staff", display_name="Encik Azlan H.", role="Kerani Faedah", age=0.38, weight=0.52, muscle=0.44,
       skin_tex="skin_m_light.jpg", hair="short02.mhclo", outfit_tex="m_shirt_mint.jpg", badge="staff_azlan.png", scale=0.98,
       **{k: v for k, v in MALE_DEFAULT.items() if k not in ("skin_tex", "hair", "outfit_tex")}),
    _f(id="staff_natasha", kind="staff", display_name="Puan Natasha W.", role="Pegawai ES", age=0.40, weight=0.47, muscle=0.38,
       skin_tex="skin_f_tan.jpg", hair_tex="hair_bob_dark.png", outfit_tex="f_suit_lightblue.jpg", badge="staff_natasha.png", scale=0.97),
    _f(id="staff_alicia", kind="staff", display_name="Puan Alicia P.", role="Pegawai ES", age=0.34, weight=0.47, muscle=0.38,
       skin_tex="skin_f_light.jpg", hair_tex="hair_bob_brown.png", outfit_tex="f_suit_teal.jpg", badge="staff_alicia.png", scale=0.96),
    _m(id="staff_hakim", kind="staff", display_name="Encik Hakim Z.", role="Pegawai ES", age=0.33, weight=0.50, muscle=0.44,
       skin_tex="skin_m_warm.jpg", outfit="male_elegantsuit01.mhclo", outfit_tex="m_suit_steel.jpg", visibility="suit",
       badge="staff_hakim.png", scale=0.985,
       **{k: v for k, v in MALE_DEFAULT.items() if k not in ("skin_tex", "outfit", "outfit_tex", "visibility")}),
    _f(id="staff_linda", kind="staff", display_name="Puan Linda C.", role="Kerani Akaun", age=0.52, weight=0.51, muscle=0.35,
       skin_mhmat="middleage_asian_female.mhmat", skin_tex="skin_f_warm.jpg", hair_tex="hair_bob_dark.png",
       outfit_tex="f_suit_teal.jpg", badge="staff_linda.png", scale=0.96),
    _f(id="staff_marina", kind="staff", display_name="Puan Marina D.", role="Kerani Kanan Pentadbiran", age=0.56, weight=0.52, muscle=0.34,
       skin_mhmat="middleage_asian_female.mhmat", skin_tex="skin_f_mid.jpg", hair_tex="hair_bob_brown.png",
       outfit_tex="f_suit_teal.jpg", badge="staff_marina.png", scale=0.955),
    _m(id="staff_rahman", kind="staff", display_name="Encik Rahman S.", role="Pembantu Am Rendah", age=0.68, weight=0.54, muscle=0.42,
       skin_mhmat="middleage_asian_male.mhmat", skin_tex="skin_m_tan.jpg", outfit_tex="m_shirt_taupe.jpg",
       songkok=False, badge="staff_rahman.png", scale=0.95,
       **{k: v for k, v in MALE_DEFAULT.items() if k not in ("skin_mhmat", "skin_tex", "outfit_tex")}),
    # ---------------- 4 synthetic customer prototypes (office-casual visitors, no lanyard/badge)
    _f(id="customer_woman_a", kind="customer", display_name="Tetamu A", role="Pelanggan (sintetik)", age=0.40, weight=0.52, muscle=0.38,
       skin_tex="skin_f_tan.jpg", hair="long01.mhclo", hair_tex="hair_long01_espresso.png",
       outfit="female_elegantsuit01.mhclo", outfit_tex="f_suit_lightblue.jpg", shoes="shoes05.mhclo",
       visibility="skirt", lanyard=False, scale=0.97),
    _m(id="customer_man_a", kind="customer", display_name="Tetamu B", role="Pelanggan (sintetik)", age=0.42, weight=0.55, muscle=0.45,
       skin_tex="skin_m_tan.jpg", hair="short02.mhclo", hair_tex="hair_short02_black.png",
       outfit="male_casualsuit03.mhclo", outfit_tex="m_shirt_lightblue.jpg", shoes="shoes05.mhclo",
       visibility="long_sleeve", lanyard=False, scale=1.0,
       **{k: v for k, v in MALE_DEFAULT.items() if k not in ("skin_tex", "hair", "hair_tex", "outfit", "outfit_tex", "shoes", "visibility")}),
    _f(id="customer_woman_b", kind="customer", display_name="Tetamu C", role="Pelanggan (sintetik)", age=0.62, weight=0.56, muscle=0.34,
       skin_mhmat="middleage_asian_female.mhmat", skin_tex="skin_f_warm.jpg", hair_tex="hair_bob_dark.png",
       outfit="female_elegantsuit01.mhclo", outfit_tex="f_suit_cream.jpg", shoes="shoes05.mhclo",
       visibility="skirt", lanyard=False, scale=0.94),
    _m(id="customer_man_b", kind="customer", display_name="Tetamu D", role="Pelanggan (sintetik)", age=0.36, weight=0.50, muscle=0.42,
       skin_tex="skin_m_warm.jpg", hair="short03.mhclo", outfit="male_casualsuit03.mhclo", outfit_tex="m_shirt_taupe.jpg",
       shoes="shoes05.mhclo", visibility="long_sleeve", lanyard=False, scale=0.98,
       **{k: v for k, v in MALE_DEFAULT.items() if k not in ("skin_tex", "hair", "hair_tex", "outfit", "outfit_tex", "shoes", "visibility")}),
    _f(id="player_coordinator", kind="staff", display_name="Penyelaras", role="Penyelaras Lobi", age=0.39, weight=0.52,
       skin_tex="skin_f_tan.jpg", outfit_tex="f_suit_teal.jpg", badge="player_coordinator.png", scale=0.99),
]

# Pair a recognisable silhouette with distinct jaw, cheek, nose and mouth proportions.
APPEARANCE = {
    'staff_diana': ('bob01', 'f_suit_navy.jpg', 'square', [('head-rectangular', .68), ('nose-greek-incr', .44), ('chin-width-incr', .31), ('head-age-incr', .25)]),
    'staff_adrian': ('short04', 'm_shirt_lightblue.jpg', None, [('head-square', .70), ('nose-width1-incr', .55), ('chin-prominent-incr', .26), ('head-age-incr', .21)]),
    'staff_farhan': ('short01', 'm_shirt_mint.jpg', None, [('head-oval', .64), ('nose-scale-vert-incr', .39), ('chin-width-decr', .34), ('mouth-scale-horiz-incr', .40)]),
    'staff_johan': ('short02', 'm_shirt_slate.jpg', 'square', [('head-round', .60), ('nose-volume-decr', .34), ('head-fat-incr', .33), ('mouth-scale-vert-decr', .27)]),
    'staff_rizal': ('short04', 'm_shirt_cream.jpg', None, [('head-diamond', .65), ('nose-hump-incr', .39), ('chin-height-incr', .26), ('mouth-scale-horiz-decr', .35)]),
    'staff_daniel': ('short01', 'm_suit_navy.jpg', 'round', [('head-rectangular', .64), ('nose-scale-depth-incr', .41), ('chin-bones-incr', .30), ('head-age-incr', .27)]),
    'staff_melissa': ('ponytail01', 'f_suit_lightblue.jpg', None, [('head-oval', .56), ('nose-width3-decr', .43), ('chin-height-incr', .29), ('mouth-lowerlip-volume-incr', .32)]),
    'staff_nadia': ('bob01', 'f_suit_rust.jpg', None, [('head-round', .65), ('nose-point-up', .28), ('chin-height-decr', .24), ('mouth-scale-horiz-incr', .40)]),
    'staff_amira': ('braid01', 'f_suit_plum.jpg', 'round', [('head-diamond', .58), ('nose-width2-incr', .43), ('chin-width-decr', .28), ('mouth-lowerlip-volume-incr', .39)]),
    'staff_farah': ('ponytail01', 'f_suit_cream.jpg', 'square', [('head-round', .64), ('nose-scale-vert-decr', .39), ('head-fat-incr', .25), ('mouth-angles-up', .25)]),
    'staff_azlan': ('short02', 'm_shirt_sage.jpg', None, [('head-invertedtriangular', .65), ('nose-curve-convex', .38), ('chin-cleft-incr', .30), ('mouth-scale-vert-incr', .30)]),
    'staff_natasha': ('long01', 'f_suit_teal.jpg', None, [('head-invertedtriangular', .55), ('nose-scale-depth-incr', .32), ('chin-prominent-decr', .23), ('mouth-scale-horiz-decr', .34)]),
    'staff_alicia': ('bob02', 'f_suit_lightblue.jpg', None, [('head-square', .56), ('nose-flaring-incr', .32), ('chin-bones-incr', .27), ('mouth-upperlip-volume-incr', .24)]),
    'staff_hakim': ('short02', 'm_suit_charcoal.jpg', None, [('head-oval', .61), ('nose-point-down', .38), ('chin-width-incr', .27), ('mouth-scale-vert-decr', .32)]),
    'staff_linda': ('braid01', 'f_suit_slate.jpg', 'square', [('head-rectangular', .60), ('nose-scale-horiz-decr', .43), ('chin-height-incr', .28), ('head-age-incr', .22)]),
    'staff_marina': ('bob02', 'f_suit_plum.jpg', 'round', [('head-triangular', .58), ('nose-base-up', .37), ('chin-width-incr', .29), ('mouth-lowerlip-volume-decr', .30)]),
    'staff_rahman': ('short01', 'm_shirt_taupe.jpg', None, [('head-triangular', .63), ('nose-volume-incr', .38), ('chin-height-decr', .24), ('head-age-incr', .50)]),
    'customer_woman_a': ('long01', 'f_suit_rust.jpg', None, [('head-round', .69), ('nose-point-up', .44), ('chin-height-decr', .34), ('mouth-scale-horiz-incr', .40)]),
    'customer_man_a': ('short02', 'm_shirt_sage.jpg', None, [('head-square', .71), ('nose-flaring-incr', .49), ('chin-width-incr', .32), ('head-fat-incr', .32)]),
    'customer_woman_b': ('bob01', 'f_suit_slate.jpg', None, [('head-rectangular', .66), ('nose-hump-incr', .42), ('chin-height-incr', .36), ('head-age-incr', .41)]),
    'customer_man_b': ('short04', 'm_shirt_cream.jpg', None, [('head-diamond', .67), ('nose-scale-horiz-decr', .40), ('chin-width-decr', .37), ('mouth-lowerlip-volume-incr', .34)]),
    'player_coordinator': ('braid01', 'f_suit_teal.jpg', 'round', [('head-diamond', .67), ('nose-scale-horiz-incr', .53), ('chin-height-decr', .32), ('mouth-angles-up', .30)]),
}

HAIR_TEXTURES = {
    'short01.mhclo': 'hair_short01_black.png',
    'short02.mhclo': 'hair_short02_black.png',
    'short03.mhclo': 'hair_short03_black.png',
    'short04.mhclo': 'hair_short04_black.png',
    'long01.mhclo': 'hair_long01_espresso.png',
    'ponytail01.mhclo': 'hair_ponytail_espresso.png',
    'bob01.mhclo': 'hair_bob01_espresso.png',
    'braid01.mhclo': 'hair_braid01_espresso.png',
}
HAIR_VARIANTS = {
    'staff_diana': 'hair_bob01_ash.png',
    'staff_rahman': 'hair_short01_salt.png',
    'customer_woman_b': 'hair_bob01_ash.png',
}
for spec in ARCHETYPES:
    hair, outfit_tex, frames, targets = APPEARANCE[spec['id']]
    asset = f'{hair}.mhclo'
    spec.update(hair=asset, outfit_tex=outfit_tex, frames=frames, face_targets=targets,
                hair_tex=HAIR_VARIANTS.get(spec['id'], HAIR_TEXTURES.get(asset, spec['hair_tex'])))
