#!/bin/zsh
cd "$(dirname "$0")/.."
PORT=8765
url="http://localhost:${PORT}/"
if ! command -v python3 >/dev/null 2>&1; then
  echo "Python 3 is required to open Mutational Accessibility at ${url}"
  exit 1
fi
python3 -m http.server "$PORT" --directory web &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null' EXIT INT TERM
sleep 0.4
open "$url"
wait "$server_pid"
