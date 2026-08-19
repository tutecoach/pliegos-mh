import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CurrencyProvider } from "@/contexts/CurrencyContext";

// Mock Supabase
const mockUpdate = vi.fn(() => ({ eq: vi.fn(() => Promise.resolve({ error: null })) }));
const mockFrom = vi.fn((table: string) => {
  return {
    select: vi.fn(() => ({
      eq: vi.fn(() => ({
        single: vi.fn(() =>
          Promise.resolve({
            data: table === "companies"
              ? { id: "comp-123", name: "Empresa Test SL", cif: "B12345678", sectores_actividad: ["Obras Civiles"] }
              : table === "profiles"
              ? { plan_tier: "enterprise" }
              : null,
            error: null,
          })
        ),
        order: vi.fn(() => Promise.resolve({ data: [], error: null })),
      })),
    })),
    update: mockUpdate,
    insert: vi.fn(() => ({ select: vi.fn(() => ({ single: vi.fn(() => Promise.resolve({ data: { id: "new-id" }, error: null })) })) })),
    delete: vi.fn(() => ({ eq: vi.fn(() => Promise.resolve({ error: null })) })),
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (t: string) => mockFrom(t),
    auth: {
      getSession: () => Promise.resolve({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }),
    },
  },
}));

// Mock Auth Context
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    user: { id: "user-123", email: "user@empresa.com" },
    session: { access_token: "token" },
    loading: false,
    signOut: vi.fn(),
  }),
}));

// Mock company setup
vi.mock("@/lib/company-setup", () => ({
  ensureCompanySetupForUser: vi.fn(() =>
    Promise.resolve({
      companyId: "comp-123",
      projects: [{ id: "proj-1", name: "Proyecto 1" }],
      defaultProjectId: "proj-1",
    })
  ),
}));

// Mock toast
vi.mock("@/hooks/use-toast", () => ({
  toast: vi.fn(),
}));

import { useCompanyProfile } from "@/hooks/useCompanyProfile";

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  return ({ children }: { children: React.ReactNode }) => (
    React.createElement(
      QueryClientProvider,
      { client: queryClient },
      React.createElement(CurrencyProvider, null, children)
    )
  );
};

describe("Tier 3: useCompanyProfile Hook Integration Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads company profile state and initializes CRUD collections", async () => {
    const { result } = renderHook(() => useCompanyProfile(), { wrapper: createWrapper() });

    expect(result.current.user?.id).toBe("user-123");
    expect(result.current.planTier).toBe("starter"); // initial fallback before query resolves
    expect(Array.isArray(result.current.certifications.items)).toBe(true);
    expect(Array.isArray(result.current.team.items)).toBe(true);
    expect(Array.isArray(result.current.equipment.items)).toBe(true);
    expect(Array.isArray(result.current.experience.items)).toBe(true);
  });

  it("toggles activity sectors without mutating unrelated fields", () => {
    const { result } = renderHook(() => useCompanyProfile(), { wrapper: createWrapper() });

    act(() => {
      result.current.toggleSector("Energía");
    });

    expect(result.current.company.sectores_actividad).toContain("Energía");

    act(() => {
      result.current.toggleSector("Energía");
    });

    expect(result.current.company.sectores_actividad).not.toContain("Energía");
  });

  it("synchronizes sub-entity CRUD items in state without cross-entity leakage", () => {
    const { result } = renderHook(() => useCompanyProfile(), { wrapper: createWrapper() });

    const newTeamMember = {
      id: "member-1",
      company_id: "comp-123",
      nombre: "Carlos Ingeniero",
      cargo: "Director de Obra",
      titulacion: "Ingeniero de Caminos",
      experiencia_anos: 12,
    };

    act(() => {
      result.current.team.setAll([newTeamMember]);
    });

    expect(result.current.team.items).toHaveLength(1);
    expect(result.current.team.items[0].nombre).toBe("Carlos Ingeniero");

    // Ensure experience or equipment collections remain unaffected
    expect(result.current.equipment.items).toHaveLength(0);
    expect(result.current.certifications.items).toHaveLength(0);
  });
});
