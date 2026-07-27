# RiskLens web UI

React + TypeScript + Tailwind single-page app for the RiskLens API. Generated from
[`docs/AI_STUDIO_PROMPT.md`](../docs/AI_STUDIO_PROMPT.md), then wired to the live backend.

See [UI_OVERVIEW.md](UI_OVERVIEW.md) for a screen-by-screen description.

## Running it

The UI needs the API. From the repository root:

```bash
make serve                 # FastAPI on http://localhost:8000
```

Then, in a second terminal:

```bash
cd web
cp .env.example .env       # VITE_API_BASE_URL=http://localhost:8000
npm install
npm run dev                # http://localhost:3000
```

`http://localhost:3000` is in the API's default CORS allowlist. Serving the UI from anywhere else
means setting the origin on the API:

```bash
RISKLENS_CORS_ORIGINS="https://risklens.example.com" make serve
```

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on :3000 |
| `npm run build` | Production bundle into `dist/` |
| `npm run lint` | `tsc --noEmit` typecheck |
| `npm run preview` | Serve the built bundle |

## The contract to preserve

**No clinical knowledge lives in this codebase.** Field names, labels, units, valid ranges,
dropdown options and help text all arrive from `GET /api/v1/conditions`, and
[`DynamicForm.tsx`](src/components/DynamicForm.tsx) renders whatever it is handed.

A hardcoded `"Glucose"` or a hardcoded `max={300}` in a component is a bug, not a shortcut — it
means the next edit to `src/risklens/features.py` silently desynchronises the form from the model.
Adding a feature on the backend must make it appear here with no frontend change.

Check what the UI is coding against:

```bash
curl -s localhost:8000/api/v1/conditions | python -m json.tool | head -60
```

## Offline fallback

If the API is unreachable, [`lib/api.ts`](src/lib/api.ts) falls back to `lib/mockData.ts` so the
interface is still explorable, and the navbar switches its badge from **API Live** to **Mock**.

`MOCK_METRICS` is generated from `models/*.metrics.json`, so the offline demo shows the real
shipped figures rather than invented ones. Regenerate it after retraining — otherwise the fallback
will quietly disagree with the API it is standing in for.

## Notes

- `src/types/api.ts` mirrors the backend response schemas; `src/lib/api.ts` holds every fetch call.
- Charts are Recharts. The threshold gauge and contributions chart are hand-built SVG/flex.
- Theme follows `prefers-color-scheme` with a manual toggle persisted to `localStorage`.
- The API base URL can be overridden at runtime from the navbar, stored in `localStorage`.
