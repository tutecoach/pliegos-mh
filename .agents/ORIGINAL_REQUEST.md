# Original User Request

## 2026-08-18T21:47:17Z

Comprehensive technological audit, security hardening, refactoring, and quality assurance of the Pliego Smart AI platform (React 18 + TypeScript + Vite + Tailwind CSS + shadcn/ui + Supabase). The team must perform deep code analysis, resolve functional issues, harden security/RLS, verify calculation engines, and implement automated tests to guarantee system stability and result quality.

Working directory: c:/Users/n_e_o/IA/pliegos-MH
Integrity mode: development

## Requirements

### R1. Technical & Functional Health Audit and Refactoring
Analyze the codebase for runtime flaws, unhandled promise rejections, TypeScript errors, and UI lifecycle glitches. Implement direct refactors and fixes to ensure smooth navigation across Dashboard, Company Profile tabs, Tender Analysis, Economic Simulator, and Settings.

### R2. Security & Access Control Hardening
Audit and harden Supabase Row Level Security (RLS) policies, client-side secret handling, authentication flows, role-based access control (`admin` vs `user`), and sanitize all inputs from PDF uploads and profile forms.

### R3. Quality & Calculation Engine Verification
Verify and mathematically stress-test the core tender matching calculation algorithms (IAT, IRE, PEA), economic simulator formulas (price scoring, abnormal/temerity thresholds), and technical memory generation pipelines. Fix any edge-case rounding or calculation discrepancies.

### R4. Automated Testing & Verification Suite
Implement and execute a comprehensive suite of automated tests (using Vitest) covering critical paths: authentication, company profile data operations, tender parsing and matching math, and economic simulator logic.

## Acceptance Criteria

### Build & Code Quality
- [ ] TypeScript compilation (`npx tsc --noEmit`) passes with zero type errors.
- [ ] Production build (`npm run build` / `bun run build`) completes cleanly without errors.
- [ ] No unhandled exceptions or broken imports in any route or component.

### Security & Data Integrity
- [ ] Supabase RLS and client queries enforce strict tenant/user boundary isolation.
- [ ] Sensitive operations (user management, demo approval) are strictly protected by role checks.

### Algorithm & Functional Accuracy
- [ ] IAT, IRE, and PEA indices produce consistent, bounded [0-100%] values matching business formulas.
- [ ] Economic simulator correctly models discount formulas and identifies temerity thresholds.

### Test Verification
- [ ] Automated test suite runs via test runner and 100% of test cases pass cleanly.
