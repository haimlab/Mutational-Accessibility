//go:build windows

package main

import (
	"os/exec"
	"runtime"
	"syscall"
	"unsafe"
)

const (
	wmDestroy      = 0x0002
	wmCommand      = 0x0111
	wmNull         = 0x0000
	wmLButtonUp    = 0x0202
	wmRButtonUp    = 0x0205
	wmUser         = 0x0400
	trayCallback   = wmUser + 20
	nimAdd         = 0x00000000
	nimDelete      = 0x00000002
	nifMessage     = 0x00000001
	nifIcon        = 0x00000002
	nifTip         = 0x00000004
	mfString       = 0x00000000
	tpmRightAlign  = 0x0008
	tpmBottomAlign = 0x0020
	idiApplication = 32512
	idQuit         = 1
)

var (
	user32   = syscall.NewLazyDLL("user32.dll")
	shell32  = syscall.NewLazyDLL("shell32.dll")
	kernel32 = syscall.NewLazyDLL("kernel32.dll")

	procRegisterClassEx    = user32.NewProc("RegisterClassExW")
	procCreateWindowEx     = user32.NewProc("CreateWindowExW")
	procDefWindowProc      = user32.NewProc("DefWindowProcW")
	procGetMessage         = user32.NewProc("GetMessageW")
	procTranslateMessage   = user32.NewProc("TranslateMessage")
	procDispatchMessage    = user32.NewProc("DispatchMessageW")
	procPostQuitMessage    = user32.NewProc("PostQuitMessage")
	procDestroyWindow      = user32.NewProc("DestroyWindow")
	procLoadIcon           = user32.NewProc("LoadIconW")
	procCreatePopupMenu    = user32.NewProc("CreatePopupMenu")
	procAppendMenu         = user32.NewProc("AppendMenuW")
	procTrackPopupMenu     = user32.NewProc("TrackPopupMenu")
	procSetForegroundWindow = user32.NewProc("SetForegroundWindow")
	procGetCursorPos       = user32.NewProc("GetCursorPos")
	procPostMessage        = user32.NewProc("PostMessageW")
	procShellNotifyIcon    = shell32.NewProc("Shell_NotifyIconW")
	procGetModuleHandle    = kernel32.NewProc("GetModuleHandleW")
	procOpenProcess        = kernel32.NewProc("OpenProcess")
	procCloseHandle        = kernel32.NewProc("CloseHandle")

	trayProc = syscall.NewCallback(trayWndProc)
)

type wndClassEx struct {
	cbSize        uint32
	style         uint32
	lpfnWndProc   uintptr
	cbClsExtra    int32
	cbWndExtra    int32
	hInstance     syscall.Handle
	hIcon         syscall.Handle
	hCursor       syscall.Handle
	hbrBackground syscall.Handle
	lpszMenuName  *uint16
	lpszClassName *uint16
	hIconSm       syscall.Handle
}

type notifyIconData struct {
	cbSize           uint32
	_                uint32
	hWnd             syscall.Handle
	uID              uint32
	uFlags           uint32
	uCallbackMessage uint32
	_pad             uint32
	hIcon            syscall.Handle
	szTip            [128]uint16
}

type winPoint struct {
	x int32
	y int32
}

type winMsg struct {
	hwnd     syscall.Handle
	message  uint32
	_        uint32
	wParam   uintptr
	lParam   uintptr
	time     uint32
	pt       winPoint
	lPrivate uint32
}

func openBrowser(url string) {
	exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start()
}

func waitForQuit() {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	runTray()
}

func processAlive(pid int) bool {
	if pid <= 0 {
		return false
	}
	const processQueryLimitedInformation = 0x1000
	handle, _, _ := procOpenProcess.Call(processQueryLimitedInformation, 0, uintptr(pid))
	if handle == 0 {
		return false
	}
	procCloseHandle.Call(handle)
	return true
}

func runTray() {
	className, _ := syscall.UTF16PtrFromString("MutationalAccessibilityTray")
	windowName, _ := syscall.UTF16PtrFromString("Mutational Accessibility")
	instance, _, _ := procGetModuleHandle.Call(0)

	class := wndClassEx{
		cbSize:        uint32(unsafe.Sizeof(wndClassEx{})),
		lpfnWndProc:   trayProc,
		hInstance:     syscall.Handle(instance),
		lpszClassName: className,
	}
	procRegisterClassEx.Call(uintptr(unsafe.Pointer(&class)))

	hwnd, _, _ := procCreateWindowEx.Call(
		0,
		uintptr(unsafe.Pointer(className)),
		uintptr(unsafe.Pointer(windowName)),
		0,
		0, 0, 0, 0,
		0, 0,
		instance,
		0,
	)
	if hwnd == 0 {
		select {}
	}

	icon, _, _ := procLoadIcon.Call(0, idiApplication)
	tip, _ := syscall.UTF16FromString("Mutational Accessibility")
	iconData := notifyIconData{
		cbSize:           uint32(unsafe.Sizeof(notifyIconData{})),
		hWnd:             syscall.Handle(hwnd),
		uID:              1,
		uFlags:           nifMessage | nifIcon | nifTip,
		uCallbackMessage: trayCallback,
		hIcon:            syscall.Handle(icon),
	}
	copy(iconData.szTip[:], tip)
	procShellNotifyIcon.Call(nimAdd, uintptr(unsafe.Pointer(&iconData)))

	var message winMsg
	for {
		ret, _, _ := procGetMessage.Call(uintptr(unsafe.Pointer(&message)), 0, 0, 0)
		if int32(ret) <= 0 {
			break
		}
		procTranslateMessage.Call(uintptr(unsafe.Pointer(&message)))
		procDispatchMessage.Call(uintptr(unsafe.Pointer(&message)))
	}
}

func trayWndProc(hwnd syscall.Handle, msg uint32, wparam, lparam uintptr) uintptr {
	switch msg {
	case trayCallback:
		if lparam == wmRButtonUp || lparam == wmLButtonUp {
			showQuitMenu(hwnd)
		}
		return 0
	case wmCommand:
		if wparam&0xffff == idQuit {
			procDestroyWindow.Call(uintptr(hwnd))
		}
		return 0
	case wmDestroy:
		iconData := notifyIconData{
			cbSize: uint32(unsafe.Sizeof(notifyIconData{})),
			hWnd:   hwnd,
			uID:    1,
		}
		procShellNotifyIcon.Call(nimDelete, uintptr(unsafe.Pointer(&iconData)))
		procPostQuitMessage.Call(0)
		return 0
	}
	ret, _, _ := procDefWindowProc.Call(uintptr(hwnd), uintptr(msg), wparam, lparam)
	return ret
}

func showQuitMenu(hwnd syscall.Handle) {
	menu, _, _ := procCreatePopupMenu.Call()
	if menu == 0 {
		return
	}
	label, _ := syscall.UTF16PtrFromString("Quit")
	procAppendMenu.Call(menu, mfString, idQuit, uintptr(unsafe.Pointer(label)))
	var cursor winPoint
	procGetCursorPos.Call(uintptr(unsafe.Pointer(&cursor)))
	procSetForegroundWindow.Call(uintptr(hwnd))
	procTrackPopupMenu.Call(menu, tpmRightAlign|tpmBottomAlign, uintptr(cursor.x), uintptr(cursor.y), 0, uintptr(hwnd), 0)
	procPostMessage.Call(uintptr(hwnd), wmNull, 0, 0)
}
