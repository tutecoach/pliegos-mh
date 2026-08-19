import { describe, it, expect } from "vitest";
import { reportDataToHtml } from "@/lib/report-export";
import type { ReportData, SolvenciaItem } from "@/types/tender";

describe("Tier 2: Report JSON Normalization & Traversal Tests", () => {
  describe("Solvencia Normalization — Polymorphic Input Support", () => {
    it("handles legacy string array solvencia format cleanly", () => {
      const report: ReportData = {
        sector_detectado: "Construcción",
        solvencia: {
          tecnica: ["3 contratos similares en los últimos 5 años", "Maquinaria pesada propia"] as any,
          economica: ["Facturación anual mínima de 1.000.000€"] as any,
        },
      };

      const html = reportDataToHtml(report, "Licitación Test");
      expect(html).not.toContain("[object Object]");
      expect(html).toContain("3 contratos similares");
      expect(html).toContain("Maquinaria pesada propia");
      expect(html).toContain("Facturación anual mínima de 1.000.000€");
    });

    it("handles structured object solvencia {texto, fuente} format", () => {
      const report: ReportData = {
        solvencia: {
          tecnica: [
            { texto: "3 obras viales ejecutadas", fuente: "PCAP Cláusula 7.1" },
            { texto: "Jefe de obra colegiado", fuente: "PPT Apartado 3" },
          ] as any,
          economica: [
            { texto: "Volumen de negocios >= 2M€", fuente: "Cuadro de Características" },
          ] as any,
        },
      };

      const html = reportDataToHtml(report, "Licitación Test");
      expect(html).not.toContain("[object Object]");
      expect(html).toContain("3 obras viales ejecutadas");
      expect(html).toContain("(Fuente: PCAP Cláusula 7.1)");
      expect(html).toContain("Jefe de obra colegiado");
      expect(html).toContain("(Fuente: PPT Apartado 3)");
      expect(html).toContain("Volumen de negocios &gt;= 2M€");
    });

    it("handles alternative property names like {descripcion} or {detalle}", () => {
      const report: ReportData = {
        solvencia: {
          profesional: [
            { descripcion: "Certificación PMP vigente", fuente: "Anexo II" },
            { detalle: "Equipo de soporte 24/7", fuente: "Anexo IV" },
          ] as any,
        },
      };

      const html = reportDataToHtml(report, "Licitación Test");
      expect(html).not.toContain("[object Object]");
      expect(html).toContain("Certificación PMP vigente");
      expect(html).toContain("(Fuente: Anexo II)");
      expect(html).toContain("Equipo de soporte 24/7");
      expect(html).toContain("(Fuente: Anexo IV)");
    });

    it("handles non-array single object solvencia gracefully", () => {
      const report: ReportData = {
        solvencia: {
          tecnica: { texto: "Experiencia de 5 años en el sector", fuente: "Pliego Único" } as any,
        },
      };

      const html = reportDataToHtml(report, "Licitación Test");
      expect(html).not.toContain("[object Object]");
      expect(html).toContain("Experiencia de 5 años en el sector");
      expect(html).toContain("(Fuente: Pliego Único)");
    });
  });

  describe("Criteria Weighting Parsing & Ponderation Accumulation", () => {
    it("safely accumulates mixed numeric and string ponderations without concatenation bugs", () => {
      const rawCriterios = [
        { criterio: "Oferta Económica", ponderacion: 40, tipo: "automatico" },
        { criterio: "Plazo de Garantía", ponderacion: "15", tipo: "automatico" },
        { criterio: "Memoria Técnica", ponderacion: "25", tipo: "juicio_valor" },
        { criterio: "Mejoras Energéticas", ponderacion: 20, tipo: "juicio_valor" },
      ];

      // Safe accumulator function as used in EconomicSimulator
      const totalPoints = rawCriterios.reduce((acc, c) => acc + (Number(c.ponderacion) || 0), 0);
      expect(totalPoints).toBe(100);
      expect(typeof totalPoints).toBe("number");
      expect(totalPoints).not.toBe("040152520");
    });

    it("renders criteria in export HTML with accurate formatting", () => {
      const report: ReportData = {
        criterios_adjudicacion: [
          { criterio: "Precio", tipo: "automatico", ponderacion: 60, formula: "P = (Po/Pm) * 60" },
          { criterio: "Calidad Técnica", tipo: "juicio_valor", ponderacion: 40 },
        ],
      };

      const html = reportDataToHtml(report, "Licitación Criterios");
      expect(html).toContain("Criterios de Adjudicación");
      expect(html).toContain("Precio");
      expect(html).toContain("60%");
      expect(html).toContain("P = (Po/Pm) * 60");
      expect(html).toContain("Calidad Técnica");
      expect(html).toContain("40%");
    });
  });

  describe("Recommendation Categorization Mapping", () => {
    it("accurately maps all 4 standard recommendation codes to user-facing labels", () => {
      const labels: Record<string, string> = {
        alta: "✅ Alta probabilidad – Presentarse",
        media: "⚠️ Probabilidad media – Evaluar",
        baja: "⚠️ Probabilidad baja – Riesgo elevado",
        no_recomendable: "❌ No recomendable presentarse",
      };

      const testCases: Array<{ code: "alta" | "media" | "baja" | "no_recomendable"; text: string }> = [
        { code: "alta", text: "Alta probabilidad" },
        { code: "media", text: "Probabilidad media" },
        { code: "baja", text: "Probabilidad baja" },
        { code: "no_recomendable", text: "No recomendable" },
      ];

      for (const tc of testCases) {
        const report: ReportData = {
          scoring: {
            iat: 80,
            ire: 20,
            pea: 75,
            recomendacion_presentarse: tc.code,
          },
        };
        const html = reportDataToHtml(report, "Test Rec");
        expect(html).toContain(tc.text);
      }
    });

    it("handles fallback gracefully when recommendation string is custom or unmapped", () => {
      const report: ReportData = {
        scoring: {
          iat: 50,
          ire: 50,
          pea: 50,
          recomendacion_presentarse: "favorable_con_reservas" as any,
        },
      };
      const html = reportDataToHtml(report, "Test Fallback");
      expect(html).toContain("favorable_con_reservas");
    });
  });
});
