"""Field texture candidates for the war boards (image model through the local proxy). Each call is logged; a finished candidate is skipped."""
import json, base64, urllib.request, pathlib, sys, time
HERE = pathlib.Path(__file__).parent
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
for key, prompt in PROMPTS.items():
    out = HERE / f'{key}.png'
    if out.exists(): continue
    body = {'contents': [{'parts': [{'text': prompt}]}], 'generationConfig': {'responseModalities': ['IMAGE'], 'imageConfig': {'aspectRatio': '1:1'}}}
    t = time.time()
    try:
        req = urllib.request.Request(URL, json.dumps(body).encode(), {'Content-Type': 'application/json', 'x-llm-caller': 'frontend:war-turf-texture'})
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
