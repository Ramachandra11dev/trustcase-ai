---
title: TRUSTCASE AI Backend
emoji: 🛡️
colorFrom: blue
colorTo: purple
sdk: docker
app_port: 7860
pinned: false
---

# TRUSTCASE AI — Backend API

FastAPI + Playwright Chromium backend for **TRUSTCASE AI** (*Explore. Test. Prove. Retest.*).

- Health Check: `/api/health`
- Interactive Docs: `/docs`
- Source Repository: https://github.com/Ramachandra11dev/trustcase-ai

## Required / Optional Space Secrets & Variables
Set these in **Space Settings → Variables and secrets**:

- `BROWSER_HEADLESS` = `true`
- `VERIFY_BUG_ON_FAILURE` = `true`
- `CORS_ORIGIN_REGEX` = `https://.*\.vercel\.app`
- `CORS_ORIGINS` = `https://<your-vercel-app>.vercel.app`
- `AI_PROVIDER` = `mock` *(or `gemini` / `openai`)*
- `AI_API_KEY` = *(add as a **Secret** only if using a live LLM key)*
