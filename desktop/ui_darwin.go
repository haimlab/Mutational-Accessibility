//go:build darwin

package main

import (
	"os"
	"os/exec"
	"os/signal"
	"syscall"
)

func openBrowser(url string) {
	exec.Command("open", url).Start()
}

func waitForQuit() {
	sig := make(chan os.Signal, 1)
	signal.Notify(sig, syscall.SIGINT, syscall.SIGTERM)
	<-sig
}

func processAlive(pid int) bool {
	if pid <= 0 {
		return false
	}
	err := syscall.Kill(pid, 0)
	return err == nil || err == syscall.EPERM
}
