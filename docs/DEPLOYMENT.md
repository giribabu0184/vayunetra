# Deploying VayuNetra to Render (Backend) + Vercel (Frontend)

This guide covers deploying **VayuNetra** on free-tier cloud hosting:
- **Backend (FastAPI + ML + Conformal + SQLite):** Render Web Service (`render.yaml`)
- **Frontend (React + TypeScript + Vite):** Vercel (`frontend/vercel.json`)

---

## Step 1: Push Project to GitHub

From `c:\Users\girib\OneDrive\Desktop\vayunethra`:

```powershell
git init
git add .
git status
# Confirm backend/.env, frontend/.env, backend/vayunethra.db, and node_modules are NOT listed
git commit -m "Initial VayuNetra full-stack deployment setup"
git branch -M main
git remote add origin https://github.com/<YOUR_USERNAME>/vayunethra.git
git push -u origin main
```

> **Security check:** `.gitignore` excludes `backend/.env`, `frontend/.env`, and `*.db`, so your `OPENAQ_API_KEY` will never be pushed to GitHub.

---

## Step 2: Deploy the Backend on Render

1. Sign in to [Render](https://render.com) with your GitHub account.
2. Click **New +** → **Blueprint** (recommended) and select your `vayunethra` repository.
   - Render automatically reads [`render.yaml`](../render.yaml):
     - **Root Directory:** `backend`
     - **Build Command:** `pip install -r requirements-render.txt` *(installs lightweight CPU-only PyTorch `2.6.0+cpu` so it fits comfortably on Render Free Tier)*
     - **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
     - **Health Check:** `/api/health`
3. When prompted for `OPENAQ_API_KEY` (marked `sync: false`), paste your OpenAQ v3 API key (or leave blank to run in `MIXED`/`SYNTHETIC` mode).
4. Wait for the first deploy to finish and copy your backend URL, e.g.:
   `https://vayunethra-api.onrender.com`
5. Verify it works by opening:
   `https://vayunethra-api.onrender.com/api/health`

> **Free-tier notes:**
> - Render Free Web Services sleep after 15 minutes of inactivity; the first request after sleep takes ~30–50 seconds to wake up.
> - Render Free Tier uses an ephemeral filesystem, so SQLite resets when the service redeploys. To persist sensor observations across redeploys, attach a Render Disk or set `DATABASE_URL` to a managed PostgreSQL database (e.g., Neon / Supabase / Render Postgres).

---

## Step 3: Deploy the Frontend on Vercel

1. Sign in to [Vercel](https://vercel.com) with your GitHub account.
2. Click **Add New...** → **Project** and import your `vayunethra` repository.
3. Configure **Project Settings**:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Open **Environment Variables** and add:
   - **Name:** `VITE_API_BASE_URL`
   - **Value:** `https://vayunethra-api.onrender.com` *(your exact Render URL from Step 2, with NO trailing slash)*
5. Click **Deploy**.
6. Once live, copy your Vercel URL (e.g. `https://vayunethra.vercel.app`).

---

## Step 4: Final CORS Verification

- `render.yaml` already includes `CORS_ORIGIN_REGEX=https://.*\.vercel\.app`, so Vercel URLs work immediately.
- If you attach a custom domain (e.g. `https://vayunethra.yourdomain.com`), add it to `CORS_ORIGINS` in the Render Dashboard → **Environment** and save.
