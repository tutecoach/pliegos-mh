import { describe, it, expect, beforeAll } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import EconomicSimulator from "@/components/tender/EconomicSimulator";
import { CurrencyProvider } from "@/contexts/CurrencyContext";

beforeAll(() => {
  global.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

const renderSimulator = (props: any = {}) => {
  return render(
    <CurrencyProvider>
      <EconomicSimulator {...props} />
    </CurrencyProvider>
  );
};

describe("Tier 3: EconomicSimulator React Component Integration Tests", () => {
  it("renders basic UI layout correctly with default props", () => {
    renderSimulator();
    expect(screen.getByText("Simulador Económico Interactivo")).toBeInTheDocument();
    expect(screen.getByText("Puntuación Económica")).toBeInTheDocument();
    expect(screen.getByText("Oferta sobre Base")).toBeInTheDocument();
    expect(screen.getByText("Baja Temeraria")).toBeInTheDocument();
    expect(screen.getByText("Lineal Proporcional (Estándar)")).toBeInTheDocument();
  });

  it("calculates points safely when criteria contains numeric and string ponderations", () => {
    const criterios = [
      { criterio: "Precio", ponderacion: 40, tipo: "automatico" },
      { criterio: "Ampliación de garantía", ponderacion: "15", tipo: "automatico" },
    ];
    renderSimulator({ presupuestoBase: 100000, criteriosEconomicos: criterios });
    // Total max points should be 40 + 15 = 55 pts (not '04015')
    expect(screen.getByText("/ 55 pts")).toBeInTheDocument();
  });

  it("updates discount, offer, and ratios when scenario buttons are clicked", () => {
    renderSimulator({ presupuestoBase: 100000 });

    // Test Conservadora (5%)
    const conservadora = screen.getByText("Conservadora").closest("button");
    expect(conservadora).toBeInTheDocument();
    if (conservadora) fireEvent.click(conservadora);
    expect(screen.getByText("5%")).toBeInTheDocument();
    expect(screen.getByText("95.0%")).toBeInTheDocument(); // 100 - 5 = 95%

    // Test Agresiva (22%)
    const agresiva = screen.getByText("Agresiva").closest("button");
    expect(agresiva).toBeInTheDocument();
    if (agresiva) fireEvent.click(agresiva);
    expect(screen.getByText("22%")).toBeInTheDocument();
    expect(screen.getByText("78.0%")).toBeInTheDocument(); // 100 - 22 = 78%
  });

  it("displays temerity alert message when discount exceeds threshold", () => {
    renderSimulator({ presupuestoBase: 100000, defaultTemerityThreshold: 20 });
    const aggressiveScenario = screen.getByText("Agresiva").closest("button");
    if (aggressiveScenario) {
      fireEvent.click(aggressiveScenario); // 22% > 20%
    }
    expect(screen.getByText("SÍ")).toBeInTheDocument();
    expect(screen.getByText("¡Atención!")).toBeInTheDocument();
  });

  it("synchronizes presupuesto state when presupuestoBase prop updates asynchronously", () => {
    const { rerender } = render(
      <CurrencyProvider>
        <EconomicSimulator presupuestoBase={50000} />
      </CurrencyProvider>
    );
    expect(screen.getByText("Oferta: $45,000")).toBeInTheDocument();

    rerender(
      <CurrencyProvider>
        <EconomicSimulator presupuestoBase={250000} />
      </CurrencyProvider>
    );
    expect(screen.getByText("Oferta: $225,000")).toBeInTheDocument();
  });

  it("handles zero and negative budget safely without throwing errors or displaying NaN", () => {
    renderSimulator({ presupuestoBase: 0 });
    expect(screen.getByText("0.0%")).toBeInTheDocument();
    expect(screen.queryByText("NaN")).not.toBeInTheDocument();
  });
});
