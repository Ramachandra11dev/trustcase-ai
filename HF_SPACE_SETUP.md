# Free Backend Deploy on Hugging Face Spaces (16 GB RAM, 2 vCPU, No Card!)

## Step 1 — Create the Docker Space (1 minute)
1. Go to **https://huggingface.co/new-space** (sign up or log in — free, no credit card).
2. Fill in:
   - **Space name:** `trustcase-ai-api`
   - **Select the Space SDK:** **Docker** → choose **Blank**
   - **Hardware:** **CPU basic · 2 vCPU · 16 GB RAM · FREE**
   - **Visibility:** **Public**
3. Click **Create Space**.

## Step 2 — Upload / Push Backend Files
Copy these 4 items from `backend/` into your new Hugging Face Space (via browser **Files → Add file** or Git):
- `backend/hf_README.md` → rename to **`README.md`** in the Space root
- `backend/Dockerfile`
- `backend/requirements.txt`
- `backend/app/` folder

*(Or tell Antigravity your HF Space URL like `https://huggingface.co/spaces/<username>/trustcase-ai-api` and we can prepare the exact 1-command push!)*

## Step 3 — Add Space Variables (Settings → Variables and secrets)
- `CORS_ORIGIN_REGEX` = `https://.*\.vercel\.app`
- `CORS_ORIGINS` = `https://<your-vercel-app>.vercel.app`
- `BROWSER_HEADLESS` = `true`
- `VERIFY_BUG_ON_FAILURE` = `true`
- `AI_PROVIDER` = `mock` *(or `gemini` + add `AI_API_KEY` as a **Secret**)*

## Step 4 — Copy Your Live Public Backend URL
Once the Space status turns **Running**, your public API URL is:
```
https://<your-hf-username>-trustcase-ai-api.hf.space
```
Verify it opens:
```
https://<your-hf-username>-trustcase-ai-api.hf.space/api/health
```
Then paste that URL back to Antigravity to wire **Vercel** (`VITE_API_BASE_URL`) and verify the complete public app end-to-end!
