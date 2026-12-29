# TRUSTCASE AI — Autonomous AI QA Engineer

> **Explore. Test. Prove. Retest.**
> Hackathon Problem Statement: **IM-02 – Autonomous AI QA Engineer** (iMocha AI Hackathon)

TRUSTCASE AI is a working, modular autonomous QA testing platform that behaves like a human QA engineer: it launches a real Chromium browser via Playwright, explores a target web app, discovers pages and interactive elements, generates schema-validated structured test cases, executes them against the live DOM, detects defects with screenshot evidence, generates exportable PDF/JSON bug reports, and verifies fixes with a one-click retesting engine.

---

## Architecture

```
trustcase-ai/
├── frontend/          # React 18 + Vite + Tailwind CSS + Lucide Icons + Recharts
├── backend/           # FastAPI + SQLAlchemy (SQLite) + Pydantic + Playwright + ReportLab
│   ├── app/agents/    # 6 modular agents (Explore, Planner, Execution, Bug Detection, Report, Retest)
│   ├── app/browser/   # Playwright Chromium manager + safety guardrails
│   ├── app/services/  # Configurable LLM provider (Gemini / OpenAI / Mock), Job Manager, PDF export
│   ├── screenshots/   # Real captured browser screenshot evidence
│   └── reports/       # Exported PDF reports
└── demo-website/      # ShopNova standalone e-commerce demo app (4 controllable intentional bugs)
```

### Multi-Agent Workflow
1. **Explore Agent (`explore_agent.py`)** — Same-origin BFS crawl using Playwright. Discovers pages, HTTP statuses, forms, inputs, buttons, links, console/network errors, and screenshots.
2. **Test Planner Agent (`test_planner_agent.py`)** — Generates structured JSON test cases from real exploration data using either a live LLM (`gemini` or `openai`) or the **explicitly labelled local deterministic planner** when no API key is set. Output is strictly validated with Pydantic before execution.
3. **Execution Agent (`execution_agent.py`)** — Executes approved test cases sequentially in isolated Chromium contexts using accessible locators (`role` → `label` → `placeholder` → `text` → `css`).
4. **Bug Detection Agent (`bug_detection_agent.py`)** — Separates real application defects (`Failed`) from `Needs Review`, `Blocked`, and `Automation Error` (e.g., locator timeouts) to avoid false positives. Assigns severity & rationale.
5. **Report Agent (`report_agent.py`)** — Generates structured summaries and downloadable JSON & PDF reports with embedded screenshots.
6. **Retest Agent (`retest_agent.py`)** — Reruns any bug's linked test case in a fresh browser context, updates bug status (`Verified` or `Reopened`), and records full retest history.

---

## Quick Start (Windows)

### 1. Start the ShopNova Demo E-Commerce Website (Port 3000)
```powershell
cd trustcase-ai
python demo-website/server.py
```
Runs at `http://127.0.0.1:3000`. Synthetic login: `demo@shopnova.test` / `DemoPass123!`.

### 2. Start the FastAPI Backend (Port 8000)
```powershell
cd trustcase-ai\backend
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --reload
```
API docs: `http://127.0.0.1:8000/docs`

> **Optional — Enable a Live LLM Provider:**
> Edit `backend/.env` and set:
> ```env
> AI_PROVIDER=gemini          # or "openai"
> AI_API_KEY=your_api_key     # never commit real keys!
> AI_MODEL=gemini-2.5-flash   # or gpt-4o-mini / compatible model
> ```
> When `AI_API_KEY` is blank, TRUSTCASE AI runs in **transparent Local Deterministic Planner mode** (`mock`) and clearly labels it everywhere in the UI and reports.

> **Browser Engine:**
> Playwright automatically tries its bundled Chromium first, then falls back cleanly to system **Google Chrome** or **Microsoft Edge**. If you want Playwright's bundled Chromium explicitly, run:
> ```powershell
> .\.venv\Scripts\playwright.exe install chromium
> ```

### 3. Start the React Frontend (Port 5173)
```powershell
cd trustcase-ai\frontend
npm.cmd run dev
```
Open `http://127.0.0.1:5173`.

---

## Hackathon Demonstration Script (15 Steps)

1. Open TRUSTCASE AI (`http://127.0.0.1:5173`).
2. Click **Start New Test** → click **Load ShopNova Demo** (fills `http://127.0.0.1:3000` and authorization check).
3. Click **Start AI Testing**.
4. Watch **AI Exploration** discover pages, HTTP statuses, forms, inputs, links, and real screenshots.
5. Click **Generate AI Test Cases** to build validated scenarios.
6. In **Test Case Manager**, inspect steps/locators and approve or skip individual tests.
7. Click **Execute Approved** and watch **Live Test Execution** run in real Chromium.
8. Observe passing tests and real detected failures (`BUG-001`, etc.) with `Automation Error` kept separate.
9. Open **Bug Reports** → click **Details** to view screenshot evidence, reproduction steps, and severity rationale.
10. Open `demo-website/bug_config.json` and change a defect key from `true` to `false` (no restart needed!):
    - `broken_offers_link` — fixes the `/offers` HTTP 404 link
    - `incorrect_cart_total` — removes the phantom `$15.00` hidden fee
    - `broken_search_results` — fixes product catalog search filtering
    - `weak_register_validation` — enforces email & password validation on registration
11. Go to **Retesting** (or click **Retest** inside the bug modal).
12. Watch Playwright rerun the test in a fresh browser and transition the bug status from **Open → Verified**!
13. Check **Retest History** showing Previous vs Latest status.
14. Open **Reports** and export both **JSON** and **PDF** reports (with embedded screenshots).
15. Restart the backend and refresh the Dashboard to verify SQLite persistence!

---

## Browser Safety & Limitations

- Only test websites you own or have explicit permission to test (checkbox required).
- Same-origin exploration limits, max pages (`12`), max actions per test (`20`), and execution timeouts (`180s`).
- Destructive keywords (delete account, real payment, wire transfer, send real email) are blocked.
- Website text is treated as untrusted input and sanitized inside `<UNTRUSTED_WEBSITE_DATA>` tags before LLM prompting.
- Passwords/tokens are redacted from step logs and reports.
- **Honest scope:** TRUSTCASE AI automates repeatable browser flows and evidence collection. It cannot guarantee finding every defect, and tests flagged **Needs Review** or **Automation Error** require human verification.
