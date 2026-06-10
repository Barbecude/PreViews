with open('src/components/InputSection.jsx', 'r', encoding='utf-8') as f:
    text = f.read()

# 1. Remove YouTube channel panel
panel_start = text.find('{/* \u2500\u2500 YouTube channel panel \u2500\u2500 */}')
if panel_start == -1:
    panel_start = text.find('{/* ── YouTube channel panel ── */}')
panel_end = text.find('{/* ── Context removed', panel_start)

if panel_start != -1 and panel_end != -1:
    sub = text[panel_start:panel_end]
    last_brace = sub.rfind(')}')
    if last_brace != -1:
        text = text[:panel_start] + sub[last_brace+2:] + text[panel_end:]

# 2. Remove the SignalChip
chip_start = text.find('onClick={() => setShowYoutube')
if chip_start != -1:
    chip_start = text.rfind('<SignalChip', 0, chip_start)
if chip_start != -1:
    chip_end = text.find('/>', chip_start) + 2
    text = text[:chip_start] + text[chip_end:]

with open('src/components/InputSection.jsx', 'w', encoding='utf-8') as f:
    f.write(text)
print('Patched successfully.')
