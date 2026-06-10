with open('src/components/InputSection.jsx', 'r', encoding='utf-8') as f:
    text = f.read()

start = text.find('{/* ── YouTube channel panel ── */}')
end = text.find('{/* ── Error state', start)
if end == -1:
    end = text.find('<div className="mt-6 bg-[#FAFAF9]', start) # The honesty note
if end == -1:
    end = text.find('{/* \u26A0\uFE0F Honesty note \u26A0\uFE0F */}', start)

# Check what the actual text is right after the panel
print('Start:', start, 'End:', end)

if start != -1 and end != -1:
    # We want to keep everything before start, and everything from end onwards
    text = text[:start] + text[end:]
    with open('src/components/InputSection.jsx', 'w', encoding='utf-8') as f:
        f.write(text)
        print('Successfully deleted YouTube panel!')
