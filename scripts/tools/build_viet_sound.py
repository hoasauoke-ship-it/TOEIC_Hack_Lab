"""Bổ sung data/viet_sound.json – từ điển đọc bồi kiểu Việt cho mọi chữ phần Nghe (Part 1–4) trong data/tests/.

Chạy khi thêm câu Nghe mới (thiếu chữ thì app hiện nguyên chữ tiếng Anh):
    pip install cmudict
    python scripts/tools/build_viet_sound.py

Ưu tiên: viet_sound_manual.json (viết tay) ➔ chữ đã có trong viet_sound.json ➔ luật tự sinh (viet_sound_rules.py).
Kết quả chỉ chứa chữ Việt + gạch nối, không có ký hiệu phiên âm quốc tế.
"""
import glob
import json
import os
import re
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, HERE)
from viet_sound_rules import word_say  # noqa: E402

OUT = os.path.join(ROOT, 'data/viet_sound.json')
WORD = re.compile(r"[A-Za-z][A-Za-z'.-]*[A-Za-z]|[A-Za-z]")


def read(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


texts = []
for path in glob.glob(os.path.join(ROOT, 'data/tests/*.json')):
    if path.endswith('tests_manifest.json'):
        continue
    test = read(path)
    for q in test.get('questions', []):
        if q['part'] <= 4:
            texts += [q['question_text'], *q['options'].values()]
    texts += [g['passage'] for g in test.get('groups', []) if g['part'] in (3, 4)]

data = read(OUT)
words = data['words']
words.update(read(os.path.join(HERE, 'viet_sound_manual.json')))
missing = []
for w in sorted({w.lower().strip('.-') for t in texts for w in WORD.findall(t)}):
    if w in words:
        continue
    say = word_say(w)
    if say:
        words[w] = say
    else:
        missing.append(w)

with open(OUT, 'w', encoding='utf-8') as f:
    json.dump(data, f, ensure_ascii=False, indent=0, sort_keys=True)
print(f'{len(words)} chữ, chưa có {len(missing)}: {", ".join(missing[:40])}')
