from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Segment(Strict):
    start: float = Field(ge=0)
    end: float = Field(ge=0)
    text: str = Field(min_length=1)


class Item(Strict):
    kind: Literal["medicine", "exercise", "warning", "restriction", "followup"]
    action: Literal["add", "change", "stop"]
    source: int = Field(ge=0)
    label: str
    instruction: str
    dose: str = ""
    times: list[str] = Field(default_factory=list)
    startDate: str = ""
    endDate: str = ""
    catalogue: str = ""
    needsReview: bool = True


class Extraction(Strict):
    summary: str
    items: list[Item]


class Review(Strict):
    revision: int = Field(ge=0)
    draftId: str
    item: dict
    target: str = ""


class Snapshot(Strict):
    revision: int = Field(ge=0)
    active: list[dict]
    drafts: list[dict]
    events: list[dict]
