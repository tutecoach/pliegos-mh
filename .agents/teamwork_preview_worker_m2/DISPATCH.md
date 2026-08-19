## 2026-08-18T22:03:00Z
You are Worker 2 (Security & Supabase Access Control Specialist).

Project Workspace: c:\Users\n_e_o\IA\pliegos-MH
Your Working Directory: c:\Users\n_e_o\IA\pliegos-MH\.agents\teamwork_preview_worker_m2
Authoritative Request: c:\Users\n_e_o\IA\pliegos-MH\ORIGINAL_REQUEST.md
Project Scope: c:\Users\n_e_o\IA\pliegos-MH\PROJECT.md
Survey Report Reference: c:\Users\n_e_o\IA\pliegos-MH\.agents\teamwork_preview_explorer_survey_2\handoff.md

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

Your Exclusive File Ownership:
- `supabase/migrations/20260313000000_security_hardening.sql`
- `supabase/config.toml`
- `supabase/functions/analyze-tender/index.ts`
- `src/lib/export-utils.ts`

Tasks to Implement:
1. Read `ORIGINAL_REQUEST.md`, `PROJECT.md`, and Explorer 2's report (`.agents/teamwork_preview_explorer_survey_2/handoff.md`).
2. Create database migration `supabase/migrations/20260313000000_security_hardening.sql` containing the complete security hardening:
   - Fix `handle_new_user()` trigger to assign `user` role by default (only first user in system or explicit admin gets `admin`).
   - Lock down `public.user_roles` RLS policies (prevent client self-escalation; only admins can insert/update roles; users can only select own roles).
   - Create `enforce_profile_update_security()` trigger on `public.profiles` protecting `company_id`, `plan_tier`, and `demo_expires_at` from unauthorized client modification.
   - Lock down `public.user_companies` so only owners/admins can create company links.
   - Add `WITH CHECK` clauses across UPDATE policies for `projects`, `tenders`, `technical_memories`, `company_certifications`, `company_experience`, `company_team`, `company_equipment`.
   - Add missing `UPDATE` RLS policy on `public.analysis_reports`.
   - Add missing `DELETE` RLS policy on `storage.objects` for `tender-documents` bucket.
3. Update `supabase/config.toml` to enable `verify_jwt = true` on `analyze-tender`, `generate-memory`, `delete-tender`, and `manage-company-users`.
4. Update `supabase/functions/analyze-tender/index.ts` to validate that the caller's `company_id` matches `report.company_id` before processing.
5. In `src/lib/export-utils.ts`, implement robust HTML-entity escaping in `markdownToHtml` and escape titles in `printAsPdf` / `exportAsWord` to prevent DOM XSS.
6. Verify changes via lint/build/tests.
7. Write a complete handoff report in `c:\Users\n_e_o\IA\pliegos-MH\.agents\teamwork_preview_worker_m2\handoff.md`.
8. Send a message to orchestrator upon completion.
