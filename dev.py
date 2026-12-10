"""Start the webapp for development: the game server and the Vite dev server together.

    python dev.py            # http://localhost:5173
    python dev.py --reload   # also restart the game server when a .py file changes

Run it with the project's Python (the one with requirements.txt installed). One
Ctrl+C stops both. If either server stops on its own, the other is stopped too.
The first time, it runs `npm install` in web/ for you.
"""

from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
WEB = ROOT / "web"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--reload", action="store_true", help="restart the game server when Python files change (stops running simulations)")
    args = parser.parse_args()

    npm = shutil.which("npm")  # npm.cmd on Windows, which Popen can't find by its bare name
    if npm is None:
        print("npm not found: install Node.js 20+ for the web interface", file=sys.stderr)
        return 1
    if not (WEB / "node_modules").exists():
        print("web/node_modules is missing, running npm install first ...")
        subprocess.run([npm, "install"], cwd=WEB, check=True)

    api = [sys.executable, "-m", "uvicorn", "server:app", "--port", "8000"]
    if args.reload:
        api += ["--reload", "--reload-dir", str(ROOT), "--reload-exclude", "web/*"]
    procs = [
        subprocess.Popen(api, cwd=ROOT),
        subprocess.Popen([npm, "run", "dev"], cwd=WEB),
    ]
    print("game server on http://localhost:8000, site on http://localhost:5173 (Ctrl+C stops both)")
    try:
        while all(p.poll() is None for p in procs):
            time.sleep(0.3)
        print("one of the servers stopped, stopping the other ...")
    except KeyboardInterrupt:
        pass  # the terminal sends Ctrl+C to both servers as well; make sure they're gone
    finally:
        stop(procs)
    return 0


def stop(procs: list[subprocess.Popen[bytes]]) -> None:
    for p in procs:
        if p.poll() is None:
            if sys.platform == "win32":
                # npm runs as npm.cmd -> node: terminate() would only end the cmd shell
                # and leave Vite running, so end the whole process tree
                subprocess.run(["taskkill", "/T", "/F", "/PID", str(p.pid)], capture_output=True)
            else:
                p.terminate()
    deadline = time.monotonic() + 5
    for p in procs:
        try:
            p.wait(timeout=max(0.1, deadline - time.monotonic()))
        except subprocess.TimeoutExpired:
            p.kill()


if __name__ == "__main__":
    sys.exit(main())
