"""Shared helpers: running tools, probing media, finding fonts, reading .env files."""
from __future__ import annotations

import os
import platform
import shutil
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]

# Homebrew's plain "ffmpeg" formula is a slim build without drawtext, libass and rubberband.
# ffmpeg@7 is keg-only, so prefer it when it is installed.
_FFMPEG_DIRS = ["/opt/homebrew/opt/ffmpeg@7/bin", "/usr/local/opt/ffmpeg@7/bin"]


class VkError(RuntimeError):
    """A user-facing error: printed without a traceback."""


def tool(name: str) -> str:
    """Absolute path of an external tool, preferring the full ffmpeg@7 build for ffmpeg/ffprobe."""
    env = os.environ.get(f"VK_{name.upper()}")
    if env:
        return env
    if name in ("ffmpeg", "ffprobe"):
        for d in _FFMPEG_DIRS:
            p = Path(d) / name
            if p.exists():
                return str(p)
    p = shutil.which(name)
    if not p:
        raise VkError(f"{name} is not installed or not on PATH (run: vk doctor)")
    return p


def have(name: str) -> bool:
    try:
        tool(name)
        return True
    except VkError:
        return False


def run(cmd: list[str], *, quiet: bool = False, cwd: str | Path | None = None, check: bool = True,
        capture: bool = False) -> subprocess.CompletedProcess:
    """Run a command. The first element may be a bare tool name; it is resolved with tool()."""
    cmd = [str(c) for c in cmd]
    if not os.path.isabs(cmd[0]):
        cmd[0] = tool(cmd[0])
    if os.environ.get("VK_VERBOSE"):
        print("+", " ".join(cmd), file=sys.stderr)
    r = subprocess.run(cmd, cwd=cwd, text=True,
                       stdout=subprocess.PIPE if (quiet or capture) else None,
                       stderr=subprocess.PIPE if quiet else None)
    if check and r.returncode != 0:
        tail = (r.stderr or "").strip().splitlines()[-15:] if quiet else []
        raise VkError(f"{Path(cmd[0]).name} failed (exit {r.returncode})" + ("\n" + "\n".join(tail) if tail else ""))
    return r


def duration(path: str | Path, stream: str | None = None) -> float:
    """Duration in seconds (container, or one stream such as 'v:0')."""
    args = ["ffprobe", "-v", "error"]
    if stream:
        args += ["-select_streams", stream, "-show_entries", "stream=duration"]
    else:
        args += ["-show_entries", "format=duration"]
    out = run(args + ["-of", "csv=p=0", str(path)], capture=True).stdout.strip().splitlines()
    try:
        return float(out[0])
    except (IndexError, ValueError):
        raise VkError(f"could not read the duration of {path}")


def default_font() -> str:
    """A font file for ffmpeg drawtext. VK_FONT overrides."""
    if os.environ.get("VK_FONT"):
        return os.environ["VK_FONT"]
    for p in ("/System/Library/Fonts/Helvetica.ttc", "/System/Library/Fonts/SFNS.ttf",
              "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "C:/Windows/Fonts/arial.ttf"):
        if os.path.exists(p):
            return p
    if shutil.which("fc-match"):
        r = subprocess.run(["fc-match", "-f", "%{file}", "sans"], capture_output=True, text=True)
        if r.returncode == 0 and r.stdout:
            return r.stdout
    raise VkError("no font found for titles: set VK_FONT to a .ttf/.ttc file")


def is_apple_silicon() -> bool:
    return sys.platform == "darwin" and platform.machine() == "arm64"


def load_env() -> None:
    """Read KEY=VALUE lines from ./.env and the repo's .env into os.environ (never overriding)."""
    for f in (Path.cwd() / ".env", REPO / ".env", Path.home() / ".config" / "video-kit" / ".env"):
        if not f.is_file():
            continue
        for line in f.read_text().splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k = k.strip().removeprefix("export ").strip()
            v = v.split(" #")[0].strip().strip("\"'")
            if k and v and k not in os.environ:
                os.environ[k] = v


def secret(name: str, hint: str) -> str:
    v = os.environ.get(name, "").strip()
    if not v:
        raise VkError(f"{name} is not set. {hint}")
    return v
