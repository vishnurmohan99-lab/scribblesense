# ScribbleSense

A tablet web app (PWA) for a simple AI-assisted handwriting screening of children aged 6–12, using a stylus.
**It is an early screening tool, not a diagnosis.**

React + Vite + TypeScript + Tailwind · Supabase (adult login, Postgres, Storage, Edge Function) · OpenRouter (AI) · jsPDF.

## Flow (portrait, 834 x 1194 design scaled to fit the tablet)

Adult sign-in → adult setup (first name, age, hand, consent) → child home screen "Start Diagnosis"
→ warm-up tracing (not scored) → 4 exercises → "Great job!" → adult **View results** → results → Save report / Share as PDF / Retake.

The exercises follow the design prototype and adapt to the child's age:

1. **Letters** from memory (a–f at 6–7, a–z at 8–9, a–z then A–Z at 10–12)
2. **Copy** a sentence (longer for older children)
3. **Dictation** of 5 words with a speaker button and replay (age-based word lists)
4. **Tracing** a shape that depends on age (triangle, house, star, heart, arrow, lightning bolt...) with live "on the line / outside the line" feedback, a green glow, red ink where the pen leaves the line and a coverage bar

Other design features: pen colour and thickness pickers, undo and clear, colour-coded skill cards (green, amber, red, with symbols), writing samples with highlight boxes around oversized or off-baseline strokes, practice ideas, and a "not enough writing" state.

Design: ported from the ScribbleSense design file `Handwriting Prototype Portrait` (colours, fonts, layout, assets).

## 1. Run it in demo mode (no Supabase, no API credits)

Requires Node 18+.

```bash
npm install
cp .env.example .env     # DEMO_MODE=true is already set
npm run dev
```

Open the printed URL. Demo mode skips login, uses **fake AI results** (clearly labelled), and stores nothing.
A "Testing only" checkbox on the setup screen lets you draw with a finger or mouse on a desktop;
real tests accept **pen input only** (touch and palm are ignored).

## 2. Set up Supabase

1. Create a project at supabase.com. Auth → Providers: enable Email.
2. Install the CLI, then from this folder:
   ```bash
   supabase init            # creates supabase/config.toml, keeps existing folders
   supabase login
   supabase link --project-ref YOUR-PROJECT-REF
   supabase db push         # runs supabase/migrations/*.sql
   ```
   The migration creates `children`, `assessments`, `task_samples`, `ai_results`, turns on **Row Level Security**
   (each adult sees only their own rows) and a private `task-images` storage bucket with owner-only policies.
3. Put `SUPABASE_URL` and `SUPABASE_ANON_KEY` (Project settings → API) in `.env`, and set `DEMO_MODE=false`.

## 3. Deploy the Edge Function (the only place AI is called)

```bash
supabase secrets set OPENROUTER_API_KEY=sk-or-... AI_MODEL=google/gemini-2.5-flash
supabase functions deploy analyse
```

- The API key lives only in Supabase secrets, never in the app bundle.
- `AI_MODEL` is any OpenRouter vision-capable model id. Change it with `supabase secrets set AI_MODEL=...` (no redeploy needed for secrets in most setups; redeploy if the change doesn't apply).
- To switch provider, edit `callModel()` in `supabase/functions/analyse/index.ts`. Nothing else changes.
- JWT verification is on, so only signed-in adults can call it. The function validates the JSON, retries once, then returns an error that the app shows as a friendly message.
- All task images (resized to about 1 megapixel, PNG) and the stroke metrics go in **one** request. The child's name is never sent.

## 4. Deploy the app

```bash
npm run build            # outputs dist/
```

Host `dist/` on any HTTPS static host (Vercel, Netlify, Cloudflare Pages, Supabase-adjacent hosting).
Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `DEMO_MODE=false` as build-time environment variables on the host.
Open it on the tablet, then **Add to Home Screen** (iPad: Share → Add to Home Screen; Android: install prompt) to install the PWA.
HTTPS is required for the PWA and for speech.

## Privacy (UK GDPR / ICO Children's Code)

- Stored: first name, age, writing hand, consent timestamp, task images, calculated metrics, AI results. No surnames, no raw pen strokes.
- Children never log in; only adults do. RLS isolates each adult's data; images are in a private bucket.
- Consent checkbox on setup. "Delete this child's data" (Saved children list on the setup screen, and on the results screen after saving) removes the child, all assessments, results and stored images.
- Reports are only stored when the adult taps **Save report**.
- You are the data controller: add a privacy notice, complete a DPIA, and check your Supabase region and the OpenRouter/model provider's data terms before using this with real children.

## What is calculated in code (no AI)

Per task and overall: writing time, letters per minute (estimated by clustering strokes into glyphs), number/length of pauses
(a pause is no pen movement for 2 s or more), average pressure and pressure variation, pen tilt, and a 0–100 stroke steadiness index
(how far points stray from a smoothed path). Pressure and tilt depend on the stylus; where the hardware reports none, the app says so.
These measures are heuristics for screening, not clinical measures.

## Project layout

```
src/lib/metrics.ts      stroke metrics        src/components/WritingCanvas.tsx   pen-only canvas
src/lib/tasks.ts        task definitions      src/screens/*                      setup, tasks, finish, results
src/lib/analyse.ts      client for the AI     supabase/functions/analyse         Edge Function
src/lib/pdf.ts          jsPDF report          supabase/migrations                SQL + RLS + storage
```

## Not done / to check on a real device

- Typecheck and build pass and the demo flow works in a desktop browser (mouse testing mode). Still to try on an iPad with Apple Pencil and an Android tablet with a stylus.
- Highlight boxes on the samples come from simple size/baseline rules on the stroke data, not from the AI.
- Offline use covers the app shell only; results need a connection.
