import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useCurrency } from "@/contexts/CurrencyContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { ensureCompanySetupForUser } from "@/lib/company-setup";
import type { TenderFormData } from "@/schemas/tender.schema";
import type { ReportData } from "@/types/tender";

export type AnalysisStep = "info" | "upload" | "analyzing" | "results";

/**
 * Hook central para el flujo de NewAnalysis.
 * Separa toda la lógica de negocio del componente de UI.
 */
export function useNewAnalysis() {
  const { user } = useAuth();
  const { currencyOption } = useCurrency();
  const navigate = useNavigate();

  const [step, setStep] = useState<AnalysisStep>("info");
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [allCompanies, setAllCompanies] = useState<{ id: string; name: string }[]>([]);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [planTier, setPlanTier] = useState<string>("starter");

  // El estado del form es gestionado por TenderInfoForm (react-hook-form)
  const [defaultProjectId, setDefaultProjectId] = useState("");

  const [tenderId, setTenderId] = useState<string | null>(null);
  const [reportData, setReportData] = useState<ReportData | null>(null);
  const [lastFormData, setLastFormData] = useState<TenderFormData | null>(null);
  const [showSimulator, setShowSimulator] = useState(false);
  const [uploadedDocsCount, setUploadedDocsCount] = useState(0);
  const [startingAnalysis, setStartingAnalysis] = useState(false);

  // Refs para gestión de temporizadores (evita memory leaks)
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const watchdogTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
    if (watchdogTimeoutRef.current) {
      clearTimeout(watchdogTimeoutRef.current);
      watchdogTimeoutRef.current = null;
    }
  }, []);

  // Limpieza al desmontar el componente
  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, [clearTimers]);

  const loadCompaniesForUser = async (userId: string) => {
    const [ucRes, profileRes] = await Promise.all([
      supabase.from("user_companies").select("company_id").eq("user_id", userId),
      supabase.from("profiles").select("company_id, plan_tier").eq("user_id", userId).single(),
    ]);
    const companyIds = new Set<string>();
    const profileData = profileRes.data as { company_id?: string | null; plan_tier?: string | null } | null;
    if (profileData?.company_id) companyIds.add(profileData.company_id);
    (ucRes.data || []).forEach((uc: { company_id: string }) => companyIds.add(uc.company_id));
    setPlanTier(profileData?.plan_tier || "starter");
    if (companyIds.size > 0) {
      const { data: companiesData } = await supabase
        .from("companies").select("id, name").in("id", Array.from(companyIds));
      setAllCompanies(companiesData || []);
    }
    return profileData?.company_id || null;
  };

  const loadProjectsForCompany = async (cId: string) => {
    const { data } = await supabase.from("projects").select("id, name").eq("company_id", cId).is("deleted_at", null);
    setProjects(data || []);
    if (data && data.length > 0) setDefaultProjectId(data[0].id);
  };

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      setLoading(true);
      try {
        const { companyId: ensuredId, projects: ensuredProjects, defaultProjectId: defaultProjId } = await ensureCompanySetupForUser(user.id);
        setCompanyId(ensuredId);
        setProjects(ensuredProjects);
        setDefaultProjectId(defaultProjId);
        await loadCompaniesForUser(user.id);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "No se pudo preparar empresa/proyecto.";
        toast({ title: "Error de configuración", description: msg, variant: "destructive" });
      } finally {
        setLoading(false);
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const handleCompanySwitch = async (newCompanyId: string) => {
    try {
      if (user) {
        await supabase.from("profiles").update({ company_id: newCompanyId }).eq("user_id", user.id);
      }
      setCompanyId(newCompanyId);
      await loadProjectsForCompany(newCompanyId);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error al cambiar empresa";
      toast({ title: "Error", description: msg, variant: "destructive" });
    }
  };

  /**
   * createTender recibe los datos ya validados por TenderInfoForm (react-hook-form + Zod).
   */
  const createTender = async (formData: TenderFormData) => {
    if (!companyId || !formData.projectId) {
      toast({ title: "Error de configuración", description: "No se pudo vincular tu empresa.", variant: "destructive" });
      return;
    }
    setLastFormData(formData);
    const { data: tender, error } = await supabase.from("tenders").insert({
      title: formData.title.trim(),
      company_id: companyId,
      project_id: formData.projectId,
      contracting_entity: formData.contractingEntity?.trim() || null,
      contract_amount: formData.contractAmount ? parseFloat(formData.contractAmount) : null,
      duration: formData.duration?.trim() || null,
      submission_deadline: formData.deadline || null,
      created_by: user?.id,
      sector: formData.sector || null,
      garantia_provisional: formData.garantiaProv ? parseFloat(formData.garantiaProv) : null,
      garantia_definitiva: formData.garantiaDef ? parseFloat(formData.garantiaDef) : null,
      clasificacion_requerida: formData.clasificacionReq || null,
      valor_estimado: formData.valorEstimado ? parseFloat(formData.valorEstimado) : null,
    }).select("id").single();
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    setTenderId((tender as { id: string }).id);
    setUploadedDocsCount(0);
    setStep("upload");
  };

  const startAnalysis = async () => {
    if (!tenderId || !companyId || startingAnalysis) return;
    setStartingAnalysis(true);
    clearTimers();

    const { count: docsCount, error: docsError } = await supabase
      .from("tender_documents").select("id", { count: "exact", head: true }).eq("tender_id", tenderId);
    if (docsError || !docsCount || docsCount < 1) {
      toast({ title: "Sube al menos un PDF", description: "Necesitamos al menos un documento para ejecutar el análisis.", variant: "destructive" });
      setStartingAnalysis(false);
      return;
    }
    setStep("analyzing");
    const { data: report, error: reportError } = await supabase.from("analysis_reports")
      .insert({ tender_id: tenderId, company_id: companyId, created_by: user?.id, status: "processing" })
      .select("id").single();
    if (reportError) {
      toast({ title: "Error", description: reportError.message, variant: "destructive" });
      setStep("upload");
      setStartingAnalysis(false);
      return;
    }
    const reportId = (report as { id: string }).id;

    // Polling variable to stop if results arrive via invoke
    let finished = false;

    // 1. Invocación de la función (puede tardar y dar timeout en el cliente)
    supabase.functions.invoke("analyze-tender", { body: { reportId } })
      .then(({ data, error: fnError }) => {
        if (finished) return;
        if (fnError) throw fnError;
        if (data?.report_data) {
          finished = true;
          clearTimers();
          setReportData(data.report_data as ReportData);
          setStep("results");
          setStartingAnalysis(false);
        }
      })
      .catch((err: unknown) => {
        console.error("Error en invoke (posible timeout), el polling continuará:", err);
      });

    // 2. Polling de respaldo (cada 5 seg) para detectar cuando el motor termine en DB
    pollIntervalRef.current = setInterval(async () => {
      if (finished) {
        clearTimers();
        return;
      }

      const { data: currentReport } = await supabase
        .from("analysis_reports")
        .select("status, report_data")
        .eq("id", reportId)
        .single();

      if (currentReport?.status === "completed" && currentReport.report_data) {
        finished = true;
        clearTimers();
        setReportData(currentReport.report_data as unknown as ReportData);
        setStep("results");
        setStartingAnalysis(false);
      } else if (currentReport?.status === "error") {
        finished = true;
        clearTimers();
        setStep("upload");
        setStartingAnalysis(false);
        const reportDataObj = currentReport.report_data as { error?: string } | null;
        const msg = reportDataObj?.error || "El motor de IA devolvió un error.";
        toast({ title: "Error en el análisis", description: msg, variant: "destructive" });
      }
    }, 5000);

    // 3. Timeout de seguridad tras 5 minutos
    watchdogTimeoutRef.current = setTimeout(() => {
      if (!finished) {
        clearTimers();
        setStartingAnalysis(false);
        toast({
          title: "Análisis prolongado",
          description: "El análisis sigue procesándose en segundo plano. Puedes revisarlo en el Historial en unos minutos.",
          variant: "default",
        });
      }
    }, 300000);
  };

  return {
    step, setStep,
    loading,
    planTier,
    companyId,
    allCompanies,
    projects,
    defaultProjectId,
    tenderId,
    reportData,
    lastFormData,
    showSimulator, setShowSimulator,
    uploadedDocsCount, setUploadedDocsCount,
    startingAnalysis,
    currencySymbol: currencyOption.symbol,
    handleCompanySwitch,
    createTender,
    startAnalysis,
    navigateToDashboard: () => navigate("/dashboard"),
  };
}
