import { describe, it, expect } from "vitest";
import { companySchema } from "@/schemas/company.schema";
import { tenderSchema } from "@/schemas/tender.schema";

describe("Tier 2: Schema Validation Tests (Zod)", () => {
  // ─── companySchema ────────────────────────────────────────────────────────────
  describe("companySchema", () => {
    it("validates a minimal valid company object (only name >= 2 chars)", () => {
      const result = companySchema.safeParse({ name: "Mi Empresa SL" });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.name).toBe("Mi Empresa SL");
      }
    });

    it("rejects company name with fewer than 2 characters", () => {
      const result = companySchema.safeParse({ name: "A" });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0].message).toMatch(/2 caracteres/);
    });

    it("rejects empty company name", () => {
      const result = companySchema.safeParse({ name: "" });
      expect(result.success).toBe(false);
    });

    it("accepts valid international and national phone formats", () => {
      const validPhones = [
        "+34 600 123 456",
        "+34910000000",
        "+1 (555) 123-4567",
        "912345678",
        "+54 9 11 2345-6789",
      ];
      for (const phone of validPhones) {
        const res = companySchema.safeParse({ name: "Empresa", phone });
        expect(res.success).toBe(true);
      }
    });

    it("rejects phone numbers with invalid characters or too short", () => {
      const invalidPhones = ["abc-def-ghi", "123", "+34-PHONE-NOW", "12345678901234567890123"];
      for (const phone of invalidPhones) {
        const res = companySchema.safeParse({ name: "Empresa", phone });
        expect(res.success).toBe(false);
        expect(res.error?.issues[0].message).toMatch(/teléfono/i);
      }
    });

    it("accepts empty or undefined phone (optional field)", () => {
      expect(companySchema.safeParse({ name: "Empresa", phone: "" }).success).toBe(true);
      expect(companySchema.safeParse({ name: "Empresa" }).success).toBe(true);
    });

    it("validates website URL patterns correctly", () => {
      expect(companySchema.safeParse({ name: "Empresa", website: "https://miempresa.com" }).success).toBe(true);
      expect(companySchema.safeParse({ name: "Empresa", website: "http://empresa.es/pliegos" }).success).toBe(true);
      expect(companySchema.safeParse({ name: "Empresa", website: "www.empresa.com" }).success).toBe(true);
      expect(companySchema.safeParse({ name: "Empresa", website: "" }).success).toBe(true);

      // Rejects website with internal spaces
      const invalidSpace = companySchema.safeParse({ name: "Empresa", website: "mi empresa .com" });
      expect(invalidSpace.success).toBe(false);
      expect(invalidSpace.error?.issues[0].message).toMatch(/URL válida/i);
    });

    it("validates full corporate profile with all financial and technical fields", () => {
      const fullProfile = {
        name: "Constructora Pérez e Hijos SL",
        cif: "B12345678",
        address: "Av. de la Constitución 45, 28001 Madrid",
        phone: "+34 91 555 66 77",
        website: "https://constructoraperez.es",
        facturacion_anual: "2500000.75",
        patrimonio_neto: "950000.00",
        clasificacion_empresarial: "Grupo C, Subgrupo 04, Categoría 4",
        capacidad_tecnica: "Flota de maquinaria pesada propia y 35 ingenieros en plantilla",
        capacidad_economica: "Líneas de crédito bancarias activas por 1.5M€ y ratio de solvencia 1.8",
      };
      const result = companySchema.safeParse(fullProfile);
      expect(result.success).toBe(true);
    });
  });

  // ─── tenderSchema ─────────────────────────────────────────────────────────────
  describe("tenderSchema", () => {
    const VALID_BASE_TENDER = {
      title: "Servicio de mantenimiento integral de instalaciones",
      projectId: "550e8400-e29b-41d4-a716-446655440000",
    };

    it("validates a minimal tender with title and projectId", () => {
      const result = tenderSchema.safeParse(VALID_BASE_TENDER);
      expect(result.success).toBe(true);
    });

    it("enforces title length boundary constraints: [3, 200]", () => {
      // Below min (2 chars) -> fails
      expect(tenderSchema.safeParse({ ...VALID_BASE_TENDER, title: "AB" }).success).toBe(false);

      // Exact min (3 chars) -> passes
      expect(tenderSchema.safeParse({ ...VALID_BASE_TENDER, title: "ABC" }).success).toBe(true);

      // Exact max (200 chars) -> passes
      expect(tenderSchema.safeParse({ ...VALID_BASE_TENDER, title: "A".repeat(200) }).success).toBe(true);

      // Above max (201 chars) -> fails
      const tooLong = tenderSchema.safeParse({ ...VALID_BASE_TENDER, title: "A".repeat(201) });
      expect(tooLong.success).toBe(false);
      expect(tooLong.error?.issues[0].message).toMatch(/demasiado largo/);
    });

    it("rejects empty projectId", () => {
      const result = tenderSchema.safeParse({ ...VALID_BASE_TENDER, projectId: "" });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0].path).toContain("projectId");
    });

    it("validates financial amount fields with numeric string coercion and guards against invalid input", () => {
      // Valid numeric amounts
      expect(tenderSchema.safeParse({ ...VALID_BASE_TENDER, contractAmount: "500000" }).success).toBe(true);
      expect(tenderSchema.safeParse({ ...VALID_BASE_TENDER, contractAmount: "123456.78" }).success).toBe(true);
      expect(tenderSchema.safeParse({ ...VALID_BASE_TENDER, valorEstimado: "600000" }).success).toBe(true);
      expect(tenderSchema.safeParse({ ...VALID_BASE_TENDER, garantiaProv: "15000" }).success).toBe(true);
      expect(tenderSchema.safeParse({ ...VALID_BASE_TENDER, garantiaDef: "25000" }).success).toBe(true);

      // Empty amounts allowed (optional fields)
      expect(tenderSchema.safeParse({ ...VALID_BASE_TENDER, contractAmount: "", valorEstimado: "" }).success).toBe(true);

      // Invalid text strings in numeric fields rejected
      const invalidAmount = tenderSchema.safeParse({ ...VALID_BASE_TENDER, contractAmount: "quinientos mil" });
      expect(invalidAmount.success).toBe(false);
      expect(invalidAmount.error?.issues[0].message).toMatch(/número válido/);

      const invalidGarantia = tenderSchema.safeParse({ ...VALID_BASE_TENDER, garantiaDef: "cinco por ciento" });
      expect(invalidGarantia.success).toBe(false);
    });

    it("validates a fully populated tender record across all fields", () => {
      const fullTender = {
        title: "Obras de modernización de la red de saneamiento y abastecimiento de agua",
        contractingEntity: "Mancomunidad de Aguas del Sur",
        contractAmount: "1750000.00",
        valorEstimado: "2100000.00",
        duration: "24 meses",
        deadline: "2026-11-30T14:00",
        garantiaProv: "52500.00",
        garantiaDef: "87500.00",
        clasificacionReq: "Grupo E, Subgrupo 01, Categoría 4",
        sector: "Agua y Saneamiento",
        projectId: "proj-water-2026",
      };
      const result = tenderSchema.safeParse(fullTender);
      expect(result.success).toBe(true);
    });
  });
});
