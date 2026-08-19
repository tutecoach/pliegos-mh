import { describe, it, expect, vi, beforeAll } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import AnalysisReport from "@/components/tender/AnalysisReport";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import type { ReportData } from "@/types/tender";

beforeAll(() => {
  global.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

// Component that intentionally throws to test ErrorBoundary
const FaultyComponent = ({ shouldThrow }: { shouldThrow?: boolean }) => {
  if (shouldThrow) {
    throw new Error("Simulated Rendering Crash");
  }
  return <div>Component rendered safely</div>;
};

describe("Tier 4: Contingency, ErrorBoundary & Malformed Payload Resilience", () => {
  describe("AI Fallback Contingency Mode", () => {
    it("renders contingency banner when report is generated in modo_contingencia", () => {
      const contingencyReport: ReportData = {
        modo_contingencia: true,
        sector_detectado: "Multisectorial",
        resumen_ejecutivo: "Informe preliminar generado sin el motor IA completo por falta de créditos.",
        scoring: {
          iat: 50,
          ire: 30,
          pea: 50,
          recomendacion_presentarse: "media",
        },
      };

      render(<AnalysisReport data={contingencyReport} />);
      expect(screen.getByText(/Informe Preliminar — Modo Contingencia/i)).toBeInTheDocument();
      expect(screen.getByText(/sin el motor IA completo/i)).toBeInTheDocument();
      expect(screen.getByText(/Re-analizar/i)).toBeInTheDocument();
    });

    it("renders raw analysis fallback when AI returns a parsing error", () => {
      const parseErrorReport: ReportData = {
        parse_error: true,
        raw_analysis: "Texto libre devuelto por el modelo sin estructura JSON válida.",
      };

      render(<AnalysisReport data={parseErrorReport} />);
      expect(screen.getByText("Análisis (formato libre)")).toBeInTheDocument();
      expect(screen.getByText(/Texto libre devuelto por el modelo/i)).toBeInTheDocument();
    });

    it("renders nothing safely when data prop is null or undefined", () => {
      const { container: c1 } = render(<AnalysisReport data={null} />);
      expect(c1.firstChild).toBeNull();

      const { container: c2 } = render(<AnalysisReport data={undefined} />);
      expect(c2.firstChild).toBeNull();
    });
  });

  describe("ErrorBoundary Resilience & Recovery", () => {
    it("catches child component crashes and displays fallback card", () => {
      // Suppress console.error during expected throw
      const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

      render(
        <ErrorBoundary fallbackTitle="Error en Simulador">
          <FaultyComponent shouldThrow={true} />
        </ErrorBoundary>
      );

      expect(screen.getByText("Error en Simulador")).toBeInTheDocument();
      expect(screen.getByText(/Ocurrió un error inesperado/i)).toBeInTheDocument();
      expect(screen.getByText("Simulated Rendering Crash")).toBeInTheDocument();
      expect(screen.getByText("Reintentar")).toBeInTheDocument();
      expect(screen.getByText("Ir al Dashboard")).toBeInTheDocument();

      consoleSpy.mockRestore();
    });

    it("allows error boundary recovery on retry after error resolution", () => {
      const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

      let triggerError = true;
      const StatefulWrapper = () => (
        <ErrorBoundary>
          {triggerError ? <FaultyComponent shouldThrow={true} /> : <FaultyComponent shouldThrow={false} />}
        </ErrorBoundary>
      );

      const { rerender } = render(<StatefulWrapper />);
      expect(screen.getByText("Algo salió mal")).toBeInTheDocument();

      // Resolve the error condition and click retry
      triggerError = false;
      rerender(<StatefulWrapper />);
      fireEvent.click(screen.getByText("Reintentar"));

      expect(screen.getByText("Component rendered safely")).toBeInTheDocument();

      consoleSpy.mockRestore();
    });
  });
});
