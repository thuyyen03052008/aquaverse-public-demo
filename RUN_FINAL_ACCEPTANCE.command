#!/bin/bash
# Full five-milestone local acceptance. No production data or Mac app at port 8000 is touched.
set -uo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
OUT="$ROOT/docs/qa/final"
mkdir -p "$OUT"
REPORT="$OUT/FINAL_LOCAL_ACCEPTANCE.md"
LOG="$OUT/FINAL_LOCAL_ACCEPTANCE.log"
STEPS="$OUT/steps.txt"
printf '# AQUAVERSE — Kiểm thử cuối 5 mốc\n\n- Source: %s\n- Started: %s\n- Safety: disposable browser QA database, loopback port 8001\n\n' "$ROOT" "$(date '+%Y-%m-%d %H:%M:%S %z')" > "$REPORT"
: > "$LOG"; : > "$STEPS"
STATUS=0
run_check(){
 local name="$1"; shift
 echo "==== $name ==== " >> "$LOG"
 if "$@" >> "$LOG" 2>&1; then
  printf '%s\tPASS\n' "$name" >> "$STEPS"; printf -- '- %s: **PASS**\n' "$name" >> "$REPORT"
 else
  printf '%s\tFAIL\n' "$name" >> "$STEPS"; printf -- '- %s: **FAIL**\n' "$name" >> "$REPORT"; STATUS=1
 fi
}
if [[ "$(uname -s)" != 'Darwin' ]]; then
 echo '- macOS native environment: **NOT VERIFIED** (script runs on Mac only)' >> "$REPORT"
 echo 'Run this command on macOS to exercise the real packaged application.'
 exit 2
fi
export AQUAVERSE_FULL_ACCEPTANCE=1
# M3 harness validates all backend/Node checks, builds the React app and exercises
# the integrated user journey on Chromium and WebKit against a disposable database.
run_check 'Full React build / backend / Chromium + WebKit integrated QA' bash "$ROOT/RUN_M3_ACCEPTANCE.command"
if [[ -x "$ROOT/.venv/bin/python" ]]; then
 run_check 'AquaMentor offline evidence/abstention evaluation' bash -c "cd '$ROOT/backend' && '$ROOT/.venv/bin/python' -m app.mentor_evaluation --output '$OUT/rag_eval.json'"
else
 printf '%s\tFAIL\n' 'AquaMentor evaluation (missing Python venv)' >> "$STEPS"
 STATUS=1
fi
# Preserve immutable copy of browser results; latest individual run also in m3 directory.
if [[ -f "$ROOT/docs/qa/m3/results.json" ]]; then cp "$ROOT/docs/qa/m3/results.json" "$OUT/chromium_results.json"; fi
python3 - "$STEPS" "$OUT/FINAL_LOCAL_ACCEPTANCE.json" <<'PYJSON'
import json,sys
from pathlib import Path
steps=[dict(name=x.split('\t',1)[0],result=x.split('\t',1)[1]) for x in Path(sys.argv[1]).read_text().splitlines() if '\t' in x]
result={'kind':'real_local_mac_validation','passed':sum(x['result']=='PASS' for x in steps),
        'failed':sum(x['result']=='FAIL' for x in steps), 'steps':steps,
        'not_validated_by_this_script':['native Safari manual interaction','real farmer field pilot','empirical biology accuracy','external AI without credentials']}
Path(sys.argv[2]).write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
PYJSON
cat >> "$REPORT" <<'EOF'

## Giới hạn bắt buộc

- Kiểm thử WebKit tự động không tương đương xác nhận Safari native trên Mac.
- Kiểm thử dữ liệu giả không tương đương mô hình sinh học đã hiệu chuẩn thực địa.
- Không có nhà cung cấp LLM nếu chưa khai báo quyền và API key.
- Không thể tự xác nhận thử nghiệm với người nuôi thật.
- Chỉ cân nhắc nghiệm thu kỹ thuật khi các bước PASS và không còn lỗi quan trọng; chưa phải chứng nhận sản phẩm vận hành công khai.
EOF
printf '\nResult: %s\n' "$REPORT"
if ((STATUS==0));then echo 'All available automated final acceptance steps PASS; manual and field review remain.';else echo 'Final acceptance has FAIL statuses; do not deploy.';fi
exit "$STATUS"
