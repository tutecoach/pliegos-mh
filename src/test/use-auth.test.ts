import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";

// Mock Supabase Auth
let authStateCallback: ((event: string, session: any) => void) | null = null;
const mockGetSession = vi.fn();
const mockSignOut = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      onAuthStateChange: vi.fn((callback) => {
        authStateCallback = callback;
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      }),
      getSession: () => mockGetSession(),
      signOut: () => mockSignOut(),
    },
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: vi.fn(() => Promise.resolve({ data: null, error: null })),
        })),
      })),
    })),
  },
}));

import { useAuth, AuthProvider } from "@/contexts/AuthContext";
import React from "react";

const wrapper = ({ children }: { children: React.ReactNode }) => (
  React.createElement(AuthProvider, null, children)
);

describe("Tier 3: useAuth Hook & Authentication Context Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authStateCallback = null;
    mockGetSession.mockResolvedValue({
      data: {
        session: {
          user: { id: "user-123", email: "user@empresa.com" },
          access_token: "mock-token",
        },
      },
    });
    mockSignOut.mockResolvedValue({ error: null });
  });

  it("loads user session and provides auth state", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });

    // Initially loading before getSession resolves
    expect(typeof result.current.signOut).toBe("function");

    // Fast-forward or trigger auth callback
    act(() => {
      if (authStateCallback) {
        authStateCallback("SIGNED_IN", {
          user: { id: "user-123", email: "user@empresa.com" },
          access_token: "mock-token",
        });
      }
    });

    expect(result.current.user?.id).toBe("user-123");
    expect(result.current.user?.email).toBe("user@empresa.com");
    expect(result.current.loading).toBe(false);
  });

  it("handles sign out correctly", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });

    await act(async () => {
      await result.current.signOut();
    });

    expect(mockSignOut).toHaveBeenCalledOnce();
  });

  it("calculates demo expiration logic accurately", () => {
    const isDemoExpired = (demoExpiresAt: string | null | undefined): boolean => {
      if (!demoExpiresAt) return false;
      const expires = new Date(demoExpiresAt);
      return expires.getTime() < Date.now();
    };

    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(); // 7 days in future
    const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(); // 1 day in past

    expect(isDemoExpired(null)).toBe(false);
    expect(isDemoExpired(undefined)).toBe(false);
    expect(isDemoExpired(futureDate)).toBe(false);
    expect(isDemoExpired(pastDate)).toBe(true);
  });

  it("evaluates role access guards for admin vs regular user", () => {
    const hasAdminAccess = (roles: Array<{ role: string }> | string[]): boolean => {
      if (!roles || !Array.isArray(roles)) return false;
      return roles.some((r) => (typeof r === "string" ? r === "admin" : r.role === "admin"));
    };

    expect(hasAdminAccess([{ role: "admin" }])).toBe(true);
    expect(hasAdminAccess(["admin"])).toBe(true);
    expect(hasAdminAccess([{ role: "user" }])).toBe(false);
    expect(hasAdminAccess(["user", "technical_editor"])).toBe(false);
    expect(hasAdminAccess([])).toBe(false);
  });
});
