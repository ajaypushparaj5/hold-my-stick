import os
from pathlib import Path
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env")


def setting(key):
    value = os.getenv(key, "").strip()
    if not value:
        raise ValueError(f"Configure {key} in .env")
    return value


def number(key):
    value = int(setting(key))
    if value <= 0:
        raise ValueError(f"{key} must be positive")
    return value
