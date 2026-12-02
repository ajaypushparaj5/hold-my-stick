"""Run a local Whisper candidate over the recordings in a benchmark manifest."""
import argparse
import json
import time
from pathlib import Path
from backend.inference import transcribe


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("references",type=Path)
    parser.add_argument("predictions",type=Path)
    parser.add_argument("--workload",choices=["COMMAND_MODEL","VISIT_MODEL"],default="COMMAND_MODEL")
    args=parser.parse_args()
    results={}
    for row in json.loads(args.references.read_text()):
        started=time.monotonic()
        segments=transcribe(str(args.references.parent/row["audio"]),args.workload,row.get("language","ml"))
        results[row["id"]]={"text":" ".join(s.text for s in segments),
            "latency_ms":{"file_decode":round((time.monotonic()-started)*1000)}}
    args.predictions.write_text(json.dumps(results,ensure_ascii=False,indent=2))
if __name__=="__main__":
    main()
