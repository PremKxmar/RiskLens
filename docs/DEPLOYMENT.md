# Deploying to Render

Two free services, no Blueprint and no card required:

| Service | Type | Serves |
|---|---|---|
| `risklens-api` | Web Service | The FastAPI backend |
| `risklens-web` | Static Site | The React UI |

There is a deliberate ordering: the frontend needs the backend's URL at **build** time, and the
backend needs the frontend's URL for CORS. So deploy the API, then the site, then come back and
set one variable on the API.

---

## 1. Backend — Web Service

**New → Web Service**, connect `PremKxmar/RiskLens`, then:

| Setting | Value |
|---|---|
| Name | `risklens-api` |
| Language | `Python 3` |
| Branch | `main` |
| Root Directory | *(leave blank)* |
| Build Command | `pip install .` |
| Start Command | `uvicorn risklens.api.main:app --host 0.0.0.0 --port $PORT` |
| Instance Type | `Free` |
| Health Check Path | `/api/v1/health` |

### Environment variables

| Key | Value |
|---|---|
| `RISKLENS_ROOT` | `/opt/render/project/src` |
| `RISKLENS_CORS_ORIGINS` | *(set in step 3)* |

**`RISKLENS_ROOT` is not optional.** `config.py` resolves `models/` relative to the package's own
`__file__`. `pip install .` copies the package into `site-packages`, so without this variable the
model directory resolves to something like `/opt/render/project/src/.venv/lib/python3.11/models`,
which does not exist. The service will start, and then report every model as unavailable.

`/opt/render/project/src` is where Render checks out the repository. If a future Render change
moves it, `RISKLENS_ROOT=.` also works, since the start command runs from the repo root.

Python version comes from the committed `.python-version` (3.11.9). Don't set `PYTHON_VERSION`
as well — it would override the file and the two could disagree.

### Verifying

First deploy takes 3–5 minutes, mostly compiling nothing and downloading numpy/scipy/scikit-learn
wheels. When it goes live:

```bash
curl https://risklens-api.onrender.com/api/v1/health
```

Every model must report `"loaded": true`. If they report `false`, `RISKLENS_ROOT` is wrong — check
it before looking anywhere else.

Interactive docs land at `https://risklens-api.onrender.com/docs`.

---

## 2. Frontend — Static Site

**New → Static Site**, same repository:

| Setting | Value |
|---|---|
| Name | `risklens-web` |
| Branch | `main` |
| Root Directory | `web` |
| Build Command | `npm ci && npm run build` |
| Publish Directory | `dist` |

If the build fails with "publish directory not found", set it to `web/dist` instead — Render has
resolved this relative to the repo root rather than the root directory at various points.

### Environment variable

| Key | Value |
|---|---|
| `VITE_API_BASE_URL` | `https://risklens-api.onrender.com` |

Vite inlines `VITE_*` variables into the bundle **at build time**, not at runtime. Changing this
later requires a redeploy — "Clear build cache & deploy" — not just a restart.

### Rewrite rule — required

The app uses `BrowserRouter`, so `/model/diabetes` must be served `index.html` rather than looked
up as a file. Under **Redirects/Rewrites** add:

| Source | Destination | Action |
|---|---|---|
| `/*` | `/index.html` | `Rewrite` |

Without this the home page works and every deep link, refresh, and shared URL returns 404. Make
sure the action is **Rewrite**, not Redirect.

---

## 3. Back to the backend — CORS

The API only answers browsers from origins it has been told about. On `risklens-api`, set:

| Key | Value |
|---|---|
| `RISKLENS_CORS_ORIGINS` | `https://risklens-web.onrender.com` |

Use the exact origin — scheme included, no trailing slash. Saving the variable triggers a redeploy.

Until this is set, the UI loads but every API call fails in the browser with a CORS error, and the
navbar badge falls back to **Mock**. That is the symptom to look for.

---

## Free tier behaviour worth knowing

**The API sleeps.** Render spins down free web services after 15 minutes of inactivity. The next
request takes roughly 50 seconds while it wakes. The UI has no fetch timeout, so it waits rather
than erroring — the first page load after idle just feels slow. If you are demoing this to someone,
open the API health URL a minute beforehand to warm it.

**The static site does not sleep.** It is CDN-served, so the UI itself is always instant. Only data
loading is affected.

**Memory.** The API idles around 215 MB with all three models loaded, against a 512 MB limit.
Comfortable, but do not add a fourth heavy dependency without re-checking.

**Deploys are automatic** on push to `main` for both services.

---

## Troubleshooting

| Symptom | Cause |
|---|---|
| `/health` reports `"loaded": false` for every model | `RISKLENS_ROOT` unset or wrong |
| Navbar shows **Mock**, no data anywhere | `RISKLENS_CORS_ORIGINS` missing, wrong scheme, or has a trailing slash |
| Home page fine, `/model/heart` 404s on refresh | Rewrite rule missing, or set to Redirect instead of Rewrite |
| UI calls `localhost:8000` in production | `VITE_API_BASE_URL` was not set at build time — redeploy with cache cleared |
| First request after a while takes ~50s | Free tier cold start, expected |
| `AttributeError: 'SimpleImputer' object has no attribute '_fill_dtype'` | scikit-learn resolved outside the pinned range; the pin in `pyproject.toml` was bypassed |

---

## Alternative: deploy the backend from the Dockerfile

Render can build the repository's `Dockerfile` instead — choose **Docker** as the language and
leave build/start commands blank. The image already sets `RISKLENS_ROOT` and `RISKLENS_MODELS_DIR`,
so no path variables are needed; you still need `RISKLENS_CORS_ORIGINS`.

This pins the Python version and the whole dependency set exactly as tested in CI, at the cost of
slower builds on the free tier. The `pip install .` route above is faster to iterate on.
