package main

import (
	"fmt"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

func main() {
	root, err := appDir()
	if err != nil {
		fail(err)
	}
	ln, port, err := listen()
	if err != nil {
		fail(err)
	}
	url := fmt.Sprintf("http://127.0.0.1:%d/", port)
	fmt.Println("揆象排盘已在本机启动")
	fmt.Println(url)
	fmt.Println("只监听 127.0.0.1，关闭本窗口即停止。")
	go open(url)
	server := &http.Server{Handler: fileHandler(root)}
	if err := server.Serve(ln); err != nil {
		fail(err)
	}
}

func appDir() (string, error) {
	exe, err := os.Executable()
	if err != nil {
		return "", err
	}
	candidates := []string{
		filepath.Join(filepath.Dir(exe), "app"),
		filepath.Join(".", "app"),
	}
	for _, dir := range candidates {
		info, statErr := os.Stat(dir)
		if statErr == nil && info.IsDir() {
			return dir, nil
		}
	}
	return "", fmt.Errorf("找不到 app 目录，请让 揆象.exe 与 app 文件夹放在一起")
}

func listen() (net.Listener, int, error) {
	var last error
	for port := 47123; port < 47153; port++ {
		ln, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", port))
		if err == nil {
			return ln, port, nil
		}
		last = err
	}
	return nil, 0, last
}

func fileHandler(root string) http.Handler {
	root, _ = filepath.Abs(root)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		clean := path.Clean("/" + r.URL.Path)
		rel := strings.TrimPrefix(clean, "/")
		if rel == "" || rel == "." {
			http.ServeFile(w, r, filepath.Join(root, "index.html"))
			return
		}
		full := filepath.Join(root, filepath.FromSlash(rel))
		back, err := filepath.Rel(root, full)
		if err != nil || strings.HasPrefix(back, "..") {
			http.NotFound(w, r)
			return
		}
		info, err := os.Stat(full)
		if err != nil || info.IsDir() {
			http.ServeFile(w, r, filepath.Join(root, "index.html"))
			return
		}
		http.ServeFile(w, r, full)
	})
}

func open(url string) {
	time.Sleep(400 * time.Millisecond)
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		cmd = exec.Command("rundll32", "url.dll,FileProtocolHandler", url)
	case "darwin":
		cmd = exec.Command("open", url)
	default:
		cmd = exec.Command("xdg-open", url)
	}
	_ = cmd.Start()
}

func fail(err error) {
	fmt.Println(err)
	fmt.Println("按回车退出")
	_, _ = fmt.Scanln()
	os.Exit(1)
}
