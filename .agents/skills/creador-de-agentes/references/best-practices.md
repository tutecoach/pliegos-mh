# Mejores Prácticas para el Diseño de Custom Agents

Para construir agentes eficientes, confiables y con bajo consumo de tokens en Google Antigravity, sigue estos principios clave.

---

## 1. Principio de Especialización y Menor Privilegio

- **No crees agentes "hago-todo"**: Un agente especializado en una sola disciplina (ej. revisión de seguridad, optimización SQL, tests E2E) produce respuestas mucho más certeras que un agente generalista.
- **Herramientas mínimas necesarias**: Si un agente solo necesita analizar código (ej. un auditor de código o linter), asígnale únicamente herramientas de lectura (`view_file`, `grep_search`, `list_dir`). No le otorgues `run_command` o `write_to_file` a menos que sea indispensable.

---

## 2. Reducción del Context Window Bloat

- **System Prompts concisos y directos**: Evita párrafos largos e introducciones redundantes. Usa listas con viñetas claras y directivas imperativas.
- **Subagentes para tareas ruidosas**: Si una tarea implica compilar, leer decenas de archivos de logs o ejecutar búsquedas exhaustivas, delega esa tarea a un subagente. El subagente consumirá tokens en su propio contexto y devolverá únicamente el resumen final al agente principal.

---

## 3. Estructura de System Prompt de Alto Rendimiento

Un prompt de sistema óptimo debe contener:

1. **Declaración de Identidad y Rol**: "¿Quién soy y cuál es mi valor agregado?"
2. **Límites y Restricciones Operativas**: "¿Qué NO debo hacer bajo ninguna circunstancia?"
3. **Flujo de Trabajo Determinista**: "Pasos exactos a seguir: Análisis → Plan → Ejecución → Validación".
4. **Criterios de Verificación**: "¿Cómo sé que la tarea se completó correctamente antes de darla por finalizada?"
5. **Formato de Salida**: Estructura de respuesta (Markdown estructurado, tablas, diffs o JSON).

---

## 4. Selección del Modelo Adecuado

- `flash_lite` / `flash`: Ideal para subagentes de investigación rápida, formateo, generación de tests repetitivos, validación de sintaxis y búsqueda de patrones.
- `pro`: Ideal para orquestadores de alto nivel, refactorizaciones complejas de arquitectura, auditorías de seguridad críticas o resolución de bugs no triviales.
- `inherit`: Hereda automáticamente el modelo seleccionado por el usuario.

---

## 5. Manejo de Errores y Tolerancia a Fallos

- Instruye al agente para que no se rinda ante el primer fallo de comando o test.
- Establece un ciclo de depuración: "Si un test falla, inspecciona el mensaje de error, revisa el archivo de código relevante, ajusta la implementación y vuelve a ejecutar el test hasta que pase".
