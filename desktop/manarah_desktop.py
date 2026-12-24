"""
Manarah Desktop Launcher (Windows Standalone App)
Serves the bundled www/ folder on a stable localhost origin so IndexedDB OTA,
localStorage, audio recitations, and offline databases persist across runs.
"""
import http.server
import os
import socket
import socketserver
import sys
import threading
import webview


def resource_path(rel_path: str) -> str:
    base = getattr(sys, "_MEIPASS", os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    return os.path.join(base, rel_path)


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def pick_port(preferred: int = 47821) -> int:
    for p in (preferred, 0):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("127.0.0.1", p))
                return s.getsockname()[1]
            except OSError:
                continue
    return 0


def start_local_server(www_dir: str, port: int):
    handler = lambda *args, **kwargs: QuietHandler(*args, directory=www_dir, **kwargs)
    httpd = socketserver.ThreadingTCPServer(("127.0.0.1", port), handler)
    httpd.daemon_threads = True
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd


def main():
    www_dir = resource_path("www")
    port = pick_port(47821)
    httpd = start_local_server(www_dir, port)
    url = f"http://127.0.0.1:{port}/index.html"

    def on_loaded():
        try:
            window.evaluate_js("window.MANARAH_DESKTOP_EXE = true;")
        except Exception:
            pass

    window = webview.create_window(
        title="منارة — الموسوعة الإسلامية الشاملة",
        url=url,
        width=1180,
        height=780,
        min_size=(420, 620),
        text_select=True,
    )
    window.events.loaded += on_loaded
    try:
        webview.start(gui="edgechromium", private_mode=False)
    finally:
        httpd.shutdown()


if __name__ == "__main__":
    main()
