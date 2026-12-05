#!/bin/bash
set -Eeuo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT/frontend"
echo "==========================================="
echo " AQUAVERSE — Vercel frontend deployment"
echo "==========================================="
echo "YÊU CẦU: FastAPI đã được deploy HTTPS, có /api/health và API cùng phiên bản."
echo "Đừng nhập localhost / 127.0.0.1; Vercel không truy cập được Mac của bạn."
read -r -p "Nhập backend URL HTTPS (ví dụ https://aquaverse-api.onrender.com): " BACKEND_URL
python3 - "$BACKEND_URL" <<'PY2'
import json,sys,urllib.parse,urllib.request,urllib.error
from pathlib import Path
url=sys.argv[1].strip().rstrip('/')
u=urllib.parse.urlparse(url)
if u.scheme!='https' or not u.netloc or u.username or u.password or u.path not in ('','/'):
    raise SystemExit('LỖI: chỉ chấp nhận URL gốc HTTPS công khai không kèm path hoặc thông tin đăng nhập.')
try:
    with urllib.request.urlopen(url+'/api/health',timeout=25) as f:
        data=json.load(f)
    assert data.get('status')=='ok' and data.get('service')=='aquaverse-api'
    with urllib.request.urlopen(url+'/openapi.json',timeout=25) as f:
        spec=json.load(f)
    expected={'/api/auth/demo-session','/api/simulation/game/timeline','/api/mentor/ask','/api/cycles/{cycle_id}/passport.pdf'}
    missing=sorted(expected-set(spec.get('paths',{})))
    if missing:
        raise RuntimeError('Backend không đủ API AQUAVERSE hiện tại: '+', '.join(missing))
except Exception as e:
    raise SystemExit('LỖI: Backend chưa sẵn sàng hoặc sai phiên bản: '+str(e))
config={'$schema':'https://openapi.vercel.sh/vercel.json','framework':'vite','buildCommand':'npm run build','outputDirectory':'dist','rewrites':[{'source':'/api/:path*','destination':url+'/api/:path*'},{'source':'/(.*)','destination':'/index.html'}]}
Path('vercel.json').write_text(json.dumps(config,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print('Đã xác nhận backend phù hợp và tạo frontend/vercel.json.')
PY2
if ! command -v node >/dev/null 2>&1; then
    echo 'CẦN CÀI Node.js trước khi deploy.'; exit 1
fi
echo 'Bắt đầu Vercel CLI. Trình duyệt có thể yêu cầu bạn đăng nhập tài khoản Vercel.'
if command -v vercel >/dev/null 2>&1; then
    vercel --prod
else
    npx --yes vercel@latest --prod
fi
echo 'QUAN TRỌNG: trên backend, AQUAVERSE_PUBLIC_ORIGIN phải bằng chính xác URL .vercel.app vừa được cấp.'
echo 'Sau khi cập nhật origin, kiểm tra demo login, 4 phân hệ và PDF trực tiếp trên link công khai.'
