# Especificación Técnica de Custom Agents en Google Antigravity

Este documento detalla los parámetros de configuración, campos de frontmatter YAML y el ciclo de vida de los Custom Agents.

---

## 1. Campos del Frontmatter YAML

| Campo | Tipo | Requerido | Valores Permitidos / Descripción |
| :--- | :--- | :--- | :--- |
| `name` | `string` | **Sí** | Identificador único en minúsculas y separado por guiones (ej. `qa-automator`, `db-migrator`). |
| `description` | `string` | **Sí** | Descripción del rol del agente, sus capacidades y cuándo debe activarse o invocarse. |
| `model` | `string` | No | Modelo a utilizar. Opciones: `inherit` (predeterminado), `flash_lite`, `flash`, `pro`. |
| `mainAgent` | `boolean` | No | `true` si el usuario puede seleccionar este agente como su interlocutor principal en la CLI/IDE con `/agents`. Por defecto `false`. |
| `subagent` | `boolean` | No | `true` si otros agentes coordinadores pueden delegar tareas a este agente mediante `invoke_subagent`. Por defecto `false`. |
| `tools` | `list[string]` | No | Lista explícita de herramientas habilitadas para este agente (ej. `run_command`, `view_file`, `write_to_file`, `grep_search`, `list_dir`, etc.). |
| `skills` | `list[string]` | No | Lista de nombres de habilidades que deben cargarse en el contexto de este agente. |
| `mcpServers` | `list[string]` | No | Lista de servidores MCP a los que el agente tiene acceso. |
| `enableWriteTools`| `boolean`| No | Acceso rápido para habilitar herramientas de escritura/edición de archivos y ejecución de comandos. |
| `enableMcpTools`  | `boolean`| No | Habilita herramientas MCP disponibles. |
| `enableSubagentTools` | `boolean` | No | Habilita herramientas para definir e invocar subagentes adicionales. |

---

## 2. Convenciones de Nombres y Archivos

### Opción A: Archivo individual
```text
.agents/agents/code-reviewer.md
```

### Opción B: Directorio de agente (Recomendado para agentes complejos)
```text
.agents/agents/code-reviewer/
├── agent.md          # Archivo principal de configuración y prompt
├── rules/            # Reglas locales específicas de este agente
└── examples/         # Ejemplos de entradas y salidas esperadas
```

---

## 3. Simetría de Agente (Main Agent vs Subagent)

Antigravity permite una arquitectura simétrica:

```yaml
mainAgent: true
subagent: true
```

- **Como Main Agent**: El usuario puede entrar en modo interactivo escribiendo `/agents` en la CLI y seleccionándolo. La conversación se bifurca automáticamente (`forked session`) preservando el historial previo.
- **Como Subagent**: El agente principal u orquestador puede ejecutarlo en segundo plano mediante `invoke_subagent` asignándole un objetivo específico. El subagente reporta su resultado al terminar sin contaminar el contexto principal.

---

## 4. Gestión de Estado y Ciclo de Vida

Los estados reportados por el **Agent Manager Panel** (`/agents`) o mediante la herramienta de gestión son:
- `running`: El agente está procesando o ejecutando herramientas activamente.
- `idle`: Esperando nuevas instrucciones.
- `waiting_for_input`: Requiere confirmación o entrada del usuario/agente padre.
- `done`: Finalizó la tarea asignada con éxito.
- `errored`: Se produjo un error irrecuperable.
- `killed`: Terminada su ejecución manualmente.
