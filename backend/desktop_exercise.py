import os
import subprocess
import sys
from pathlib import Path
from threading import Lock


_lock = Lock()
_assistant = None


def launch_assistant():
    """Open the locally configured Electron project in the Mac login session."""
    global _assistant
    configured = os.getenv("EXERCISE_ASSISTANT_DIR", "").strip()
    if sys.platform != "darwin" or not configured:
        raise FileNotFoundError("Desktop exercise assistant is not configured")
    project = Path(configured).expanduser().resolve()
    app = project / "node_modules/electron/dist/Electron.app"
    electron = app / "Contents/MacOS/Electron"
    if not (project / "main.js").is_file() or not os.access(electron, os.X_OK):
        raise FileNotFoundError("Install the Electron dependencies in the configured project")

    env = {
        key: value for key, value in os.environ.items()
        if key in {"HOME", "PATH", "SHELL", "USER", "LOGNAME", "TMPDIR", "LANG"}
        or key.startswith("LC_")
    }
    with _lock:
        commands = subprocess.run(
            ["/bin/ps", "-axww", "-o", "command="],
            capture_output=True, text=True, timeout=3,
        ).stdout.splitlines()
        running = (_assistant is not None and _assistant.poll() is None) or any(
            cmd == str(electron) or cmd.startswith(str(electron) + " ")
            for cmd in map(str.strip, commands)
        )
        if running:
            # Reuse a window launched manually or by an earlier backend process.
            opened = subprocess.run(
                ["/usr/bin/open", "-a", str(app), "--args", str(project)],
                env=env, capture_output=True, timeout=3,
            )
            if opened.returncode:
                raise OSError("Couldn't activate the desktop exercise assistant")
            return "already_running"
        _assistant = subprocess.Popen(
            [str(electron), str(project)],
            cwd=project,
            env=env,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            start_new_session=True,
        )
        return "started"
