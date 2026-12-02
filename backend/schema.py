from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Segment(Strict):
    start: float = Field(ge=0)
    end: float = Field(ge=0)
    text: str = Field(min_length=1)
    uncertain: bool = False


class Item(Strict):
    kind: Literal["medicine", "exercise", "warning", "restriction", "followup"]
    action: Literal["add", "change", "stop"]
    source: int = Field(ge=0)
    label: str
    instruction: str
    dose: str = ""
    times: list[str] = Field(default_factory=list)
    weekdays: list[int] = Field(default_factory=list)
    sets: int | None = Field(default=None, gt=0)
    reps: int | None = Field(default=None, gt=0)
    holdSeconds: float | None = Field(default=None, ge=0)
    maxRangeDegrees: float | None = Field(default=None, ge=0)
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
