"""Terrain objects for the war boards, from an image model through the local proxy: each is drawn alone on flat
magenta, the magenta is keyed out, and the object is trimmed and set in a square webp with transparency.

    python3 scripts/war-art/sprites.py WORKDIR [key ...]     # raw pictures and a call log in WORKDIR, sprites in public/images/war/terrain/

A raw picture already in WORKDIR is not asked for again (delete it to redraw that one).
"""
import base64, json, pathlib, sys, time, urllib.request
from PIL import Image

MODEL = 'gemini-3.1-flash-image'
URL = f'http://127.0.0.1:8110/gemini/v1beta/models/{MODEL}:generateContent'
OUT = pathlib.Path(__file__).resolve().parent.parent.parent / 'public' / 'images' / 'war' / 'terrain'
SIZE = 256
FRAME = ('A single game terrain asset for a top-down strategy board wargame, seen from high above at a steep three-quarter angle. '
         'Style: stylized hand-painted game art, soft flat colours with simple shading, muted natural palette, clean readable shapes, not photographic, no outlines of ink. '
         'The subject stands alone, centred, filling most of the square. The background is one perfectly flat pure magenta (#FF00FF) colour everywhere: '
         'no ground, no grass, no cast shadow on the background, no gradient, no text, no border, no frame. Subject: ')
# A length that runs on from square to square is drawn in plan, so its two ends can meet.
PLAN = ('A single game terrain asset for a top-down strategy board wargame, seen from directly overhead (a true plan view, orthographic, no perspective, no isometric angle). '
        'Style: stylized hand-painted game art, soft flat colours with simple shading, muted natural palette, clean readable shapes, not photographic. '
        'The background is one perfectly flat pure magenta (#FF00FF) colour everywhere: no ground, no grass, no gradient, no text, no border. Subject: ')
SUBJECTS = {
    'town-1': 'a small cluster of three Russian village log cottages (izbas) with brown plank roofs, a low wooden fence and a small vegetable patch between them, 1910s.',
    'town-2': 'four small Russian village log cottages with grey-brown thatched and plank roofs set loosely around a well, 1910s.',
    'town-3': 'two Russian village log cottages and a small barn with brown roofs, a haystack beside them, 1910s.',
    'city-1': 'a dense city block of four- and five-storey masonry apartment buildings of an early twentieth-century Russian city, plastered walls in ochre, cream and grey, rows of windows, low pitched iron roofs in dull red and green.',
    'city-2': 'a dense city block of early twentieth-century Russian town houses and apartment buildings of three to five storeys round a small courtyard, ochre and grey walls, rows of windows, dull red and grey roofs.',
    'city-3': 'a city block of five-storey masonry apartment and office buildings of the 1930s Soviet Union, plain grey and sand-coloured walls, many rows of windows, flat roofs.',
    'ruins-1': 'a bombed-out city block: roofless shells of four-storey masonry buildings with empty window openings, broken walls and heaps of grey rubble, wartime 1942, no fire, no people.',
    'ruins-2': 'the ruins of a city block: two burnt-out masonry building shells with jagged walls and empty windows, collapsed floors and brick rubble, wartime 1942, no fire, no people.',
    'ruins-3': 'the ruins of a city block: one long gutted five-storey masonry building, its roof gone and one end collapsed into a slope of rubble, empty window openings, wartime 1942, no fire, no people.',
    'ruins-4': 'the ruins of a city block: three separate fragments of burnt brick walls with empty windows standing among heaps of rubble and twisted beams, a lone surviving chimney stack, wartime 1942, no fire, no people.',
    'ruins-5': 'the ruins of a city block: a gutted four-storey corner building with a broken corner tower and a smaller roofless house beside it, rubble in the street, wartime 1942, no fire, no people.',
    'city-4': 'a dense city block of early twentieth-century Russian buildings: a church with a small green dome among three- and four-storey plastered houses in cream and ochre with grey and dull green iron roofs.',
    'town-4': 'three Russian village log cottages with grey plank roofs in a row along a short stretch of dirt road, a wooden fence and a birch tree, 1910s.',
    'works-2': 'a 1930s factory: two long brick workshops with glazed ridge roofs side by side, a water tower and a tall brick chimney giving a little pale smoke.',
    'docks-2': 'a river landing stage on dry land: a long low timber goods shed with a grey plank roof, stacks of sacks, barrels and timber beside it, a short wooden pier on piles at one end. No water in the picture.',
    'works-1': 'a 1930s factory: a long brick workshop with a saw-tooth roof and one tall brick chimney giving a little pale smoke.',
    'kremlin-1': 'a small square fortress of red brick: crenellated curtain walls with a round tower at each corner and a white stone keep inside, medieval Russian kremlin.',
    'docks-1': 'a riverside warehouse of timber and brick on dry land with a pitched roof, stacks of crates and barrels beside it and a small wooden loading crane on a plank quay, 1910s. No water in the picture.',
    'forest-1': 'a tight clump of seven fir trees of different heights, dark green conifers, trunks barely showing.',
    'forest-2': 'a tight clump of five tall spruce and fir trees with two small young firs in front, dark green.',
    'forest-3': 'a dense clump of eight fir and pine trees of different heights, dark and mid green.',
    'trench-1': 'one straight length of a military field trench running exactly horizontally across the whole picture from the left edge to the right edge at mid-height, like a horizontal band: a narrow dark ditch with wooden plank revetment, a low bank of thrown-up brown earth along both sides, and a line of barbed wire on wooden stakes running parallel above it. It looks the same along its whole length and is cut off cleanly by the left and right edges. First World War.',
    'wall-1': 'one straight length of an old earthen rampart running exactly horizontally across the whole picture from the left edge to the right edge at mid-height, like a horizontal band: a grassy earth bank with a ditch along its upper side and a palisade of wooden stakes along its crest, the same along its whole length, cut off cleanly by the left and right edges.',
}


def ask(prompt):
    body = {'contents': [{'parts': [{'text': prompt}]}], 'generationConfig': {'responseModalities': ['IMAGE'], 'imageConfig': {'aspectRatio': '1:1'}}}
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


def fit(img, strip):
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
    out.alpha_composite(img, ((SIZE - img.width) // 2, SIZE - img.height))
    return out


def main():
    work = pathlib.Path(sys.argv[1]); work.mkdir(parents=True, exist_ok=True); OUT.mkdir(parents=True, exist_ok=True)
    for name in sys.argv[2:] or SUBJECTS:
        raw = work / f'{name}.png'
        if not raw.exists():
            t = time.time()
            try:
                data, usage = ask((PLAN if name.startswith(('trench', 'wall')) else FRAME) + SUBJECTS[name]); raw.write_bytes(data); note = {'key': name, 'ok': True, 'usage': usage}
            except Exception as e:
                note = {'key': name, 'ok': False, 'error': str(e)[:300] + (e.read().decode()[:300] if hasattr(e, 'read') else '')}
            note.update(seconds=round(time.time() - t, 1), model=MODEL)
            with open(work / 'calls.jsonl', 'a') as f: f.write(json.dumps(note, ensure_ascii=False) + '\n')
            print(name, 'ok' if note['ok'] else note['error'])
            if not note['ok']: continue
        fit(key(Image.open(raw)), name.startswith(('trench', 'wall'))).save(OUT / f'{name}.webp', 'WEBP', quality=86, method=6)


main()
