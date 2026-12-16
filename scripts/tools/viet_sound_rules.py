"""Sinh phiên âm bồi kiểu Việt từ từ điển phát âm CMU (chỉ dùng lúc build, không đưa ký hiệu nào ra app)."""
import re, unicodedata
import cmudict

D = cmudict.dict()

VOWELS = {'AA','AE','AH','AO','AW','AY','EH','ER','EY','IH','IY','OW','OY','UH','UW'}
STOPS = {'P','T','K','B','D','G'}

ONSET = {'B':'b','CH':'ch','D':'đ','DH':'đ','F':'ph','G':'g','HH':'h','JH':'ch','K':'c','L':'l','M':'m','N':'n',
         'NG':'ng','P':'p','R':'r','S':'x','SH':'s','T':'t','TH':'th','V':'v','W':'u','Y':'d','Z':'d','ZH':'gi'}
LONE = {'B':'b','CH':'ch','D':'đ','DH':'đ','F':'ph','G':'g','HH':'h','JH':'ch','K':'k','L':'l','M':'m','N':'n',
        'NG':'ng','P':'p','R':'r','S':'s','SH':'s','T':'t','TH':'th','V':'v','W':'u','Y':'i','Z':'z','ZH':'s'}
CODA = {'P':'p','B':'p','T':'t','D':'t','K':'c','G':'c','M':'m','N':'n','NG':'ng','CH':'ch','JH':'ch'}

# nguyên âm: (chữ khi có coda, chữ khi mở, có phải nguyên âm đôi không nhận coda)
NUC = {
    'AA': ('a', 'a', False), 'AE': ('e', 'e', False), 'AO': ('o', 'o', False), 'AW': ('ao', 'ao', True),
    'AY': ('ai', 'ai', True), 'EH': ('e', 'e', False), 'ER': ('ơ', 'ơ', False), 'EY': ('ây', 'ây', True),
    'IH': ('i', 'i', False), 'IY': ('i', 'i', False), 'OW': ('âu', 'âu', True), 'OY': ('oi', 'oi', True),
    'UH': ('u', 'u', False), 'UW': ('u', 'u', False),
}

TONES = {
    'sac':  dict(zip('aăâeêioôơuưy', 'áắấéếíóốớúứý')),
    'huyen': dict(zip('aăâeêioôơuưy', 'àằầèềìòồờùừỳ')),
    'nang': dict(zip('aăâeêioôơuưy', 'ạặậẹệịọộợụựỵ')),
}
V = set('aăâeêioôơuưy')


def tone(syl, t):
    if not t:
        return syl
    idx = [i for i, ch in enumerate(syl) if ch in V and not (ch == 'u' and i > 0 and syl[i - 1] == 'q')]
    if not idx:
        return syl
    # dấu đặt trên â/ơ/ê/ô nếu có, không thì nguyên âm đầu của cụm (ai, ao, oi), riêng "uơ","uâ","uy"... đặt sau
    for i in idx:
        if syl[i] in 'âơêôă':
            pos = i; break
    else:
        pos = idx[0]
        if syl[pos] == 'u' and len(idx) > 1 and syl.startswith(('qu',)) is False and syl[idx[0]:idx[0]+2] in ('ua',) and False:
            pos = idx[1]
        if syl[pos] in 'ui' and len(idx) > 1 and idx[1] == pos + 1 and syl[pos+1] in 'aeoy' and pos == 0:
            pos = idx[1]  # "uây", "ue" ở đầu ➔ dấu trên chữ sau
    return syl[:pos] + TONES[t].get(syl[pos], syl[pos]) + syl[pos+1:]


def spell_onset(c, nuc):
    o = ONSET[c]
    front = nuc[:1] in ('i', 'e', 'ê', 'y')
    if o == 'c' and front: return 'k'
    if o == 'g' and front: return 'gh'
    if o == 'ng' and front: return 'ngh'
    return o


def syllabify(ph):
    """Chia âm vị thành âm tiết: [(onset[], vowel, stress, coda[])]."""
    idx = [i for i, p in enumerate(ph) if re.sub(r'\d', '', p) in VOWELS]
    if not idx:
        return []
    syls = []
    for n, vi in enumerate(idx):
        start = 0 if n == 0 else None
        syls.append({'v': re.sub(r'\d', '', ph[vi]), 's': int(ph[vi][-1]) if ph[vi][-1].isdigit() else 0, 'on': [], 'co': []})
    # phụ âm trước nguyên âm đầu
    syls[0]['on'] = ph[:idx[0]]
    for n in range(len(idx) - 1):
        mid = ph[idx[n] + 1: idx[n + 1]]
        if not mid:
            continue
        # giữ 1 phụ âm cho âm tiết sau (onset), phần còn lại làm coda âm tiết trước
        if len(mid) == 1:
            # phụ âm đơn giữa: nếu âm tiết trước có trọng âm và nguyên âm ngắn + phụ âm tắc ➔ đóng âm tiết trước (đóc-kiu)
            short = syls[n]['v'] in ('AE', 'EH', 'IH', 'UH', 'AA', 'AH') and syls[n]['s'] == 1
            if short and mid[0] in ('P', 'T', 'K', 'B', 'D', 'G'):
                syls[n]['co'] = mid; syls[n + 1]['on'] = mid  # nhân đôi phụ âm tắc: đóc-kiu, bắt-tơn
            elif short and mid[0] in ('M', 'N'):
                syls[n]['co'] = mid; syls[n + 1]['on'] = mid
                if mid[0] in STOPS or mid[0] in ('M', 'N'):
                    # vẫn để âm tiết sau có onset cùng âm cho dễ đọc với tắc vô thanh? không, giữ gọn
                    pass
            else:
                syls[n + 1]['on'] = mid
        else:
            if mid[-1] in ('Y', 'W', 'R', 'L') and len(mid) >= 2 and mid[-2] not in ('NG',):
                syls[n]['co'] = mid[:-2]; syls[n + 1]['on'] = mid[-2:]
                short = syls[n]['v'] in ('AE', 'EH', 'IH', 'UH', 'AA', 'AH') and syls[n]['s'] == 1
                if not syls[n]['co'] and short and mid[-2] in ('P', 'T', 'K', 'B', 'D', 'G'):
                    syls[n]['co'] = [mid[-2]]
            else:
                syls[n]['co'] = mid[:-1]; syls[n + 1]['on'] = mid[-1:]
    syls[-1]['co'] = ph[idx[-1] + 1:]
    for n in range(1, len(syls)):
        if not syls[n]['on'] and syls[n - 1]['v'] == 'ER':
            syls[n]['on'] = ['R']
    return syls


def render_syl(sy, last, only):
    v, s, on, co = sy['v'], sy['s'], list(sy['on']), list(sy['co'])
    chunks_before, chunks_after = [], []
    # R sau nguyên âm (giọng Mỹ) ➔ bỏ cho dễ đọc, riêng ER đã là ơ
    co = [c for c in co if c != 'R'] if v != 'ER' else [c for c in co if c != 'R']
    if v in ('EH', 'AE') and s == 0:
        v = 'AH'
    if v == 'AH':
        nuc_c, nuc_o, diph = ('â', 'ơ', False) if s >= 1 else ('ơ', 'ơ', False)
    else:
        nuc_c, nuc_o, diph = NUC[v]
    # L cuối
    lpart = ''
    if co and co[0] == 'L':
        co = co[1:]
        lmap = {'e': 'eo', 'i': 'iu', 'u': 'uồ', 'ơ': 'ồ', 'â': 'ồ', 'a': 'ao', 'o': 'ôn', 'ây': 'ây-ồ', 'ai': 'ai-ồ', 'âu': 'âu', 'ao': 'ao', 'oi': 'oi-ồ'}
        lpart = lmap.get(nuc_o, nuc_o)
    # onset
    pre = ''
    ons = on[:]
    glide = ''
    if ons and ons[-1] == 'W' and len(ons) >= 1:
        if len(ons) >= 2 and ons[-2] == 'K':
            ons = ons[:-2]; pre_on = 'qu'
        else:
            ons = ons[:-1]; pre_on = None
        glide = 'qu' if pre_on else 'u'
    if ons and ons[-1] == 'Y' and len(ons) >= 2:
        ons = ons[:-1]; glide = 'i'
    tr = False
    if len(ons) >= 2 and ons[-2:] == ['T', 'R']:
        ons = ons[:-1]; tr = True
    main_on = ons[-1] if ons else None
    lone = ons[:-1] if ons else []
    chunks_before = [LONE[c] for c in lone]
    # coda
    vc, extra = None, []
    if co:
        if co[0] in CODA and v == 'EY':
            nuc_c, diph = 'ê', False
        if co[0] in CODA and not diph:
            vc = CODA[co[0]]; extra = co[1:]
        else:
            extra = co
    if last and vc in ('n', 'm') and extra[:1] in (['T'], ['D']) and len(extra) == 1:
        extra = []
    after = [LONE[c] if c != 'S' else 's' for c in extra]
    if lpart:
        nucleus = lpart; vc = None
    else:
        nucleus = nuc_c if vc else nuc_o
        if nucleus == 'â' and not vc:
            nucleus = 'ơ'
        if vc == 'c' and nucleus in ('i', 'e', 'ơ', 'â'):
            nucleus = {'i': 'i', 'e': 'e', 'ơ': 'â', 'â': 'â'}[nucleus]
            if nucleus == 'i': vc = 'ch'
        if vc == 'ng' and nucleus in ('ơ',):
            nucleus = 'â'
        if vc and nucleus == 'ơ' and s == 0:
            nucleus = 'â'
    # onset spelling
    if glide == 'qu':
        on_s = 'qu'
    elif main_on == 'Y' and not glide and nucleus.startswith('u'):
        on_s = 'i'
    elif main_on == 'Y' and not glide:
        on_s = 'd' if not lone else 'i'
    elif main_on:
        on_s = spell_onset(main_on, glide or nucleus)
        if main_on == 'T' and s == 1 and not lone:
            on_s = 'th'
    else:
        on_s = ''
    if glide == 'u':
        if nucleus.startswith(('i',)): nucleus = 'uy' + nucleus[1:]
        elif nucleus.startswith('u'): pass
        else: nucleus = 'u' + nucleus
    if glide == 'i' and not nucleus.startswith('i'):
        nucleus = 'i' + nucleus
        if nucleus == 'iu': pass
    if main_on == 'Y' and not glide and lone:
        nucleus = 'i' + nucleus if not nucleus.startswith('i') else nucleus
        on_s = ''
    if on_s in ('k', 'c') and nucleus.startswith('i'): on_s = 'k'
    if tr: on_s = 'tr'
    if glide == 'i' and nucleus in ('iơ', 'iâ', 'iu'): nucleus = 'iu'
    syl = on_s + nucleus + (vc or '')
    # thanh điệu
    t = None
    stop_end = vc in ('p', 't', 'c', 'ch')
    if s == 1:
        t = 'sac' if stop_end else None
    elif last and not only:
        if stop_end: t = 'nang'
        elif vc in ('n', 'm') and nucleus in ('â', 'ơ'): t = 'huyen'
        elif lpart and 'ồ' in syl: t = None
    if lpart and 'ồ' in syl:
        out = syl
    else:
        out = tone(syl, t)
    return chunks_before, out, after


def word_say(word):
    w = word.lower().strip()
    if w not in D:
        return None
    ph = D[w][0]
    syls = syllabify(ph)
    if not syls:
        return None
    parts = []
    for i, sy in enumerate(syls):
        b, core, a = render_syl(sy, i == len(syls) - 1, len(syls) == 1)
        parts += b + [core] + a
    return '-'.join(p for p in parts if p)


if __name__ == '__main__':
    import sys
    for w in sys.argv[1:]:
        print(w, '->', word_say(w))
