with open('src/components/InputSection.jsx', 'r', encoding='utf-8') as f:
    text = f.read()

# 1. Remove the showYoutube state
text = text.replace('const [showYoutube, setShowYoutube] = useState(false);', '')

# 2. Remove the useEffect that sets showYoutube
use_effect = '''  // Auto-show YouTube panel if connected
  useEffect(() => {
    if (ytProfile) setShowYoutube(true);
  }, [ytProfile]);'''
text = text.replace(use_effect, '')

# 3. Replace the active={showYoutube || !!ytProfile} with active={!!ytProfile}
text = text.replace('active={showYoutube || !!ytProfile}', 'active={!!ytProfile}')

# 4. Find the YouTube panel rendering block
panel_start = text.find('{/* ── YouTube channel panel ── */}')
error_start = text.find('{/* ── Error state ── */}')

if panel_start != -1 and error_start != -1:
    text = text[:panel_start] + text[error_start:]

# 5. Remove the SignalChip for Youtube Channel
chip_start = text.find('onClick={() => setShowYoutube')
if chip_start != -1:
    # Find the start of the SignalChip before this
    chip_start = text.rfind('<SignalChip', 0, chip_start)
if chip_start != -1:
    chip_end = text.find('/>', chip_start) + 2
    text = text[:chip_start] + text[chip_end:]

with open('src/components/InputSection.jsx', 'w', encoding='utf-8') as f:
    f.write(text)
