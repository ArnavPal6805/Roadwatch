"""Launch the RoadWatch Flask server and open the UI in the browser.

Usage:
  - Double-click this file in Windows File Explorer or run:
      python run_server.py

Behavior:
  - If the server is already running at http://127.0.0.1:3000, it will open the browser and the `flask` folder in Explorer.
  - Otherwise it will start `python app.py` in the `flask/` folder, wait until /api/ping responds, then open the browser and Explorer.
  - Press Ctrl+C in the console to stop the server process started by this script.

Notes:
  - This script uses the same working directory as the `flask` package so relative DB paths work.
"""
from pathlib import Path
import subprocess
import sys
import time
import urllib.request
import urllib.error
import webbrowser
import os
import signal

ROOT = Path(__file__).resolve().parent
FLASK_DIR = ROOT / 'flask'
SERVER_URL = 'http://127.0.0.1:3000'
PING_URL = SERVER_URL + '/api/ping'

def is_server_up(timeout=1.0):
    try:
        with urllib.request.urlopen(PING_URL, timeout=timeout) as resp:
            return resp.status == 200
    except Exception:
        return False


def open_explorer(path: Path):
    try:
        os.startfile(str(path))
    except Exception:
        # fallback: open using explorer command
        subprocess.Popen(['explorer', str(path)])


def main():
    print('RoadWatch server launcher')
    # If server already up, open browser and explorer and exit
    if is_server_up():
        print('Detected server already running at', SERVER_URL)
        webbrowser.open(SERVER_URL)
        open_explorer(FLASK_DIR)
        return

    # Start the Flask app by invoking python app.py in the flask directory
    python_exec = sys.executable
    cmd = [python_exec, 'app.py']
    print('Starting server with:', ' '.join(cmd), 'in', FLASK_DIR)
    proc = subprocess.Popen(cmd, cwd=str(FLASK_DIR))

    def handle_sigint(signum, frame):
        print('\nStopping server...')
        try:
            proc.terminate()
        except Exception:
            pass
        sys.exit(0)

    signal.signal(signal.SIGINT, handle_sigint)

    # Wait for server to respond
    print('Waiting for server to become available at', SERVER_URL)
    start = time.time()
    timeout_seconds = 60
    while True:
        if is_server_up(timeout=1.0):
            print('Server is up! Opening browser...')
            webbrowser.open(SERVER_URL)
            open_explorer(FLASK_DIR)
            break
        if proc.poll() is not None:
            print('Server process exited unexpectedly (code', proc.returncode, '). Check logs in the console.')
            return
        if time.time() - start > timeout_seconds:
            print('Timed out waiting for server to start. Check the server logs for errors.')
            return
        time.sleep(0.5)

    try:
        # Forward the server process until it exits or user interrupts
        proc.wait()
    except KeyboardInterrupt:
        handle_sigint(None, None)


if __name__ == '__main__':
    main()
