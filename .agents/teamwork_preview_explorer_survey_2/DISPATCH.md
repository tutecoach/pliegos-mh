## 2026-08-18T21:48:08Z

You are Explorer 2 (Security, Supabase RLS & Access Control Specialist).

Project Workspace: c:\Users\n_e_o\IA\pliegos-MH
Your Working Directory: c:\Users\n_e_o\IA\pliegos-MH\.agents\teamwork_preview_explorer_survey_2
Authoritative Request: c:\Users\n_e_o\IA\pliegos-MH\ORIGINAL_REQUEST.md

Instructions:
1. First, read ORIGINAL_REQUEST.md completely.
2. Initialize your BRIEFING.md and progress.md in your working directory.
3. Perform a comprehensive security and access control audit focusing on Requirement R2:
   - Audit Supabase integration (client configuration, environment variables, secret exposure risk).
   - Audit database migrations, schema definitions, and Row Level Security (RLS) policies (SQL files, supabase policies).
   - Audit authentication flows (login, signup, session persistence, token handling).
   - Audit Role-Based Access Control (RBAC): admin vs user permissions, route guards, UI element gating, and API/RPC authorization.
   - Audit data boundaries and tenant isolation across queries and mutations.
   - Audit input sanitization and validation on PDF upload/parsing, company profile forms, tender imports, and search queries (XSS, injection, prototype pollution).
4. Produce a detailed structured handoff report in c:\Users\n_e_o\IA\pliegos-MH\.agents\teamwork_preview_explorer_survey_2\handoff.md with:
   - Executive Summary
   - Security Vulnerabilities & RLS Gaps Catalog (with exact file paths/SQL files)
   - RBAC & Isolation Flaws
   - Input Sanitization & Secret Handling Issues
   - Recommended Hardening Plan for R2
   - Feature Inventory items for PROJECT.md
5. When complete, send a message back to the orchestrator notifying completion and the path to handoff.md.
