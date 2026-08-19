import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Database } from "@/integrations/supabase/types";

type PublicTables = Database["public"]["Tables"];

export type EntityTableName =
  | "company_certifications"
  | "company_experience"
  | "company_team"
  | "company_equipment";

export interface UseEntityCrudReturn<T> {
  items: T[];
  setAll: (data: T[]) => void;
  add: (defaultData: Partial<Omit<T, "company_id" | "id">>, prepend?: boolean) => Promise<void>;
  updateField: <K extends keyof T>(id: string, field: K, value: T[K]) => void;
  save: (id: string, fields: Partial<T>, successMsg?: string) => Promise<boolean>;
  remove: (id: string) => Promise<void>;
}

/**
 * Hook genérico para CRUD sobre tablas de Supabase con tipado estricto.
 *
 * @param table      Nombre de la tabla en Supabase
 * @param companyId  ID de la empresa actual (para asociar nuevos registros)
 */
export function useEntityCrud<T extends { id: string; company_id?: string | null }>(
  table: EntityTableName,
  companyId: string | null
): UseEntityCrudReturn<T> {
  const [items, setItems] = useState<T[]>([]);

  /** Reemplaza el estado local completo */
  const setAll = (data: T[]) => setItems(data);

  /** Crea un nuevo registro en Supabase y lo agrega al estado local */
  const add = async (
    defaultData: Partial<Omit<T, "company_id" | "id">>,
    prepend = false
  ) => {
    if (!companyId) return;

    const payload = {
      company_id: companyId,
      ...defaultData,
    };

    const { data, error } = await supabase
      .from(table)
      .insert(payload as unknown as PublicTables[EntityTableName]["Insert"])
      .select()
      .single();

    if (error) {
      toast({
        title: "Error al añadir",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    if (data) {
      setItems((prev) => (prepend ? [(data as unknown) as T, ...prev] : [...prev, (data as unknown) as T]));
    }
  };

  /** Actualiza un campo específico de un item en el estado local (optimistic update) */
  const updateField = <K extends keyof T>(id: string, field: K, value: T[K]) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  /** Persiste un item en Supabase */
  const save = async (
    id: string,
    fields: Partial<T>,
    successMsg = "Guardado correctamente"
  ) => {
    const { error } = await supabase
      .from(table)
      .update(fields as unknown as PublicTables[EntityTableName]["Update"])
      .match({ id });

    if (error) {
      toast({
        title: "Error al guardar",
        description: error.message,
        variant: "destructive",
      });
      return false;
    }

    toast({ title: successMsg });
    return true;
  };

  /** Elimina un registro de Supabase y lo quita del estado local */
  const remove = async (id: string) => {
    const { error } = await supabase
      .from(table)
      .delete()
      .match({ id });

    if (error) {
      toast({
        title: "Error al eliminar",
        description: error.message,
        variant: "destructive",
      });
      return;
    }
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  return { items, setAll, add, updateField, save, remove };
}
