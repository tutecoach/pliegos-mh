import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useCurrency } from "@/contexts/CurrencyContext";
import { supabase } from "@/integrations/supabase/client";
import type { CompanyFormData } from "@/schemas/company.schema";
import { toast } from "@/hooks/use-toast";
import { ensureCompanySetupForUser } from "@/lib/company-setup";
import { useEntityCrud } from "@/hooks/useEntityCrud";
import { queryKeys } from "@/hooks/queries/query-keys";
import {
  type Certification,
  type Experience,
  type TeamMember,
  type Equipment,
  type CompanyData,
  EMPTY_COMPANY,
} from "@/types/company";

// Re-export shared types for backward compatibility
export type { Certification, Experience, TeamMember, Equipment, CompanyData };
export { EMPTY_COMPANY };

// ─── Fetch functions ──────────────────────────────────────────────────────────

async function fetchCompanySetup(userId: string) {
  const { companyId } = await ensureCompanySetupForUser(userId);
  const [compRes, certRes, expRes, teamRes, equipRes, profileRes] = await Promise.all([
    supabase.from("companies").select("*").eq("id", companyId).single(),
    supabase.from("company_certifications").select("*").eq("company_id", companyId),
    supabase.from("company_experience").select("*").eq("company_id", companyId).order("fecha_inicio", { ascending: false }),
    supabase.from("company_team").select("*").eq("company_id", companyId),
    supabase.from("company_equipment").select("*").eq("company_id", companyId).order("created_at", { ascending: false }),
    supabase.from("profiles").select("plan_tier").eq("user_id", userId).single(),
  ]);

  const c = compRes.data as Record<string, unknown> | null;
  const companyData: CompanyData = c ? {
    name: (c.name as string) || "",
    cif: (c.cif as string) || "",
    address: (c.address as string) || "",
    phone: (c.phone as string) || "",
    website: (c.website as string) || "",
    facturacion_anual: c.facturacion_anual?.toString() || "",
    patrimonio_neto: c.patrimonio_neto?.toString() || "",
    clasificacion_empresarial: (c.clasificacion_empresarial as string) || "",
    capacidad_tecnica: (c.capacidad_tecnica as string) || "",
    capacidad_economica: (c.capacidad_economica as string) || "",
    sectores_actividad: (c.sectores_actividad as string[]) || [],
  } : EMPTY_COMPANY;

  return {
    companyId,
    companyData,
    planTier: ((profileRes.data as Record<string, unknown> | null)?.plan_tier as string) || "starter",
    certifications: (certRes.data || []) as Certification[],
    experience: (expRes.data || []) as Experience[],
    team: (teamRes.data || []) as TeamMember[],
    equipment: (equipRes.data || []) as Equipment[],
  };
}

/**
 * Hook central para CompanyProfile — compatible con React 18 Concurrent Model.
 */
export function useCompanyProfile() {
  const { user } = useAuth();
  const { currencyOption } = useCurrency();
  const queryClient = useQueryClient();

  // Estado local para edición
  const [company, setCompany] = useState<CompanyData>(EMPTY_COMPANY);
  const [saving, setSaving] = useState(false);
  const [companyId, setCompanyId] = useState<string | null>(null);

  const { isLoading, data } = useQuery({
    queryKey: queryKeys.company(user?.id ?? ""),
    queryFn: () => fetchCompanySetup(user!.id),
    enabled: !!user,
    staleTime: 2 * 60 * 1000,
  });

  // Instancias CRUD
  const certifications = useEntityCrud<Certification>("company_certifications", companyId);
  const experience = useEntityCrud<Experience>("company_experience", companyId);
  const team = useEntityCrud<TeamMember>("company_team", companyId);
  const equipment = useEntityCrud<Equipment>("company_equipment", companyId);

  // Sincronizar estado local en useEffect (sin violaciones de ciclo de vida en render)
  useEffect(() => {
    if (data) {
      setCompanyId(data.companyId);
      setCompany(data.companyData);
      certifications.setAll(data.certifications || []);
      experience.setAll(data.experience || []);
      team.setAll(data.team || []);
      equipment.setAll(data.equipment || []);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const handleCompanySwitch = async (newCompanyId: string) => {
    try {
      await supabase.from("profiles").update({ company_id: newCompanyId }).eq("user_id", user!.id);
      // Invalida la query para refetch con la nueva empresa
      queryClient.invalidateQueries({ queryKey: queryKeys.company(user?.id ?? "") });
      queryClient.invalidateQueries({ queryKey: queryKeys.company(newCompanyId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.profile(user?.id ?? "") });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error al cambiar empresa";
      toast({ title: "Error", description: msg, variant: "destructive" });
    }
  };

  /**
   * saveCompany recibe los datos ya validados por react-hook-form + Zod.
   */
  const saveCompany = async (formData: CompanyFormData & { sectores_actividad: string[] }) => {
    if (!companyId) {
      toast({ title: "No hay empresa vinculada", variant: "destructive" });
      return;
    }
    setSaving(true);
    setCompany((prev) => ({ ...prev, ...formData }));
    const { error } = await supabase.from("companies").update({
      name: formData.name,
      cif: formData.cif || null,
      address: formData.address || null,
      phone: formData.phone || null,
      website: formData.website || null,
      facturacion_anual: formData.facturacion_anual ? parseFloat(formData.facturacion_anual) : null,
      patrimonio_neto: formData.patrimonio_neto ? parseFloat(formData.patrimonio_neto) : null,
      clasificacion_empresarial: formData.clasificacion_empresarial || null,
      capacidad_tecnica: formData.capacidad_tecnica || null,
      capacidad_economica: formData.capacidad_economica || null,
      sectores_actividad: formData.sectores_actividad,
    }).eq("id", companyId);
    setSaving(false);
    if (error) {
      toast({ title: "Error guardando", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "✅ Empresa actualizada correctamente" });
      queryClient.invalidateQueries({ queryKey: queryKeys.company(user?.id ?? "") });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboardStats(companyId) });
    }
  };

  const toggleSector = (sector: string) => {
    setCompany((prev) => ({
      ...prev,
      sectores_actividad: prev.sectores_actividad.includes(sector)
        ? prev.sectores_actividad.filter((s) => s !== sector)
        : [...prev.sectores_actividad, sector],
    }));
  };

  return {
    user,
    loading: isLoading,
    saving,
    companyId,
    planTier: data?.planTier ?? "starter",
    company,
    setCompany,
    currencySymbol: currencyOption.symbol,
    saveCompany,
    toggleSector,
    handleCompanySwitch,
    certifications,
    experience,
    team,
    equipment,
  };
}
