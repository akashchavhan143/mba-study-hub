# MBA Study Hub

Dynamic React + Ant Design + Supabase-ready MBA study portal with JSON fallback.

## Quick start

1. Install Node.js 20+.
2. Copy `.env.example` to `.env`.
3. Keep `VITE_DATA_SOURCE=JSON` for the zero-backend demo.
4. Run `npm install` then `npm run dev`.

## Supabase mode

Set:

```env
VITE_DATA_SOURCE=SUPABASE
VITE_ENABLE_JSON_FALLBACK=true
VITE_SUPABASE_URL=your-project-url
VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
VITE_SHOW_LOGIN_REGISTER=true
```

The Admin navigation tab appears only after sign-in. Set `VITE_SHOW_LOGIN_REGISTER=false` to hide the Login / Register navigation link; the `/auth` route remains available directly. Both options require rebuilding/restarting the frontend after changing environment values.

The frontend uses `dataService.js` and never calls Supabase directly from pages. If Supabase reads fail and fallback is enabled, the JSON dataset is used.

### Suggested Supabase tables

- semesters: id, name, code, description, display_order, is_active
- subjects: id, semester_id, code, name, description, icon, display_order, is_active
- units: id, subject_id, unit_number, title, description, topics (text array), display_order
- questions: id, unit_id, topic, question, question_type, answer, difficulty, marks
- study_resources: id, unit_id, resource_type, title, content, display_order

`notes` is retained in the SQL schema only for old data compatibility; the current app stores notes as `study_resources` rows with `resource_type='NOTE'`.

See `src/data/fallback/` for the JSON shape.

## Architecture

React UI -> dataService -> SupabaseProvider OR JsonProvider.

Change only `VITE_DATA_SOURCE` to switch providers. JSON is read-only fallback; admin writes should target Supabase.
