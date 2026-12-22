![React](https://img.shields.io/badge/React-Frontend-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-Bundler-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-Styling-06B6D4?logo=tailwindcss&logoColor=white)
![HTML5 Canvas](https://img.shields.io/badge/HTML5_Canvas-Game_Engine-E34F26?logo=html5&logoColor=white)
![Python](https://img.shields.io/badge/Python-Backend-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-API-009688?logo=fastapi&logoColor=white)
![Groq](https://img.shields.io/badge/LLM-Groq_(Primary)-F55036?logo=groq&logoColor=white)
![Gemini](https://img.shields.io/badge/LLM-Gemini_(Failover)-4285F4?logo=googlegemini&logoColor=white)
![Rule Engine](https://img.shields.io/badge/AI-Rule_Engine-8B5CF6?logo=python&logoColor=white)
![Vercel](https://img.shields.io/badge/Frontend-Vercel-000000?logo=vercel&logoColor=white)
![Render](https://img.shields.io/badge/Backend-Render-46E3B7?logo=render&logoColor=white)



# DEBUG LOOP

**Every interruption costs you. Every rushed fix creates another problem.**

A browser-based arcade-strategy game where an AI Game Master adapts the next sprint's difficulty using real gameplay telemetry.

> Built solo for the **Larpathon** hackathon (Dec 22, 2026) and submitted on [Devpost](https://devpost.com/software/debug-loop).


---

## Project Links

- **Live Demo:** https://debug-loop-psi.vercel.app
- **Backend Health Check:** https://debug-loop-api.onrender.com/api/health
- **GitHub Repository:** https://github.com/Rerishabh/debug-loop

---

## Demo Video

Watch the live-recorded 68-second walkthrough on YouTube:

[![DEBUG LOOP — AI-Adaptive 60s Sprint Game (Demo)](https://img.youtube.com/vi/Ap99ICGc-oM/maxresdefault.jpg)](https://youtu.be/Ap99ICGc-oM)

**Direct Link:** https://youtu.be/Ap99ICGc-oM

---

## Screenshots

| Start Screen | Sprint #1 Gameplay | Transition Card |
| :---: | :---: | :---: |
| ![DEBUG LOOP Start Screen](docs/screenshots/start-screen.png) | ![DEBUG LOOP Sprint #1 Gameplay](docs/screenshots/sprint-gameplay.png) | ![DEBUG LOOP Transition Card](docs/screenshots/transition-card.png) |

- **Start Screen:** Sprint `#1` HUD (`60.0s`, `0%` Ship, `100/100` Focus, `[SPACE] READY`) and the title card with the `</> TASKS`, `@ # ! PINGS`, and `[SPACE] PULSE` legend and `PLAY` button.
- **Sprint #1 Gameplay:** Active 60fps Canvas arena (`57.5s` left) showing the `>_` player cursor, Code Task rings (`worker.ts`, `auth.ts`, `cache.rs`), a `!` notification ping, and a `BUG` entity.
- **Transition Card:** `SPRINT SHIPPED` (`100% SHIPPED`) summary with Sprint `#1` telemetry (`1%` Focus Left, `20` Pings Hit, `14` Bugs Hit, `0x` Deep Focus, `71 px/s` Avg Speed), `Rule Engine` provider badge, `Tech Debt Surge` mutator callout, and before → after parameter diffs (`Pings 1.00x → 1.10x`, `Bugs 1.00x → 1.35x`, `Drain 1.00x → 1.10x`, `Penalty 1.6s → 1.8s`).

---

## Problem Statement

Developers and students constantly juggle tight shipping deadlines, nonstop chat notifications, and limited cognitive focus. Context-switching to answer pings slows momentum, while rushing through work under low focus introduces regressions and compounding technical debt.

**DEBUG LOOP** turns that everyday engineering struggle into a playable 2D arcade-strategy loop. Each 60-second sprint forces you to balance shipping code tasks against managing focus, dodging distractions, and containing regression bugs—while an AI Game Master observes your habits and mutates the rules of the next sprint.

---

## Gameplay and Controls

- **WASD / Arrow Keys:** Move your developer cursor across the arena.
- **Code Tasks (`</>`):** Stand inside a Code Task ring to compile and advance **Ship Progress**.
- **60-Second Sprint:** Reach **100% Ship Progress** before the 60-second Ship Clock expires.
- **Notification Pings (`@`, `#`, `!`):** Avoid Discord/Slack/WhatsApp-style pings—colliding with them drains **Focus** and triggers a **Context-Switch Penalty** movement slowdown.
- **Regression Bugs (`BUG`):** Avoid collisions—they reduce **Ship Progress** by 5% (and spawn faster when you rush under low Focus).
- **SPACE (Deep Focus Pulse):** Consumes **18 Focus** to emit a pulse ring that clears nearby notification pings and pushes back nearby regression bugs.
- **AI Telemetry Report:** After each sprint ends, review your telemetry summary (`focus_remaining`, `pings_hit`, `bugs_hit`, `deep_focus_uses`, `avg_move_speed`) and the AI Game Master's callout.
- **Mutator Diff Badges:** Inspect clear before-and-after parameter diffs (`Pings`, `Bugs`, `Drain`, `Penalty`) applied to the upcoming sprint.
- **ENTER:** Launch the next adapted sprint.

---

## AI Game Master and Adaptive Difficulty

Gameplay runs deterministically at 60fps on the client without blocking on network requests. Between sprints, the frontend sends compact sprint telemetry to the FastAPI backend via `POST /api/adapt`.

### Provider Chain

1. **Groq (Primary Provider):** Production-verified model: `groq:qwen/qwen3.8-27b` (following `openai/gpt-oss-20b` and `openai/gpt-oss-120b` in the adapter chain).
2. **Google Gemini (Secondary Provider):** Configured as the secondary failover provider (`gemini-2.5-flash`).
3. **Deterministic Python Rule Engine (Fallback):** Guarantees uninterrupted adaptation when API keys are missing, rate-limited, or time out.

The AI Game Master evaluates how you played (whether you cleared the sprint, rushed with low focus, absorbed too many pings, or skipped Deep Focus) and returns bounded difficulty adjustments for the next sprint:

- **`ping_spawn_multiplier`** — Scales Notification Ping spawn frequency.
- **`bug_spawn_multiplier`** — Scales Regression Bug spawn frequency.
- **`focus_drain_multiplier`** — Scales Focus lost per interruption.
- **`context_switch_penalty_sec`** — Sets the movement-slowdown duration after hitting a ping.

---

## Technology Stack

### Frontend
- React
- Vite
- TypeScript
- Tailwind CSS
- HTML5 Canvas

### Backend
- Python
- FastAPI
- Pydantic

### AI
- Groq
- Gemini
- Deterministic Python fallback

### Deployment
- Vercel (Frontend)
- Render (Backend, Singapore region)

---

## Architecture

```mermaid
flowchart TD
    FE["React + Vite + HTML5 Canvas (Vercel)"] -->|"POST /api/adapt (Sprint Telemetry)"| BE["FastAPI Backend (Render)"]
    BE -->|"1. Primary"| GROQ["Groq Primary Provider"]
    GROQ -->|"On error / timeout / 429"| GEMINI["Gemini Secondary Provider"]
    GEMINI -->|"On error / timeout / missing key"| FALLBACK["Deterministic Python Fallback"]
    GROQ -->|"Mutator JSON"| BE
    GEMINI -->|"Mutator JSON"| BE
    FALLBACK -->|"Mutator JSON"| BE
    BE -->|"Adapted Mutator Config"| FE
```

---

## API Endpoints

### `GET /api/health`
Returns backend health status and whether AI provider keys are configured.

Example response:
```json
{
  "status": "ok",
  "groq_configured": true,
  "gemini_configured": true
}
```

### `POST /api/adapt`
Receives sprint telemetry and returns validated adaptive difficulty parameters for the next sprint.

Request body:
```json
{
  "sprint": 1,
  "cleared": true,
  "ship_progress": 100,
  "focus_remaining": 24,
  "pings_hit": 3,
  "bugs_hit": 1,
  "deep_focus_uses": 2,
  "avg_move_speed": 210
}
```

Response body:
```json
{
  "callout": "You rushed under low focus (24%) — Sprint 2 spawns regression bugs faster.",
  "mutator_name": "TECH_DEBT_SURGE",
  "ping_spawn_multiplier": 1.09,
  "bug_spawn_multiplier": 1.4,
  "focus_drain_multiplier": 1.15,
  "context_switch_penalty_sec": 1.8,
  "provider": "groq:qwen/qwen3.8-27b"
}
```

---

## Local Development Setup

### Backend

1. Navigate to `backend/`:
   ```bash
   cd backend
   ```
2. Create and activate a Python virtual environment:
   ```bash
   python -m venv .venv
   # Windows PowerShell:
   .\.venv\Scripts\Activate.ps1
   # macOS / Linux:
   source .venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
5. Configure `GROQ_API_KEY` and `GEMINI_API_KEY` in `backend/.env` (optional—if omitted, the backend uses the deterministic Python fallback).
6. Start the backend server:
   ```bash
   uvicorn main:app --reload
   ```

### Frontend

1. Navigate to `frontend/`:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Configure `VITE_API_URL` to point to the backend (for example, `http://127.0.0.1:8000`; in local development, Vite also proxies `/api` requests to `http://127.0.0.1:8000` by default).
4. Start the development server:
   ```bash
   npm run dev
   ```
