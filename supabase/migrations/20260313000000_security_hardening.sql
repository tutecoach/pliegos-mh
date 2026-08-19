-- ============================================================================
-- Migration: 20260313000000_security_hardening.sql
-- Description: Comprehensive Supabase RLS & Access Control Security Hardening
-- ============================================================================

-- 1. FIX DEFAULT SIGNUP ROLE & PROFILE INITIALIZATION
-- Users get 'user' role by default unless they are the very first user in the database.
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


-- 2. LOCK DOWN user_roles RLS POLICIES
-- Prevent client self-escalation; only admins can insert/update/delete roles.
DROP POLICY IF EXISTS "Users can insert own roles" ON public.user_roles;
DROP POLICY IF EXISTS "System can insert roles" ON public.user_roles;
DROP POLICY IF EXISTS "Users can view own roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can view all user roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can manage user roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can insert user roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can update user roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can delete user roles" ON public.user_roles;

CREATE POLICY "Users can view own roles" ON public.user_roles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can manage user roles" ON public.user_roles
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));


-- 3. ENFORCE PROFILE UPDATE SECURITY TRIGGER
-- Protects company_id, plan_tier, and demo_expires_at from unauthorized client modifications.
DROP TRIGGER IF EXISTS enforce_plan_tier_update_trigger ON public.profiles;
DROP TRIGGER IF EXISTS enforce_profile_security_trigger ON public.profiles;

CREATE OR REPLACE FUNCTION public.enforce_profile_update_security()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Restrict plan_tier update
  IF NEW.plan_tier IS DISTINCT FROM OLD.plan_tier THEN
    IF auth.role() <> 'service_role' AND (auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::app_role)) THEN
      RAISE EXCEPTION 'Only admins can change plan tier';
    END IF;
  END IF;

  -- Restrict demo_expires_at update
  IF NEW.demo_expires_at IS DISTINCT FROM OLD.demo_expires_at THEN
    IF auth.role() <> 'service_role' AND (auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::app_role)) THEN
      RAISE EXCEPTION 'Only admins or backend can change demo expiration';
    END IF;
  END IF;

  -- Restrict company_id switching: user must belong to target company in user_companies OR be initializing from NULL
  IF NEW.company_id IS DISTINCT FROM OLD.company_id AND OLD.company_id IS NOT NULL THEN
    IF auth.role() <> 'service_role' THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.user_companies uc
        WHERE uc.user_id = auth.uid() AND uc.company_id = NEW.company_id
      ) AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
        RAISE EXCEPTION 'User cannot switch to an unlinked company';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER enforce_profile_security_trigger
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.enforce_profile_update_security();


-- 4. LOCK DOWN user_companies RLS POLICIES
-- Only company owners or system admins can create, update, or remove company links.
DROP POLICY IF EXISTS "Users can view own company links" ON public.user_companies;
DROP POLICY IF EXISTS "Users can insert own company links" ON public.user_companies;
DROP POLICY IF EXISTS "Users can update own company links" ON public.user_companies;
DROP POLICY IF EXISTS "Users can delete own company links" ON public.user_companies;
DROP POLICY IF EXISTS "Admins or backend manage company links" ON public.user_companies;
DROP POLICY IF EXISTS "Admins or owners can manage company links" ON public.user_companies;
DROP POLICY IF EXISTS "Admins and owners can insert company links" ON public.user_companies;
DROP POLICY IF EXISTS "Admins and owners can update company links" ON public.user_companies;
DROP POLICY IF EXISTS "Admins and owners can delete company links" ON public.user_companies;

CREATE POLICY "Users can view own company links" ON public.user_companies
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin'::app_role)
    OR EXISTS (
      SELECT 1 FROM public.user_companies uc
      WHERE uc.company_id = user_companies.company_id
        AND uc.user_id = auth.uid()
        AND uc.role = 'owner'
    )
  );

CREATE POLICY "Admins and owners can insert company links" ON public.user_companies
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR EXISTS (
      SELECT 1 FROM public.user_companies uc
      WHERE uc.company_id = user_companies.company_id
        AND uc.user_id = auth.uid()
        AND uc.role = 'owner'
    )
  );

CREATE POLICY "Admins and owners can update company links" ON public.user_companies
  FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR EXISTS (
      SELECT 1 FROM public.user_companies uc
      WHERE uc.company_id = user_companies.company_id
        AND uc.user_id = auth.uid()
        AND uc.role = 'owner'
    )
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR EXISTS (
      SELECT 1 FROM public.user_companies uc
      WHERE uc.company_id = user_companies.company_id
        AND uc.user_id = auth.uid()
        AND uc.role = 'owner'
    )
  );

CREATE POLICY "Admins and owners can delete company links" ON public.user_companies
  FOR DELETE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR EXISTS (
      SELECT 1 FROM public.user_companies uc
      WHERE uc.company_id = user_companies.company_id
        AND uc.user_id = auth.uid()
        AND uc.role = 'owner'
    )
  );


-- 5. ADD WITH CHECK CLAUSES TO ALL RESOURCE UPDATE POLICIES
-- Prevents cross-tenant re-assignment or tenant boundary crossing.

-- Projects
DROP POLICY IF EXISTS "Users can update company projects" ON public.projects;
CREATE POLICY "Users can update company projects" ON public.projects
  FOR UPDATE TO authenticated
  USING (company_id = public.get_user_company_id(auth.uid()))
  WITH CHECK (company_id = public.get_user_company_id(auth.uid()));

-- Tenders
DROP POLICY IF EXISTS "Users can update company tenders" ON public.tenders;
CREATE POLICY "Users can update company tenders" ON public.tenders
  FOR UPDATE TO authenticated
  USING (company_id = public.get_user_company_id(auth.uid()))
  WITH CHECK (company_id = public.get_user_company_id(auth.uid()));

-- Technical Memories
DROP POLICY IF EXISTS "Users can update company memories" ON public.technical_memories;
CREATE POLICY "Users can update company memories" ON public.technical_memories
  FOR UPDATE TO authenticated
  USING (company_id = public.get_user_company_id(auth.uid()))
  WITH CHECK (company_id = public.get_user_company_id(auth.uid()));

-- Company Certifications
DROP POLICY IF EXISTS "Users can update company certifications" ON public.company_certifications;
CREATE POLICY "Users can update company certifications" ON public.company_certifications
  FOR UPDATE TO authenticated
  USING (company_id = public.get_user_company_id(auth.uid()))
  WITH CHECK (company_id = public.get_user_company_id(auth.uid()));

-- Company Experience
DROP POLICY IF EXISTS "Users can update company experience" ON public.company_experience;
CREATE POLICY "Users can update company experience" ON public.company_experience
  FOR UPDATE TO authenticated
  USING (company_id = public.get_user_company_id(auth.uid()))
  WITH CHECK (company_id = public.get_user_company_id(auth.uid()));

-- Company Team
DROP POLICY IF EXISTS "Users can update company team" ON public.company_team;
CREATE POLICY "Users can update company team" ON public.company_team
  FOR UPDATE TO authenticated
  USING (company_id = public.get_user_company_id(auth.uid()))
  WITH CHECK (company_id = public.get_user_company_id(auth.uid()));

-- Company Equipment
DROP POLICY IF EXISTS "Users can update company equipment" ON public.company_equipment;
CREATE POLICY "Users can update company equipment" ON public.company_equipment
  FOR UPDATE TO authenticated
  USING (company_id = public.get_user_company_id(auth.uid()))
  WITH CHECK (company_id = public.get_user_company_id(auth.uid()));

-- Companies
DROP POLICY IF EXISTS "Admins can update own company" ON public.companies;
CREATE POLICY "Admins can update own company" ON public.companies
  FOR UPDATE TO authenticated
  USING (
    (id = public.get_user_company_id(auth.uid()) AND public.has_role(auth.uid(), 'admin'::app_role))
    OR EXISTS (
      SELECT 1 FROM public.user_companies uc
      WHERE uc.company_id = companies.id
      AND uc.user_id = auth.uid()
      AND uc.role = 'owner'
    )
  )
  WITH CHECK (
    (id = public.get_user_company_id(auth.uid()) AND public.has_role(auth.uid(), 'admin'::app_role))
    OR EXISTS (
      SELECT 1 FROM public.user_companies uc
      WHERE uc.company_id = companies.id
      AND uc.user_id = auth.uid()
      AND uc.role = 'owner'
    )
  );


-- 6. ADD MISSING UPDATE RLS POLICY ON analysis_reports
-- Unblocks client re-analysis, retry mutations, and status resets within tenant boundary.
DROP POLICY IF EXISTS "Users can update company reports" ON public.analysis_reports;
CREATE POLICY "Users can update company reports" ON public.analysis_reports
  FOR UPDATE TO authenticated
  USING (company_id = public.get_user_company_id(auth.uid()))
  WITH CHECK (company_id = public.get_user_company_id(auth.uid()));


-- 7. ADD MISSING DELETE RLS POLICY ON storage.objects FOR tender-documents BUCKET
-- Prevents orphaned storage files when documents are removed.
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
