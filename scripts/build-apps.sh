#!/bin/zsh
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"

go_bin="${GO_BIN:-/tmp/mutant-access-go/sdk/go/bin/go}"
if [[ ! -x "$go_bin" ]]; then
  echo "Go toolchain not found at $go_bin" >&2
  exit 1
fi

export CGO_ENABLED=0
export GOFLAGS=-trimpath
export PATH="$(dirname "$go_bin"):$PATH"

name="Mutational Accessibility"
stage="$(mktemp -d /tmp/mutational-accessibility-build.XXXXXX)"
trap 'rm -rf "$stage"' EXIT
dist="$stage/dist"
mkdir -p "$dist/parts" "$dist/$name.app/Contents/MacOS" "$dist/$name.app/Contents/Resources"

build_dir="$stage/src"
mkdir -p "$build_dir"
cp "$root/desktop/"*.go "$root/desktop/go.mod" "$build_dir/"
cp -R "$root/web" "$build_dir/web"

(
  cd "$build_dir"
  "$go_bin" build -ldflags "-s -w" -o "$dist/parts/app-arm64" .
  GOOS=darwin GOARCH=amd64 "$go_bin" build -ldflags "-s -w" -o "$dist/parts/app-amd64" .
)
lipo -create -output "$dist/$name.app/Contents/MacOS/$name" \
  "$dist/parts/app-arm64" \
  "$dist/parts/app-amd64"

cp "$root/assets/AppIcon.icns" "$dist/$name.app/Contents/Resources/AppIcon.icns"

cat > "$dist/$name.app/Contents/Info.plist" <<'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key>
  <string>Mutational Accessibility</string>
  <key>CFBundleDisplayName</key>
  <string>Mutational Accessibility</string>
  <key>CFBundleIdentifier</key>
  <string>lab.mutationalaccessibility</string>
  <key>CFBundleVersion</key>
  <string>1.2.0</string>
  <key>CFBundleShortVersionString</key>
  <string>1.2</string>
  <key>CFBundleExecutable</key>
  <string>Mutational Accessibility</string>
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>LSMinimumSystemVersion</key>
  <string>11.0</string>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>
EOF

xattr -cr "$dist/$name.app"
codesign --force --sign - "$dist/$name.app"

if command -v rsrc >/dev/null 2>&1; then
  rsrc -ico "$root/assets/logo.ico" -o "$build_dir/rsrc_windows_amd64.syso"
elif [[ -x "$(go env GOPATH)/bin/rsrc" ]]; then
  "$(go env GOPATH)/bin/rsrc" -ico "$root/assets/logo.ico" -o "$build_dir/rsrc_windows_amd64.syso"
fi

(
  cd "$build_dir"
  GOOS=windows GOARCH=amd64 "$go_bin" build -ldflags "-s -w -H windowsgui" -o "$dist/$name.exe" .
)
rm -f "$build_dir/rsrc_windows_amd64.syso"

COPYFILE_DISABLE=1 ditto -c -k --norsrc --keepParent "$dist/$name.app" "$dist/Mutational-Accessibility-Mac.zip"
(
  cd "$dist"
  COPYFILE_DISABLE=1 ditto -c -k --norsrc "$name.exe" "Mutational-Accessibility-Windows.zip"
)
rm -rf "$dist/parts"

out="$root/Executables"
mkdir -p "$out"
rm -rf "$out/$name.app" "$out/$name.exe" "$out/Mutational-Accessibility-Mac.zip" "$out/Mutational-Accessibility-Windows.zip"
ditto "$dist/$name.app" "$out/$name.app"
cp "$dist/$name.exe" "$out/$name.exe"
cp "$dist/Mutational-Accessibility-Mac.zip" "$dist/Mutational-Accessibility-Windows.zip" "$out/"

echo "Built:"
echo "  $out/$name.app"
echo "  $out/$name.exe"
