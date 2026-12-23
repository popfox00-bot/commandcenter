// 📚 Wiki → the Drive Kit: the files that turn an empty SSD into an offline library. Unzipped onto the drive's top
// level: START files to double-click (offline, nothing to install: they run Kiwix's own reader, kiwix-serve, from the
// drive, on this computer only, and open the browser), PREPARE files to run once while online (they download kiwix-serve
// for every computer, the fallback Kiwix apps and the chosen libraries, resuming, checking each against Kiwix's
// SHA-256, after checking free space and asking first), an UPDATE (a newer library downloaded and checked before the
// old one goes), SHARE files (phones on the same Wi-Fi can read too) and READ ME FIRST.txt. Nothing here formats, erases
// or touches anything outside the drive's own folders. Pure: kitFiles() returns the files' text.

const CRLF = (s) => s.replace(/\r?\n/g, '\r\n');

/** The base address of Kiwix's downloads. */
export const KIWIX = 'https://download.kiwix.org';
/** kiwix-serve builds per computer: [folder on the drive, archive name at download.kiwix.org/release/kiwix-tools/]. */
export const TOOLS = [
  ['win-x86_64', 'kiwix-tools_win-x86_64.zip'],
  ['macos-arm64', 'kiwix-tools_macos-arm64.tar.gz'],
  ['macos-x86_64', 'kiwix-tools_macos-x86_64.tar.gz'],
  ['linux-x86_64', 'kiwix-tools_linux-x86_64.tar.gz'],
  ['linux-aarch64', 'kiwix-tools_linux-aarch64.tar.gz'],
];
/** The Kiwix apps that read the same files without the drive's scripts: [file on the drive, address]. */
export const FALLBACK = [
  ['Kiwix-Windows.zip', `${KIWIX}/release/kiwix-desktop/kiwix-desktop_windows_x64.zip`],
  ['Kiwix-Mac.dmg', `${KIWIX}/release/kiwix-macos/kiwix-macos.dmg`],
  ['Kiwix-Android.apk', `${KIWIX}/release/kiwix-android/kiwix.apk`],
];

/** The libraries file the PREPARE scripts read: one per line, "path<TAB>bytes<TAB>name". */
export const librariesTxt = (libs) => `# The libraries to download (path at ${KIWIX}/zim/, size in bytes, name). Edit to add or remove: one per line.\n${libs.map((l) => `${l.path}\t${l.bytes}\t${l.name}`).join('\n')}\n`;

/** READ ME FIRST.txt: plain words, one printed page. */
export function readMe({ made = '' } = {}) {
  return `READ ME FIRST: the Offline Library drive
==========================================

This drive holds Wikipedia and other reference books. It works with NO internet.

TO USE IT (no internet needed)
  1. Plug the drive into a computer.
  2. Open the drive, then double-click:
       Windows:  START-Windows.bat
       Mac:      START-Mac.command
       Linux:    START-Linux.sh
  3. Your web browser opens the library. Type in the search box.
  4. When you are done, go back to the black window and press any key
     (or close it). Then eject the drive.

FIRST TIME ON A COMPUTER (the computer may block it once)
  Windows: if a blue box says "Windows protected your PC", click
           "More info", then "Run anyway".
  Mac:     if it says the file "cannot be opened", RIGHT-click (or
           Control-click) START-Mac.command, choose Open, then Open again.
           If it still refuses: System Settings > Privacy & Security >
           "Open Anyway" near the bottom.

IF THE START FILE DOES NOT WORK
  Use the Kiwix app in the "fallback" folder: install it, then open any
  file in the "content" folder (the files ending in .zim).
    Windows: fallback/Kiwix-Windows.zip   Mac: fallback/Kiwix-Mac.dmg
    Android phone: fallback/Kiwix-Android.apk

READ ON A PHONE (same Wi-Fi as the computer)
  Double-click SHARE-Windows.bat or SHARE-Mac.command instead of START.
  It shows an address like http://192.168.1.20:8400 : type it into the
  phone's browser. Anyone on that Wi-Fi can read while it runs.

KEEP IT SAFE
  Do not delete the folders. Eject the drive before unplugging it.
  To check the files are not damaged: run VERIFY on the drive.
${made ? `\nMade ${made}.` : ''}
`;
}

// ---------- START (offline) ----------
function startWindows({ share = false } = {}) {
  return CRLF(`@echo off
setlocal enabledelayedexpansion
title Offline Library${share ? ' (shared on Wi-Fi)' : ''}
rem The Offline Library: starts Kiwix's reader (kiwix-serve) from this drive${share ? ', for every device on this Wi-Fi' : ', on this computer only'}, and opens the browser.
cd /d "%~dp0"
set "SERVE=%~dp0bin\\win-x86_64\\kiwix-serve.exe"
if not exist "%SERVE%" (
  echo.
  echo  The reader program is missing: bin\\win-x86_64\\kiwix-serve.exe
  echo  Use the Kiwix app in the "fallback" folder instead ^(see READ ME FIRST.txt^).
  echo.
  pause & exit /b 1
)
set "FILES="
for %%F in ("content\\*.zim") do (
  set "N=%%~nxF"
  if not "!N:~0,2!"=="._" set FILES=!FILES! "%%~fF"
)
if not defined FILES (
  echo.
  echo  No libraries found in the "content" folder.
  echo  Run PREPARE-Windows.bat while online first ^(see READ ME FIRST.txt^).
  echo.
  pause & exit /b 1
)
rem A free port between 8400 and 8420.
set PORT=
for /L %%P in (8400,1,8420) do (
  if not defined PORT (
    netstat -an | findstr /r /c:":%%P .*LISTENING" >nul || set PORT=%%P
  )
)
if not defined PORT (echo  No free port found. Restart the computer and try again. & pause & exit /b 1)
${share ? 'set ADDR=0.0.0.0' : 'set ADDR=127.0.0.1'}
start "" /b "%SERVE%" --address=%ADDR% --port=%PORT% --blockexternal !FILES!
timeout /t 2 /nobreak >nul
tasklist /fi "imagename eq kiwix-serve.exe" | find /i "kiwix-serve.exe" >nul || (echo  The reader did not start. Use the Kiwix app in "fallback". & pause & exit /b 1)
start "" "http://127.0.0.1:%PORT%/"
echo.
echo  The Offline Library is open in your browser: http://127.0.0.1:%PORT%/
${share ? `echo.
echo  On a phone on the same Wi-Fi, type one of these addresses:
for /f "tokens=2 delims=:" %%A in ('ipconfig ^| findstr /c:"IPv4"') do echo     http://%%A:%PORT%/
echo  ^(remove the space after "http://"^)` : ''}
echo.
echo  Keep this window open while reading. Press any key here to stop.
pause >nul
taskkill /im kiwix-serve.exe /f >nul 2>&1
echo  Stopped. You can eject the drive now.
timeout /t 3 >nul
`);
}

function startUnix(os, { share = false } = {}) {
  const pick = os === 'mac'
    ? `case "$(uname -m)" in arm64) PLAT=macos-arm64 ;; *) PLAT=macos-x86_64 ;; esac
# (An Apple Silicon Mac can run the Intel build too, through Rosetta.)
[ -x "bin/$PLAT/kiwix-serve" ] || PLAT=macos-x86_64
# Downloaded programs are marked "from the internet"; this drive's own are cleared of that, once.
xattr -dr com.apple.quarantine bin 2>/dev/null || true`
    : `case "$(uname -m)" in aarch64|arm64) PLAT=linux-aarch64 ;; *) PLAT=linux-x86_64 ;; esac`;
  const open = os === 'mac' ? 'open' : 'xdg-open';
  const ips = os === 'mac' ? `ipconfig getifaddr en0 2>/dev/null; ipconfig getifaddr en1 2>/dev/null` : `hostname -I 2>/dev/null | tr ' ' '\\n'`;
  return `#!/bin/sh
# The Offline Library: starts Kiwix's reader (kiwix-serve) from this drive${share ? ', for every device on this Wi-Fi' : ', on this computer only'}, and opens the browser.
cd "$(dirname "$0")" || exit 1
${pick}
SERVE="bin/$PLAT/kiwix-serve"
say() { printf '\\n  %s\\n' "$@"; }
if [ ! -x "$SERVE" ]; then
  say "The reader program is missing: $SERVE" "Use the Kiwix app in the \\"fallback\\" folder instead (see READ ME FIRST.txt)."
  printf '\\n  Press Return to close. '; read -r _; exit 1
fi
set --
for f in content/*.zim; do case "$(basename "$f")" in ._*) ;; *) [ -f "$f" ] && set -- "$@" "$f" ;; esac; done
if [ $# -eq 0 ]; then
  say "No libraries found in the \\"content\\" folder." "Run PREPARE while online first (see READ ME FIRST.txt)."
  printf '\\n  Press Return to close. '; read -r _; exit 1
fi
# (A free port: the reader started on each of 8400–8420 in turn, until one stays up. Works on every Mac and Linux.)
PORT=""; PID=""
for p in $(seq 8400 8420); do
  "$SERVE" --address=${share ? '0.0.0.0' : '127.0.0.1'} --port="$p" --blockexternal --attachToProcess=$$ "$@" > data/reader.log 2>&1 &
  PID=$!; sleep 2
  if kill -0 "$PID" 2>/dev/null; then PORT=$p; break; fi
done
stop() { [ -n "$PID" ] && kill "$PID" 2>/dev/null; wait "$PID" 2>/dev/null; say "Stopped. You can eject the drive now."; exit 0; }
trap stop INT TERM HUP
if [ -z "$PORT" ]; then say "The reader did not start (see data/reader.log)." "Use the Kiwix app in the \\"fallback\\" folder instead."; read -r _; exit 1; fi
${open} "http://127.0.0.1:$PORT/" >/dev/null 2>&1 || true
say "The Offline Library is open in your browser: http://127.0.0.1:$PORT/"
${share ? `say "On a phone on the same Wi-Fi, type one of these addresses:"
for ip in $(${ips}); do printf '     http://%s:%s/\\n' "$ip" "$PORT"; done` : ''}
say "Keep this window open while reading. Press Return here to stop."
read -r _
stop
`;
}

// ---------- PREPARE / UPDATE / VERIFY (online), Mac and Linux ----------
function prepareSh() {
  return `#!/bin/sh
# PREPARE (run once, while online): downloads Kiwix's reader for every kind of computer, the fallback Kiwix apps and
# the libraries listed in tools/libraries.txt onto THIS drive. Resumes if interrupted; checks every library against
# Kiwix's SHA-256; checks free space first; asks before downloading. It never formats or erases anything: it writes
# only into this drive's bin, fallback and content folders, and manifest.json.
#   UPDATE=1: a newer version of each library is downloaded and checked first; only then is the old one removed.
#   VERIFY=1: no downloads; every library is checked against the checksums in manifest.json.
#   KIWIX=<address>: another mirror (for tests).
cd "$(dirname "$0")/.." || exit 1
[ -f OFFLINE-DRIVE.txt ] || { echo "This does not look like the Offline Library drive (no OFFLINE-DRIVE.txt). Stopping."; exit 1; }
KIWIX="\${KIWIX:-${KIWIX}}"
ASK_OVER_GB=\${ASK_OVER_GB:-1}
mkdir -p content bin fallback data
sha() { if command -v sha256sum >/dev/null; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi; }
gb() { awk -v b="$1" 'BEGIN { printf "%.1f GB", b / 1e9 }'; }
fetch() { curl -fL --retry 5 --retry-delay 3 -C - -o "$2" "$1"; }

if [ -n "$VERIFY" ]; then
  bad=0
  for f in content/*.zim; do
    case "$(basename "$f")" in ._*) continue ;; esac
    want=$(grep -o "\\"$(basename "$f")\\"[^}]*\\"sha256\\": *\\"[0-9a-f]*\\"" manifest.json 2>/dev/null | grep -o '[0-9a-f]\\{64\\}')
    [ -n "$want" ] || { echo "?  $(basename "$f"): no checksum in manifest.json"; continue; }
    printf '   Checking %s... ' "$(basename "$f")"
    if [ "$(sha "$f")" = "$want" ]; then echo "OK"; else echo "DAMAGED"; bad=1; fi
  done
  [ $bad = 0 ] && echo "All libraries are fine." || echo "Some are damaged: run PREPARE again to download them anew."
  exit $bad
fi

# What's to download: the libraries not here yet (or, updating, the newest of each).
need=0; list=""
while IFS="$(printf '\\t')" read -r path bytes name; do
  case "$path" in ''|'#'*) continue ;; esac
  file=$(basename "$path")
  if [ -n "$UPDATE" ]; then
    stem=$(echo "$file" | sed 's/_[0-9]\\{4\\}-[0-9]\\{2\\}[a-z]*\\.zim$//')
    dir=$(dirname "$path")
    latest=$(curl -fsL "$KIWIX/zim/$dir/" | grep -o "\\"$stem"'_[0-9]\\{4\\}-[0-9]\\{2\\}[a-z]*\\.zim"' | tr -d '"' | sort | tail -1)
    [ -n "$latest" ] && { file=$latest; path="$dir/$latest"; }
  fi
  [ -f "content/$file" ] && continue
  have=0; [ -f "content/$file.part" ] && have=$(wc -c < "content/$file.part")
  need=$((need + bytes - have)); list="$list$path	$bytes	$name
"
done < tools/libraries.txt

free=$(df -Pk . | awk 'NR==2 { print $4 * 1024 }')
echo ""
echo "  To download: $(gb $need)   Free on this drive: $(gb $free)"
printf '%s' "$list" | while IFS="$(printf '\\t')" read -r path bytes name; do [ -n "$path" ] && echo "    - $name ($(gb "$bytes"))"; done
if [ "$need" -gt "$free" ]; then echo ""; echo "  Not enough space. Remove some libraries from tools/libraries.txt, or use a bigger drive."; exit 1; fi
if [ "$need" -gt $((ASK_OVER_GB * 1000000000)) ] && [ -z "$YES" ]; then
  printf '\\n  Download %s now? It can take hours; you can stop and run this again later. [y/N] ' "$(gb $need)"; read -r ok
  case "$ok" in y|Y|yes|YES) ;; *) echo "  Nothing downloaded."; exit 0 ;; esac
fi

# Kiwix's reader for every kind of computer, and the fallback apps (each optional: one missing doesn't stop the rest).
for pair in ${TOOLS.map(([dir, file]) => `${dir}:${file}`).join(' ')}; do
  dir=\${pair%%:*}; file=\${pair#*:}
  [ -x "bin/$dir/kiwix-serve" ] || [ -f "bin/$dir/kiwix-serve.exe" ] && continue
  echo "  Reader for $dir..."
  mkdir -p "bin/$dir" "data/tmp"
  if fetch "$KIWIX/release/kiwix-tools/$file" "data/tmp/$file"; then
    rm -rf data/tmp/x && mkdir -p data/tmp/x
    case "$file" in *.zip) (cd data/tmp/x && unzip -oq "../$file" 2>/dev/null || python3 -m zipfile -e "../$file" .) ;; *) tar -xzf "data/tmp/$file" -C data/tmp/x ;; esac
    s=$(find data/tmp/x -name 'kiwix-serve' -o -name 'kiwix-serve.exe' | head -1)
    if [ -n "$s" ]; then cp "$(dirname "$s")"/* "bin/$dir/" 2>/dev/null; chmod +x "bin/$dir/kiwix-serve" 2>/dev/null; "bin/$dir/kiwix-serve" --version 2>/dev/null | head -1 > "bin/$dir/VERSION.txt"; fi
    rm -rf data/tmp/x "data/tmp/$file"
  else echo "    (not available for $dir: skipped)"; fi
done
${FALLBACK.map(([name, url]) => `[ -f "fallback/${name}" ] || { echo "  Fallback app: ${name}..."; fetch "${url.replace(KIWIX, '$KIWIX')}" "fallback/${name}.part" && mv "fallback/${name}.part" "fallback/${name}" || echo "    (not available: skipped)"; }`).join('\n')}

# The libraries: each downloaded as .part (resumable), checked against Kiwix's checksum, then named .zim.
printf '%s' "$list" | while IFS="$(printf '\\t')" read -r path bytes name; do
  [ -n "$path" ] || continue
  file=$(basename "$path")
  echo ""; echo "  $name ($(gb "$bytes"))"
  fetch "$KIWIX/zim/$path" "content/$file.part" || { echo "    Download stopped: run PREPARE again to carry on."; continue; }
  want=$(curl -fsL "$KIWIX/zim/$path.sha256" | grep -o '^[0-9a-f]\\{64\\}')
  got=$(sha "content/$file.part")
  if [ -n "$want" ] && [ "$want" != "$got" ]; then echo "    Damaged download (checksum differs): removed; run PREPARE again."; rm -f "content/$file.part"; continue; fi
  mv "content/$file.part" "content/$file"
  echo "$file	$got	$(wc -c < "content/$file")	$(date +%Y-%m-%d)" >> data/checked.tsv
  if [ -n "$UPDATE" ]; then
    stem=$(echo "$file" | sed 's/_[0-9]\\{4\\}-[0-9]\\{2\\}[a-z]*\\.zim$//')
    for old in content/"$stem"_*.zim; do [ "$old" = "content/$file" ] || { echo "    Older version removed: $(basename "$old")"; rm -f "$old"; }; done
  fi
  echo "    Done and checked."
done

# manifest.json: every library on the drive, its size and checksum.
{
  echo '{ "made": "'"$(date +%Y-%m-%d)"'", "libraries": ['
  first=1
  for f in content/*.zim; do
    case "$(basename "$f")" in ._*) continue ;; esac
    [ -f "$f" ] || continue
    n=$(basename "$f"); line=$(grep "^$n	" data/checked.tsv 2>/dev/null | tail -1)
    h=$(echo "$line" | cut -f2); [ -n "$h" ] || h=$(sha "$f")
    [ $first = 1 ] || echo ','; first=0
    printf '  { "file": "%s", "bytes": %s, "sha256": "%s" }' "$n" "$(wc -c < "$f" | tr -d ' ')" "$h"
  done
  echo ''; echo '] }'
} > manifest.json.tmp && mv manifest.json.tmp manifest.json
echo ""; echo "  All done. The drive is ready: double-click START to read offline."
`;
}

/** Windows' PREPARE / UPDATE / VERIFY, in PowerShell (curl.exe and tar.exe come with Windows 10 and 11). */
function preparePs1() {
  return CRLF(`# PREPARE (run once, while online) for Windows: as tools/prepare.sh. Writes only into this drive's bin, fallback and
# content folders and manifest.json; never formats or erases anything. -Update: newer libraries first, then the old one
# removed. -Verify: checks every library against manifest.json.
param([switch]$Update, [switch]$Verify, [switch]$Yes, [string]$Kiwix = '${KIWIX}')
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
if (-not (Test-Path 'OFFLINE-DRIVE.txt')) { Write-Host 'This does not look like the Offline Library drive (no OFFLINE-DRIVE.txt). Stopping.'; exit 1 }
foreach ($d in 'content','bin','fallback','data') { New-Item -ItemType Directory -Force $d | Out-Null }
function GB($b) { '{0:N1} GB' -f ($b / 1e9) }
function Fetch($url, $out) { & curl.exe -fL --retry 5 --retry-delay 3 -C - -o $out $url; return ($LASTEXITCODE -eq 0) }
function Sha($f) { (Get-FileHash -Algorithm SHA256 $f).Hash.ToLower() }

if ($Verify) {
  $m = Get-Content manifest.json -Raw | ConvertFrom-Json; $bad = $false
  foreach ($l in $m.libraries) {
    $f = Join-Path content $l.file
    if (-not (Test-Path $f)) { Write-Host "?  $($l.file): missing"; $bad = $true; continue }
    Write-Host -NoNewline "   Checking $($l.file)... "
    if ((Sha $f) -eq $l.sha256) { Write-Host 'OK' } else { Write-Host 'DAMAGED'; $bad = $true }
  }
  if ($bad) { Write-Host 'Some are damaged or missing: run PREPARE again.' } else { Write-Host 'All libraries are fine.' }
  exit ([int]$bad)
}

$todo = @(); $need = 0
foreach ($line in Get-Content tools\\libraries.txt) {
  if ($line -match '^\\s*(#|$)') { continue }
  $path, $bytes, $name = $line -split "\`t"; $bytes = [int64]$bytes; $file = Split-Path $path -Leaf
  if ($Update) {
    $stem = $file -replace '_\\d{4}-\\d{2}[a-z]*\\.zim$', ''; $dir = Split-Path $path -Parent
    $page = (& curl.exe -fsL "$Kiwix/zim/$dir/") -join ''
    $latest = [regex]::Matches($page, '"(' + [regex]::Escape($stem) + '_\\d{4}-\\d{2}[a-z]*\\.zim)"') | ForEach-Object { $_.Groups[1].Value } | Sort-Object | Select-Object -Last 1
    if ($latest) { $file = $latest; $path = "$dir/$latest" }
  }
  if (Test-Path "content\\$file") { continue }
  $have = 0; if (Test-Path "content\\$file.part") { $have = (Get-Item "content\\$file.part").Length }
  $need += $bytes - $have; $todo += [pscustomobject]@{ path = $path; bytes = $bytes; name = $name; file = $file }
}
$free = (Get-PSDrive ((Get-Location).Drive.Name)).Free
Write-Host ''; Write-Host "  To download: $(GB $need)   Free on this drive: $(GB $free)"
$todo | ForEach-Object { Write-Host "    - $($_.name) ($(GB $_.bytes))" }
if ($need -gt $free) { Write-Host '  Not enough space. Remove some libraries from tools\\libraries.txt, or use a bigger drive.'; exit 1 }
if ($need -gt 1e9 -and -not $Yes) {
  $ok = Read-Host "  Download $(GB $need) now? It can take hours; you can stop and run this again later. [y/N]"
  if ($ok -notmatch '^(y|yes)$') { Write-Host '  Nothing downloaded.'; exit 0 }
}
${TOOLS.map(([dir, file]) => `if (-not (Test-Path 'bin\\${dir}\\kiwix-serve*')) { Write-Host '  Reader for ${dir}...'; New-Item -ItemType Directory -Force 'bin\\${dir}','data\\tmp' | Out-Null
  if (Fetch "$Kiwix/release/kiwix-tools/${file}" 'data\\tmp\\${file}') { Remove-Item -Recurse -Force data\\tmp\\x -ErrorAction SilentlyContinue; New-Item -ItemType Directory data\\tmp\\x | Out-Null
    ${file.endsWith('.zip') ? `Expand-Archive -Force 'data\\tmp\\${file}' data\\tmp\\x` : `& tar.exe -xzf 'data\\tmp\\${file}' -C data\\tmp\\x`}
    $s = Get-ChildItem -Recurse data\\tmp\\x -Include kiwix-serve, kiwix-serve.exe | Select-Object -First 1
    if ($s) { Copy-Item (Join-Path $s.DirectoryName '*') 'bin\\${dir}\\' -Force }
    Remove-Item -Recurse -Force data\\tmp\\x, 'data\\tmp\\${file}' } else { Write-Host '    (not available: skipped)' } }`).join('\n')}
${FALLBACK.map(([name, url]) => `if (-not (Test-Path 'fallback\\${name}')) { Write-Host '  Fallback app: ${name}...'; if (Fetch "${url.replace(KIWIX, '$Kiwix')}" 'fallback\\${name}.part') { Move-Item -Force 'fallback\\${name}.part' 'fallback\\${name}' } else { Write-Host '    (not available: skipped)' } }`).join('\n')}
foreach ($t in $todo) {
  Write-Host ''; Write-Host "  $($t.name) ($(GB $t.bytes))"
  if (-not (Fetch "$Kiwix/zim/$($t.path)" "content\\$($t.file).part")) { Write-Host '    Download stopped: run PREPARE again to carry on.'; continue }
  $want = ((& curl.exe -fsL "$Kiwix/zim/$($t.path).sha256") -join '') -replace '\\s.*$', ''
  $got = Sha "content\\$($t.file).part"
  if ($want -and $want -ne $got) { Write-Host '    Damaged download (checksum differs): removed; run PREPARE again.'; Remove-Item "content\\$($t.file).part"; continue }
  Move-Item -Force "content\\$($t.file).part" "content\\$($t.file)"
  Add-Content data\\checked.tsv "$($t.file)\`t$got"
  if ($Update) { $stem = $t.file -replace '_\\d{4}-\\d{2}[a-z]*\\.zim$', ''; Get-ChildItem "content\\$($stem)_*.zim" | Where-Object { $_.Name -ne $t.file } | ForEach-Object { Write-Host "    Older version removed: $($_.Name)"; Remove-Item $_.FullName } }
  Write-Host '    Done and checked.'
}
$libs = foreach ($f in Get-ChildItem content\\*.zim | Where-Object { $_.Name -notlike '._*' }) {
  $h = (Get-Content data\\checked.tsv -ErrorAction SilentlyContinue | Where-Object { $_ -like "$($f.Name)\`t*" } | Select-Object -Last 1) -replace '^.*\\t', ''
  if (-not $h) { $h = Sha $f.FullName }
  [ordered]@{ file = $f.Name; bytes = $f.Length; sha256 = $h }
}
[ordered]@{ made = (Get-Date -Format 'yyyy-MM-dd'); libraries = @($libs) } | ConvertTo-Json -Depth 4 | Set-Content -Encoding UTF8 manifest.json.tmp
Move-Item -Force manifest.json.tmp manifest.json
Write-Host ''; Write-Host '  All done. The drive is ready: double-click START-Windows.bat to read offline.'
`);
}

const batWrap = (args) => CRLF(`@echo off
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\\prepare.ps1" ${args}
echo.
pause
`);
const shWrap = (env) => `#!/bin/sh
cd "$(dirname "$0")" && ${env ? `${env} ` : ''}sh tools/prepare.sh
printf '\\n  Press Return to close. '; read -r _
`;

/**
 * The kit's files: [{ name, text, mode }] (mode 0o755 for what's double-clicked on a Mac or Linux), under a folder named
 * `root`. `libs`: the chosen libraries; `made`: a date to note in READ ME FIRST.
 */
export function kitFiles(libs, { root = 'Offline Library', made = '' } = {}) {
  const x = 0o755; const f = (name, text, mode = 0o644) => ({ name: `${root}/${name}`, text, mode });
  return [
    f('READ ME FIRST.txt', CRLF(readMe({ made }))),
    f('OFFLINE-DRIVE.txt', 'This file marks the Offline Library drive: the PREPARE, UPDATE and VERIFY scripts only work where it is. Keep it.\n'),
    f('START-Windows.bat', startWindows()), f('START-Mac.command', startUnix('mac'), x), f('START-Linux.sh', startUnix('linux'), x),
    f('SHARE-Windows.bat', startWindows({ share: true })), f('SHARE-Mac.command', startUnix('mac', { share: true }), x), f('SHARE-Linux.sh', startUnix('linux', { share: true }), x),
    f('PREPARE-Windows.bat', batWrap('')), f('PREPARE-Mac.command', shWrap(''), x), f('PREPARE-Linux.sh', shWrap(''), x),
    f('UPDATE-Windows.bat', batWrap('-Update')), f('UPDATE-Mac.command', shWrap('UPDATE=1'), x),
    f('VERIFY-Windows.bat', batWrap('-Verify')), f('VERIFY-Mac.command', shWrap('VERIFY=1'), x),
    f('tools/prepare.sh', prepareSh(), x), f('tools/prepare.ps1', preparePs1()), f('tools/libraries.txt', librariesTxt(libs)),
    f('content/PUT-LIBRARIES-HERE.txt', 'The libraries (.zim files) go in this folder. PREPARE downloads them here.\n'),
    f('data/ABOUT.txt', 'Logs and checksums the drive keeps. Safe to leave.\n'),
    f('fallback/ABOUT.txt', 'Kiwix apps that open the libraries without the START files. PREPARE downloads them here.\n'),
  ];
}
