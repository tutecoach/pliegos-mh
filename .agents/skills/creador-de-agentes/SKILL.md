---
name: creador-de-agentes
description: Crea, configura y gestiona Custom Agents (Agentes Personalizados) para Google Antigravity (AGY CLI, IDE y Antigravity 2.0). Utiliza esta habilidad cuando el usuario solicite crear un nuevo agente, diseñar subagentes especializados, configurar archivos agent.md, definir roles de orquestación o modularizar flujos de trabajo con agentes personalizados.
---

# Creador de Agentes (Custom Agents en Google Antigravity)

Esta habilidad proporciona la metodología, especificaciones técnicas y plantillas para diseñar, estructurar y desplegar **Custom Agents** en el ecosistema de Google Antigravity (Antigravity 2.0, Antigravity CLI `agy`, y Antigravity IDE).

---

## 1. ¿Qué es un Custom Agent en Antigravity?

Un **Custom Agent** es una configuración declarativa basada en un archivo Markdown (`agent.md` o `<nombre>.md`) que define un rol con:
- **Instrucciones de sistema dedicadas**: El cuerpo Markdown se compila como el system prompt del agente.
- **Configuración de Frontmatter YAML**: Especifica metadatos, herramientas disponibles, modelos asignados y capacidades de subagente.
- **Ámbito delimitado**: Previene el *context window bloat* cargando únicamente las herramientas, reglas y habilidades necesarias para su especialidad.
- **Simetría de ejecución**: Puede funcionar como agente principal (`mainAgent: true`) seleccionado mediante `/agents` o como subagente invocable (`subagent: true`) a través de `invoke_subagent`.

---

## 2. Ubicaciones de Almacenamiento

Los agentes personalizados se descubren automáticamente según su alcance:

| Ámbito | Ubicación recomendada | Uso principal |
| :--- | :--- | :--- |
| **Workspace (Proyecto)** | `.agents/agents/<nombre>/agent.md`<br>o `.agents/agents/<nombre>.md` | Específico para el repositorio. Se comparte con el equipo vía control de versiones (Git). |
| **Global (Usuario)** | `~/.gemini/config/agents/<nombre>/agent.md`<br>o `~/.gemini/config/agents/<nombre>.md` | Disponible en todos los proyectos de la máquina local. |

---

## 3. Estructura Estándar de un Archivo `agent.md`

Todo agente se define en un archivo Markdown con un encabezado YAML y el cuerpo de instrucciones:

```markdown
---
name: nombre-del-agente
description: Descripción clara del rol y cuándo debe activarse o invocarse.
model: inherit # inherit | flash_lite | flash | pro
mainAgent: true # Permite seleccionarlo como agente principal en la CLI / panel /agents
subagent: true  # Permite invocarlo como subagente mediante invoke_subagent
tools:
  - run_command
  - view_file
  - replace_file_content
  - multi_replace_file_content
  - write_to_file
  - grep_search
  - list_dir
skills:
  - mi-skill-especifica
mcpServers:
  - github
---

# Rol y Propósito del Agente
Descripción detallada de la identidad, responsabilidades y enfoque del agente.

## Reglas de Comportamiento y Restricciones
- Pautas obligatorias de ejecución.
- Acciones prohibidas o límites de seguridad.

## Flujo de Trabajo Paso a Paso
1. **Fase de Análisis**: Diagnosticar y recopilar información.
2. **Fase de Ejecución**: Aplicar cambios con validación continua.
3. **Fase de Verificación**: Probar y confirmar resultados.

## Formato de Respuesta
Estructura esperada de las salidas y reportes del agente.
```

---

## 4. Proceso de Creación de un Custom Agent

Sigue estos 5 pasos para crear un agente de alta calidad:

```mermaid
flowchart LR
    A[1. Definir Rol y Especialidad] --> B[2. Seleccionar Herramientas y Skills]
    B --> C[3. Redactar YAML Frontmatter]
    C --> D[4. Diseñar System Prompt]
    D --> E[5. Guardar y Verificar en /agents]
```

### Paso 1: Definir el Rol y Especialidad
- Identifica la tarea repetitiva o especializada (ej. *Revisor de Seguridad*, *Migrador de Base de Datos*, *Especialista Frontend*, *Generador de Tests*).
- Define si interactuará directamente con el usuario (`mainAgent: true`), será orquestado por otro agente (`subagent: true`), o ambos.

### Paso 2: Seleccionar Herramientas y Skills
- Limita las herramientas a lo estrictamente necesario para evitar alucinaciones y ahorrar tokens.
- Vincula habilidades (`skills`) y servidores MCP relevantes.

### Paso 3: Configurar el YAML Frontmatter
- Consulta la [Guía de Especificación YAML](./references/agent-spec.md) para todos los campos admitidos.

### Paso 4: Redactar el System Prompt
- Estructura clara con identidad, objetivos, restricciones, metodología y formato de salida.
- Consulta las [Mejores Prácticas de Prompts](./references/best-practices.md).

### Paso 5: Guardar y Validar
- Guarda el archivo en `.agents/agents/<nombre>/agent.md` o en `~/.gemini/config/agents/<nombre>/agent.md`.
- Para activarlo en la CLI de Antigravity, usa el comando `/agents` para abrir el panel de control de agentes.

---

## 5. Referencias y Plantillas

Para guías detalladas y ejemplos listos para producción:
- [Especificación Técnica de Frontmatter y Parámetros](./references/agent-spec.md)
- [Mejores Prácticas de Arquitectura de Agentes](./references/best-practices.md)
- [Plantillas de Agentes Listas para Usar](./references/agent-templates.md)
