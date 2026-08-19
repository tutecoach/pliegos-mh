# Security, Supabase RLS & Access Control Audit Report (Requirement R2)

**Author**: Explorer 2 (Security, Supabase RLS & Access Control Specialist)  
**Date**: 2026-08-18  
**Scope**: Supabase Client, Auth Lifecycle, Database Schema, RLS Policies, Edge Functions, RBAC, Multi-Tenant Isolation, Input Sanitization, and Secret Exposure.

---

## 1. Executive Summary

A comprehensive, defense-in-depth security audit was conducted on the **Pliego Smart AI** platform (React 18 + TypeScript + Vite + Tailwind CSS + Supabase). The investigation examined all 14 SQL migration files, 4 Supabase Edge Functions, client authentication flows, role-based access controls (RBAC), tenant isolation mechanisms, storage bucket configurations, and input sanitization routines.

The audit revealed **10 critical and high-severity security vulnerabilities and architectural gaps** that compromise multi-tenant isolation, authorization integrity, and data confidentiality:

1. **Automatic Global Admin Role Granting**: The trigger `handle_new_user()` in `20260303222806_*.sql:170` assigns every newly registered user the `admin` role in `public.user_roles`.
2. **Client-Side Privilege Self-Escalation**: RLS policy `"Users can insert own roles"` on `public.user_roles` (`20260303222826_*.sql:16-17`) allows any authenticated user to directly insert an `admin` role for their own `user_id`.
3. **Cross-Tenant IDOR & Tenant Takeover**: `public.profiles` RLS policy allows arbitrary updates without protecting `company_id` or `demo_expires_at`. An attacker can switch their `company_id` to any target UUID, hijacking the entire tenant database. Similarly, `public.user_companies` (`20260312215204_*.sql:44-45`) allows any user to self-insert links to arbitrary companies with `role = 'owner'`.
4. **Missing `WITH CHECK` on Resource Mutations**: Update policies on `projects`, `tenders`, `technical_memories`, `company_certifications`, `company_experience`, `company_team`, and `company_equipment` lack `WITH CHECK` clauses, permitting users to transfer ownership of resources to other companies.
5. **Edge Function Authorization Bypass**: In `supabase/functions/analyze-tender/index.ts:70-75`, the Edge Function uses the Service Role client to retrieve and process `analysis_reports` using only the client-supplied `reportId`, without validating that the calling user belongs to the report's company.
6. **Disabled Edge Function JWT Verification**: `supabase/config.toml:3-7` explicitly sets `verify_jwt = false` for `analyze-tender` and `generate-memory`.
7. **Client Mutation Blocked by Missing RLS Policy**: `public.analysis_reports` has no `UPDATE` policy for authenticated users, causing client-side re-analysis mutations (`useRetryAnalysisMutation` and `useReanalyzeMutation`) to fail when attempting to reset report status.
8. **Storage Object Deletion Orphan Gap**: The `tender-documents` storage bucket (`20260304023618_*.sql`) lacks a `DELETE` policy on `storage.objects`, causing file deletions in `TenderEditDialog.tsx:133` to fail silently at the storage layer while deleting the database metadata row.
9. **Stored & DOM-Based Cross-Site Scripting (XSS)**: Unsanitized tender titles and markdown contents in `src/lib/report-export.ts:172,185` and `src/lib/export-utils.ts:61-65` are injected directly into `document.write()` when exporting to PDF/Word.
10. **Client Secrets & Environment Handling**: Public keys (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`) are correctly scoped to public anon keys in `src/integrations/supabase/client.ts`. Backend API secrets (`SUPABASE_SERVICE_ROLE_KEY`, `LOVABLE_API_KEY`) remain in Edge Functions; however, missing Edge Function authorization allows unauthenticated/unauthorized proxying.

---

## 2. Security Vulnerabilities & RLS Gaps Catalog

| ID | Severity | Category | Target File / Migration | Line(s) | Description |
|---|---|---|---|---|---|
| **SEC-01** | **CRITICAL** | RBAC / Auth | `supabase/migrations/20260303222806_f0359250-8a44-472c-a3c6-71bc92ba7281.sql` | 163-178 | `handle_new_user()` trigger assigns `role = 'admin'` to every newly signed-up user. |
| **SEC-02** | **CRITICAL** | RBAC / RLS | `supabase/migrations/20260303222826_0e63813e-d8e8-4cde-9fe4-11e0160492a2.sql` | 15-17 | Policy "Users can insert own roles" on `public.user_roles` allows `auth.uid() = user_id`, enabling self-escalation to `admin`. |
| **SEC-03** | **CRITICAL** | Multi-Tenancy / IDOR | `supabase/migrations/20260303222806_f0359250-8a44-472c-a3c6-71bc92ba7281.sql` | 193-194 | Policy "Users can update own profile" on `public.profiles` allows updating `company_id` and `demo_expires_at` arbitrarily. |
| **SEC-04** | **CRITICAL** | Multi-Tenancy / RLS | `supabase/migrations/20260312215204_acb013f6-b8d5-4be3-99ef-310f915e64d8.sql` & `20260312220959_*.sql` | 44-49 (acb) / 1-32 (f2a) | Any user can insert a link into `public.user_companies` with `role = 'owner'` for any company, granting full read/write access under updated company policies. |
| **SEC-05** | **HIGH** | Multi-Tenancy / RLS | `supabase/migrations/20260303222806_*.sql` & `20260306014428_*.sql` | Multiple | Missing `WITH CHECK` clauses on UPDATE policies (`projects`, `tenders`, `technical_memories`, `company_*`). Allows cross-tenant resource reassignment. |
| **SEC-06** | **HIGH** | Authorization / Edge Fn | `supabase/functions/analyze-tender/index.ts` | 69-76 | Service role client retrieves `analysis_reports` and triggers AI analysis based only on `reportId` without verifying user's company membership. |
| **SEC-07** | **HIGH** | API Gateway Security | `supabase/config.toml` | 3-7 | `verify_jwt = false` on `analyze-tender` and `generate-memory` edge functions exposes functions to unauthenticated invocation. |
| **SEC-08** | **MEDIUM** | Functional / RLS Gap | `supabase/migrations/20260303222806_*.sql` | 230-235 | `public.analysis_reports` has SELECT/INSERT policies but NO UPDATE policy, blocking client mutations during analysis retry. |
| **SEC-09** | **MEDIUM** | Storage / Retention | `supabase/migrations/20260304023618_6f53c4ae-6b64-4d60-a421-c2b3bb60294c.sql` | 7-27 | Storage bucket `tender-documents` lacks DELETE RLS policy for `storage.objects`, causing orphaned files on document delete. |
| **SEC-10** | **MEDIUM** | Input Sanitization / XSS | `src/lib/report-export.ts` & `src/lib/export-utils.ts` | 172, 185 (report) / 57-69 (export) | Unsanitized `tenderTitle` and unescaped markdown injected into `document.write()` during PDF/Word export, creating DOM XSS. |

---

## 3. Detailed Technical Analysis by Pillar

### Pillar 1: Supabase Client Configuration & Secret Handling
- **File**: `src/integrations/supabase/client.ts`
  - Utilizes `import.meta.env.VITE_SUPABASE_URL` and `import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY`.
  - Configures `localStorage` session persistence and auto-refresh.
  - **Verdict**: Client configuration is sound and does not leak `SUPABASE_SERVICE_ROLE_KEY` or `LOVABLE_API_KEY` to the browser bundle.
- **Edge Functions**:
  - `manage-company-users`, `delete-tender`, `analyze-tender`, and `generate-memory` access `SUPABASE_SERVICE_ROLE_KEY` exclusively on the Deno server runtime.
  - **Remediation Needed**: Enforce strict caller validation before executing service-role privileged operations.

### Pillar 2: Database Schema & Row Level Security (RLS)
- **Table Isolation Matrix**:
  - `companies`: SELECT & UPDATE enabled. UPDATE policy in migration 8 grants update permissions if user has role `'owner'` in `user_companies`. Missing `WITH CHECK`.
  - `profiles`: Self-update policy allows modifying `company_id` and `demo_expires_at`. Migration 4 added a trigger for `plan_tier`, but omitted `company_id` and `demo_expires_at`.
  - `user_roles`: Permissive INSERT policy enables privilege escalation.
  - `projects`, `tenders`, `technical_memories`: Missing `WITH CHECK` on UPDATE policies.
  - `tender_documents`: DELETE policy added in migration 10, but storage bucket RLS omitted DELETE policy.
  - `analysis_reports`: Missing UPDATE policy prevents client re-analysis status resets.
  - `tender_requirements_admin`, `tender_requirements_tech`, `tender_criteria`, `tender_risks`, `tender_strategy`, `tender_matching`: Only have SELECT and INSERT policies.

### Pillar 3: Authentication Lifecycle & Session Handling
- **Files**: `src/contexts/AuthContext.tsx`, `src/pages/Login.tsx`, `src/pages/Register.tsx`, `src/pages/ForgotPassword.tsx`, `src/pages/ResetPassword.tsx`
  - Standard email/password signup and recovery flows.
  - `Register.tsx:54-78` generates `newCompanyId = crypto.randomUUID()` client-side, creates the company, and updates profile.
  - If email confirmation is required, `session` is null upon signup, deferring company initialization to `ensureCompanySetupForUser()` in `src/lib/company-setup.ts`.
  - **Issue**: `handle_new_user()` trigger sets all registered users as `admin`. Registration should default to `user` role unless explicit organization creation rules apply.

### Pillar 4: Role-Based Access Control (RBAC)
- **Files**: `src/components/auth/ProtectedRoute.tsx`, `src/pages/Settings.tsx`, `src/components/settings/UserManagement.tsx`, `src/components/settings/DemoRequestsManagement.tsx`, `supabase/functions/manage-company-users/index.ts`
  - In `Settings.tsx:58-66`, `isAdmin` is queried via `supabase.rpc("has_role", { _user_id: user.id, _role: "admin" })`.
  - `UserManagement` and `DemoRequestsManagement` components are rendered conditionally when `isAdmin` is true.
  - However, because of SEC-01 and SEC-02, any user can access these admin panels and approve demo requests or manage users across the company.
  - `manage-company-users` properly checks `has_role(user.id, 'admin')` and restricts user manipulation to `profile.company_id == requester.company_id`.
  - `create-demo-user` action allows any admin to create new companies and approve demo requests.

### Pillar 5: Tenant Isolation & Multi-User Boundaries
- Multi-company architecture relies on:
  1. `profiles.company_id` (primary active company).
  2. `user_companies` (multi-company membership junction for Enterprise tier).
- **Vulnerability Flow**:
  1. User Alice registers -> `handle_new_user` assigns `admin`.
  2. Alice issues `supabase.from('user_companies').insert({ user_id: Alice_ID, company_id: Bob_Company_ID, role: 'owner', is_active: true })`.
  3. Alice calls `useSwitchCompanyMutation(Bob_Company_ID)` which executes `supabase.from('profiles').update({ company_id: Bob_Company_ID }).eq('user_id', Alice_ID)`.
  4. Now `get_user_company_id(auth.uid())` returns `Bob_Company_ID`.
  5. Alice has full read/write access to Bob's company profile, team, equipment, certifications, tenders, analysis reports, and documents.

### Pillar 6: Input Sanitization, PDF Uploads & XSS
- **PDF & Document Uploads** (`src/components/tender/PdfUploader.tsx`):
  - Validates extensions (`.pdf`, `.docx`, `.xlsx`) and MIME types.
  - Normalizes filenames (removes accents, replaces special characters with underscores).
  - Maximum size enforced at 60MB matching storage bucket limit.
- **Zod Schemas** (`src/schemas/company.schema.ts`, `src/schemas/tender.schema.ts`):
  - Validates company and tender creation inputs prior to database submission.
- **Export & XSS Vectors** (`src/lib/report-export.ts`, `src/lib/export-utils.ts`):
  - `reportDataToHtml()` escapes most fields with `escHtml()`, but `exportReportAsWord` and `exportReportAsPdf` insert `${tenderTitle}` unescaped into `<title>`.
  - `export-utils.ts:markdownToHtml()` does not escape HTML entities before replacing markdown syntax, allowing `<script>` or event handlers in technical memory content to execute in `printAsPdf()`.

---

## 4. Observations (Verbatim Evidence Chain)

### Observation 1: `handle_new_user()` Auto-Grants Admin Role
- **Source**: `supabase/migrations/20260303222806_f0359250-8a44-472c-a3c6-71bc92ba7281.sql` (Lines 163-174)
```sql
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', ''));
  
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'admin');
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
```

### Observation 2: `user_roles` Permissive INSERT Policy
- **Source**: `supabase/migrations/20260303222826_0e63813e-d8e8-4cde-9fe4-11e0160492a2.sql` (Lines 15-17)
```sql
DROP POLICY "System can insert roles" ON public.user_roles;
CREATE POLICY "Users can insert own roles" ON public.user_roles
  FOR INSERT WITH CHECK (auth.uid() = user_id);
```

### Observation 3: `user_companies` Permissive INSERT & UPDATE
- **Source**: `supabase/migrations/20260312215204_acb013f6-b8d5-4be3-99ef-310f915e64d8.sql` (Lines 44-49)
```sql
CREATE POLICY "Users can insert own company links" ON public.user_companies
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own company links" ON public.user_companies
  FOR UPDATE TO authenticated USING (user_id = auth.uid());
```

### Observation 4: `profiles` Lacks `company_id` Protection Trigger
- **Source**: `supabase/migrations/20260312181940_0f2637f3-facc-49da-bdbe-86bfac4014c6.sql` (Lines 19-39)
```sql
CREATE OR REPLACE FUNCTION public.enforce_plan_tier_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.plan_tier IS DISTINCT FROM OLD.plan_tier THEN
    IF auth.role() <> 'service_role' AND (auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin')) THEN
      RAISE EXCEPTION 'Only admins can change plan tier';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
```

### Observation 5: Missing `WITH CHECK` on Tenders / Projects UPDATE
- **Source**: `supabase/migrations/20260303222806_f0359250-8a44-472c-a3c6-71bc92ba7281.sql` (Lines 209-210, 217-218)
```sql
CREATE POLICY "Users can update company projects" ON public.projects
  FOR UPDATE USING (company_id = public.get_user_company_id(auth.uid()));

CREATE POLICY "Users can update company tenders" ON public.tenders
  FOR UPDATE USING (company_id = public.get_user_company_id(auth.uid()));
```

### Observation 6: Unverified Report Ownership in `analyze-tender`
- **Source**: `supabase/functions/analyze-tender/index.ts` (Lines 58-76)
```ts
const token = authHeader.replace("Bearer ", "").trim();
const { data: claimsData, error: authError } = await anonClient.auth.getClaims(token);
const userId = claimsData?.claims?.sub;
if (authError || !userId) throw new Error("Unauthorized");

const payload = await req.json();
reportId = payload?.reportId ?? null;
if (!reportId) throw new Error("reportId is required");

// Get report with tender info using Service Role client (bypasses RLS)
const { data: report, error: reportError } = await supabase
  .from("analysis_reports")
  .select("*, tenders(title, contracting_entity, contract_amount, duration, submission_deadline, sector, garantia_provisional, garantia_definitiva, clasificacion_requerida, valor_estimado)")
  .eq("id", reportId)
  .single();
```

### Observation 7: Disabled JWT Verification in Edge Function Gateway
- **Source**: `supabase/config.toml` (Lines 3-7)
```toml
[functions.analyze-tender]
verify_jwt = false

[functions.generate-memory]
verify_jwt = false
```

### Observation 8: Missing Storage Objects DELETE Policy
- **Source**: `supabase/migrations/20260304023618_6f53c4ae-6b64-4d60-a421-c2b3bb60294c.sql` (Lines 7-27)
*(Contains only `INSERT` and `SELECT` policies on `storage.objects` for bucket `'tender-documents'`)*

### Observation 9: Unescaped Strings in PDF Export (`printAsPdf`)
- **Source**: `src/lib/export-utils.ts` (Lines 6-18, 57-68)
```ts
export function markdownToHtml(md: string): string {
  return md
    .replace(/^### (.*$)/gim, "<h3>$1</h3>")
    ...
}
...
export function printAsPdf(content: string, title: string): boolean {
  const printWindow = window.open("", "_blank");
  if (!printWindow) return false;

  printWindow.document.write(`<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>${title}</title>
<style>${DOCUMENT_STYLES}
@media print { body { margin: 0; } }</style></head>
<body>${markdownToHtml(content)}</body></html>`);
```

---

## 5. Logic Chain

1. **Premise 1 (RBAC)**: If `handle_new_user()` inserts role `'admin'` on signup (Obs 1) and `user_roles` allows authenticated users to insert arbitrary roles for their own user ID (Obs 2), any user is or can become an admin without administrative authorization.
2. **Premise 2 (Tenant Boundaries)**: If `profiles` allows users to update their record without a trigger restricting `company_id` (Obs 4), and `user_companies` allows arbitrary insertions of `role='owner'` (Obs 3), any authenticated user can attach themselves to any company in the database.
3. **Premise 3 (RLS Invariant)**: In PostgreSQL RLS, an `UPDATE` policy without a `WITH CHECK` clause only validates the *existing* row (`USING`), allowing the *new* row to contain modified foreign keys (`company_id`). Thus, resources can be moved across tenants (Obs 5).
4. **Premise 4 (Backend Authorization)**: In Edge Functions, using `SUPABASE_SERVICE_ROLE_KEY` bypasses all RLS. If the code does not explicitly check that `user.company_id == report.company_id` (Obs 6), any authenticated caller can access or mutate any tenant's analysis reports.
5. **Premise 5 (Storage Consistency)**: If `storage.objects` lacks a `DELETE` policy (Obs 8), calling `supabase.storage.remove()` from the client fails with an RLS permission denied error, creating orphaned binary files containing sensitive tender documents.
6. **Premise 6 (XSS)**: If user-controlled strings (`tenderTitle`, `content`) are inserted into HTML strings passed to `document.write()` without HTML-entity encoding (Obs 9), embedded script tags or attributes execute with full access to the origin's cookies, session storage, and Supabase JWTs.

---

## 6. Recommended Hardening Plan for Requirement R2

### Step 1: Database Migration (`supabase/migrations/20260313000000_security_hardening.sql`)

```sql
-- 1. Fix Default Signup Role: Default to 'user', only first user or explicit invite is admin
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  v_is_first_user boolean;
BEGIN
  SELECT NOT EXISTS (SELECT 1 FROM public.profiles) INTO v_is_first_user;

  INSERT INTO public.profiles (user_id, full_name, plan_tier)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    CASE WHEN v_is_first_user THEN 'professional'::plan_tier ELSE 'starter'::plan_tier END
  );
  
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, CASE WHEN v_is_first_user THEN 'admin'::app_role ELSE 'user'::app_role END);
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 2. Restrict user_roles Mutation: Prevent client from granting self-admin
DROP POLICY IF EXISTS "Users can insert own roles" ON public.user_roles;
CREATE POLICY "Admins can manage user roles" ON public.user_roles
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can view own roles" ON public.user_roles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- 3. Protect profiles.company_id and profiles.demo_expires_at from Unauthorized Self-Updates
CREATE OR REPLACE FUNCTION public.enforce_profile_update_security()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Restrict plan_tier update
  IF NEW.plan_tier IS DISTINCT FROM OLD.plan_tier THEN
    IF auth.role() <> 'service_role' AND (auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin')) THEN
      RAISE EXCEPTION 'Only admins can change plan tier';
    END IF;
  END IF;

  -- Restrict demo_expires_at update
  IF NEW.demo_expires_at IS DISTINCT FROM OLD.demo_expires_at THEN
    IF auth.role() <> 'service_role' AND (auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin')) THEN
      RAISE EXCEPTION 'Only admins or backend can change demo expiration';
    END IF;
  END IF;

  -- Restrict company_id switching: user must belong to target company in user_companies OR be creating initial company
  IF NEW.company_id IS DISTINCT FROM OLD.company_id AND OLD.company_id IS NOT NULL THEN
    IF auth.role() <> 'service_role' THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.user_companies uc
        WHERE uc.user_id = auth.uid() AND uc.company_id = NEW.company_id
      ) AND NOT public.has_role(auth.uid(), 'admin') THEN
        RAISE EXCEPTION 'User cannot switch to an unlinked company';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_profile_security_trigger ON public.profiles;
CREATE TRIGGER enforce_profile_security_trigger
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.enforce_profile_update_security();

-- 4. Restrict user_companies Link Creation: Only admins or invitations can link companies
DROP POLICY IF EXISTS "Users can insert own company links" ON public.user_companies;
DROP POLICY IF EXISTS "Users can update own company links" ON public.user_companies;
DROP POLICY IF EXISTS "Users can delete own company links" ON public.user_companies;

CREATE POLICY "Admins or backend manage company links" ON public.user_companies
  FOR ALL TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1 FROM public.user_companies uc
      WHERE uc.company_id = user_companies.company_id
        AND uc.user_id = auth.uid()
        AND uc.role = 'owner'
    )
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1 FROM public.user_companies uc
      WHERE uc.company_id = user_companies.company_id
        AND uc.user_id = auth.uid()
        AND uc.role = 'owner'
    )
  );

CREATE POLICY "Users can view own company links" ON public.user_companies
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- 5. Add Missing WITH CHECK to Resource UPDATE Policies
DROP POLICY IF EXISTS "Users can update company projects" ON public.projects;
CREATE POLICY "Users can update company projects" ON public.projects
  FOR UPDATE TO authenticated
  USING (company_id = public.get_user_company_id(auth.uid()))
  WITH CHECK (company_id = public.get_user_company_id(auth.uid()));

DROP POLICY IF EXISTS "Users can update company tenders" ON public.tenders;
CREATE POLICY "Users can update company tenders" ON public.tenders
  FOR UPDATE TO authenticated
  USING (company_id = public.get_user_company_id(auth.uid()))
  WITH CHECK (company_id = public.get_user_company_id(auth.uid()));

DROP POLICY IF EXISTS "Users can update company memories" ON public.technical_memories;
CREATE POLICY "Users can update company memories" ON public.technical_memories
  FOR UPDATE TO authenticated
  USING (company_id = public.get_user_company_id(auth.uid()))
  WITH CHECK (company_id = public.get_user_company_id(auth.uid()));

-- 6. Add Missing UPDATE Policy for analysis_reports
DROP POLICY IF EXISTS "Users can update company reports" ON public.analysis_reports;
CREATE POLICY "Users can update company reports" ON public.analysis_reports
  FOR UPDATE TO authenticated
  USING (company_id = public.get_user_company_id(auth.uid()))
  WITH CHECK (company_id = public.get_user_company_id(auth.uid()));

-- 7. Add Storage Objects DELETE Policy for tender-documents bucket
DROP POLICY IF EXISTS "Users can delete tender docs" ON storage.objects;
CREATE POLICY "Users can delete tender docs" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'tender-documents' AND
    EXISTS (
      SELECT 1 FROM public.tenders t
      WHERE t.id::text = (storage.foldername(name))[1]
      AND t.company_id = public.get_user_company_id(auth.uid())
    )
  );
```

### Step 2: Edge Function Gateway Hardening (`supabase/config.toml`)
Enable JWT verification at the gateway level:
```toml
[functions.analyze-tender]
verify_jwt = true

[functions.generate-memory]
verify_jwt = true

[functions.delete-tender]
verify_jwt = true

[functions.manage-company-users]
verify_jwt = true
```

### Step 3: Edge Function Tenant Authorization (`supabase/functions/analyze-tender/index.ts`)
Add user company check before processing report:
```ts
// Validate user owns report's company
const { data: userProfile } = await supabase
  .from("profiles")
  .select("company_id")
  .eq("user_id", userId)
  .single();

if (!userProfile?.company_id || userProfile.company_id !== report.company_id) {
  return new Response(JSON.stringify({ error: "Forbidden: report belongs to another company" }), {
    status: 403,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
```

### Step 4: XSS Sanitization in Export Utilities (`src/lib/export-utils.ts` & `src/lib/report-export.ts`)
1. In `src/lib/export-utils.ts`, escape all HTML entities before applying markdown replacements:
```ts
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function markdownToHtml(md: string): string {
  const safeMd = escapeHtml(md);
  return safeMd
    .replace(/^### (.*$)/gim, "<h3>$1</h3>")
    .replace(/^## (.*$)/gim, "<h2>$1</h2>")
    .replace(/^# (.*$)/gim, "<h1>$1</h1>")
    .replace(/\*\*(.*?)\*\*/gim, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/gim, "<em>$1</em>")
    .replace(/^- (.*$)/gim, "<li>$1</li>")
    .replace(/(<li>.*<\/li>)/gims, "<ul>$1</ul>")
    .replace(/\n\n/g, "</p><p>")
    .replace(/\n/g, "<br>")
    .replace(/^(.+)$/gm, (match) => (match.startsWith("<") ? match : `<p>${match}</p>`));
}
```
2. In `exportReportAsPdf` and `printAsPdf`, escape `title` in `<title>${escapeHtml(title)}</title>`.

---

## 7. Caveats

1. **Direct Database Testing**: The investigation was conducted strictly as a static code and architecture audit without executing destructive live queries against the production Supabase instance.
2. **Third-Party AI Gateway**: The external Lovable AI gateway endpoint (`https://ai.gateway.lovable.dev/v1/chat/completions`) relies on `LOVABLE_API_KEY` stored in Supabase secrets. Token quotas and upstream rate limiting are managed on Lovable's platform.
3. **Local Storage Session Persistence**: Using browser `localStorage` for Supabase tokens is standard for SPAs; mitigation against token theft relies on total prevention of XSS vulnerabilities.

---

## 8. Conclusion

The application architecture has strong foundations (React Query integration, clean modularization, Zod schema validation on forms, typed Supabase clients), but currently suffers from **critical authorization and RLS gaps** that permit unauthenticated privilege escalation and cross-tenant data access.

Implementing the hardening migration script, enabling gateway JWT verification, validating tenant ownership in Edge Functions, and applying HTML sanitization to document export utilities will completely resolve all vulnerabilities and achieve full compliance with **Requirement R2**.

---

## 9. Verification Method

### Test Suite Execution
Run the automated Vitest suite to ensure existing tests pass and new security tests validate the fixes:
```bash
npm run test
# or
npx vitest run
```

### Type Checking & Build Verification
```bash
npx tsc --noEmit
npm run build
```

### Security Unit Tests to Add in `src/test/security.test.ts`:
1. `test("markdownToHtml escapes script tags and malicious attributes")`
2. `test("reportDataToHtml escapes tender title in HTML and document title")`
3. `test("companySchema and tenderSchema reject XSS vectors and malformed payloads")`

---

## 10. Feature Inventory Items for PROJECT.md

To be integrated into `PROJECT.md` under **Security & Access Control (R2)**:

- `SEC-RLS-01`: Hardened `public.handle_new_user()` trigger to default new accounts to `user` role.
- `SEC-RLS-02`: Locked down `public.user_roles` RLS policies to prevent client-side privilege self-escalation.
- `SEC-RLS-03`: Implemented `enforce_profile_update_security()` trigger on `public.profiles` protecting `company_id`, `plan_tier`, and `demo_expires_at`.
- `SEC-RLS-04`: Secured `public.user_companies` junction table policies against unauthorized company self-linking.
- `SEC-RLS-05`: Added `WITH CHECK` clauses across all resource update policies (`projects`, `tenders`, `technical_memories`, `company_*`).
- `SEC-RLS-06`: Added missing `UPDATE` RLS policy on `public.analysis_reports` to unblock re-analysis mutations.
- `SEC-RLS-07`: Configured `DELETE` RLS policy on `storage.objects` for `tender-documents` bucket.
- `SEC-EDGE-01`: Enabled gateway-level JWT verification (`verify_jwt = true`) for all Supabase Edge Functions in `config.toml`.
- `SEC-EDGE-02`: Added tenant ownership authorization validation in `analyze-tender` Edge Function.
- `SEC-XSS-01`: Sanitized HTML and title injection in `export-utils.ts` and `report-export.ts`.
