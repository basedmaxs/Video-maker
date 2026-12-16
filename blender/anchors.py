"""Named things in each set that characters can look at, point to, walk to, sit on or put things on (positions in story
coordinates, taken from sets.py: x right, y up, z toward the viewer, metres). `top` is the height of the surface above y,
`r` how far from its centre a person must stand. These are fixed; a thing that must move or be picked up goes in the shot's
"props" list instead. Pure data: no Blender needed."""

ANCHORS = {
    "kemah": {
        "api": dict(x=1.35, z=-2.0, top=0.3, r=0.75),
        "drum": dict(x=-1.9, z=-2.8, top=0.9, r=0.4, seat=True),
        "drum2": dict(x=-2.5, z=-2.3, top=0.77, r=0.36, seat=True),
        "drum3": dict(x=2.5, z=-2.9, top=0.9, r=0.4, seat=True),
        "peti": dict(x=-1.3, z=-3.6, top=0.7, r=0.45, seat=True),
        "peti2": dict(x=2.0, z=-3.6, top=0.6, r=0.4, seat=True),
        "meja": dict(x=-1.6, z=-2.0, top=0.48, r=1.0),
    },
    "desa": {
        "sumur": dict(x=-2.3, z=-2.8, top=0.45, r=0.75),
        "drum": dict(x=2.3, z=-3.1, top=0.9, r=0.4, seat=True),
        "peti": dict(x=2.9, z=-2.4, top=0.6, r=0.4, seat=True),
    },
    "kapal": {
        "drum": dict(x=1.9, z=-4.8, top=0.9, r=0.4, seat=True),
        "drum2": dict(x=2.6, z=-4.3, top=0.81, r=0.38, seat=True),
        "drum3": dict(x=-3.0, z=-2.4, top=0.9, r=0.4, seat=True),
        "peti": dict(x=1.1, z=-5.4, top=0.75, r=0.5, seat=True),
        "peti2": dict(x=-2.8, z=-4.9, top=0.85, r=0.5, seat=True),
    },
    "dalam": {
        "meja": dict(x=1.7, z=-2.5, top=0.91, r=0.75),
        "drum": dict(x=-1.75, z=-2.9, top=0.9, r=0.4, seat=True),
        "peti": dict(x=-1.1, z=-3.1, top=0.55, r=0.4, seat=True),
        "guci": dict(x=-2.6, z=-2.0, top=0.63, r=0.35),
    },
}
