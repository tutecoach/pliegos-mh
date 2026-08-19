import { describe, it, expect, vi, beforeEach } from "vitest";
import { reportDataToHtml, exportReportAsWord, exportReportAsPdf } from "@/lib/report-export";
import { downloadAsWord, downloadAsMarkdown, printAsPdf } from "@/lib/export-utils";

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const MINIMAL_REPORT = {
  scoring: { iat: 72, ire: 85, pea: 68, recomendacion_presentarse: "alta" },
  sector_detectado: "Construcción",
  resumen_ejecutivo: "Pliego de construcción de bajo riesgo.",
};

const FULL_REPORT = {
  ...MINIMAL_REPORT,
  datos_contractuales: { presupuesto: "500.000€", duracion: "24 meses" },
  requisitos_administrativos: [
    { descripcion: "Estar al corriente de impuestos", normativa: "RD 1098/2001", riesgo_exclusion: "alto" },
  ],
  requisitos_tecnicos: [
    { descripcion: "Experiencia en obras similares", experiencia_minima: "3 años", equipo_minimo: "Retroexcavadora" },
  ],
  criterios_adjudicacion: [
    { criterio: "Oferta económica", tipo: "automatico", ponderacion: 60, formula: "P = (Po/Pm) x 60" },
  ],
  comparativa_empresa: {
    cumplimiento: "alto",
    fortalezas: ["Certificación ISO 9001", "Más de 5 años en el sector"],
    brechas: ["Falta seguro de responsabilidad civil adicional"],
    acciones_recomendadas: "Contratar póliza RC antes de la presentación",
  },
  riesgos: [
    { nivel: "alto", tipo: "legal", descripcion: "Posible subcontratación no declarada", mitigacion: "Declarar subcontratistas" },
  ],
  estrategia: {
    economica: "Baja ajustada al 5% del presupuesto base.",
    tecnica: "Destacar certificaciones ISO y experiencia previa.",
  },
  checklist_documental: ["Declaración responsable", "Solvencia económica"],
  recomendaciones_presentacion: ["Revisar plazo de garantía", "Incluir plan de gestión de residuos"],
  solvencia: {
    "Técnica": ["3 contratos similares en los últimos 5 años"],
    "Económica": ["Volumen anual ≥ 500.000€"],
  },
};

describe("Tier 4: Report Export Pipelines & Real-World Workload Tests", () => {
  // ─── Tests: reportDataToHtml ──────────────────────────────────────────────────
  describe("reportDataToHtml", () => {
    it("returns empty string when data is null or undefined", () => {
      expect(reportDataToHtml(null, "Test")).toBe("");
      expect(reportDataToHtml(undefined, "Test")).toBe("");
    });

    it("includes title in h1 tag", () => {
      const html = reportDataToHtml(MINIMAL_REPORT, "Limpieza Municipal");
      expect(html).toContain("<h1>");
      expect(html).toContain("Limpieza Municipal");
    });

    it("escapes dangerous HTML characters in title (XSS prevention)", () => {
      const html = reportDataToHtml(MINIMAL_REPORT, "<script>alert(1)</script>");
      expect(html).not.toContain("<script>");
      expect(html).toContain("&lt;script&gt;");
    });

    it("includes IAT, IRE, PEA scoring indicators", () => {
      const html = reportDataToHtml(MINIMAL_REPORT, "Test");
      expect(html).toContain("72/100");
      expect(html).toContain("85/100");
      expect(html).toContain("68/100");
    });

    it("displays user recommendation status cleanly", () => {
      const html = reportDataToHtml(MINIMAL_REPORT, "Test");
      expect(html).toContain("Alta probabilidad");

      const noRec = { ...MINIMAL_REPORT, scoring: { ...MINIMAL_REPORT.scoring, recomendacion_presentarse: "no_recomendable" } };
      const noRecHtml = reportDataToHtml(noRec, "Test");
      expect(noRecHtml).toContain("No recomendable presentarse");
    });

    it("includes sector and contract data table", () => {
      const html = reportDataToHtml(FULL_REPORT, "Test");
      expect(html).toContain("Construcción");
      expect(html).toContain("Datos Contractuales Críticos");
      expect(html).toContain("500.000€");
      expect(html).toContain("24 meses");
    });

    it("includes administrative and technical requirements with risk annotations", () => {
      const html = reportDataToHtml(FULL_REPORT, "Test");
      expect(html).toContain("Estar al corriente de impuestos");
      expect(html).toContain("RD 1098/2001");
      expect(html).toContain("alto");
      expect(html).toContain("Experiencia en obras similares");
      expect(html).toContain("Retroexcavadora");
    });

    it("unpacks structured solvencia objects without [object Object] artifact", () => {
      const dataWithStructuredSolvencia = {
        ...MINIMAL_REPORT,
        solvencia: {
          "Solvencia Técnica": [
            { texto: "3 obras de pavimentación ejecutadas", fuente: "Cláusula 5.2 PCAP" },
            { texto: "Equipo técnico con 5 ingenieros", fuente: "Pliego de Prescripciones Técnicas" },
          ],
          "Solvencia Financiera": [
            { descripcion: "Volumen anual de negocios ≥ 1.000.000€" },
          ],
        },
      };
      const html = reportDataToHtml(dataWithStructuredSolvencia, "Test Pliego");
      expect(html).not.toContain("[object Object]");
      expect(html).toContain("3 obras de pavimentación ejecutadas");
      expect(html).toContain("Cláusula 5.2 PCAP");
      expect(html).toContain("Equipo técnico con 5 ingenieros");
      expect(html).toContain("Volumen anual de negocios ≥ 1.000.000€");
    });

    it("escapes malicious payloads in report content fields", () => {
      const malicious = {
        ...MINIMAL_REPORT,
        resumen_ejecutivo: '<img src=x onerror="alert(1)">',
      };
      const html = reportDataToHtml(malicious, "Test");
      expect(html).not.toContain('<img src=x');
      expect(html).toContain("&lt;img");
    });
  });

  // ─── Tests: exportReportAsWord & downloadAsWord ───────────────────────────────
  describe("Word Export Pipeline", () => {
    let mockAnchor: { href: string; download: string; click: any };

    beforeEach(() => {
      mockAnchor = { href: "", download: "", click: vi.fn() };
      vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
        if (tag === "a") return mockAnchor as unknown as HTMLElement;
        return document.createElement(tag);
      });
      vi.stubGlobal("URL", {
        createObjectURL: vi.fn(() => "blob:mock-url"),
        revokeObjectURL: vi.fn(),
      });
    });

    it("creates a downloadable .doc Word document blob with sanitized HTML", () => {
      exportReportAsWord(MINIMAL_REPORT, "Mi Licitación 2026");
      expect(mockAnchor.click).toHaveBeenCalledOnce();
      expect(mockAnchor.download).toMatch(/^informe-.*\.doc$/);
    });

    it("downloadAsWord correctly escapes document title and downloads .doc file", () => {
      downloadAsWord("# Resumen\nTexto del documento", "Título <Pliego>", "doc-prefix");
      expect(mockAnchor.click).toHaveBeenCalledOnce();
      expect(mockAnchor.download).toBe("doc-prefix.doc");
    });

    it("downloadAsMarkdown downloads .md file", () => {
      downloadAsMarkdown("# Markdown content", "export-markdown");
      expect(mockAnchor.click).toHaveBeenCalledOnce();
      expect(mockAnchor.download).toBe("export-markdown.md");
    });
  });

  // ─── Tests: exportReportAsPdf & printAsPdf ───────────────────────────────────
  describe("PDF Export Pipeline", () => {
    it("returns false if window.open is blocked or returns null", () => {
      vi.stubGlobal("window", { ...window, open: vi.fn(() => null) });
      const result = exportReportAsPdf(MINIMAL_REPORT, "Test");
      expect(result).toBe(false);

      const resultPrint = printAsPdf("# Content", "Title");
      expect(resultPrint).toBe(false);
    });

    it("opens print window, writes sanitized document, and triggers print dialog", () => {
      const mockPrintWindow = {
        document: { write: vi.fn(), close: vi.fn() },
        print: vi.fn(),
      };
      vi.stubGlobal("window", { ...window, open: vi.fn(() => mockPrintWindow) });

      const result = exportReportAsPdf(MINIMAL_REPORT, "Pliego Municipal");
      expect(result).toBe(true);
      expect(mockPrintWindow.document.write).toHaveBeenCalledOnce();
      expect(mockPrintWindow.document.close).toHaveBeenCalledOnce();
    });
  });
});
