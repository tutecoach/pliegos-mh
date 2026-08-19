import { useState, useMemo, useEffect } from "react";
import { useCurrency } from "@/contexts/CurrencyContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calculator, AlertTriangle, CheckCircle } from "lucide-react";
import {
  calculateEconomicScore,
  calculateTemerityThreshold,
  calculateTrueMargin,
  calculateRiskLevel,
  EconomicFormula,
  RiskLevel,
} from "@/lib/scoring-engine";
import type { CriterioAdjudicacion } from "@/types/tender";

export interface EconomicSimulatorProps {
  presupuestoBase?: number;
  criteriosEconomicos?: CriterioAdjudicacion[];
  defaultFormula?: EconomicFormula;
  defaultTemerityThreshold?: number;
}

const EconomicSimulator = ({
  presupuestoBase = 100000,
  criteriosEconomicos = [],
  defaultFormula = "linear",
  defaultTemerityThreshold = 25,
}: EconomicSimulatorProps) => {
  const { formatCurrency } = useCurrency();
  const [bajaPercent, setBajaPercent] = useState<number>(10);
  const [presupuesto, setPresupuesto] = useState<number>(Number(presupuestoBase) || 100000);
  const [formula, setFormula] = useState<EconomicFormula>(defaultFormula);
  const [customMaxBaja, setCustomMaxBaja] = useState<number>(30);
  const [customThresholdPercent, setCustomThresholdPercent] = useState<number>(defaultTemerityThreshold);
  const [directCosts, setDirectCosts] = useState<string>("");

  // Synchronize budget state when external async data loads
  useEffect(() => {
    if (presupuestoBase !== undefined && presupuestoBase !== null && !isNaN(Number(presupuestoBase))) {
      setPresupuesto(Number(presupuestoBase));
    }
  }, [presupuestoBase]);

  // Safely compute economic maximum points without string type coercion
  const maxEconPoints = useMemo(() => {
    if (!criteriosEconomicos || criteriosEconomicos.length === 0) return 50;
    const total = criteriosEconomicos.reduce((acc: number, c: CriterioAdjudicacion) => {
      const p = Number(c?.ponderacion);
      return acc + (!isNaN(p) && p > 0 ? p : 0);
    }, 0);
    return total > 0 ? total : 50;
  }, [criteriosEconomicos]);

  // Compute all simulation metrics via pure math engine
  const simulation = useMemo(() => {
    const econResult = calculateEconomicScore(
      presupuesto,
      bajaPercent,
      maxEconPoints,
      formula,
      customMaxBaja
    );

    const temerity = calculateTemerityThreshold(
      presupuesto,
      customThresholdPercent,
      { oferta: econResult.oferta }
    );

    const parsedDirectCosts =
      directCosts.trim() !== "" && !isNaN(Number(directCosts)) ? Number(directCosts) : undefined;
    const marginResult = calculateTrueMargin(presupuesto, econResult.oferta, parsedDirectCosts);
    const riesgo: RiskLevel = calculateRiskLevel(bajaPercent, temerity.thresholdPercent);

    return {
      oferta: econResult.oferta,
      score: econResult.score,
      maxPoints: econResult.maxPoints,
      esTemeraria: temerity.isAbnormal,
      umbralTemeraria: temerity.thresholdAmount,
      thresholdPercent: temerity.thresholdPercent,
      rentabilidad: econResult.rentabilidad,
      riesgo,
      ratioToBudgetPercent: marginResult.ratioToBudgetPercent,
      grossMarginPercent: marginResult.grossMarginPercent,
      grossProfit: marginResult.grossProfit,
    };
  }, [presupuesto, bajaPercent, maxEconPoints, formula, customMaxBaja, customThresholdPercent, directCosts]);

  const riesgoColors: Record<RiskLevel, string> = {
    bajo: "bg-green-100 text-green-800",
    medio: "bg-yellow-100 text-yellow-800",
    alto: "bg-orange-100 text-orange-800",
    critico: "bg-red-100 text-red-800",
  };

  const scenarios = [
    { name: "Conservadora", baja: 5, desc: "Máximo margen, mínimo riesgo" },
    { name: "Moderada", baja: 12, desc: "Equilibrio puntuación/margen" },
    { name: "Agresiva", baja: 22, desc: "Máxima puntuación, margen bajo" },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calculator size={20} className="text-primary" />
          Simulador Económico Interactivo
        </CardTitle>
        <CardDescription>
          Simula diferentes escenarios de baja para evaluar impacto en puntuación (LCSP) y umbrales de temeridad
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid sm:grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="presupuesto-input">Presupuesto base de licitación (sin IVA)</Label>
            <CurrencyInput
              id="presupuesto-input"
              value={presupuesto.toString()}
              onChange={(v) => setPresupuesto(parseFloat(v) || 0)}
              className="mt-1"
            />
          </div>

          <div>
            <Label htmlFor="formula-select">Fórmula de Puntuación LCSP</Label>
            <Select value={formula} onValueChange={(v: EconomicFormula) => setFormula(v)}>
              <SelectTrigger id="formula-select" className="mt-1">
                <SelectValue placeholder="Seleccionar fórmula" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="linear">Lineal Proporcional (Estándar)</SelectItem>
                <SelectItem value="proportional_to_best">Proporcional a la Mejor Baja (LCSP)</SelectItem>
                <SelectItem value="asymptotic_threshold">Fórmula con Umbral de Saciedad</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <Label>
              Porcentaje de baja: <span className="text-primary font-bold">{bajaPercent}%</span>
            </Label>
            <span className="text-sm text-muted-foreground">Oferta: {formatCurrency(simulation.oferta)}</span>
          </div>
          <Slider
            value={[bajaPercent]}
            onValueChange={([v]) => setBajaPercent(v)}
            min={0}
            max={40}
            step={0.5}
            className="my-4"
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>0% (sin baja / importe íntegro)</span>
            <span>40% (baja agresiva)</span>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-muted/50 rounded-lg p-4 text-center">
            <p className="text-xs text-muted-foreground mb-1">Puntuación Económica</p>
            <p className="text-2xl font-bold text-primary">{simulation.score.toFixed(1)}</p>
            <p className="text-xs text-muted-foreground">/ {simulation.maxPoints} pts</p>
          </div>

          <div className="bg-muted/50 rounded-lg p-4 text-center">
            <p className="text-xs text-muted-foreground mb-1">Nivel de Riesgo</p>
            <Badge className={riesgoColors[simulation.riesgo]}>{simulation.riesgo.toUpperCase()}</Badge>
          </div>

          <div className="bg-muted/50 rounded-lg p-4 text-center">
            <p className="text-xs text-muted-foreground mb-1">Oferta sobre Base</p>
            <p className="text-2xl font-bold">{simulation.ratioToBudgetPercent.toFixed(1)}%</p>
            {simulation.grossMarginPercent !== null && (
              <p className="text-xs text-green-700 font-medium mt-1">
                Margen Real: {simulation.grossMarginPercent.toFixed(1)}% ({formatCurrency(simulation.grossProfit || 0)})
              </p>
            )}
          </div>

          <div
            className={`rounded-lg p-4 text-center ${
              simulation.esTemeraria ? "bg-red-50 border border-red-200" : "bg-green-50 border border-green-200"
            }`}
          >
            <p className="text-xs text-muted-foreground mb-1">Baja Temeraria</p>
            {simulation.esTemeraria ? (
              <div className="flex items-center justify-center gap-1 text-red-700 font-bold">
                <AlertTriangle size={18} />
                SÍ
              </div>
            ) : (
              <div className="flex items-center justify-center gap-1 text-green-700 font-bold">
                <CheckCircle size={18} />
                NO
              </div>
            )}
          </div>
        </div>

        {simulation.esTemeraria && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-800">
            <AlertTriangle size={16} className="inline mr-2" />
            <strong>¡Atención!</strong> La oferta ({formatCurrency(simulation.oferta)}) está por debajo del umbral
            de baja anormal/temeraria ({formatCurrency(simulation.umbralTemeraria)} - baja &gt; {simulation.thresholdPercent}%).
            Requerirá justificación técnica/económica pormenorizada ante la mesa de contratación según el Art. 149 LCSP.
          </div>
        )}

        <div>
          <p className="text-sm font-medium mb-3">Escenarios rápidos</p>
          <div className="grid sm:grid-cols-3 gap-3">
            {scenarios.map((s) => (
              <button
                type="button"
                key={s.name}
                onClick={() => setBajaPercent(s.baja)}
                className={`border rounded-lg p-3 text-left transition-colors hover:bg-muted/50 ${
                  bajaPercent === s.baja ? "border-primary bg-primary/5" : "border-border"
                }`}
              >
                <p className="text-sm font-medium">{s.name}</p>
                <p className="text-xs text-muted-foreground">{s.desc}</p>
                <p className="text-sm font-bold text-primary mt-1">Baja {s.baja}%</p>
              </button>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default EconomicSimulator;
