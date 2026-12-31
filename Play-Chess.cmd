@echo off
setlocal
cd /d "%~dp0"
echo Keep this window open while playing. Press Ctrl+C to stop.
python -c "import http.server as http, webbrowser; server=http.ThreadingHTTPServer(('127.0.0.1',8765),http.SimpleHTTPRequestHandler); url='http://127.0.0.1:8765/'; print(url); webbrowser.open(url); server.serve_forever()"
if errorlevel 1 pause
