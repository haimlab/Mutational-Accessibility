package main

import (
	"embed"
	"fmt"
	"io"
	"io/fs"
	"mime"
	"net"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strconv"
	"strings"
	"sync/atomic"
	"time"
)

//go:embed web/index.html web/styles.css web/favicon.ico
//go:embed web/assets/logo.png web/assets/strand.svg
//go:embed web/fonts/*.woff2
//go:embed web/src/app.js web/src/genetic-code.js web/src/simulate.js web/src/xlsx.js web/src/excel.js
var site embed.FS

var lastBeat atomic.Int64

func main() {
	serveOnly := os.Getenv("MUTANT_ACCESS_SERVE_ONLY") == "1"
	if !serveOnly {
		if url := existingServer(); url != "" {
			openBrowser(url)
			return
		}
	}

	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		os.Exit(1)
	}
	go http.Serve(listener, siteHandler())

	url := "http://" + listener.Addr().String() + "/"
	if serveOnly {
		fmt.Println(url)
		select {}
	}

	saveLock(url)
	defer clearLock()
	openBrowser(url)
	go quitWhenPageCloses()
	waitForQuit()
}

func quitWhenPageCloses() {
	deadline := time.Now().Add(20 * time.Second)
	for lastBeat.Load() == 0 {
		if time.Now().After(deadline) {
			return
		}
		time.Sleep(200 * time.Millisecond)
	}
	for {
		time.Sleep(500 * time.Millisecond)
		if time.Since(time.UnixMilli(lastBeat.Load())) > 4*time.Second {
			clearLock()
			os.Exit(0)
		}
	}
}

func lockPath() string {
	return filepath.Join(os.TempDir(), "mutational-accessibility.txt")
}

func existingServer() string {
	data, err := os.ReadFile(lockPath())
	if err != nil {
		return ""
	}
	lines := strings.Split(strings.TrimSpace(string(data)), "\n")
	if len(lines) != 2 {
		return ""
	}
	pid, err := strconv.Atoi(lines[0])
	if err != nil || !processAlive(pid) {
		return ""
	}
	url := lines[1]
	client := &http.Client{Timeout: 400 * time.Millisecond}
	resp, err := client.Get(url)
	if err != nil {
		return ""
	}
	io.Copy(io.Discard, resp.Body)
	resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return ""
	}
	return url
}

func saveLock(url string) {
	text := fmt.Sprintf("%d\n%s\n", os.Getpid(), url)
	os.WriteFile(lockPath(), []byte(text), 0o600)
}

func clearLock() {
	data, err := os.ReadFile(lockPath())
	if err != nil {
		return
	}
	if strings.HasPrefix(string(data), fmt.Sprintf("%d\n", os.Getpid())) {
		os.Remove(lockPath())
	}
}

func siteHandler() http.Handler {
	files, err := fs.Sub(site, "web")
	if err != nil {
		panic(err)
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}

		name := path.Clean("/" + r.URL.Path)
		if name == "/alive" {
			lastBeat.Store(time.Now().UnixMilli())
			w.Header().Set("Cache-Control", "no-store")
			w.Write([]byte("ok"))
			return
		}
		if name == "/" {
			name = "/index.html"
		}
		if strings.HasSuffix(name, "/") {
			http.NotFound(w, r)
			return
		}

		data, err := fs.ReadFile(files, strings.TrimPrefix(name, "/"))
		if err != nil {
			http.NotFound(w, r)
			return
		}

		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Type", contentType(name))
		w.Write(data)
	})
}

func contentType(name string) string {
	switch path.Ext(name) {
	case ".html":
		return "text/html; charset=utf-8"
	case ".css":
		return "text/css; charset=utf-8"
	case ".js":
		return "text/javascript; charset=utf-8"
	case ".svg":
		return "image/svg+xml"
	case ".png":
		return "image/png"
	case ".ico":
		return "image/x-icon"
	case ".woff2":
		return "font/woff2"
	default:
		if kind := mime.TypeByExtension(path.Ext(name)); kind != "" {
			return kind
		}
		return "application/octet-stream"
	}
}
