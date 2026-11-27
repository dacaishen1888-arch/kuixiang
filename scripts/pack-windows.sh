#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

npm test
npm run build

rm -rf release/staging
mkdir -p release/staging/app release
cp -a dist/. release/staging/app/
cp launcher/启动.bat launcher/serve.ps1 launcher/使用说明.txt THIRD-PARTY.txt release/staging/

python3 - << 'PY'
from pathlib import Path
root = Path("release/staging")
for name in ["启动.bat", "serve.ps1", "使用说明.txt", "THIRD-PARTY.txt"]:
    path = root / name
    data = path.read_bytes()
    if not data.startswith(b"\xef\xbb\xbf"):
        path.write_bytes(b"\xef\xbb\xbf" + data)
PY

(
  cd launcher
  GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -ldflags "-s -w" -o "../release/staging/揆象.exe" .
)

python3 - << 'PY'
import zipfile
from pathlib import Path
root = Path("release/staging")
out = Path("release/揆象排盘-windows.zip")
if out.exists():
    out.unlink()
with zipfile.ZipFile(out, "w", compression=zipfile.ZIP_DEFLATED) as zf:
    for path in sorted(root.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(root).as_posix()
        info = zipfile.ZipInfo(f"揆象排盘/{rel}")
        info.flag_bits |= 0x800
        info.compress_type = zipfile.ZIP_DEFLATED
        zf.writestr(info, path.read_bytes())
print(out, out.stat().st_size)
PY
