"""Ground and sky pictures for the war boards (image model through the local proxy): python3 scripts/war-art/gen.py WORKDIR. Each call is logged; a finished picture is skipped."""
import json, base64, urllib.request, pathlib, sys, time
HERE = pathlib.Path(sys.argv[1])  # the work folder: raw pictures and the call log
MODEL = 'gemini-3.1-flash-image'
URL = f'http://127.0.0.1:8110/gemini/v1beta/models/{MODEL}:generateContent'
BASE = ('Seamless tileable ground texture for a board wargame map, seen straight from above (orthographic, no perspective, no horizon). '
        'Open grassland: muted olive and sage greens with a few faint dry yellowish patches. Low contrast, even lighting, no shadows, no objects, '
        'no trees, no paths, no rocks, no text, no border, no vignette. The texture fills the whole square edge to edge and is uniform enough to repeat.')
STYLES = {
    'a-gouache': 'Style: hand-painted gouache, like a mid-century printed military map or a classic strategy board game: soft broad brush patches, a little paper grain, flat and calm.',
    'b-watercolor': 'Style: watercolor wash on textured paper, very soft mottling, delicate pigment granulation, almost flat, quiet.',
    'c-painted-grass': 'Style: stylized painted game terrain (top-down strategy video game), short grass suggested by small soft tufts and tonal patches, clean and readable, not photographic.',
}
GAME = 'Style: stylized painted game terrain (top-down strategy video game), clean and readable, not photographic.'
COMMON = ('Seamless tileable ground texture for a board wargame map, seen straight from above (orthographic, no perspective, no horizon). '
          'Low contrast, even lighting, no objects, no text, no border, no vignette. The texture fills the whole square edge to edge and is uniform enough to repeat. ')
PROMPTS = {key: BASE + ' ' + style for key, style in STYLES.items()}
PROMPTS['water'] = COMMON + 'Calm river water: muted blue with slightly lighter small soft wavelets and faint darker patches, no shore, no foam, no reflections of sky, no boats. ' + GAME
PROMPTS['snow'] = COMMON + 'A snow-covered field: white snow with soft pale blue-grey shadows of low drifts and a few tufts of dry grass barely poking through, no footprints, no trees. ' + GAME
# The sky strip over a battle's board: a wide picture laid as its background (war.css .cw-sky).
SKY = ('A wide panoramic picture of sky only, for the background of a thin banner in a strategy game. Style: stylized hand-painted game art, soft flat colours with simple shading, '
       'calm and clean, not photographic. No ground, no horizon, no land, no sun, no birds, no aircraft, no text, no border, no vignette. ')
PROMPTS['sky'] = SKY + 'A bright clear sky-blue summer sky with small soft white cumulus clouds scattered evenly along the whole width, at different heights, with plenty of open blue between them.'
PROMPTS['sky-fog'] = SKY + 'A sky closed in by fog: banks of pale grey and off-white fog and low cloud rolling along the whole width, soft and even, no blue showing.'
# The face of high ground: the board shows a height as a raised table with its southern scarp (ground.js).
PROMPTS['cliff'] = ('Seamless tileable texture of the face of a low earth scarp seen straight on: crumbling ochre and brown clay and loam in rough horizontal bands, a few embedded stones and roots, '
                    'soft even lighting, low contrast, no sky, no grass, no objects, no text, no border. The texture fills the whole square edge to edge and repeats. ' + GAME)
WIDE = {'sky', 'sky-fog'}
for key, prompt in PROMPTS.items():
    out = HERE / f'{key}.png'
    if out.exists(): continue
    body = {'contents': [{'parts': [{'text': prompt}]}], 'generationConfig': {'responseModalities': ['IMAGE'], 'imageConfig': {'aspectRatio': '21:9' if key in WIDE else '1:1'}}}
    t = time.time()
    try:
        req = urllib.request.Request(URL, json.dumps(body).encode(), {'Content-Type': 'application/json', 'x-llm-caller': 'frontend:war-terrain-art'})
        d = json.load(urllib.request.urlopen(req, timeout=180))
        parts = d['candidates'][0]['content']['parts']
        img = next(p['inlineData'] for p in parts if 'inlineData' in p)
        out.write_bytes(base64.b64decode(img['data']))
        note = {'key': key, 'ok': True, 'usage': d.get('usageMetadata'), 'mime': img.get('mimeType')}
    except Exception as e:
        note = {'key': key, 'ok': False, 'error': str(e)[:300] + (e.read().decode()[:400] if hasattr(e, 'read') else '')}
    note['seconds'] = round(time.time() - t, 1); note['model'] = MODEL
    with open(HERE / 'calls.jsonl', 'a') as f: f.write(json.dumps(note, ensure_ascii=False) + '\n')
    print(note)
