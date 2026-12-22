from pydantic import BaseModel, Field


class TelemetryInput(BaseModel):
    sprint: int = Field(ge=1)
    cleared: bool
    ship_progress: float = Field(ge=0.0, le=100.0)
    focus_remaining: float = Field(ge=0.0, le=100.0)
    pings_hit: int = Field(ge=0)
    bugs_hit: int = Field(ge=0)
    deep_focus_uses: int = Field(ge=0)
    avg_move_speed: float = Field(ge=0.0)


class MutatorOutput(BaseModel):
    callout: str = Field(min_length=4, max_length=240)
    mutator_name: str = Field(min_length=2, max_length=48)
    ping_spawn_multiplier: float = Field(ge=0.65, le=1.85)
    bug_spawn_multiplier: float = Field(ge=0.65, le=1.85)
    focus_drain_multiplier: float = Field(ge=0.7, le=1.75)
    context_switch_penalty_sec: float = Field(ge=0.8, le=3.0)
    provider: str = Field(min_length=2, max_length=64)
