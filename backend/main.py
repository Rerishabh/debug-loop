import os

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from ai_adapter import adapt_sprint
from schemas import MutatorOutput, TelemetryInput

load_dotenv()

app = FastAPI(title="DEBUG LOOP AI Adapter", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$|^https://.*\.vercel\.app$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health() -> dict[str, object]:
    return {
        "status": "ok",
        "groq_configured": bool(os.getenv("GROQ_API_KEY", "").strip()),
        "gemini_configured": bool(os.getenv("GEMINI_API_KEY", "").strip()),
    }


@app.post("/api/adapt", response_model=MutatorOutput)
async def adapt(telemetry: TelemetryInput) -> MutatorOutput:
    return await adapt_sprint(telemetry)
