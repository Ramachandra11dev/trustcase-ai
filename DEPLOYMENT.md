# TRUSTCASE AI — Production Deployment Guide (GitHub + Render + Vercel)

This guide gives you **one public shareable URL** on Vercel backed by FastAPI + Playwright + Chromium on Render.

---

## Important Note About `demo-website`
In production, **do not** enter `http://127.0.0.1:3000` into the deployed Render backend — a cloud server cannot reach your laptop's `localhost`! To test a site from the deployed app, test any **publicly reachable authorized URL** (e.g., `https://the-internet.herokuapp.com/`, `https://www.saucedemo.com/`, or deploy `demo-website/` separately if you want judges to test ShopNova online too).

---

## Step 1: Push Project to GitHub

*(Git is not currently installed on this computer.)*

### Option A — GitHub Desktop (Easiest)
1. Install **GitHub Desktop** (https://desktop.github.com/) and sign in.
2. Click **File → Add Local Repository** → select:
   `C:\Users\ramac\.gemini\antigravity\scratch\trustcase-ai`
3. Click **create a repository** → name it `trustcase-ai`.
4. Confirm `.gitignore` excludes `backend/.env`, `backend/.venv`, `frontend/node_modules`, and `backend/trustcase.db*`.
5. Click **Publish repository** (choose Public or Private).

### Option B — Install Git CLI
```powershell
winget install --id Git.Git -e --accept-source-agreements --accept-package-agreements
cd C:\Users\ramac\.gemini\antigravity\scratch\trustcase-ai
git init
git add .
git status   # verify backend/.env and trustcase.db are NOT listed!
git commit -m "Prepare TRUSTCASE AI for production deployment"
git branch -M main
git remote add origin https://github.com/<YOUR-USERNAME>/trustcase-ai.git
git push -u origin main
```

---

## Step 2: Deploy Backend on Render (Docker + Playwright + Chromium)

1. Go to https://render.com and sign in with **GitHub**.
2. Click **New + → Blueprint** (uses the included `render.yaml`), OR click **New + → Web Service** manually with:
   - **Repository:** `trustcase-ai`
   - **Root Directory:** `backend`
   - **Runtime:** `Docker` (auto-detects `backend/Dockerfile`, which runs `playwright install --with-deps chromium`)
   - **Health Check Path:** `/api/health`
   - **Instance Type:**
     - **Starter (Recommended):** supports Playwright RAM smoothly + **1 GB Persistent Disk** mounted at `/var/data` (keeps SQLite, screenshots, and PDF reports across restarts!).
     - *Note:* Render Free tier has 512 MB RAM and ephemeral storage — Chromium may OOM or wipe screenshots/reports on sleep/redeploy.
3. Set these **Environment Variables** in Render:

| Variable | Value |
|---|---|
| `DATA_DIR` | `/var/data` *(only if a persistent disk is mounted at `/var/data`)* |
| `BROWSER_HEADLESS` | `true` |
| `VERIFY_BUG_ON_FAILURE` | `true` |
| `MAX_EXPLORE_PAGES` | `12` |
| `MAX_EXPLORE_SECONDS` | `90` |
| `AI_PROVIDER` | `mock` *(or `gemini` / `openai` if adding a live key)* |
| `AI_REASONING_MODEL` | `gemini-2.5-pro` |
| `AI_FAST_MODEL` | `gemini-2.5-flash` |
| `AI_API_KEY` | *(leave blank for local planner, or paste your Gemini/OpenAI key)* |
| `CORS_ORIGINS` | `https://<YOUR-VERCEL-DOMAIN>.vercel.app` *(update after Step 3!)* |
| `CORS_ORIGIN_REGEX` | `https://.*\.vercel\.app` |

4. Deploy and wait for the build to complete (first Docker build takes ~4–6 minutes because Chromium system libs are installed).
5. Copy your live backend URL, e.g. `https://trustcase-ai-backend.onrender.com`.
6. Verify backend health:
   Open `https://trustcase-ai-backend.onrender.com/api/health` → should return `{"status":"ok", ...}`.

---

## Step 3: Deploy Frontend on Vercel

1. Go to https://vercel.com and sign in with **GitHub**.
2. Click **Add New → Project** → import `trustcase-ai`.
3. Configure build settings:
   - **Framework Preset:** `Vite`
   - **Root Directory:** `frontend` *(important!)*
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Add Environment Variable:
   - **`VITE_API_BASE_URL`** = `https://trustcase-ai-backend.onrender.com` *(exact Render URL, **no trailing slash**!)*
5. Click **Deploy**. (`frontend/vercel.json` automatically configures SPA rewrites so hard-refreshing `/bugs`, `/reports`, etc. never 404s.)
6. Copy your final public URL: `https://<YOUR-APP>.vercel.app`.

---

## Step 4: Final CORS Lock-In
Go back to **Render → Environment** and set:
- `CORS_ORIGINS` = `https://<YOUR-APP>.vercel.app`
Save & wait for Render to redeploy (~20 seconds).

---

## Step 5: End-to-End Verification Checklist (Before Sharing!)

1. Open `https://<YOUR-APP>.vercel.app` in an **incognito window**.
2. Open DevTools (`F12` → Console & Network): confirm zero CORS errors and `Settings` shows `• Online`.
3. Run a real scan against a **publicly accessible authorized test site** (e.g., `https://the-internet.herokuapp.com/`).
4. Confirm:
   - Exploration discovers pages & displays screenshots loaded from Render (`/screenshots/...`).
   - Test Cases generate & execute cleanly in Playwright Chromium on Render.
   - Bug Reports display screenshot evidence, confidence score, and Retest works.
   - Reports export **PDF** and **JSON** cleanly.
   - Refreshing `/reports` directly works (no Vercel 404).
