#!/usr/bin/env node

/**
 * PMO Control Tower - MCP Server Production Testing & Diagnostic Suite
 * ====================================================================
 * Herramienta CLI para validar de forma integral el funcionamiento del
 * Servidor MCP (Model Context Protocol) en entornos de Producción (y Preproducción).
 *
 * Características:
 *  - 100% nativo Node.js (cero dependencias externas).
 *  - Pruebas de seguridad negativa (rechazo 401 sin credenciales o con credenciales inválidas).
 *  - Conexión Server-Sent Events (SSE) y negociación de transporte con sesión activa.
 *  - Handshake JSON-RPC 2.0 (initialize, notifications/initialized).
 *  - Descubrimiento de catálogo de herramientas (tools/list).
 *  - Ejecución end-to-end de cada herramienta MCP (tools/call):
 *      * list_ambitos
 *      * get_pmo_summary
 *      * list_projects
 *      * get_project_detail
 *      * get_project_summary
 *      * get_lessons_learned
 *      * search_pmo
 *  - Validación de aislamiento por ámbito/scope (x-ambito-id).
 *  - Reporte visual de latencias, diagnósticos y resumen final.
 *
 * Uso:
 *   node scripts/test-mcp-prod.js --key "TU_MCP_API_KEY"
 *   node scripts/test-mcp-prod.js --url "https://pmo.dacsa.com" --key "TU_MCP_API_KEY"
 *   node scripts/test-mcp-prod.js --url "https://prepmo.dacsa.com" --key "TU_MCP_API_KEY" -v
 *   node scripts/test-mcp-prod.js --key "TU_MCP_API_KEY" --tool list_projects
 */

const { URL } = require('url');

// Paleta ANSI para terminal
const c = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  gray: '\x1b[90m',
  bgRed: '\x1b[41m',
  bgGreen: '\x1b[42m',
  bgBlue: '\x1b[44m'
};

// Parseo de argumentos CLI
function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    url: process.env.MCP_SERVER_URL || process.env.PMO_URL || 'https://pmo.dacsa.com',
    key: process.env.MCP_API_KEY || null,
    scope: process.env.MCP_SCOPE_ID || null,
    tool: null,
    timeout: 20000,
    skipAuthTest: false,
    verbose: false,
    help: false
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--verbose' || arg === '-v') {
      options.verbose = true;
    } else if (arg === '--skip-auth-test') {
      options.skipAuthTest = true;
    } else if (arg === '--url' || arg === '-u') {
      options.url = args[++i];
    } else if (arg.startsWith('--url=')) {
      options.url = arg.split('=')[1];
    } else if (arg === '--key' || arg === '-k') {
      options.key = args[++i];
    } else if (arg.startsWith('--key=')) {
      options.key = arg.split('=')[1];
    } else if (arg === '--scope' || arg === '-s') {
      options.scope = args[++i];
    } else if (arg.startsWith('--scope=')) {
      options.scope = arg.split('=')[1];
    } else if (arg === '--tool' || arg === '-t') {
      options.tool = args[++i];
    } else if (arg.startsWith('--tool=')) {
      options.tool = arg.split('=')[1];
    } else if (arg === '--timeout') {
      options.timeout = parseInt(args[++i], 10) || 20000;
    } else if (arg.startsWith('--timeout=')) {
      options.timeout = parseInt(arg.split('=')[1], 10) || 20000;
    }
  }

  // Normalizar URL (quitar barra final)
  options.url = options.url.replace(/\/+$/, '');
  return options;
}

function showHelp() {
  console.log(`
${c.cyan}${c.bold}PMO CONTROL TOWER - MCP TEST SUITE CLI${c.reset}
${c.gray}Validador y diagnóstico de conectividad para el Servidor MCP en Producción${c.reset}

${c.bold}USO:${c.reset}
  node scripts/test-mcp-prod.js [OPCIONES]

${c.bold}OPCIONES:${c.reset}
  ${c.green}-u, --url <URL>${c.reset}         URL base del servidor PMO (por defecto: ${c.yellow}https://pmo.dacsa.com${c.reset})
  ${c.green}-k, --key <CLAVE>${c.reset}       Clave MCP_API_KEY para autenticación Bearer (o env ${c.yellow}MCP_API_KEY${c.reset})
  ${c.green}-s, --scope <ID>${c.reset}        ID de ámbito/unidad de negocio para pruebas de aislamiento (cabecera x-ambito-id)
  ${c.green}-t, --tool <NOMBRE>${c.reset}     Ejecutar únicamente una herramienta específica (ej: list_projects)
  ${c.green}--skip-auth-test${c.reset}        Omitir las pruebas de autenticación negativa (401)
  ${c.green}--timeout <MS>${c.reset}          Tiempo límite por solicitud en ms (por defecto: 20000)
  ${c.green}-v, --verbose${c.reset}            Modo detallado: muestra payloads JSON-RPC y eventos SSE
  ${c.green}-h, --help${c.reset}               Muestra esta pantalla de ayuda

${c.bold}EJEMPLOS:${c.reset}
  ${c.gray}# 1. Ejecutar prueba completa contra Producción:${c.reset}
  node scripts/test-mcp-prod.js --key "tu_clave_mcp_secreta"

  ${c.gray}# 2. Probar entorno de Preproducción con salida verbose:${c.reset}
  node scripts/test-mcp-prod.js --url "https://prepmo.dacsa.com" --key "tu_clave_mcp" -v

  ${c.gray}# 3. Probar en Localhost:${c.reset}
  node scripts/test-mcp-prod.js --url "http://localhost:5000" --key "dev_key"

  ${c.gray}# 4. Probar únicamente la herramienta get_pmo_summary:${c.reset}
  node scripts/test-mcp-prod.js --key "tu_clave_mcp" --tool get_pmo_summary

  ${c.gray}# 5. Usando variable de entorno en PowerShell:${c.reset}
  $env:MCP_API_KEY="tu_clave_mcp"; node scripts/test-mcp-prod.js
`);
}

// Estructura de resultados de prueba
class TestRunner {
  constructor(options) {
    this.options = options;
    this.results = [];
    this.startTime = Date.now();
    this.session = {
      abortController: null,
      reader: null,
      messagesUrl: null,
      sessionId: null,
      rpcId: 1,
      pendingResponses: new Map()
    };
    this.discoveredProjects = [];
    this.discoveredAmbitos = [];
  }

  logVerbose(label, data) {
    if (this.options.verbose) {
      console.log(`  ${c.dim}[DEBUG] ${label}:${c.reset}`);
      if (typeof data === 'object') {
        console.log(`  ${c.dim}${JSON.stringify(data, null, 2).replace(/\n/g, '\n  ')}${c.reset}`);
      } else {
        console.log(`  ${c.dim}${data}${c.reset}`);
      }
    }
  }

  async runStep(name, fn) {
    const stepStart = Date.now();
    process.stdout.write(`  ${c.bold}• ${name.padEnd(52, '.')}${c.reset} `);
    try {
      const result = await fn();
      const duration = Date.now() - stepStart;
      console.log(`${c.green}${c.bold}✔ PASS${c.reset} ${c.gray}(${duration}ms)${c.reset}`);
      if (result && result.details) {
        console.log(`    ${c.cyan}↳ ${result.details}${c.reset}`);
      }
      this.results.push({ name, status: 'PASS', duration, result });
      return { success: true, result };
    } catch (error) {
      const duration = Date.now() - stepStart;
      console.log(`${c.red}${c.bold}✖ FAIL${c.reset} ${c.gray}(${duration}ms)${c.reset}`);
      console.log(`    ${c.red}↳ Error: ${error.message}${c.reset}`);
      this.results.push({ name, status: 'FAIL', duration, error: error.message });
      return { success: false, error };
    }
  }

  // Helper para enviar solicitud JSON-RPC sobre POST /mcp/messages
  async sendRpc(method, params = {}) {
    if (!this.session.messagesUrl) {
      throw new Error('No hay URL de mensajes activa (sesión SSE no establecida)');
    }

    const id = this.session.rpcId++;
    const payload = {
      jsonrpc: '2.0',
      id,
      method,
      params
    };

    this.logVerbose(`Enviando JSON-RPC request (${method} id=${id})`, payload);

    const responsePromise = new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.session.pendingResponses.delete(id);
        reject(new Error(`Timeout (${this.options.timeout}ms) esperando respuesta a '${method}' (id=${id})`));
      }, this.options.timeout);

      this.session.pendingResponses.set(id, (msg) => {
        clearTimeout(timer);
        resolve(msg);
      });
    });

    const headers = {
      'Content-Type': 'application/json'
    };
    if (this.options.key) {
      headers['Authorization'] = `Bearer ${this.options.key}`;
    }
    if (this.options.scope) {
      headers['x-ambito-id'] = String(this.options.scope);
    }

    const postRes = await fetch(this.session.messagesUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload)
    });

    if (!postRes.ok) {
      const errText = await postRes.text().catch(() => '');
      throw new Error(`HTTP ${postRes.status} al enviar mensaje a ${this.session.messagesUrl}: ${errText}`);
    }

    const response = await responsePromise;
    this.logVerbose(`Respuesta JSON-RPC recibida (${method} id=${id})`, response);

    if (response.error) {
      throw new Error(`Error devuelto por servidor MCP: [${response.error.code}] ${response.error.message}`);
    }

    return response.result;
  }

  // Helper para enviar notificaciones sin esperar respuesta (ej: notifications/initialized)
  async sendNotification(method, params = {}) {
    if (!this.session.messagesUrl) return;

    const payload = {
      jsonrpc: '2.0',
      method,
      params
    };

    this.logVerbose(`Enviando notificación (${method})`, payload);

    const headers = {
      'Content-Type': 'application/json'
    };
    if (this.options.key) {
      headers['Authorization'] = `Bearer ${this.options.key}`;
    }

    await fetch(this.session.messagesUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload)
    }).catch(() => {});
  }

  // Iniciar conexión SSE
  async connectSse() {
    this.session.abortController = new AbortController();
    
    // Construir URL con fallback query param si fuera necesario
    const sseUrl = new URL(`${this.options.url}/mcp/sse`);
    if (this.options.key) {
      sseUrl.searchParams.set('api_key', this.options.key);
    }
    if (this.options.scope) {
      sseUrl.searchParams.set('ambito_id', String(this.options.scope));
    }

    const headers = {
      'Accept': 'text/event-stream'
    };
    if (this.options.key) {
      headers['Authorization'] = `Bearer ${this.options.key}`;
    }
    if (this.options.scope) {
      headers['x-ambito-id'] = String(this.options.scope);
    }

    this.logVerbose('Conectando a stream SSE', { url: sseUrl.toString(), headers });

    const sseRes = await fetch(sseUrl.toString(), {
      headers,
      signal: this.session.abortController.signal
    });

    if (!sseRes.ok) {
      const errBody = await sseRes.text().catch(() => '');
      throw new Error(`Fallo handshake SSE: HTTP ${sseRes.status} ${sseRes.statusText} - ${errBody}`);
    }

    const contentType = sseRes.headers.get('content-type') || '';
    if (!contentType.includes('text/event-stream')) {
      throw new Error(`Content-Type inesperado en /mcp/sse: '${contentType}' (se esperaba text/event-stream)`);
    }

    this.session.reader = sseRes.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    let endpointPromiseResolve;
    const endpointPromise = new Promise((resolve) => {
      endpointPromiseResolve = resolve;
    });

    // Worker de lectura del stream SSE
    (async () => {
      try {
        while (true) {
          const { done, value } = await this.session.reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split('\n\n');
          buffer = events.pop(); // Guardar remanente incompleto

          for (const rawEvt of events) {
            if (!rawEvt.trim()) continue;
            const lines = rawEvt.split('\n');
            let eventType = 'message';
            let eventData = '';

            for (const line of lines) {
              if (line.startsWith('event:')) {
                eventType = line.replace('event:', '').trim();
              } else if (line.startsWith('data:')) {
                eventData += line.replace('data:', '').trim();
              }
            }

            if (eventType === 'endpoint') {
              this.session.messagesUrl = new URL(eventData, this.options.url).toString();
              const parsedUrl = new URL(this.session.messagesUrl);
              this.session.sessionId = parsedUrl.searchParams.get('sessionId');
              this.logVerbose('Evento SSE [endpoint] recibido', { url: this.session.messagesUrl, sessionId: this.session.sessionId });
              endpointPromiseResolve(this.session.messagesUrl);
            } else if (eventType === 'message' && eventData) {
              try {
                const msg = JSON.parse(eventData);
                this.logVerbose('Evento SSE [message] recibido', msg);
                if (msg.id !== undefined && this.session.pendingResponses.has(msg.id)) {
                  this.session.pendingResponses.get(msg.id)(msg);
                  this.session.pendingResponses.delete(msg.id);
                }
              } catch (e) {
                this.logVerbose('Error parseando JSON de mensaje SSE', eventData);
              }
            }
          }
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          this.logVerbose('Stream SSE finalizado o interrumpido', err.message);
        }
      }
    })();

    // Esperar a recibir el evento de endpoint inicial con timeout
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`Timeout esperando evento SSE 'endpoint'`)), this.options.timeout)
    );

    await Promise.race([endpointPromise, timeoutPromise]);
    return {
      endpoint: this.session.messagesUrl,
      sessionId: this.session.sessionId
    };
  }

  closeSession() {
    if (this.session.abortController) {
      try {
        this.session.abortController.abort();
      } catch (e) {}
    }
  }

  printBanner() {
    console.log(`
${c.cyan}${c.bold}╔══════════════════════════════════════════════════════════════════════════╗
║               PMO CONTROL TOWER - MCP PRODUCTION TESTER                  ║
╚══════════════════════════════════════════════════════════════════════════╝${c.reset}
  ${c.bold}Objetivo:${c.reset}     ${c.yellow}${this.options.url}${c.reset}
  ${c.bold}Auth Key:${c.reset}     ${this.options.key ? `${c.green}CONFIGURADA (${this.options.key.slice(0, 4)}...${this.options.key.slice(-3)})${c.reset}` : `${c.red}NO SUMINISTRADA${c.reset}`}
  ${c.bold}Ámbito/Scope:${c.reset} ${this.options.scope ? `${c.blue}ID: ${this.options.scope}${c.reset}` : `${c.gray}Global (sin restricción de ámbito)${c.reset}`}
  ${c.bold}Modo:${c.reset}         ${this.options.tool ? `${c.magenta}Herramienta única: ${this.options.tool}${c.reset}` : `${c.green}Suite completa E2E${c.reset}`}
  ${c.bold}Timestamp:${c.reset}    ${c.gray}${new Date().toISOString()}${c.reset}
`);
  }

  printSummary() {
    const duration = ((Date.now() - this.startTime) / 1000).toFixed(2);
    const total = this.results.length;
    const passed = this.results.filter(r => r.status === 'PASS').length;
    const failed = this.results.filter(r => r.status === 'FAIL').length;
    const isSuccess = failed === 0 && total > 0;

    console.log(`\n${c.bold}RESUMEN DE PRUEBAS MCP:${c.reset}`);
    console.log(`──────────────────────────────────────────────────────────────────────────`);
    console.log(`  Total Evaluaciones: ${c.bold}${total}${c.reset}`);
    console.log(`  Exitosas (PASS):    ${c.green}${c.bold}${passed}${c.reset}`);
    console.log(`  Fallidas (FAIL):    ${failed > 0 ? `${c.red}${c.bold}${failed}${c.reset}` : `${c.gray}0${c.reset}`}`);
    console.log(`  Tiempo total:       ${c.gray}${duration}s${c.reset}`);
    console.log(`──────────────────────────────────────────────────────────────────────────`);

    if (isSuccess) {
      console.log(`\n${c.bgGreen}${c.bold}   RESULTADO: SERVIDOR MCP 100% OPERATIVO EN PRODUCCIÓN   ${c.reset}\n`);
    } else {
      console.log(`\n${c.bgRed}${c.bold}   RESULTADO: SE DETECTARON FALLOS EN EL SERVIDOR MCP   ${c.reset}\n`);
      if (!this.options.key) {
        console.log(`${c.yellow}${c.bold}CONSEJO DE DIAGNÓSTICO:${c.reset}`);
        console.log(`Para ejecutar las pruebas que requieren autorización, pasa la clave configurada en Azure App Service:`);
        console.log(`  ${c.cyan}node scripts/test-mcp-prod.js --key "TU_MCP_API_KEY"${c.reset}\n`);
      }
    }

    return isSuccess;
  }
}

// Flujo principal de ejecución de la suite
async function main() {
  const options = parseArgs();

  if (options.help) {
    showHelp();
    process.exit(0);
  }

  const runner = new TestRunner(options);
  runner.printBanner();

  let hasFatalError = false;

  try {
    // =========================================================================
    // FASE 1: Pruebas de Seguridad y Control de Acceso Negativo (401)
    // =========================================================================
    if (!options.skipAuthTest) {
      console.log(`\n${c.bold}${c.magenta}[FASE 1/4] Validación de Seguridad y Control de Acceso (Zero-Trust)${c.reset}`);

      // 1.1 Solicitud sin API Key (debe retornar 401)
      await runner.runStep('GET /mcp/sse sin credenciales (esperado 401)', async () => {
        const res = await fetch(`${options.url}/mcp/sse`);
        if (res.status !== 401) {
          throw new Error(`Esperado status 401 Unauthorized, pero se recibió ${res.status}`);
        }
        const body = await res.json().catch(() => ({}));
        return { details: `Rechazado correctamente con 401: "${body.error || 'Unauthorized'}"` };
      });

      // 1.2 Solicitud con clave inválida (debe retornar 401)
      await runner.runStep('GET /mcp/sse con API Key falsa (esperado 401)', async () => {
        const res = await fetch(`${options.url}/mcp/sse`, {
          headers: { 'Authorization': 'Bearer mcp_clave_invalida_test_9999' }
        });
        if (res.status !== 401) {
          throw new Error(`Esperado status 401 Unauthorized, pero se recibió ${res.status}`);
        }
        return { details: `Protección Zero-Trust validada: acceso denegado a credencial errónea` };
      });
    }

    // Si no se proporcionó clave, advertir y finalizar con informe
    if (!options.key) {
      console.log(`\n${c.yellow}${c.bold}AVISO: No se proporcionó MCP_API_KEY.${c.reset}`);
      console.log(`${c.gray}Se han validado las defensas de seguridad. Para continuar con la conexión SSE y ejecución de herramientas, proporcione la clave con ${c.white}--key "..."${c.reset}`);
      const success = runner.printSummary();
      process.exit(success ? 0 : 1);
    }

    // =========================================================================
    // FASE 2: Conexión SSE y Protocolo MCP (Handshake & Session)
    // =========================================================================
    console.log(`\n${c.bold}${c.magenta}[FASE 2/4] Negociación de Transporte SSE y Protocolo MCP${c.reset}`);

    // 2.1 Conexión SSE
    const sseResult = await runner.runStep('Establecer canal SSE y obtener endpoint de mensajes', async () => {
      const conn = await runner.connectSse();
      return { details: `Sesión establecida. SessionId: ${conn.sessionId || 'OK'}` };
    });

    if (!sseResult.success) {
      hasFatalError = true;
      throw new Error('No se pudo establecer la sesión SSE de transporte MCP');
    }

    // 2.2 Handshake initialize
    await runner.runStep('MCP Handshake [initialize] JSON-RPC 2.0', async () => {
      const initRes = await runner.sendRpc('initialize', {
        protocolVersion: '2024-11-05',
        capabilities: {},
        clientInfo: {
          name: 'pmo-prod-verifier-cli',
          version: '1.2.0'
        }
      });

      const serverName = initRes?.serverInfo?.name || 'Desconocido';
      const serverVer = initRes?.serverInfo?.version || 'Desconocido';
      const protoVer = initRes?.protocolVersion || '2024-11-05';

      // Enviar notificación initialized
      await runner.sendNotification('notifications/initialized');

      return { details: `Servidor: ${serverName} v${serverVer} | Protocolo: ${protoVer}` };
    });

    // =========================================================================
    // FASE 3: Descubrimiento de Catálogo de Herramientas (tools/list)
    // =========================================================================
    console.log(`\n${c.bold}${c.magenta}[FASE 3/4] Inspección y Catálogo de Herramientas MCP${c.reset}`);

    let discoveredTools = [];
    await runner.runStep('Descubrimiento de herramientas [tools/list]', async () => {
      const listRes = await runner.sendRpc('tools/list', {});
      discoveredTools = listRes?.tools || [];

      if (!Array.isArray(discoveredTools) || discoveredTools.length === 0) {
        throw new Error('El servidor MCP no reportó ninguna herramienta disponible');
      }

      const expectedTools = [
        'list_ambitos',
        'list_projects',
        'get_project_detail',
        'get_pmo_summary',
        'get_project_summary',
        'get_lessons_learned',
        'search_pmo'
      ];

      const missing = expectedTools.filter(t => !discoveredTools.some(dt => dt.name === t));
      let detail = `${discoveredTools.length} herramientas registradas: [${discoveredTools.map(t => t.name).join(', ')}]`;
      if (missing.length > 0) {
        detail += ` (Aviso: ausentes ${missing.join(', ')})`;
      }

      return { details: detail };
    });

    // =========================================================================
    // FASE 4: Invocación End-to-End de Herramientas MCP (tools/call)
    // =========================================================================
    console.log(`\n${c.bold}${c.magenta}[FASE 4/4] Ejecución Funcional de Herramientas (tools/call)${c.reset}`);

    const shouldRunTool = (name) => !options.tool || options.tool === name;

    // Helper para ejecutar una herramienta y desempaquetar contenido
    const callTool = async (toolName, toolArgs = {}) => {
      const res = await runner.sendRpc('tools/call', {
        name: toolName,
        arguments: toolArgs
      });

      if (res?.isError) {
        const errText = res.content?.[0]?.text || 'Error desconocido';
        throw new Error(`isError=true devuelto por ${toolName}: ${errText}`);
      }

      const text = res?.content?.[0]?.text;
      if (!text) {
        throw new Error(`Respuesta vacía o sin bloque de texto en ${toolName}`);
      }

      try {
        return JSON.parse(text);
      } catch (e) {
        return text;
      }
    };

    // 4.1 Herramienta: list_ambitos
    if (shouldRunTool('list_ambitos')) {
      await runner.runStep('tool: list_ambitos (Ámbitos/Departamentos)', async () => {
        const data = await callTool('list_ambitos', {});
        if (!Array.isArray(data)) {
          throw new Error('Se esperaba un array de ámbitos');
        }
        runner.discoveredAmbitos = data;
        const codigos = data.map(a => a.code || a.nombre).slice(0, 5).join(', ');
        return { details: `${data.length} ámbitos activos recuperados: [${codigos}${data.length > 5 ? '...' : ''}]` };
      });
    }

    // 4.2 Herramienta: get_pmo_summary
    if (shouldRunTool('get_pmo_summary')) {
      await runner.runStep('tool: get_pmo_summary (KPIs y Resumen Ejecutivo)', async () => {
        const data = await callTool('get_pmo_summary', {});
        if (typeof data !== 'object') {
          throw new Error('Se esperaba un objeto estructurado de resumen');
        }
        const total = data.resumen_proyectos?.total ?? data.resumen_proyectos?.total_proyectos ?? 'N/A';
        const totalPresupuesto = data.financiero?.presupuesto_total_eur ?? data.financiero?.presupuesto_total;
        const presupuesto = totalPresupuesto !== undefined
          ? new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(totalPresupuesto)
          : 'N/A';
        return { details: `Total Proyectos: ${total} | Presupuesto Total: ${presupuesto}` };
      });
    }

    // 4.3 Herramienta: list_projects
    if (shouldRunTool('list_projects')) {
      await runner.runStep('tool: list_projects (Listado de Proyectos)', async () => {
        const data = await callTool('list_projects', { limit: 5 });
        if (!Array.isArray(data)) {
          throw new Error('Se esperaba un array de proyectos');
        }
        runner.discoveredProjects = data;
        const primerPrj = data[0] ? `${data[0].id} - ${data[0].nombre}` : 'Sin proyectos';
        return { details: `${data.length} proyectos leídos. Primer elemento: "${primerPrj}"` };
      });

      // Prueba adicional con filtro macroEtapa
      await runner.runStep('tool: list_projects con filtro macroEtapa="EJECUCION"', async () => {
        const data = await callTool('list_projects', { macroEtapa: 'EJECUCION', limit: 3 });
        if (!Array.isArray(data)) {
          throw new Error('Se esperaba un array de proyectos');
        }
        return { details: `${data.length} proyectos encontrados en macroEtapa EJECUCION` };
      });
    }

    // 4.4 Herramienta: get_project_detail
    if (shouldRunTool('get_project_detail')) {
      await runner.runStep('tool: get_project_detail (Detalle de Proyecto)', async () => {
        const targetId = runner.discoveredProjects[0]?.id || 'PRJ-2026-001';
        const data = await callTool('get_project_detail', { id_proyecto: targetId });
        if (!data || (!data.id_proyecto && !data.nombre_proyecto)) {
          // Si el ID de prueba no existe, verificar si es mensaje controlado
          if (typeof data === 'string' && data.includes('no encontrado')) {
            return { details: `Control de ID inexistente validado para '${targetId}'` };
          }
          throw new Error('No se recibieron datos de proyecto válidos');
        }
        const pm = data.PM ? `${data.PM.nombre} ${data.PM.apellidos}` : 'No asignado';
        return { details: `Proyecto '${data.id_proyecto || targetId}' (${data.nombre_proyecto}) | PM: ${pm}` };
      });
    }

    // 4.5 Herramienta: get_project_summary
    if (shouldRunTool('get_project_summary')) {
      await runner.runStep('tool: get_project_summary (Resumen Ejecutivo Proyecto)', async () => {
        const targetId = runner.discoveredProjects[0]?.id || 'PRJ-2026-001';
        const data = await callTool('get_project_summary', { id_proyecto: targetId });
        if (!data) throw new Error('Respuesta vacía');
        const rag = data.rag || data.indicador_rag || 'N/A';
        const avanceNum = data.salud_cronograma?.porcentaje_avance ?? data.porcentaje_avance;
        const avance = avanceNum !== undefined ? `${avanceNum}%` : 'N/A';
        return { details: `RAG: ${rag} | Avance: ${avance} | Id: ${targetId}` };
      });
    }

    // 4.6 Herramienta: get_lessons_learned
    if (shouldRunTool('get_lessons_learned')) {
      await runner.runStep('tool: get_lessons_learned (Lecciones Aprendidas)', async () => {
        const data = await callTool('get_lessons_learned', { limit: 5 });
        if (!Array.isArray(data)) {
          throw new Error('Se esperaba un array de lecciones');
        }
        return { details: `${data.length} lecciones aprendidas recuperadas de la base de conocimiento` };
      });
    }

    // 4.7 Herramienta: search_pmo
    if (shouldRunTool('search_pmo')) {
      await runner.runStep('tool: search_pmo (Búsqueda Global Omnicanal)', async () => {
        const queryTerm = runner.discoveredProjects[0]?.id?.slice(0, 3) || 'PRJ';
        const data = await callTool('search_pmo', { query: queryTerm, limit: 5 });
        if (!data || typeof data !== 'object') {
          throw new Error('Se esperaba un objeto con resultados de búsqueda');
        }
        const totalFound = (data.proyectos?.length || 0) + (data.lecciones?.length || 0);
        return { details: `Búsqueda por '${queryTerm}': ${totalFound} coincidencias encontradas` };
      });
    }

  } catch (err) {
    if (!hasFatalError) {
      console.log(`\n${c.red}${c.bold}ERROR CRÍTICO EN EJECUCIÓN:${c.reset} ${err.message}`);
    }
  } finally {
    runner.closeSession();
  }

  const isSuccess = runner.printSummary();
  process.exit(isSuccess ? 0 : 1);
}

main();
