"""Sinh data/viet_sound.json – từ điển đọc bồi kiểu Việt cho MỌI chữ trong phần Nghe (Part 1–4)
+ từ điển sống sót + từ khoá bắt âm + 100 Âm Thanh Sống Còn.

Chạy khi nạp đề Nghe mới (không bắt buộc – thiếu chữ thì app hiện nguyên chữ tiếng Anh):
    pip install cmudict
    python scripts/tools/build_viet_sound.py

Thứ tự ưu tiên (cao ➔ thấp): data/survival_sounds_100.json ➔ viet_sound_manual.json ➔ listen_phonetics.json
➔ survival_glossary.json ➔ luật tự sinh (viet_sound_rules.py, dựa trên từ điển phát âm CMU).
Kết quả chỉ chứa chữ Việt + gạch nối, không có ký hiệu phiên âm quốc tế.
"""
import glob, json, os, re, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
sys.path.insert(0, os.path.dirname(__file__))
from viet_sound_rules import word_say  # noqa: E402

rd = lambda p: json.load(open(os.path.join(ROOT, p), encoding='utf-8'))
WORD = re.compile(r"[A-Za-z][A-Za-z'.-]*[A-Za-z]|[A-Za-z]")

words = set()
def add(text):
    for w in WORD.findall(text or ''):
        words.add(w.lower().strip(".-"))

for f in glob.glob(os.path.join(ROOT, 'data/tests/*.json')):
    if f.endswith('tests_manifest.json'):
        continue
    d = json.load(open(f, encoding='utf-8'))
    for q in d.get('questions', []):
        if q.get('part') in (1, 2, 3, 4):
            add(q.get('question_text')); add(q.get('transcript'))
            for v in (q.get('options') or {}).values(): add(v)
            for k in q.get('xray_keywords') or []: add(k)
    for g in d.get('groups', []):
        if g.get('part') in (3, 4):
            add(g.get('passage')); [add(p) for p in g.get('passages') or []]

layers = []
s100 = rd('data/survival_sounds_100.json')['words']
layers.append({e['w'].lower(): e['say'] for e in s100 if ' ' not in e['w']})
layers.append(json.load(open(os.path.join(os.path.dirname(__file__), 'viet_sound_manual.json'), encoding='utf-8')))
for src in ('data/listen_phonetics.json', 'data/survival_glossary.json'):
    es = rd(src)['words']
    layers.append({e['w'].lower(): e['say'] for e in es if e.get('say') and ' ' not in e['w']})
    for e in es:
        add(e['w'])
for e in s100:
    add(e['w'])

out, auto, miss = {}, 0, []
for w in sorted(words):
    say = next((L[w] for L in layers if w in L), None)
    if not say:
        say = word_say(w)
        if say: auto += 1
    if say: out[w] = say
    else: miss.append(w)

json.dump({
    'version': '1.0.0',
    'note': 'Viet-Sound: chữ tiếng Anh ➔ cách đọc bồi kiểu Việt (gần đúng, KHÔNG dùng ký hiệu phiên âm quốc tế). Sinh bằng scripts/tools/build_viet_sound.py. Chữ chưa có ➔ app hiện nguyên chữ tiếng Anh.',
    'words': out,
}, open(os.path.join(ROOT, 'data/viet_sound.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0, sort_keys=True)
print(f'{len(out)} chữ ({auto} tự sinh), chưa có: {len(miss)} – {", ".join(miss[:40])}')
