# Servidor MCP — PMO Control Tower

Servidor **Model Context Protocol** (`pmo-control-tower-mcp` v1.1.0) que expone en **solo lectura** los datos de la PMO a asistentes de IA (Claude, Copilot, etc.).

- Código: [`backend/mcp/`](../mcp/)
- Capacidades MCP declaradas: `tools` (no expone `resources` ni `prompts`).
- Todas las respuestas se devuelven como `content[0].text` con JSON serializado. Los errores se devuelven con `isError: true`.

---

## 1. Transportes

| Transporte | Arranque / Endpoint | Uso típico | Alcance |
|---|---|---|---|
| **stdio** | `npm run mcp` (`node mcp/index.js`) | Cliente local (Claude Desktop, Claude Code) | Global (todos los ámbitos) |
| **HTTP + SSE** | `GET /mcp/sse` → abre sesión<br>`POST /mcp/messages?sessionId=…` → mensajes RPC | Clientes remotos contra el backend desplegado | Según API Key / ámbito |

Las rutas HTTP se registran en [`server.js`](../server.js) **antes** del middleware JWT global: no usan el login de la app, sino API Key propia.

---

## 2. Seguridad y aislamiento por ámbito

### Autenticación (solo HTTP)
La clave se envía como:
- Cabecera `Authorization: Bearer <clave>`, o
- Query string `?api_key=<clave>`

### Tipos de clave (`.env`)

| Variable | Formato | Efecto |
|---|---|---|
| `MCP_API_KEY` | `string` | Clave **global**: acceso a todos los ámbitos. Puede restringirse por petición con cabecera `X-Ambito-Id` o query `?ambito_id=`. |
| `MCP_SCOPED_KEYS` | JSON `{"clave":id_ambito}` o `clave:id,clave2:id2` | Clave **acotada**: fija el ámbito; el cliente no puede saltárselo. |

### Reglas
- **PRE/PROD** (`NODE_ENV=production|pre`): el backend **no arranca** si no hay claves configuradas o si `MCP_API_KEY` es la clave por defecto (fail-fast).
- **Desarrollo/test** sin claves: MCP abierto (aviso por consola); admite igualmente `X-Ambito-Id`.
- Clave inválida o ausente → `401`. Sesión SSE inexistente/expirada → `404`.
- Con ámbito restringido, **todas** las herramientas filtran por `id_ambito`; el parámetro `ambitoId` del cliente se ignora y el acceso a un proyecto de otro ámbito devuelve *"Acceso denegado"*.

---

## 3. Herramientas (tools)

| # | Tool | Propósito |
|---|---|---|
| 1 | `list_ambitos` | Ámbitos / unidades de negocio autorizados |
| 2 | `list_projects` | Listado filtrable de proyectos |
| 3 | `get_project_detail` | Detalle completo de un proyecto |
| 4 | `get_pmo_summary` | Resumen ejecutivo consolidado de la PMO |
| 5 | `get_project_summary` | Ficha ejecutiva condensada de un proyecto |
| 6 | `get_lessons_learned` | Lecciones aprendidas |
| 7 | `search_pmo` | Búsqueda global (proyectos, riesgos, incidencias) |

### 3.1 `list_ambitos`
Lista los ámbitos **activos** autorizados para la conexión.

- **Parámetros:** ninguno.
- **Devuelve:** `id_ambito`, `nombre`, `code`, `descripcion`, `activo`.

### 3.2 `list_projects`
Lista proyectos (orden: más recientes primero).

| Parámetro | Tipo | Descripción |
|---|---|---|
| `search` | string | Busca en código, nombre, código CAPEX y **tags** |
| `estado` | string \| number | Nombre (LIKE) o ID del estado |
| `macroEtapa` | string | `INICIATIVA`, `PLANIFICACION`, `EJECUCION`, `PAUSA`, `CIERRE` |
| `workflowId` | number | ID del workflow |
| `sedeId` | number | ID de la sede |
| `ambitoId` | number | ID del ámbito (solo con clave global) |
| `limit` | number | Por defecto 20, **máx. 50** |

- **Devuelve por proyecto:** `id`, `nombre`, `ambito`, `workflow`, `estado`, `macro_etapa`, `rag`, `pm`, `sede`, `fecha_inicio`.

### 3.3 `get_project_detail`
Registro completo del proyecto con sus relaciones.

| Parámetro | Tipo | Requerido |
|---|---|---|
| `id_proyecto` | string (ej. `PRJ-2026-001`) | ✅ |

- **Devuelve:** todos los campos del proyecto + Sede, Estado, Workflow, Proveedor, PM, Portfolio, Ámbito y **listas completas** de Riesgos, Incidencias y Tareas.

### 3.4 `get_pmo_summary`
Cuadro de mando consolidado (global o de un ámbito).

| Parámetro | Tipo | Descripción |
|---|---|---|
| `ambitoId` | number | Opcional (solo con clave global) |

- **Devuelve:**
  - `resumen_proyectos`: total, distribución **RAG** (VERDE/AMARILLO/ROJO/DESCONOCIDO), por **macro-etapa** y por **estado**.
  - `financiero`: `presupuesto_total_eur`, `gasto_comprometido_eur`, `diferencia_eur`.
  - `salud_operativa`: riesgos abiertos / críticos (probabilidad ALTA o impacto ALTO), incidencias abiertas / críticas (ALTA o CRITICA).

### 3.5 `get_project_summary`
Ficha ejecutiva ligera de un proyecto (alternativa compacta a `get_project_detail`).

| Parámetro | Tipo | Requerido |
|---|---|---|
| `id_proyecto` | string | ✅ |

- **Devuelve:**
  - Datos clave: nombre, descripción, ámbito, estado, RAG, PM, portfolio, sede, proveedor.
  - `salud_cronograma`: fechas, `dias_retraso` (fin estimada − fin inicial), `porcentaje_avance`.
  - `financiero`: presupuesto y gasto comprometido.
  - `hito_y_comentarios`: próximo hito y **3 últimos comentarios PMO**.
  - `resumen_elementos`: tareas (total/completadas), hitos (total/completados), riesgos e incidencias abiertas.

### 3.6 `get_lessons_learned`
Consulta de lecciones aprendidas (orden: más recientes primero).

| Parámetro | Tipo | Descripción |
|---|---|---|
| `search` | string | Busca en título, contexto y recomendación |
| `tipo` | enum | `BUENA_PRACTICA` \| `ERROR_A_EVITAR` |
| `id_proyecto` | string | Código del proyecto |
| `id_proveedor` | number | ID del proveedor |
| `ambitoId` | number | ID del ámbito (solo con clave global) |
| `limit` | number | Por defecto 20, **máx. 50** |

- **Devuelve:** `id`, `tipo`, `titulo`, `contexto`, `recomendacion`, `proyecto`, `ambito`, `proveedor`, `fecha`.

### 3.7 `search_pmo`
Búsqueda transversal rápida.

| Parámetro | Tipo | Descripción |
|---|---|---|
| `query` | string | ✅ Término de búsqueda |
| `ambitoId` | number | ID del ámbito (solo con clave global) |
| `limit` | number | Por categoría; defecto 5, **máx. 10** |

- **Busca en:**
  - Proyectos: código, nombre, descripción y tags.
  - Riesgos: ID, título, descripción.
  - Incidencias: ID, título, descripción.
- **Devuelve:** `{ query, projects, risks, issues }`.

---

## 4. Limitaciones actuales

- **Solo lectura:** no hay herramientas de escritura (crear/editar proyectos, riesgos, comentarios…).
- Sin `resources` ni `prompts` MCP; únicamente `tools`.
- Sin consulta específica de finanzas detalladas (facturas, CAPEX/OPEX por año), proveedores, RACI ni change requests.
- Transporte HTTP basado en **SSE** (no *Streamable HTTP*); sesiones en memoria (se pierden al reiniciar y no escalan entre instancias).
- El JSON de `get_project_detail` puede ser voluminoso en proyectos con muchas tareas.

---

## 5. Ejemplos de conexión

**stdio (Claude Desktop / Claude Code):**
```json
{
  "mcpServers": {
    "pmo-control-tower": {
      "command": "node",
      "args": ["C:/PruebasIA/PMOClaude/backend/mcp/index.js"]
    }
  }
}
```

**HTTP/SSE con clave global restringida a un ámbito:**
```
GET https://<host>/mcp/sse
Authorization: Bearer <MCP_API_KEY>
X-Ambito-Id: 2
```

**Tests:** [`backend/tests/mcp.test.js`](../tests/mcp.test.js) · validación en PROD: `npm run test:mcp-prod`.
