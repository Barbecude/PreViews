import sys

with open('frontend/api/index.py', 'r', encoding='utf-8') as f:
    lines = f.readlines()

new_lines = []
for line in lines:
    if line.strip() == 'import traceback': continue
    if line.strip() == 'from fastapi import FastAPI': continue
    if line.strip() == 'app = FastAPI(title="PreViewers API")': continue
    if line.strip() == 'try:': continue
    if line.strip() == 'except Exception as e:': break
    
    if line.startswith('    # app = FastAPI'):
        new_lines.append(line.replace('    # ', ''))
    elif line.startswith('    '):
        new_lines.append(line[4:])
    else:
        new_lines.append(line)

with open('frontend/api/index.py', 'w', encoding='utf-8') as f:
    f.writelines(new_lines)
print('Unwrapped!')
