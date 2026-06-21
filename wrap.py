import sys

with open('frontend/api/index.py', 'r', encoding='utf-8') as f:
    lines = f.readlines()

new_lines = []
new_lines.append('import traceback\n')
new_lines.append('from fastapi import FastAPI\n')
new_lines.append('app = FastAPI(title="PreViewers API")\n')
new_lines.append('try:\n')

for line in lines:
    if line.startswith('app = FastAPI('):
        new_lines.append('    # ' + line)
    else:
        new_lines.append('    ' + line)

new_lines.append('\nexcept Exception as e:\n')
new_lines.append('    err = traceback.format_exc()\n')
new_lines.append('    @app.api_route("/{path:path}", methods=["GET", "POST", "PUT", "DELETE"])\n')
new_lines.append('    async def error_handler(request, path: str):\n')
new_lines.append('        from fastapi.responses import JSONResponse\n')
new_lines.append('        return JSONResponse(status_code=500, content={"error": "Init crashed", "trace": err})\n')

with open('frontend/api/index.py', 'w', encoding='utf-8') as f:
    f.writelines(new_lines)
print('Wrapped index.py correctly!')
