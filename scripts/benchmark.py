"""Compare transcripts from any engine against the same local consented recordings."""
import argparse
import json
import statistics
import unicodedata
from pathlib import Path


def words(text):
    return unicodedata.normalize("NFC",text).casefold().split()


def distance(a,b):
    row=list(range(len(b)+1))
    for i,x in enumerate(a,1):
        next_row=[i]
        for j,y in enumerate(b,1):
            next_row.append(min(next_row[-1]+1,row[j]+1,row[j-1]+(x!=y)))
        row=next_row
    return row[-1]


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("references",type=Path)
    parser.add_argument("predictions",type=Path)
    args=parser.parse_args()
    references=json.loads(args.references.read_text())
    results=json.loads(args.predictions.read_text())
    errors=count=correct=intents=missed=fields=0
    latency={}
    for ref in references:
        actual=results[ref["id"]]
        truth=words(ref["text"])
        errors+=distance(truth,words(actual["text"]))
        count+=len(truth)
        if "intent" in ref:
            intents+=1
            correct+=actual.get("intent")==ref["intent"]
        for name,value in ref.get("fields",{}).items():
            fields+=1
            missed+=actual.get("fields",{}).get(name)!=value
        for key,value in actual.get("latency_ms",{}).items():
            latency.setdefault(key,[]).append(value)
    import math
    print(json.dumps({"utterances":len(references),"word_error_rate":errors/max(count,1),
        "correct_intents":correct,"intent_trials":intents,"field_errors":missed,"fields":fields,
        "latency_ms":{k:{"p50":statistics.median(v),"p95":sorted(v)[math.ceil(.95*len(v))-1]} for k,v in latency.items()}},indent=2))
if __name__=="__main__":
    main()
