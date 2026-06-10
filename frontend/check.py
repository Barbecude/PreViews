with open(r'C:\Users\chill\AppData\Roaming\Code\User\History\-2e627abd\yWM3.jsx', 'r', encoding='utf-8') as f:
    text = f.read()

start = text.find('{/* ── YouTube channel panel ── */}')
end = text.find('<div className="mt-6 bg-[#FAFAF9]', start)

with open('check.txt', 'w', encoding='utf-8') as f:
    f.write(text[start:end])
