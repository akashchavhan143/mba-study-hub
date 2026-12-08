# MBA Study Hub

Dynamic React + Ant Design + Supabase-ready MBA study portal with JSON fallback.

## Quick start

1. Install Node.js 20+.
2. Copy `.env.example` to `.env`.
3. Keep `JSON` for the zero-backend demo.
4. Run `npm install` then `npm run dev`.

## Supabase mode

Set:

```env
VITE_DATA_SOURCE=SUPABASE
VITE_ENABLE_JSON_FALLBACK=true
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
VITE_SHOW_LOGIN_REGISTER=true
```

The Admin tab is shown only to users with the `admin` role. Set `VITE_SHOW_LOGIN_REGISTER=false` to hide the Login / Register navigation link; direct `/auth` and `/admin` routes remain protected. Restart the Vite server after changing environment values.

Run `supabase-schema.sql` in the Supabase SQL Editor. It creates the tables, role bootstrap trigger, moderation fields, and RLS policies. New accounts receive the `user` role. To grant the first admin, sign up with that email, then run this in SQL Editor:

The Admin **Users** tab reads the protected `user_profiles` projection, synchronized from Supabase Auth (email, display name, and registration phone). Re-run the schema after pulling updates to create/backfill that table and install its sync trigger.

For password recovery, add your deployed `/auth?mode=reset` URL (and local development equivalent) to Supabase **Authentication → URL Configuration → Redirect URLs**.

```sql
update public.user_roles ur
set role = 'admin'
from auth.users u
where u.id = ur.user_id and u.email = 'your-admin@example.com';
```

Signed-in normal users can submit Notes, Formulas, Examples, Numericals, and Questions from **Contribute**. Submissions are private and `PENDING` until an admin approves them. Users can edit/delete their own pending items. Rejected items stay private to their submitter and admins; admins may add a rejection reason.

RLS is the access-control boundary. The UI role check only controls navigation. Avoid disabling RLS or adding broad `authenticated` write policies to content tables.

### Suggested Supabase tables

- semesters: id, name, code, description, display_order, is_active
- subjects: id, semester_id, code, name, description, note, icon, display_order, is_active
- units: id, subject_id, unit_number, title, description, topics (text array), display_order
- questions: id, unit_id, topic, question, question_type, answer, difficulty, marks, status, submitted_by, rejection_reason, reviewed_by, reviewed_at
- study_resources: id, unit_id, resource_type, title, content, display_order, status, submitted_by, rejection_reason, reviewed_by, reviewed_at
- unit_short_notes: unit_id (primary key), content (Markdown), updated_by, created_at, updated_at. The unit foreign key connects each single note to its subject and semester.
- study_notes: uploaded file metadata (semester_id required; subject_id and unit_id optional; title required; file_name, storage_path, mime_type, file_size, status, created_by). Binary files live in the private `study-materials` bucket.
- user_roles: user_id, role (`user` or `admin`)
- user_profiles: Auth-synchronized email, display name, phone number, and account creation time. RLS lets users read their own profile and admins read the directory.

`notes` is retained in the SQL schema only for old data compatibility; the current app stores notes as `study_resources` rows with `resource_type='NOTE'`.

Admins can preview a pending submission before deciding to approve, reject, or delete it. Unit short notes are a separate admin-managed Markdown record, limited by the database to one per unit; students can read the rendered note on that unit's detail page.

The **Study Materials** admin tab uploads multiple files per batch and supports editing metadata or replacing a file. Signed-in users can browse and download approved files from **Materials**. The `study_notes` table and private Storage object policies enforce admin-only writes and approved-only reads; both the UI and bucket limit uploads to 20 MB and the supported document/image extensions.

See `src/data/fallback/` for the JSON shape.

## Architecture

React UI -> dataService -> SupabaseProvider OR JsonProvider.

Change only `VITE_DATA_SOURCE` to switch providers. JSON is a read-only demo; submissions and admin changes require Supabase.
