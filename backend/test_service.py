from fastapi.testclient import TestClient
import pytest
from . import service
from .schema import Extraction, Segment


@pytest.fixture
def client(monkeypatch, tmp_path):
    monkeypatch.setenv("STATE_DIR", str(tmp_path))
    monkeypatch.setenv("ELDER_ACCESS_KEY", "test-only")
    monkeypatch.setenv("COMMAND_MODEL", "")
    return TestClient(service.app)


elder = {"Authorization":"Bearer test-only"}


def test_bundled_malayalam_prompt_decodes_with_whisper():
    from faster_whisper.audio import decode_audio
    samples = decode_audio(str(service.ROOT / "assets/audio/reminder.wav"))
    assert samples.size > 1600


def test_pairing_consent_revision_and_revocation(client):
    assert client.get("/snapshot").status_code == 401
    code = client.post("/sharing",headers=elder).json()["code"]
    token = client.post("/pair",json={"code":code}).json()["token"]
    assert client.post("/pair",json={"code":code}).status_code == 403
    caregiver = {"Authorization":"Bearer "+token}
    snapshot = {"revision":1,"drafts":[{"id":"d"}],"active":[],"events":[]}
    assert client.put("/snapshot",headers=elder,json=snapshot).is_success
    assert client.get("/snapshot",headers=caregiver).json() == snapshot
    review = {"revision":0,"draftId":"d","item":{"id":"d"}}
    assert client.post("/reviews",headers=caregiver,json=review).status_code == 409
    review["revision"] = 1
    assert client.post("/reviews",headers=caregiver,json=review).is_success
    assert len(client.get("/reviews",headers=elder).json()) == 1
    assert client.delete("/sharing",headers=elder).is_success
    assert client.get("/snapshot",headers=caregiver).status_code == 401


def test_visit_returns_source_linked_draft(client,monkeypatch):
    monkeypatch.setattr(service,"transcribe",lambda *_:[Segment(start=0,end=1,text="mock")])
    async def extract(*_):
        return Extraction(summary="mock",items=[dict(kind="medicine",action="add",source=0,label="Demo",instruction="mock")])
    monkeypatch.setattr(service,"extract",extract)
    data=client.post("/visit",headers=elder,files={"audio":("visit.m4a",b"fixture")}).json()
    item=data["items"][0]
    assert data["segments"][item["source"]]["text"] == "mock"
    assert item["dose"] == "" and item["needsReview"]


def test_voice_rejects_bad_key(client):
    from starlette.websockets import WebSocketDisconnect
    with client.websocket_connect("/speech") as ws:
        ws.send_json({"key":"unknown","language":"ml"})
        with pytest.raises(WebSocketDisconnect): ws.receive_json()


def test_voice_final_command(client,monkeypatch):
    import base64
    monkeypatch.setattr(service,"transcribe",lambda *_:[Segment(start=0,end=1,text="കഴിച്ചു")])
    with client.websocket_connect("/speech") as ws:
        ws.send_json({"key":"test-only","language":"ml"})
        ws.send_json({"pcm":base64.b64encode(b"\x00\x20"*1600).decode()})
        ws.send_json({"done":True})
        assert ws.receive_json() == {"text":"കഴിച്ചു","final":True}


def test_exercise_report_uses_local_model(client, monkeypatch):
    async def report(*_):
        return '{"forElder":"നന്നായി ചെയ്തു","forClinician":"6 reps; best angle 74 degrees"}'
    monkeypatch.setattr(service, "chat", report)
    response = client.post("/exercise/report", headers=elder, json={
        "language": "ml", "exercise": "knee-extension", "reps": 6,
        "bestAngle": 74, "formScore": 0.82, "trackingLosses": 1,
    })
    assert response.is_success
    assert response.json()["forClinician"].startswith("6 reps")
