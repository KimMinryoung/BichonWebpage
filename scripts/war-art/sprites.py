"""Terrain objects for the war boards, from an image model through the local proxy: each is drawn alone on flat
magenta, the magenta is keyed out, and the object is trimmed and set in a square webp with transparency.

    python3 scripts/war-art/sprites.py WORKDIR [key ...]           # the lengths in plan → public/images/war/terrain/
    python3 scripts/war-art/sprites.py WORKDIR --front [key ...]   # the standing things → public/images/war/terrain-front/

Raw pictures and a call log are kept in WORKDIR.

A raw picture already in WORKDIR is not asked for again (delete it to redraw that one).
"""
import base64, json, pathlib, sys, time, urllib.request
from PIL import Image

MODEL = 'gemini-3.1-flash-image'
URL = f'http://127.0.0.1:8110/gemini/v1beta/models/{MODEL}:generateContent'
OUT = pathlib.Path(__file__).resolve().parent.parent.parent / 'public' / 'images' / 'war' / 'terrain'
SIZE = 256
# A length that runs on from square to square (a trench, a rampart) is drawn in plan, so its two ends can meet.
PLAN = ('A single game terrain asset for a top-down strategy board wargame, seen from directly overhead (a true plan view, orthographic, no perspective, no isometric angle). '
        'Style: stylized hand-painted game art, soft flat colours with simple shading, muted natural palette, clean readable shapes, not photographic. '
        'The background is one perfectly flat pure magenta (#FF00FF) colour everywhere: no ground, no grass, no gradient, no text, no border. Subject: ')
SUBJECTS = {
    'trench-1': 'one straight length of a military field trench running exactly horizontally across the whole picture from the left edge to the right edge at mid-height, like a horizontal band: a narrow dark ditch with wooden plank revetment, a low bank of thrown-up brown earth along both sides, and a line of barbed wire on wooden stakes running parallel above it. It looks the same along its whole length and is cut off cleanly by the left and right edges. First World War.',
    'bridge-1': 'one span of a steel truss railway bridge running exactly horizontally across the whole picture from the left edge to the right edge at mid-height, like a horizontal band: dark riveted steel girders with cross-bracing on both sides of a deck carrying a single railway track with wooden sleepers. It looks the same along its whole length and is cut off cleanly by the left and right edges. No water, no river banks. About 1910.',
    'pontoon-1': 'one length of a military pontoon bridge running exactly horizontally across the whole picture from the left edge to the right edge at mid-height, like a horizontal band: a narrow deck of wooden planks laid over a row of grey-green boat-shaped pontoons whose bows and sterns stick out on both sides. It looks the same along its whole length and is cut off cleanly by the left and right edges. No water, no river banks.',
    'blown-1': 'a destroyed steel truss railway bridge running exactly horizontally across the picture at mid-height: an intact stretch of deck and girders at the left edge and another at the right edge, and between them the middle span broken and fallen, twisted girders and a gap. No water, no river banks, no fire, no smoke.',
    'ferry-1': 'a river ferry crossing: one flat wooden ferry barge with a plank deck and low rails, carrying a few crates, with a small rowing boat beside it. Centred, with magenta all round. No water, no river banks, no people.',
    'ravine-1': 'one length of a dry steppe gully (a balka) running exactly horizontally across the whole picture from the left edge to the right edge at mid-height, like a horizontal band: a narrow winding eroded cut with steep crumbling clay banks, darker in its bed, a little dry scrub along its rims. It keeps about the same width along its whole length and is cut off cleanly by the left and right edges.',
    'mud-1': 'an irregular patch of churned deep mud: dark brown wet earth with wheel ruts, hoof prints and a few shallow grey puddles, its edge ragged and broken up. Centred, with magenta all round.',
    'mud-2': 'an irregular patch of churned deep mud: dark brown wet earth with two long cart ruts and small puddles, clods at its ragged edge. Centred, with magenta all round.',
    'marsh-1': 'an irregular patch of marsh: dull green sedge tussocks and reeds round several small pools of dark still water, its edge ragged. Centred, with magenta all round.',
    'marsh-2': 'an irregular patch of marsh: pale reed beds and mossy hummocks with a winding channel of dark water and two small pools, its edge ragged. Centred, with magenta all round.',
    'wall-1': 'one straight length of an old earthen rampart running exactly horizontally across the whole picture from the left edge to the right edge at mid-height, like a horizontal band: a grassy earth bank with a ditch along its upper side and a palisade of wooden stakes along its crest, the same along its whole length, cut off cleanly by the left and right edges.',
}


# The same things seen from the front, standing (an elevation, as a counter's own figure is drawn): `--front` draws
# these into terrain-front/. Woods are kept this way (2026-12-31, the owner).
FRONT = ('A single game terrain asset for a strategy board wargame, drawn as a flat front view: seen straight from the front at eye level, a pure side elevation with no perspective, '
         'no isometric angle and no view from above, like a paper cut-out standing on the board. '
         'Style: stylized hand-painted game art, soft flat colours with simple shading, muted natural palette, clean readable shapes, not photographic. '
         'The subject is centred and fills most of the square, its base on one level line. The background is one perfectly flat pure magenta (#FF00FF) colour everywhere: '
         'no ground plane, no grass, no sky, no cast shadow, no gradient, no text, no border. Subject: ')
FRONT_SUBJECTS = {
    'town-1': 'three Russian village log cottages of the 1910s side by side, brown plank roofs, small windows with carved frames, a low wooden fence in front.',
    'town-2': 'two Russian village log cottages with grey thatched roofs and a well with a sweep between them, 1910s.',
    'town-3': 'a Russian village log cottage, a plank barn and a haystack side by side, 1910s.',
    'town-4': 'three small Russian village log cottages with grey plank roofs and a birch tree, a wooden fence in front, 1910s.',
    'city-1': 'a row of four- and five-storey masonry apartment buildings of an early twentieth-century Russian city standing wall to wall, plastered fronts in ochre, cream and grey, rows of windows, low iron roofs in dull red and green.',
    'city-2': 'a row of three early twentieth-century Russian town houses of three to five storeys standing wall to wall, ochre and grey fronts with cornices, rows of windows, an arched carriage gateway.',
    'city-3': 'a row of early twentieth-century Russian provincial town buildings standing wall to wall: a two-storey brick merchant house with a shop front, a three-storey plastered house in pale yellow with white trim and a fire watchtower behind them, iron roofs in dull red and green.',
    'city-4': 'a small Russian church with a green onion dome between two three-storey plastered town houses in cream and ochre, early twentieth century.',
    'ruins-1': 'the bombed-out shells of two four-storey masonry buildings side by side: roofless, jagged broken tops, empty window openings showing through, a heap of rubble at their foot, wartime 1942, no fire, no people.',
    'ruins-2': 'the burnt-out front wall of a five-storey masonry building standing alone, its top broken in steps, empty windows, rubble at its foot, wartime 1942, no fire, no people.',
    'ruins-3': 'a gutted four-storey masonry building, one half collapsed into a slope of rubble, the other half a wall with empty windows, wartime 1942, no fire, no people.',
    'ruins-4': 'three separate fragments of burnt brick walls of different heights with empty windows and a lone chimney stack among heaps of rubble, wartime 1942, no fire, no people.',
    'ruins-5': 'a gutted corner building with a broken turret and a smaller roofless house beside it, empty windows, rubble at their foot, wartime 1942, no fire, no people.',
    'works-1': 'a 1930s factory: a long brick workshop with a saw-tooth roof and one tall brick chimney giving a little pale smoke.',
    'works-2': 'a 1930s factory: a brick workshop with tall arched windows, a water tower on a steel frame and a tall brick chimney giving a little pale smoke.',
    'kremlin-1': 'a medieval Russian fortress (kremlin): a red brick crenellated wall with a tall gate tower in the middle and a round tower at each end, the golden dome of a church showing above the wall.',
    'docks-1': 'a riverside warehouse of timber and brick with a pitched roof, stacks of crates and barrels beside it and a small wooden loading crane, 1910s.',
    'docks-2': 'a long low timber goods shed with a grey plank roof, stacks of sacks, barrels and timber beside it, 1910s.',
    # A place with a picture of its own (the scenario's terrain names it: pic).
    # A bare river bank (Stalingrad's 「강가」: no wharf, only the shore under the city).
    'bank-1': 'two small wooden rowing boats lying side by side on a low flat patch of pale sand, their oars laid across them, one short mooring post. Nothing else: no water, no river, no shoreline, no cliff, no bluff, no building.',
    'bank-2': 'one wooden rowing boat lying on a low flat patch of pale sand beside a small stack of wooden crates and two barrels, a coil of rope. Nothing else: no water, no river, no shoreline, no cliff, no bluff, no building.',
    'pavlov': 'a plain, wide four-storey brick apartment house of the 1930s with two entrances, in Stalingrad in autumn 1942, standing alone and held as a strongpoint: walls pocked by shells, part of the roof and one upper corner shot away, window openings empty or blocked with bricks and sandbags, rubble at its foot. No fire, no people, no flags.',
    'reichstag': 'the Reichstag building in Berlin in spring 1945: a wide neo-Renaissance stone parliament with a columned portico and pediment in the middle, a square tower at each corner and the bare iron ribs of its burnt-out central dome, walls blackened and pocked by shells, windows bricked up. No fire, no people, no flags.',
    'buda': 'Buda Castle in Budapest in winter 1945: a long baroque royal palace front in pale stone with a tall central dome of green copper, standing on a low rocky rise with a retaining wall, damaged by shelling, some roofs broken, windows empty. No fire, no people, no flags.',
    'forest-1': 'a tight clump of seven fir trees of different heights, dark green conifers, the nearer overlapping the further, trunks barely showing.',
    'forest-2': 'a tight clump of five tall spruce and fir trees with two small young firs in front, dark green.',
    'forest-3': 'a dense clump of eight fir and pine trees of different heights, dark and mid green.',
}


# The plan pictures that run edge to edge of their square and on into the next.
STRIPS = ('trench', 'wall', 'bridge', 'pontoon', 'blown', 'ravine')
# Those whose line ends on the open board get a closed end as well (<name>-end, <name>-lone).
ENDED = ('trench', 'wall', 'ravine')


def ask(prompt, picture=None):
    parts = [{'text': prompt}] + ([{'inlineData': {'mimeType': 'image/png', 'data': base64.b64encode(picture).decode()}}] if picture else [])
    body = {'contents': [{'parts': parts}], 'generationConfig': {'responseModalities': ['IMAGE'], 'imageConfig': {'aspectRatio': '1:1'}}}
    req = urllib.request.Request(URL, json.dumps(body).encode(), {'Content-Type': 'application/json', 'x-llm-caller': 'frontend:war-terrain-art'})
    d = json.load(urllib.request.urlopen(req, timeout=180))
    part = next(p['inlineData'] for p in d['candidates'][0]['content']['parts'] if 'inlineData' in p)
    return base64.b64decode(part['data']), d.get('usageMetadata')


def key(img):
    """Magenta out: how far red and blue stand over green says how much of a pixel is background; what is left loses that tint."""
    img = img.convert('RGBA')
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, _ = px[x, y]
            m = min(r, b) - g
            if m <= 10: continue
            a = 255 if m <= 40 else 0 if m >= 110 else int(255 * (110 - m) / 70)
            spill = m - 10
            # a half-keyed pixel (an edge, smoke) keeps its lightness and gives up the tint
            px[x, y] = (max(g, r - spill), g, max(g, b - spill), a) if a else (0, 0, 0, 0)
    return img


def fit(img, strip, stand=False):
    box = img.getbbox()
    img = img.crop(box)
    if strip:
        # the middle 70% of the length, its last sixth faded over its first so the ends meet
        w0 = img.width; img = img.crop((round(w0 * .15), 0, round(w0 * .85), img.height))
        lap = img.width // 6
        body = img.crop((lap, 0, img.width, img.height)); tail = img.crop((0, 0, lap, img.height))
        mask = Image.linear_gradient('L').rotate(90).resize((lap, img.height))
        end = body.crop((body.width - lap, 0, body.width, body.height))
        body.paste(Image.composite(tail, end, mask), (body.width - lap, 0))
        img = body
        # a length that runs edge to edge: the full width is kept, so it meets itself in the next square
        w = SIZE; h = round(img.height * w / img.width)
        img = img.resize((w, h), Image.LANCZOS)
        out = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0)); out.alpha_composite(img.crop((0, max(0, (h - SIZE) // 2), w, max(0, (h - SIZE) // 2) + min(h, SIZE))), (0, max(0, (SIZE - h) // 2)))
        return out
    k = SIZE / max(img.size)
    img = img.resize((max(1, round(img.width * k)), max(1, round(img.height * k))), Image.LANCZOS)
    out = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    out.alpha_composite(img, ((SIZE - img.width) // 2, SIZE - img.height if stand else (SIZE - img.height) // 2))
    return out


# Where a trench stops, the model redraws the strip's own picture with its right part ended (so the
# style and the width are the strip's), and the end is set into a square that joins the strip exactly.
END_ASK = {
    'trench': 'Edit this picture. Keep the left half exactly as it is. Make the trench stop a little past the middle of the picture: the ditch ends in a squared-off dead end closed by a plank wall, '
              'the bank of thrown-up earth wraps closely round that end, and the barbed wire stops at a last stake above it. Everything to the right of the end is the same flat pure magenta (#FF00FF) as the background. '
              'Same style, colours, scale and height as the original.',
}


def ended(name, work, tile):
    """The strip's last square from the model's edit of the strip (<name>-end.png in WORKDIR), and the square of a length alone."""
    kind = next(k for k in END_ASK if name.startswith(k))
    raw, cut = work / f'{name}.png', work / f'{name}-end.png'
    if not cut.exists():
        data, usage = ask(END_ASK[kind], raw.read_bytes()); cut.write_bytes(data)
        with open(work / 'calls.jsonl', 'a') as f: f.write(json.dumps({'key': name + '-end', 'ok': True, 'usage': usage, 'model': MODEL}) + '\n')
    # the strip's own measures, as fit() took them
    box = key(Image.open(raw)).getbbox()
    w0 = box[2] - box[0]; body = w0 * .7 * 5 / 6; scale = SIZE / body
    img = key(Image.open(cut).resize(Image.open(raw).size, Image.LANCZOS))
    band = img.crop((0, box[1], img.width, box[3]))
    right = band.getbbox()[2] + round(body * .05)
    part = band.crop((round(right - body), 0, right, band.height)).resize((SIZE, round(band.height * scale)), Image.LANCZOS)
    end = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0)); end.alpha_composite(part, (0, max(0, (SIZE - part.height) // 2)))
    # its first quarter is the strip's own, faded into the edit, so the join is the strip meeting itself
    lap = SIZE // 4
    mask = Image.linear_gradient('L').rotate(90).resize((lap, SIZE))
    end.paste(Image.composite(end.crop((0, 0, lap, SIZE)), tile.crop((0, 0, lap, SIZE)), mask), (0, 0))
    lone = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    half = end.crop((SIZE // 2, 0, SIZE, SIZE))
    lone.paste(half, (SIZE // 2, 0)); lone.paste(half.transpose(Image.FLIP_LEFT_RIGHT), (0, 0))
    return end, lone


def closed(img, name, both):
    """The last square of a gully or a rampart: its right end closed off (both: the left end too) — a gully pinched to a point, a rampart's bank rounded down. Measured on the strip's own band of the square."""
    w, h = img.size
    box = img.getbbox()
    mid, half = (box[1] + box[3]) / 2, (box[3] - box[1]) / 2
    taper = name.startswith('ravine')
    span = w * (.55 if taper else .3)
    a = img.getchannel('A'); ap = a.load()
    for x in range(w):
        t = min(1, (w - 1 - x) / span)            # 0 at the end, 1 where the strip is whole
        if both: t = min(t, x / span)
        if t >= 1: continue
        # how far from the band's middle the strip still reaches at this x
        reach = half * ((t ** .8) if taper else (1 - (1 - t) ** 2) ** .5)
        for y in range(h):
            d = abs(y - mid)
            k = 1 if d < reach - 5 else 0 if d > reach else (reach - d) / 5
            ap[x, y] = int(ap[x, y] * k)
    out = img.copy(); out.putalpha(a)
    return out


def main():
    args = sys.argv[1:]
    front = '--front' in args
    args = [a for a in args if a != '--front']
    subjects, frame, out = (FRONT_SUBJECTS, FRONT, OUT.parent / 'terrain-front') if front else (SUBJECTS, PLAN, OUT)
    work = pathlib.Path(args[0]) / ('front' if front else ''); work.mkdir(parents=True, exist_ok=True); out.mkdir(parents=True, exist_ok=True)
    for name in args[1:] or subjects:
        raw = work / f'{name}.png'
        if not raw.exists():
            t = time.time()
            try:
                data, usage = ask(frame + subjects[name]); raw.write_bytes(data); note = {'key': name, 'ok': True, 'usage': usage}
            except Exception as e:
                note = {'key': name, 'ok': False, 'error': str(e)[:300] + (e.read().decode()[:300] if hasattr(e, 'read') else '')}
            note.update(seconds=round(time.time() - t, 1), model=MODEL, view='front' if front else 'plan')
            with open(work / 'calls.jsonl', 'a') as f: f.write(json.dumps(note, ensure_ascii=False) + '\n')
            print(name, 'ok' if note['ok'] else note['error'], flush=True)
            if not note['ok']: continue
        tile = fit(key(Image.open(raw)), name.startswith(STRIPS) and not front, front)
        tile.save(out / f'{name}.webp', 'WEBP', quality=86, method=6)
        if not front and name.startswith(ENDED):
            end, lone = ended(name, work, tile) if name.startswith(tuple(END_ASK)) else (closed(tile, name, False), closed(tile, name, True))
            end.save(out / f'{name}-end.webp', 'WEBP', quality=86, method=6)
            lone.save(out / f'{name}-lone.webp', 'WEBP', quality=86, method=6)


main()
