"""Render bundled Malayalam cues using the system libespeak-ng library."""
import ctypes as c
from ctypes.util import find_library
from pathlib import Path
import wave

lib = c.CDLL(find_library("espeak-ng"))
sample_rate = lib.espeak_Initialize(2, 0, None, 0)
if sample_rate <= 0 or lib.espeak_SetVoiceByName(b"ml") != 0:
    raise RuntimeError("Install libespeak-ng and its Malayalam voice")
callback = c.CFUNCTYPE(c.c_int, c.POINTER(c.c_short), c.c_int, c.c_void_p)
chunks = []


@callback
def collect(samples, count, _events):
    if samples and count:
        chunks.append(c.string_at(samples, count * 2))
    return 0


lib.espeak_SetSynthCallback(collect)
directory = Path(__file__).resolve().parents[1] / "assets" / "audio"
directory.mkdir(parents=True, exist_ok=True)
for name, phrase in {"logged":"രേഖപ്പെടുത്തി", "reminder":"മരുന്നിന്റെ സമയം",
                     "complete":"വ്യായാമം പൂർത്തിയായി", "repeat":"വീണ്ടും പറയാമോ?"}.items():
    chunks.clear()
    data = phrase.encode() + b"\0"
    if lib.espeak_Synth(data, len(data), 0, 1, 0, 1, None, None):
        raise RuntimeError("Synthesis failed")
    lib.espeak_Synchronize()
    with wave.open(str(directory / (name + ".wav")), "wb") as audio:
        audio.setparams((1, 2, sample_rate, 0, "NONE", "PCM"))
        audio.writeframes(b"".join(chunks))
