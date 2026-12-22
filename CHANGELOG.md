# CHANGELOG

## [4.5.0] - 2026-09-25
### Added
- **Visibilidad del Partner Tecnológico en Iniciativas Ligeras (FEATURE-86 / IDEA-86)**:
  - El selector "Socio Tecnológico" deja de ocultarse al marcar "Iniciativa Ligera" en `CreateProjectModal.jsx`, y tanto la creación como la edición (`ProjectEditModal.jsx`) respetan el partner elegido por el usuario en lugar de forzarlo a `null`.
  - El partner asignado ahora se muestra correctamente en la columna "Partner" de `ProjectsTable.jsx`, en la tabla legacy `ProjectTable.jsx` y en el bloque "Atributos de Gobernanza" de la Ficha de Proyecto, incluso para iniciativas ligeras.
- **Botón "Abrir en nueva ventana/pestaña" en listados de proyectos (FEATURE-88 / IDEA-88)**:
  - Nuevo icono de enlace externo junto a "Ver Ficha" en la tabla principal de Proyectos, la tabla legacy de Dashboard de Proyectos, el resumen de Dashboard de Portfolio, la Ficha 360° de Partner y las filas del Timeline/Gantt, abriendo la ficha del proyecto en una pestaña nueva sin interferir con la navegación SPA existente.
- **Revisión de Riesgos en el Asistente de Tareas Pendientes (IDEA-85)**:
  - El agregador de pendientes (`GET /assistant/pending`) incorpora una tercera fuente, `Riesgos` activos con revisión vencida o próxima según `fecha_proxima_revision`, mostrados en una nueva sección "Revisión de Riesgos" del Drawer de Asistente junto a Tareas y Planes de Comunicación.
- **Contador de registros en la tabla de Proyectos (FEATURE-89 / IDEA-89)**:
  - Etiqueta con el número total de proyectos actualmente cargados, visible sobre la tabla principal de Proyectos.
- **Contexto de proyecto y PM en el modal de Comentario Rápido (FEATURE-90 / IDEA-90)**:
  - El modal de comentario rápido desde la tabla de Proyectos muestra ahora el nombre del proyecto y el PM asignado, no solo el código, y se completó su internacionalización.

### Security
- **Validación de identificadores en la restauración de backups (IDEA-92)**:
  - `restoreData` (`backend/utils/backup.js`) ahora rechaza cualquier backup cuyo nombre de tabla no exista en la base de datos o cuya columna contenga caracteres fuera de `[A-Za-z0-9_]`, antes de ejecutar SQL crudo. Cierra la posibilidad de inyección SQL vía `POST /admin/backups/upload` con un JSON manipulado. Nuevo helper `assertRestorableNames` en `backup-helpers.js` y suite `tests/backupRestore.test.js`.

### Fixed
- **Pérdida de posición de scroll en el listado de Proyectos al volver de la ficha de detalle (FEATURE-87 / IDEA-87)**:
  - Al navegar del listado de Proyectos (o Dashboards/Timeline/Vendor 360°) a la ficha de un proyecto y pulsar "Volver", la lista recuperaba el foco desde cero y perdía la posición de scroll donde el usuario se había quedado. Se añadió memoria de scroll por ruta en `App.jsx`, restaurada tras la recarga asíncrona del listado.
- **Informe HTML por correo sin % de avance y con "NaN" en Estado (BUG-21)**:
  - La vista previa HTML del informe de proyecto (`emailReportBuilder.js`) mostraba una caja de "Avance de Tiempo" siempre a 0 % y un campo de salud inexistente (`salud_proyecto`) que renderizaba `NaN`. Ahora muestra el Estado real del proyecto junto al semáforo RAG y el % de avance real (`avance_porcentaje`), igual que el informe imprimible.
- **Validación de email duplicado en contactos de proveedor (BUG-19)**:
  - Crear o editar un contacto de empresa con un correo ya registrado para el mismo proveedor quedaba sin validar, permitiendo duplicados. Ahora se rechaza con HTTP 400 tanto en creación como en edición (`vendorController.js`), con aviso claro en el formulario.
- **Corrección de Gasto Comprometido vs. Gasto Real en Finanzas de Proyecto (BUG-17)**:
  - La tarjeta "Gasto Real (Facturas Recibidas)" de la pestaña Finanzas quedaba permanentemente en 0,00 € por leer una propiedad inexistente en backend, y "Facturado / Comprometido" no incluía las facturas `PENDIENTE_DE_RECIBIR`. Se normalizaron los cálculos de `automations.js` con propiedades canónicas (`gasto_comprometido`, `gasto_real`, `total_pendiente`, `presupuesto_disponible`) reutilizadas también en los generadores de informes.
- **Error "fetchMetadata is not defined" al guardar Tags en la ficha de proyecto (BUG-16)**:
  - Guardar cambios que incluían Tags en `ProjectDetail.jsx` lanzaba una excepción por una función inexistente, mostrando un `alert` bloqueante aunque el guardado ya se hubiera completado en backend. Corregido para usar `refreshMetadata` del contexto de metadatos.
- **Extracción de IP, deduplicación y localización de Sesiones Activas**:
  - El monitor de Sesiones Activas (Panel de Mantenimiento) dejaba de reconocer la IP real cuando el cliente incluía el puerto TCP efímero (`ip:puerto`), generaba sesiones duplicadas para un mismo dispositivo/usuario y no formateaba la ubicación de forma legible. Se depuró la extracción de IP (incluyendo prefijos IPv4-mapped IPv6), se deduplican sesiones por usuario/IP/dispositivo y se excluyen rutas de polling interno (`heartbeat`, `active-sessions`, `maintenance`, `health`) del último acceso mostrado.
- **Error 500 al abrir el Changelog en entornos desplegados (Azure)**:
  - `GET /api/changelog` (`taxonomy.controller.js`) leía `CHANGELOG.md` con una ruta relativa a la raíz del monorepo (3 niveles por encima del controlador), válida en desarrollo local pero inexistente en Azure, donde el paquete desplegado usa `/backend` como raíz del sitio. Se añadió una ruta candidata adicional (raíz del backend desplegado) con *fallback* a la ruta de desarrollo, y `scripts/build-azure-zip.ps1` ahora copia `CHANGELOG.md` dentro del paquete de despliegue.
- **Índice lateral vacío en el Manual de Usuario y Formación (BUG-22)**:
  - `UserManualModal.jsx` partía el markdown por `'\n'` para detectar encabezados (`##`/`###`) y construir el índice, pero el fichero fuente usa saltos de línea CRLF, dejando un `\r` final en cada línea que la regex de detección no podía matchear. El índice lateral quedaba siempre vacío pese a que el contenido se renderizaba con normalidad. Se normalizan ahora ambos estilos de salto de línea antes de analizar los encabezados.
- **Bucle infinito de peticiones en el monitor de Sesiones Activas y error de conexión con BD al guardar Mantenimiento (BUG-23)**:
  - `MaintenanceConfigCard.jsx` pasaba al monitor de Sesiones Activas una función *callback* recreada en cada render, provocando que el componente volviera a pedir `/admin/active-sessions` en bucle sin fin. Esto agotaba el pool de conexiones a base de datos (`max: 20`), haciendo que otras peticiones — como guardar o activar el Modo Mantenimiento — fallaran por timeout con un error que aparentaba ser de conexión con la base de datos. Se memoiza ahora el callback para romper el bucle.

### Changed / Improved
- **Alineación visual de columnas en tablas de Proyectos y Finanzas**:
  - Las columnas de Estado y Tipo en las tablas de proyectos y finanzas quedan centradas para mayor coherencia visual con el resto de columnas.

## [4.4.0] - 2026-09-16
### Added
- **Monitor de Usuarios Conectados y Sesiones Activas en Modo Mantenimiento (`ActiveSessionsTable`)**:
  - Panel interactivo en tiempo real integrado directamente en la pestaña de **Gestión del Modo Mantenimiento** del Panel de Administración.
  - Métricas visuales de sesiones: usuarios activos en los últimos 5 minutos (🟢), en espera entre 5 y 30 minutos (🟡) y total de sesiones conectadas (👥).
  - Detección automática y amigable de plataforma y navegador (*Windows · Edge*, *macOS · Safari*, *iOS*, *Android*, etc.), dirección IP, ámbito de trabajo, última ruta/pantalla consultada y tiempo de inactividad relativo (*Hace 2 min*, etc.).
  - Alerta inteligente de impacto: al preparar la activación del Modo Mantenimiento, el sistema advierte si hay usuarios estándar conectados, desglosando quiénes son y su perfil para evitar interrupciones no deseadas antes de desplegar.
  - Capacidad de forzar el cierre/desconexión de una sesión desde la propia tabla administrativa.
  - Optimización de backend con servicio `sessionTracker.service.js` con *throttling* en memoria para evitar sobrecarga de base de datos, migración Sequelize `27_create_active_sessions.js`, endpoint `POST /api/auth/heartbeat` y sincronización automática en segundo plano cada 45 segundos.
- **Sistema de Reporte Comunitario y Buzón de Feedback (`FeedbackModal`)**:
  - Botón flotante accesible desde cualquier pantalla para que los usuarios puedan reportar incidencias técnicas o proponer sugerencias de mejora directamente desde la aplicación.
  - Captura contextual automática de la URL de origen, dimensiones de pantalla y navegador/sistema operativo, con soporte para adjuntar capturas de pantalla comprimidas en el cliente (`imageCompressor.js`).
  - Backend: endpoints de gestión (`/api/feedback`), modelo `Feedback_Reports` y migración `26_create_feedback_reports.js`.
- **Rediseño Visual de Contactos de Partner y Ficha 360° (`VendorContactsTable`, `VendorGeneralInfoCard`)**:
  - Transformación de la sección lateral de contactos en una tabla interactiva Glassmorphism M3 con cabeceras ordenables, buscador multi-campo y botón para registrar nuevos contactos.
  - Modularización de la información general del proveedor en `VendorGeneralInfoCard.jsx` optimizando la distribución del espacio en pantalla.
- **Segregación de Confidencialidad Departamental por Ámbito y Nuevo Perfil `DIRECTOR_GENERAL`**:
  - Incorporación del nuevo rol **`DIRECTOR_GENERAL`** (Dirección General) con visibilidad transversal completa de la compañía, acceso a "Vista Global (Todos los Ámbitos)", capacidad de conmutar a cualquier ámbito y acceso pleno al Muro de Dirección y Dashboards ejecutivos.
  - Segregación estricta del rol **`DIRECTOR`** (Dirección Departamental/Ámbito): queda acotado exclusivamente a sus ámbitos asignados en `Usuario_Ambitos`, bloqueando el acceso a "Vista Global ('ALL')" y a ámbitos ajenos con HTTP 403 Forbidden para garantizar la confidencialidad estricta entre departamentos.
  - Migración Sequelize `22_add_director_general_perfil.js` para actualizar la restricción `CK_Usuarios_perfil` en base de datos.
  - Panel de Administración de Usuarios (`UserFormAdmin.jsx`, `UsersAdmin.jsx`): selector de 5 perfiles con badges distintivos (`badge-purple` para Dirección General) y obligatoriedad de asignar al menos un ámbito para perfiles departamentales.
  - Suite de pruebas de seguridad automatizada `backend/tests/directorGeneralScopeSecurity.test.js` con 13 tests de aislamiento y permisos ejecutivos.

### Fixed
- **Corrección en Generación en Lote de Cuotas Recurrentes (BUG-20)**:
  - Flexibilización del controlador `financial.controller.js` y validación Joi `invoice.validation.js` para aceptar indistintamente los payloads `{ items }` y `{ facturas }` en `POST /api/invoices/batch`, solucionando el error HTTP 400 que impedía guardar lotes de cuotas recurrentes.

## [4.3.0] - 2026-09-09
### Added
- **Restricción de Solicitante y Aprobador en Change Requests a la Matriz RACI**:
  - En la creación y edición de Solicitudes de Cambio de Alcance (`CrModal.jsx`), los campos de Solicitante y Aprobador ahora utilizan `SearchableContactSelect` y se restringen exclusivamente a los contactos asignados a la Matriz RACI del proyecto (`project.InvolvedContacts`).
  - Validación en backend (`financial.controller.js`) para rechazar con HTTP 400 cualquier solicitud de cambio cuyo solicitante o aprobador no pertenezca a la matriz RACI del proyecto.
  - Aviso visual informativo cuando un proyecto no dispone de participantes RACI configurados.
  - Retrocompatibilidad asegurada para preservar y visualizar solicitantes/aprobadores históricos en modo edición.
- **Muro de Comentarios Privados de Dirección (`ProjectDirectionWall`)**:
  - Nuevo canal de notas y observaciones confidenciales exclusivo para perfiles `DIRECTOR` y `ADMINISTRADOR` dentro de la ficha del proyecto.
  - Endpoints dedicados (`/api/projects/:id/direction-comments`) y modelo `Comentarios_Direccion` segregado en base de datos (migración `23_create_direction_comments.js`).
  - Capacidad de filtrar por comentarios importantes, editar y eliminar notas con auditoría de autoría y fecha de modificación.
- **Manual de Formación de Usuarios Integrado en la App (`UserManualModal`)**:
  - Modal interactivo con visor markdown integrado para consultar la guía completa de usuario directamente desde la aplicación (`/docs/manual_formacion_usuarios.md`).
  - Barra lateral de navegación con índice por capítulos, búsqueda y capturas de pantalla actualizadas de todas las secciones del sistema.
  - Script automatizado de sincronización de documentación (`scripts/sync-docs.js`) integrado en el ciclo de build de Vite.
- **Migraciones y Resiliencia en Base de Datos**:
  - Migración `24_make_telefono_nullable.js` para permitir contactos de proveedores sin obligatoriedad de número telefónico.
  - Migración `25_ensure_uuidv7_all_tables.js` y adaptación de auto-esquema para garantizar coherencia en identificadores UUIDv7 en despliegues sobre Azure SQL Server y SQLite.

### Changed / Improved
- **Reubicación y Mejora del Selector de Columnas**:
  - Selector de columnas integrado directamente en la cabecera de las tablas de proyectos (`ProjectTableHeader.jsx`, `ColumnSelector.jsx`) con tema oscuro homogéneo (eliminadas transparencias).
  - Eliminado el selector de densidad obsoleto para simplificar la interfaz.
- **Filtrado de Último Comentario por Importancia (`es_importante`) en Vistas de Proyectos**:
  - En la pantalla de proyectos (`/projects`) y cuadros de mando de portafolio/gobernanza (`/portfolio/dashboard`), la columna y propiedad `ultimo_comentario` ahora muestra exclusivamente el comentario más reciente que haya sido **marcado como importante** (`es_importante: true`), ignorando notas ordinarias de seguimiento o auditorías rutinarias y mostrando vacío (`—`) si ningún comentario está marcado como relevante.
- **Corrección en Cálculo de Próximo Hito (`nextMilestone` / `proximo_hito`)**:
  - Se corrigió la consulta de hitos pendientes en las vistas de proyectos (`/projects`), dashboard (`/portfolio/dashboard`) y exportadores de informes, que filtraba por el valor antiguo `estado: 'PENDIENTE'` en lugar del estándar actual (`estado !== 'COMPLETADA'`, considerando estados como `SIN INICIAR` y `EN CURSO`). Con ello, los hitos no completados vuelven a aparecer puntualmente en la columna "Próximo Hito".
- **Preservación de Texto en Modal de Seguimiento Rápido (`QuickCommentModal`)**:
  - Al abrir el modal de comentario rápido desde la tabla de proyectos, el texto precargado se mantiene intacto al alternar entre el Muro Operativo y el Muro de Dirección (evitando que se vacíe si el muro de destino aún no tenía notas previas).
- **Ajuste en Auditoría Automática en Muro de Comentarios**:
  - Las notas generadas automáticamente por cambios en el Presupuesto Inicial, Fecha Fin Base y autoasignación de fechas Kickoff/Go Live se registran como comentarios normales (`es_importante: false`), preservando la trazabilidad sin saturar los avisos críticos ni interferir en los informes ejecutivos.
- **Mejoras Visuales y de Usabilidad UI/UX**:
  - Botón interactivo para descartar/eliminar cambios de alcance en borrador (`ProjectCambiosTab.jsx`).
  - Alineación visual corregida de etiquetas corporativas "Grupo Dacsa".
  - Ajuste de anchuras y legibilidad en columnas de tablas de proyectos y paneles de control.
  - Actualización de capturas de pantalla e imágenes de la documentación oficial.

## [4.2.0] - 2026-09-04
### Added
- **Sistema Unificado de Filtrado de Proyectos por Macro-Etapas del Ciclo de Vida y Flujos de Trabajo (FEATURE-81 / IDEA-81)**:
  - Clasificación estándar del ciclo de vida en 5 Macro-Etapas canónicas: `INICIATIVA`, `PLANIFICACION`, `EJECUCION`, `PAUSA` y `CIERRE`.
  - Migración Sequelize `22_add_macro_etapa_to_estados_proyecto.js` con restricción CHECK en SQL Server y SQLite, y backfill automático de los 13 estados predeterminados.
  - Componente frontend `MacroEtapasFilter.jsx` integrado en `ProjectsFilterPanel` con tarjetas visuales, contadores en tiempo real, selección bidireccional inteligente, desglose en acordeón (*drill-down*) y botones de presets rápidos (*Proyectos Activos*, *Solo en Ejecución*, *Proyectos Abiertos*, *Limpiar*).
  - Agrupación jerárquica con `<optgroup>` en la barra del Gantt/Cronología (`TimelineToolbar.jsx`).
  - Campo obligatorio `macro_etapa` con selector interactivo y badges visuales en el panel de administración de estados (`StateDetailForm.jsx`, `StatesList.jsx`).
  - Soporte de filtrado por `macroEtapa` en consultas MCP (`list_projects`) y desglose `distribucion_macro_etapa` en `get_pmo_summary`.
- **Perfil de Usuario "Solo Lectura" (Read-Only) para Auditoría y Consulta (FEATURE-82 / IDEA-81)**:
  - Perfil `SOLO_LECTURA` con segregación por ámbito para permitir la auditoría de proyectos, proveedores y lecciones aprendidas sin permisos de edición ni visualización de comentarios confidenciales de dirección.
  - Middleware de seguridad Zero-Trust `restrictReadOnly` (`backend/middlewares/readOnly.middleware.js`) que bloquea operaciones mutantes (`POST`, `PUT`, `DELETE`, `PATCH`) con HTTP 403 Forbidden.
  - Ocultación y deshabilitación adaptativa de botones de creación, edición, eliminación y transiciones de estado en todas las vistas y pestañas de detalle de proyectos y proveedores.
  - Migración `21_add_solo_lectura_perfil.js` y sincronización completa en `AuthContext` y Panel de Administración de Usuarios (`UserFormAdmin`, `UsersAdmin`).

### Fixed / Improved
- **Corrección de Seguridad en Gestión de Ámbitos (BUG-13)**:
  - `scopeMiddleware.js` en modo Fail-Closed con denegación explícita (HTTP 403) a peticiones sin permisos hacia la vista global (`ALL`) o ámbitos ajenos.
  - Validación estricta de pertenencia y existencia de ámbito en creación, actualización y eliminación de proyectos y asignaciones de usuario.
- **Traducciones e i18n de Tipos de Proyecto**:
  - Añadidas las claves de localización (`projectType`, `standardProject`, `lightInitiative`) para el selector de tipo de proyecto en español, inglés y portugués.

## [4.1.0] - 2026-09-03
### Added
- **Flujos de Trabajo (Workflows) y Estados Condicionados por Proyecto (FEATURE-75 / IDEA-75)**:
  - Sistema completo de `Workflows` con soporte Many-to-Many con Estados de Proyecto (`Workflow_Estados`), permitiendo definir qué subconjunto de estados y en qué secuencia cronológica aplica a cada tipo de proyecto.
  - Soporte de flujos globales y segregados por Ámbito, asignación de flujo predeterminado (`is_default`), resolución automática de estado inicial al dar de alta proyectos y validación de coherencia de estados en edición/transiciones.
  - Pestaña de administración de Flujos de Trabajo en el Panel de Administración (`WorkflowsAdmin`, `WorkflowsList`, `WorkflowDetailForm`, `WorkflowStatesManager`).
  - Adaptación contextual y visualización de estados en la ficha de proyecto (`ProjectDetailHeader`), modales de alta/edición (`CreateProjectModal`, `ProjectEditModal`), y selectores/filtros por flujo en Dashboards, Timeline y listado de proyectos.
- **Persistencia Inteligente de Filtros y Vistas por Usuario y Ámbito (FEATURE-77 / IDEA-77)**:
  - Hook personalizado `usePersistentFilters` que aísla preferencias y filtros en `localStorage` bajo claves dinámicas `pmo_filters_u{userId}_amb{ambitoId}_{pageKey}`.
  - Persistencia reactiva integrada en Proyectos, Dashboard Portfolio, Dashboard Proyectos, Timeline Gantt, Governance Dashboard, Lecciones Aprendidas y Directorio de Proveedores.
  - Sincronización del segmentador de estados según el flujo de trabajo activo (`filterWorkflow`) y botones de restablecimiento global de filtros con indicadores de conteo activo.
- **Búsqueda Omnicanal por Etiquetas (Tags), Código y CAPEX (FEATURE-78 / IDEA-78)**:
  - Búsqueda textual omnicanal que resuelve coincidencias sobre etiquetas (`Tags.nombre`), código de proyecto, identificador y código CAPEX en consultas de Proyectos, Dashboards, Timeline Gantt, Búsqueda Global (`Ctrl + K`) y Servidor MCP (`list_projects`, `search_pmo`).
- **Creación Opcional de Tareas del Estado Inicial al Registrar Proyecto (FEATURE-79 / IDEA-79)**:
  - Modal interactivo de confirmación (`ConfirmAddStateTasksModal`) al crear un proyecto cuando el estado inicial contiene tareas plantilla asociadas (`TareasPlantilla`), permitiendo seleccionar o deseleccionar tareas individualmente, crearlas con fecha límite sincronizada, o ignorarlas.
- **Unificación de Edición de Socios Tecnológicos en Pantalla Única - Ficha Vendor 360º (FEATURE-80 / IDEA-80)**:
  - Centralización de edición y gestión de proveedores en la Ficha Vendor 360º (`VendorContactCard`), con edición en línea (*inline form*) de información general, persistencia reactiva en backend (`PUT /api/vendors/:id_proveedor`) y actualización inmediata de la cabecera.
  - Edición interactiva de contactos existentes en `AddVendorContactModal` y simplificación de las acciones en `VendorDirectory` orientadas a "Ver / Editar Ficha" y "Eliminar".

### Changed / Improved
- **Flexibilización de Campos CAPEX y Presupuesto Inicial Opcional (FEATURE-76 / IDEA-76)**:
  - Eliminada la obligatoriedad de campos financieros (`codigo_capex`, `id_tipo_capex`, `id_subtipo_capex`, `budget_inicial`) en el alta y edición de proyectos para permitir iniciativas tempranas sin código ERP/SAP previo.
  - Fallbacks defensivos (`budget_inicial || 0`) en cálculos automáticos y protección de métricas de sobrecoste/alertas preventivas CAPEX para evaluar únicamente proyectos con presupuesto mayor a 0.
- **Auto-sincronización de Esquema y Migraciones**:
  - Inclusión de migraciones `19_add_avance_porcentaje_to_proyectos` y `20_create_workflows_and_workflow_estados`.
  - Auto-sincronización y comprobación de integridad de tablas y restricciones en el arranque de la aplicación en Azure (`autoSchema.js`).
- **Sanitización Segura y Resiliencia en Backend**:
  - Sanitización estricta de enteros (`dia_semana`, `dia_mes`) para MSSQL y mejora del `keyGenerator` del rate limiter y gestión de errores en comunicaciones.
- **Internacionalización y Localización (i18n)**:
  - Cobertura completa trilingüe (Español, Inglés, Portugués) para todos los nuevos componentes de flujos de trabajo, modales de tareas iniciales, edición unificada de proveedores y persistencia de filtros.

## [4.0.0] - 2026-08-13
### Added / Changed
- **Segregación y Gestión Estricta por Ámbito / Multi-tenancy (FEATURE-56 / BUG-12 / BUG-09 / BUG-10)**:
  - Selección obligatoria de Ámbito al iniciar sesión mediante modal bloqueante (`AmbitoSelectionModal`).
  - Restricción de la opción "Todos los Ámbitos (Vista Global)" en selectores exclusivamente a perfiles Administrador y Director.
  - Filtrado estricto por `id_ambito` activo en endpoints de Dashboard, Timeline, Proyectos, Búsqueda global y Proveedores.
  - Columna "Ámbitos" traducida e integrada en la tabla de Mantenimiento de Usuarios del Panel de Administración.
  - Asignación obligatoria de al menos un Ámbito para usuarios no Administradores.
- **Identificadores Únicos Universales UUIDv7 (FEATURE-63)**:
  - Migración del esquema relacional a UUIDv7 en entidades transaccionales y de negocio.

### Fixed
- **Desplegable de Portfolios Vacío en Edición (BUG-11)**:
  - Corrección del paso de propiedades (`portfolios` / `portfoliosList`) en `ProjectDetail.jsx` y `ProjectEditModal.jsx`, asegurando la carga completa del catálogo de portfolios.
- **Validación de Contraseñas (BUG-08)**:
  - Ajuste de expresión regular para soportar de forma precisa caracteres especiales al final de contraseñas.
- **Traducciones e i18n de Usuarios (BUG-07 / FEATURE-65)**:
  - Añadidas las claves de traducción `usersAdmin.active` e `inactive` en los diccionarios de Español, Inglés y Portugués.

## [3.0.0] - 2026-08-07
### Added
- **Internacionalización y Localización Integral Multilenguaje (FEATURE-54 / IDEA-54)**:
  - Sistema completo de i18n reactivo con soporte oficial trilingüe para **Español** 🇪🇸, **Inglés** 🇬🇧 y **Portugués** 🇵🇹 mediante `i18next` y `react-i18next`.
  - Preferencia de idioma persistida en la base de datos por usuario (`Usuarios.idioma`) y sincronizada automáticamente tras el login.
  - Conmutador dinámico de idioma en la barra de navegación lateral (`NavigationRail`) y selector público en la pantalla de login.
  - Normalización de tablas maestras Sequelize (`Estados_Proyecto`, `Sedes`, `Tipos_Factura`, `Tipos_Capex`) con campo inmutable `code` para desacoplamiento total de traducciones dinámicas.
  - Cobertura i18n al 100% en todas las vistas de la plataforma:
    - **Dashboard de Proyectos y Portfolio**: Tarjetas KPI, leyendas, selectores de rango (7d/30d/180d) e hipergráficos.
    - **Control Presupuestario de Portfolio (PIPs)**: Tarjetas ejecutivas, distribuciones financieras y desglose por secciones.
    - **Timeline / Diagrama Gantt**: Controles de zoom (Trimestral/Mensual/Semanal), badges de hitos y fechas.
    - **Directorio de Socios Tecnológicos y Ficha 360º**: Fichas corporativas, directorio y sub-tarjetas de enlace técnico.
    - **Base de Conocimiento de Lecciones Aprendidas**: Filtros por tipo, partner y proyecto.
    - **Módulo de Administración**: Todos los submódulos de gestión (Usuarios, Sedes, Portfolios, Tipos CAPEX/Subtipos, Tipos de Factura y Workflow de Estados).
    - **Modales e Interfaz**: Riesgos, Incidencias, Lecciones, Cambios de Alcance, Paleta de Comandos, Mantenimiento y Release Notes.

## [2.7.0] - 2026-08-05
### Added
- **Servidor MCP (Model Context Protocol) para Agentes de IA (FEATURE-53 / IDEA-53)**:
  - Servidor MCP integrado en el backend (`backend/mcp/`) para exponer las capacidades de la torre de control a asistentes y agentes de IA (Copilot, Claude Desktop, Antigravity, etc.).
  - Soporte de transporte estándar `stdio` en [`backend/mcp/index.js`](file:///c:/PruebasIA/Proyectos/PMO-1/backend/mcp/index.js) y transporte de red HTTP / SSE en [`backend/mcp/http.js`](file:///c:/PruebasIA/Proyectos/PMO-1/backend/mcp/http.js) bajo los endpoints `/mcp/sse` y `/mcp/messages`.
  - Seguridad mediante autenticación estricta por `MCP_API_KEY` (cabecera `Authorization: Bearer <token>`).
  - Herramientas MCP expuestas:
    - `list_projects`: Filtrado y consulta de lista de proyectos por estado o búsqueda.
    - `get_project_detail`: Ficha completa de proyecto (KPIs, riesgos, incidencias, tareas).
    - `get_lessons_learned`: Consulta y búsqueda de lecciones aprendidas registras en proyectos o por proveedor.
    - `search_pmo`: Búsqueda global rápida en todo el repositorio de PMO.
  - Script `npm run mcp` en [`package.json`](file:///c:/PruebasIA/Proyectos/PMO-1/backend/package.json).

- **Redimensionamiento Dinámico de Columnas en Tabla de Proyectos (FEATURE-51 / IDEA-51)**:
  - Redimensionamiento interactivo de columnas en la vista de tabla de proyectos mediante arrastre de tiradores.
  - Persistencia de anchos personalizados en `localStorage` mediante hook `useTableColumns.js`.
  - Refactorización modular creando `ProjectTableHeader.jsx`.

## [2.6.0] - 2026-08-04
### Added
- **Indicadores de Tendencia y Variación Temporal en KPIs (FEATURE-31 / IDEA-31)**:
  - Badges de variación (`▲ +2`, `▼ -1`, `— 0`) en el grid de KPIs del Dashboard que comparan los valores actuales frente a un período anterior (7 días o 30 días).
  - Migración [`13_create_kpi_snapshots.js`](file:///c:/PruebasIA/Proyectos/PMO-1/backend/migrations/13_create_kpi_snapshots.js) con tabla `kpi_snapshots` para almacenar instantáneas diarias.
  - Servicio [`kpiSnapshotService.js`](file:///c:/PruebasIA/Proyectos/PMO-1/backend/services/kpiSnapshotService.js) con registro automático vía cron diario y endpoint manual `POST /api/kpi-snapshots/capture`.
  - Integración en [`dashboard.controller.js`](file:///c:/PruebasIA/Proyectos/PMO-1/backend/controllers/dashboard.controller.js): enriquecimiento de respuesta con delta de variación por KPI.
  - Componente [`DashboardKpiGrid.jsx`](file:///c:/PruebasIA/Proyectos/PMO-1/frontend/src/pages/DashboardKpiGrid.jsx) con conmutador de período (7d / 30d) y badges de tendencia con iconografía direccional.

### Performance
- **Lazy Loading de Pages y Optimización de Bundle (PERF-01)**:
  - Conversión de todos los imports estáticos de pages en [`App.jsx`](file:///c:/PruebasIA/Proyectos/PMO-1/frontend/src/App.jsx) a `React.lazy` + `Suspense` — los módulos solo se descargan al navegar a cada ruta.
  - Vendor splitting en [`vite.config.js`](file:///c:/PruebasIA/Proyectos/PMO-1/frontend/vite.config.js): separación de MSAL (`vendor-msal`), Recharts+D3 (`vendor-charts`), Quill (`vendor-quill`) y React core (`vendor-react`) en chunks cacheables independientes.
  - MSAL convertido a factory lazy en [`msal.js`](file:///c:/PruebasIA/Proyectos/PMO-1/frontend/src/config/msal.js) mediante `getMsalInstance()`: la instancia de `PublicClientApplication` solo se crea al hacer click en "Login Azure", eliminando la inicialización bloqueante al arranque.
  - Reducción estimada de ~500 KB en scripts descargados en la carga inicial del Dashboard.


### Performance / Changed
- **Optimización de Carga Diferida en la Ficha del Proyecto (FEATURE-37 / IDEA-37)**:
  - Carga perezosa de pestañas mediante `React.lazy` y `Suspense` en [ProjectDetail.jsx](file:///c:/PruebasIA/Proyectos/PMO-1/frontend/src/pages/ProjectDetail.jsx), dividiendo la app en bundles independientes (*code splitting*).
  - Diferimiento de peticiones de metadatos maestros (`/sedes`, `/vendors`, `/contactos`, etc.) para ejecutarse únicamente tras la apertura de modales de edición, acelerando un ~60% la apertura inicial del proyecto.

## [2.5.0] - 2026-07-29
### Added / Changed
- **Configuración de Columnas Visibles por Defecto en Listado de Proyectos**:
  - Ocultadas por defecto las columnas de *Fecha de Inicio*, *Fecha Fin Base*, *Presupuesto* y *Progreso del Gasto* en la tabla principal de proyectos ([Projects.jsx](file:///c:/PruebasIA/Proyectos/PMO-1/frontend/src/pages/Projects.jsx) y [ProjectTable.jsx](file:///c:/PruebasIA/Proyectos/PMO-1/frontend/src/components/ProjectTable.jsx)).
  - Actualizada la clave de almacenamiento `localStorage` a `ppm-projects-columns-v2` para asegurar que el cambio de visibilidad por defecto se aplique de forma inmediata a todos los usuarios.
- **Gestión de Proyectos e Iniciativas Ligeras (FEATURE-35 / IDEA-35)**:
  - Creación y seguimiento de iniciativas ligeras o tareas sin presupuesto ni asignación CAPEX/OPEX.
  - Ocultación dinámica de campos presupuestarios y de proveedores en modales de creación y edición.
  - Integración en agregación de KPIs del Dashboard y exclusión de alertas de sobredesvío financiero.
  - Migración [`11_add_es_iniciativa_ligera_to_proyectos.js`](file:///c:/PruebasIA/Proyectos/PMO-1/backend/migrations/11_add_es_iniciativa_ligera_to_proyectos.js).

## [2.4.0] - 2026-07-24
### Added
- **Envío de Informe de Proyecto por Correo Electrónico (FEATURE-26 / IDEA-26)**:
  - Botón "Enviar Informe por Correo" en las tarjetas activas de la pestaña Plan de Comunicación ([ProjectComunicacionesTab.jsx](file:///c:/PruebasIA/Proyectos/PMO-1/frontend/src/pages/project-detail/tabs/ProjectComunicacionesTab.jsx)).
  - Modal interactivo de configuración ([EmailReportModal.jsx](file:///c:/PruebasIA/Proyectos/PMO-1/frontend/src/components/modals/EmailReportModal.jsx)) para seleccionar destinatarios del comité y marcar secciones a incluir (Resumen/KPIs, Alcance, Hitos, Riesgos, Incidencias, Cambios, Lecciones y Cierre).
  - Utilidad ([emailReportBuilder.js](file:///c:/PruebasIA/Proyectos/PMO-1/frontend/src/utils/emailReportBuilder.js)) para generar formato de texto gráfico Unicode (`mailto:`) e informe enriquecido HTML/Rich Text que se copia automáticamente al portapapeles para su pegado en Outlook/Mail.
- **Relación de Riesgos e Incidencias con Tareas (FEATURE-25 / IDEA-25)**:
  - Posibilidad de asociar riesgos preventivos e incidencias técnicas o presupuestarias a una tarea o hito del proyecto.
  - Selector de tarea/hito en los modales de edición/creación (`RiskModal.jsx` y `IssueModal.jsx`).
  - Nueva columna "Tarea Relacionada" con insignias identificativas (🎯 Hito / 📌 Tarea) en la matriz de riesgos e incidencias ([ProjectRiesgosTab.jsx](file:///c:/PruebasIA/Proyectos/PMO-1/frontend/src/pages/project-detail/tabs/ProjectRiesgosTab.jsx)).
  - Migración [`06_add_id_tarea_to_risks_and_issues.js`](file:///c:/PruebasIA/Proyectos/PMO-1/backend/migrations/06_add_id_tarea_to_risks_and_issues.js) e inclusión en esquemas Joi del backend.
- **Registro en Lote de Facturas y Cobros Recurrentes (FEATURE-24 / IDEA-24)**:
  - Herramienta para la generación masiva de facturas y cobros periódicos por intervalo (mensual, trimestral, anual).
- **Campo URL del Site de SharePoint de Documentación (FEATURE-23 / IDEA-23)**:
  - Incorporación del campo `url_sharepoint` en la entidad `Proyectos` para vincular documentación del proyecto en SharePoint.
  - Enlace interactivo en vista de detalle y campo editable en el formulario de proyecto.
  - Migración [`04_add_url_sharepoint_to_proyectos.js`](file:///c:/PruebasIA/Proyectos/PMO-1/backend/migrations/04_add_url_sharepoint_to_proyectos.js).
- **Mantenimiento Administrable de Tipos de Factura (FEATURE-22 / IDEA-22)**:
  - Creación del modelo maestro `Tipos_Factura` y gestión de campo `orden` en sedes y tipos de factura.
  - Migraciones [`03_create_tipos_factura.js`](file:///c:/PruebasIA/Proyectos/PMO-1/backend/migrations/03_create_tipos_factura.js) y [`05_add_orden_to_sedes_and_tipos_factura.js`](file:///c:/PruebasIA/Proyectos/PMO-1/backend/migrations/05_add_orden_to_sedes_and_tipos_factura.js).
- **Rediseño del Mantenimiento de Estados de Proyecto (FEATURE-21 / IDEA-21)**:
  - Reorganización de la pantalla de gestión de estados con vistas separadas para listado/detalle y administración de tareas asociadas.
- **Popup de Tareas Preconfiguradas al Cambiar de Estado (FEATURE-20 / IDEA-20)**:
  - Diálogo de confirmación para auto-generar tareas por defecto al cambiar el estado del ciclo de vida del proyecto.

### Changed
- **Unificación de Criterio en Selección de Sponsor de Proyecto**:
  - Removido el campo "Sponsor / Key User Líder" del modal de creación de proyectos ([CreateProjectModal.jsx](file:///c:/PruebasIA/Proyectos/PMO-1/frontend/src/components/modals/CreateProjectModal.jsx)).
  - La asignación del Sponsor se realiza exclusivamente al editar el proyecto ([ProjectEditModal.jsx](file:///c:/PruebasIA/Proyectos/PMO-1/frontend/src/components/modals/ProjectEditModal.jsx)) tras haber agregado previamente los contactos participantes a la Matriz RACI del proyecto, unificando el funcionamiento del selector.

## [2.3.0] - 2026-06-25
### Added
- **Soporte de Despliegue en Windows Server 2022**:
  - Implementación de scripts PowerShell automatizados para la configuración inicial del servidor (`setup-server.ps1`), configuración de IIS Reverse Proxy con URL Rewrite/ARR (`setup-iis.ps1`), creación de esquemas en Azure SQL (`create-schemas.sql`) y healthcheck (`health-check.ps1`).
  - Creación de flujos de despliegue automatizados para PRE (`deploy-pre.ps1`) y PRO con confirmación manual (`deploy-pro.ps1`), integrando copia de seguridad de base de datos previa a las migraciones.
  - Script para la promoción y merge seguro de la rama `develop` a `main` desde el servidor (`promote-to-main.ps1`).
- **Utilidad de Backup & Restore**:
  - Script modular [backup.js](file:///c:/PruebasIA/Proyectos/PMO-1/backend/utils/backup.js) para exportar bases de datos completas a archivos JSON timestamped y restaurarlas para rollback automático. Compatible con SQLite y Azure SQL.
  - Comandos de npm configurados en `package.json` para facilitar el uso.

## [2.2.2] - 2026-06-25
### Added
- **Trazabilidad Global y Auditoría de Registros**:
  - Añadidas las columnas `createdBy` y `modifiedBy` (referenciando a la tabla de `Usuarios`) en las entidades transaccionales del sistema: `Proyectos`, `Facturas`, `Riesgos`, `Incidencias` y `Cambios_Alcance`.
  - Implementada la inyección automática del ID del usuario autenticado en las operaciones de creación (`POST`) y modificación (`PUT`) en el backend.
  - Protección de seguridad para ignorar/sobrescribir intentos manuales del cliente de inyectar valores manipulados en las columnas de auditoría.
  - Creada e integrada la migración `17_add_audit_fields_to_tables.js` para añadir las columnas correspondientes en la base de datos de manera retrocompatible.

## [2.2.1] - 2026-06-23
### Added
- **Agrupación por Portfolios y Sistema de Etiquetas (Tags)**:
  - Creadas las nuevas entidades `Portfolios`, `Tags` y la tabla pivote `Proyecto_Tags` en la base de datos.
  - Añadida la columna opcional `portfolio_id` a la tabla `Proyectos`.
  - Incorporada una nueva pestaña de "Portfolios" en el Panel de Administración para realizar operaciones CRUD completas por administradores.
  - Implementado el componente interactivo de multiselección con autocompletado y creación en línea para `Tags` (`ProjectTagsSelect.jsx`) en la ficha y modal de edición de proyectos.
  - Añadido soporte de filtros por Portfolio y por Tags en el listado y KPIs del Dashboard principal.
  - Creada la migración de datos `15_add_portfolios_and_tags.js` para inicializar el esquema correspondiente.

### Fixed
- **Registro de Cambio de Alcance (CR)**: Corregido el envío y renderizado de solicitante y aprobador en el formulario y la tabla histórica de Cambios de Alcance. Se reemplazaron las propiedades obsoletas `id_solicitante_ku` e `id_aprobador_ku` por `id_solicitante_contacto` e `id_aprobador_contacto` para adecuarse al modelo de base de datos actual y evitar fallos de restricción no nula (`notNull Violation`).

## [2.2.0] - 2026-06-22
### Added
- **Rediseño Corporativo de la Pantalla de Login**:
  - Implementada una nueva maquetación alineada al estilo visual corporativo (banner dorado/verde superior y logo SVG oficial de Dacsa Group en el centro de la tarjeta).
  - Integrada la opción de inicio de sesión con **Azure AD** (mockup interactivo con el logo de Microsoft que muestra un aviso de funcionalidad no implementada).
  - Renombrada la aplicación a **PMO Control Tower** tanto en la cabecera, la pestaña del navegador como en la barra de navegación del sistema.
- **Línea de Tiempo Unificada (Timeline)**:
  - Creado un componente de línea de tiempo cronológica en la pestaña **Ficha General** del proyecto que unifica los hitos del ciclo de vida del proyecto con las tareas y entregables de la lista de control (**Checklist PM**).
  - Muestra estados de finalización de hitos, etiquetas de origen (`Ciclo` o `Checklist`), fechas límite, descripciones y alertas en rojo para tareas pendientes que se encuentran retrasadas.
  - Agrupa en una sección inferior aquellos hitos del ciclo que aún no disponen de fecha planificada asignada.
- **Fusión de Pestañas (Alcance y Cierre)**:
  - Unificados los contenidos de las pestañas **Alcance** y **Criterios de Cierre** bajo una única opción de menú: **Alcance y Cierre**, permitiendo visualizar y editar todas las especificaciones y métricas del proyecto en un mismo lugar.

## [2.1.0] - 2026-06-19
### Added
- **Exportación con Selección de Campos**:
  - Implementación de un modal interactivo (`ExportProjectsModal`) que permite elegir qué campos del proyecto exportar a Excel en el listado principal de proyectos.
- **Comentarios "Para Dirección" Seguros**:
  - Incorporación del campo `para_direccion` en los comentarios de proyectos.
  - Los comentarios marcados como "Para dirección" solo son visibles e interactivos para usuarios con perfiles `ADMINISTRADOR` o `DIRECTOR` en la interfaz y en las exportaciones/informes.
  - Diseño visual premium distintivo para comentarios de dirección (fondo azul translúcido, borde azul y etiqueta `⭐ DIRECCIÓN`).
- **Informe Consolidado con Filtros y Tags**:
  - Opción de generar un informe PDF/HTML consolidado de toda la cartera de proyectos en la vista de Seguimiento (Dashboard).
  - Incluye un selector de secciones (Resumen, Alcance, Riesgos).
  - Campo "Remarcar a partir de" para añadir automáticamente una etiqueta roja `A REVISAR` en los comentarios registrados a partir de la fecha seleccionada.

## [2.0.0] - 2026-06-18
### Added
- **Configuración de Comités Centralizada e Inline**:
  - Toda la configuración de comités y gobernanza (Semanal, Mensual y SteerCo) se gestiona de forma interactiva e inline directamente en la pestaña de **Comunicaciones** mediante el componente modular `CommitteeEditForm`.
  - Se eliminó la sección "Comités y Canales de Comunicación" del modal general de edición del proyecto (`ProjectEditModal.jsx`).
- **Integración de Empresa en Participantes**:
  - Los participantes de los comités y de la matriz RACI ahora se listan mostrando su empresa asociada (obtenida de partner/proveedor) además de su nombre y rol técnico.
- **Rango de Selección Limitado a RACI**:
  - Al editar comités, los participantes seleccionables se restringen estrictamente a los miembros de la **Matriz RACI** del proyecto.
  - La selección de **Sponsor / Key User Líder** en la edición básica del proyecto se ha restringido de igual forma únicamente a las personas agregadas a la **Matriz RACI** del proyecto.
- **Colores Personalizados en Matriz RACI**:
  - Los badges visuales de la matriz RACI muestran colores diferenciados cuando están activos: **R** (Responsable) en Rojo, **A** (Aprobador) en Azul, **C** (Consultado) en Verde e **I** (Informado) en Amarillo.

### Fixed
- **Despliegue del Selector de Colores en Comentarios**:
  - Se resolvió el recorte visual del selector de color de texto en el muro de comentarios (`RichTextEditor.jsx`) eliminando `overflow: hidden` del contenedor del editor y redondeando las esquinas superiores del Toolbar.

## [1.7.11] - 2026-06-18
### Fixed
- **Migración 13 para Cambios_Alcance**: Creada la migración `13_add_contactos_to_cambios_alcance.js` para añadir las columnas `id_solicitante_contacto` y `id_aprobador_contacto` a la tabla `Cambios_Alcance`, resolviendo errores de base de datos en producción.
- **Configuración de Proxy de Confianza**: Habilitada la opción `trust proxy` en Express para asegurar el correcto funcionamiento del limitador de tasa (`express-rate-limit`) detrás de túneles de Cloudflare.
- **Suite de Pruebas**: Corregida la referencia obsoleta a `KeyUsers` por `ContactosProveedor` en la suite de pruebas unitarias (`api.test.js`).

## [1.7.10] - 2026-06-18
### Added
- **Filtro de Proyectos Abiertos en KPIs PMO**: Añadido un botón rápido en la vista de KPIs para prefiltrar proyectos "Abiertos" excluyendo automáticamente los estados de cierre (CERRADO, CANCELADO, FINALIZADO, COMPLETADO, PARKING).
- **Mejora de Detalles de KPI**: Al hacer clic en las tarjetas de KPI (Desborde, CAPEX, Gobernanza, etc.) se muestran en detalle los proyectos que componen el KPI y sus estados.
## [1.7.9] - 2026-06-17
### Added
- **Ciclo de Vida de Proyectos (12 estados)**: Refactorización corporativa completa del flujo de estados, reduciendo de 16 a 12 fases estandarizadas: Petición, Alcance, Aprobación, Planificación, Kickoff, En Ejecución, Go Live, Soporte Post-GoLive, Cierre, Cancelado, En Pausa y Deprioritizado.
- **Trazabilidad de Hitos**: Nuevos campos de fecha en `Proyectos` (`fecha_peticion`, `fecha_alcance_definido`, `fecha_aprobacion`, `fecha_planificacion`, `fecha_kickoff`, `fecha_go_live`, `fecha_cierre`) para registrar la fecha real de cada hito del ciclo de vida.
- **Tarjeta "Hitos del Ciclo de Vida"**: Nueva sección en la vista de detalle del proyecto con línea de tiempo visual de hitos, indicadores de estado y formulario de edición inline.
- **Auto-relleno inteligente de fechas**: El backend auto-rellena `fecha_kickoff` y `fecha_go_live` con la fecha actual al cambiar el estado a "Kickoff" o "Go Live" respectivamente (solo si el campo estaba vacío), registrando un comentario de auditoría automático en el muro del proyecto.
- **Validación ISO 8601**: Validación de formato `YYYY-MM-DD` para todos los campos de fecha del ciclo de vida en los endpoints POST y PUT de proyectos.
- **Migración `08_lifecycle_migration.js`**: Añade las 7 columnas de fecha a la tabla `Proyectos` y mapea los estados históricos a los 12 nuevos estados corporativos.
- **Timeline actualizado**: Las barras del timeline de proyectos ahora respetan `fecha_kickoff` (inicio) y `fecha_go_live` (fin) en lugar de las fechas genéricas de proyecto.

## [1.7.8] - 2026-06-17
### Added
- **Matriz RACI para Key Users**: Integración visual avanzada en la vista de detalle del proyecto que sustituye al listado simple de Key Users. Permite definir uno de los 10 roles funcionales para los participantes y configurar responsabilidades RACI individuales (Responsable, Aprobador, Consultado, Informado).
- **Acciones Rápidas**: Posibilidad de modificar o retirar participantes del proyecto directamente desde la tabla RACI.
- **Base de Datos y Migración**: Creada la migración `07_add_raci_to_proyecto_keyusers.js` para añadir las columnas `rol` y `raci` a `Proyecto_KeyUsers`, con migración histórica automática para preservar la retrocompatibilidad.
- **Robustez de Red**: Modificado el parsing de respuestas HTTP del frontend en [ProjectDetail.jsx](file:///c:/PruebasIA/PMO/frontend/src/pages/ProjectDetail.jsx) para validar la cabecera `content-type` de la respuesta y evitar que un error HTTP no-JSON se reporte como fallo de parsing `JSON.parse`.

## [1.7.7] - 2026-06-17
### Added
- Report generation now includes an interactive Checklist Modal allowing customization of sections (Resumen, Hitos, Timeline, Riesgos, Incidencias, Cambios de Alcance, Lecciones Aprendidas).
- Timeline section can be optionally included in the report, rendering a beautiful vertical sequence of milestones and tasks.

### Changed
- Refactored Invoice Status: removed "PAGADA" option and renamed/set the active statuses to "PENDIENTE DE RECIBIR" and "RECIBIDA".
- Updated all test/seed data invoices to use "RECIBIDA" instead of "PAGADA".

## [1.7.6] - 2026-06-17
### Added
- Project-specific timeline (miniature) integrated in the General tab of project detail view.
- Checkbox "Pertenece al Grupo Dacsa" in the Vendor Directory modals (create/edit) to allow multi-society settings for Dacsa.
- Support in "Planes Inactivos" card to act as a drilldown filter on click.
- Column header and control for "Último Comentario" in the Governance Dashboard table.

### Fixed
- Fixed backend database constraint validation by replacing `id_autor` with `id_usuario` inside PUT `/api/projects/:id_proyecto` audit comments hooks.
- Aligned Governance and Inactive Plans cards horizontally with Overrun and CAPEX cards in a clean layout.

## [1.7.5] - 2026-06-16
### Fixed
- Allow bold (b) and italic (i) tags in sanitizeHTML for comments.

## [1.7.4] - 2026-06-16
### Fixed
- Duplicate app.listen error.
- CORS cloudflare issues.
- Evolutivo UI features complete.

# Changelog

Todas las novedades y cambios notables del sistema **Gobernanza PPM** se registrarán en este archivo.

El formato se basa en [Keep a Changelog](https://keepachangelog.com/es-ES/1.0.0/) y este proyecto se adhiere a [SemVer (Versionado Semántico)](https://semver.org/spec/v2.0.0.html).

---

## [1.7.0] - 2026-06-13

### Añadido
- **Suite de Pruebas Funcionales**:
  - Pruebas E2E en Frontend configuradas con **Playwright**.
  - Pruebas de integración API en Backend configuradas con **Jest** y **Supertest** (usando SQLite en memoria).
- **Timeline / Gantt de Portfolio**:
  - Nueva vista global temporal de todos los proyectos activos.
  - Representación visual con barras coloreadas según el estado RAG del proyecto.
  - Hitos de proyecto integrados como diamantes interactivos con tooltips (estado y fecha límite).
  - Tres niveles de zoom temporal dinámico: Trimestral, Mensual y Semanal.
  - Filtros en tiempo real por RAG, PM y toggle para mostrar proyectos cerrados.
  - Marcador dinámico del día "Hoy" y scroll automático a la posición temporal actual.
  - Desarrollo 100% nativo con CSS/React, manteniendo compatibilidad total con los tres temas del sistema (Claro, Oscuro, Dacsa) sin dependencias de terceros.
  - Nuevo endpoint en backend (`GET /api/timeline`) optimizado para servir datos de fechas e hitos.

---

## [1.6.0] - 2026-06-12

### Añadido
- **Cambio de Contraseña (Autoservicio)**:
  - Nueva política de seguridad estricta para contraseñas (mínimo 10 caracteres, combinando mayúsculas, minúsculas, números y caracteres especiales).
  - Implementación de Salts (`password_salt`) para el hashing SHA-256 en base de datos.
  - Endpoint dedicado `/api/users/me/change-password` y modal flotante en la interfaz del usuario.
  - **Retrocompatibilidad**: Auto-migración silenciosa de seguridad al hacer login con contraseñas heredadas sin salt.
- **Sistema Formal de Migraciones de Base de Datos**:
  - Sustitución de sincronización automática de Sequelize por control programático con `umzug` en el arranque.
  - Nuevos scripts de utilidad `npm run migrate` y `npm run migrate:undo`.
- **Automatización de Despliegue DevOps**:
  - Script maestro `deploy.sh` en la raíz para ejecutar actualizaciones `zero-downtime` o controladas contra fallos (`set -e`).
  - Extracción automática de URLs públicas en túneles temporales de Cloudflared vía logs de PM2.

---

## [1.5.0] - 2026-06-12

### Añadido
- **Campo PO (Purchase Order)**: Añadido en la vista de Facturas (Frontend & Backend).
- **Selector de Columnas para PO**: Incluido PO en los selectores dinámicos del Dashboard y Governance Dashboard.
- **Exportaciones con PO**: Añadido listado de POs en las exportaciones a Excel de Proyectos y datos consolidados del backend.

---

## [1.4.2] - 2026-06-12

### Añadido
- **Unificación de Filtros**: Inclusión de panel de segmentación por estado de proyecto tanto en la vista Proyectos como en el Executive Portfolio Dashboard, con renderizado colapsable estilo *glassmorphic*.
- **Mejora Visual de Filtros**: Igualación a píxel de contenedores, márgenes y `grid` (flex vs. block layout) entre las vistas de Proyectos y Governance.
- **Exportaciones Unificadas**: Alineación de los botones de informe (PDF) y exportación a Excel dentro del header de los filtros principales en ambas vistas.

### Cambiado
- **Tema Dacsa (Accesibilidad)**: Refactorizado `index.css` de variables rgba() semitransparentes a colores sólidos HEX para mejorar el contraste del texto sobre fondos grises/blancos.

### Arreglado
- Corrección de `ReferenceError` en el Frontend provocado por estados React sin envolver en la migración al estado unificado `filters` en Governance.
- Corrección de la sintaxis `where` y los filtros `$Estado.nombre_estado$` en backend (SQLite), trasladando las condiciones directamente al array `include` de Sequelize.
- Corrección de variables (`projectsData` -> `projects`) que provocaban cuelgues visuales en `Dashboard.jsx`.

---

## [1.4.1] - 2026-06-12

### Añadido
- **Configuración de Entornos Frontend**:
  - Implementación de variables de entorno mediante Vite (`VITE_API_URL`).
  - Creación de `.env` base para entorno local y `.envRaspberry` para despliegues en Raspberry.
  - Refactorización de todos los endpoints hardcodeados a variables dinámicas en los componentes del frontend.

---

## [1.4.0] - 2026-06-11

### Añadido
- **Exportación de Datos a Excel**:
  - Incorporación de la biblioteca `exceljs` en el backend para generar archivos Excel en el servidor y transmitirlos directamente al cliente.
  - Creación del endpoint `GET /api/projects/export` que calcula dinámicamente las variables financieras y de tiempos (Budget Actualizado, Consumo Real, Presupuesto Disponible, Fecha Fin Estimada) para cada proyecto basado en facturas y cambios de alcance.
  - Diseño estructurado en el reporte Excel con cabeceras temáticas oscuras (`#1A1A2E`) y formato adecuado para columnas de moneda (€) y fechas.
  - Botón interactivo "Exportar a Excel" en la vista de **Proyectos** (`Dashboard.jsx`), aplicando de manera directa los filtros de búsqueda técnica y RAG activos.
  - Botón interactivo "Excel de Portfolio" en **KPIs de Portfolio** (`GovernanceDashboard.jsx`), permitiendo exportar el conjunto de datos acotado por filtros temporales y gestor PM.

---

## [1.3.0] - 2026-06-11

### Añadido
- **Ordenación por Columnas en CRUDs**:
  - Implementación de ordenación dinámica e interactiva en todas las tablas y listados CRUD del frontend.
  - Ordenación alfabética para columnas de texto (usando `localeCompare` para soporte de acentos), numérica para valores y monedas, e ISO para campos de fechas.
  - Creación de una utilidad centralizada de ordenación `frontend/src/utils/sorting.js` con soporte para resolver rutas anidadas en objetos de datos (ej: `PM.nombre`, `calculations.budget_actualizado`).
  - Indicadores visuales premium en las cabeceras de las tablas (`ArrowUp` ⬆️, `ArrowDown` ⬇️ y `ArrowUpDown` ⇅ de Lucide Icons) para reflejar de forma intuitiva el estado y la dirección de la ordenación activa.
  - Tablas afectadas:
    - **Dashboard de Proyectos**: Código, Nombre, Estado, RAG, Partner, PM, Sede, Presupuesto, Progreso de Gasto y Próximo Hito.
    - **Cuadrícula Ejecutiva**: Código, Proyecto, PM, RAG, Alerta de Tiempo, Alerta de Dinero y Próximo Hito.
    - **Panel de Administración**: Orden, Estado, Icono y Tipo (Workflow); Nombre, Correo, Perfil y Estado (Usuarios).
    - **Directorio de Socios**: Código, Razón Social, Teléfono y Correo.
    - **Ficha 360 de Partner**: Proyectos Administrados e Incidencias Históricas.
    - **Ficha de Detalle de Proyecto**: Facturas, Cambios de Alcance, Incidencias, Riesgos y Checklist de Tareas.

---

## [1.2.1] - 2026-06-11


### Solucionado
- **🐛 Bug de importación en `seed.js`**: Corregido el nombre incorrecto del modelo `ProyectoSteerCoKU` → `ProyectoComSteerCoKU` que impedía la re-inicialización correcta de la base de datos.
- **🗄️ Recreación de BD con esquema completo**: Ejecutado el seed con `force: true` para generar las tablas con todos los campos definidos en los modelos (`es_importante` en `Comentarios_Proyecto`, `proyecto_cerrado` en `Estados_Proyecto`), incluyendo datos de prueba realistas con comentarios marcados como importantes para el motor de reportes.

---

## [1.2.0] - 2026-06-11

### Añadido
- **Motor de Reportes Atómicos y Concatenados**:
  - Botón `📄 Generar Informe` en la cabecera de la ficha de detalle de cada proyecto.
  - Genera un HTML estructurado con estilos CSS de impresión (`@media print`) para exportar limpiamente a PDF.
  - Estructura del informe: KPIs de Control (fechas, presupuesto, desviaciones), Tabla de Hitos (últimos 3 completados + próximos 3 pendientes) y Muro Ejecutivo (solo comentarios importantes).
  - Botón `📊 Exportar Informe de Portfolio` en el Dashboard de Control Ejecutivo.
  - Recorre todos los proyectos filtrados, consulta la API para obtener el detalle completo, y concatena los bloques HTML con `page-break-after: always` entre cada proyecto.
  - Portada generada automáticamente con conteo de proyectos incluidos y fecha/hora de generación.
- **Flag de Importancia en Comentarios (`es_importante`)**:
  - Nuevo campo booleano `es_importante` en el modelo `Comentarios_Proyecto`.
  - Checkbox/toggle visual junto al botón de publicación: `⭐ Marcar como Importante (Incluir en Informe)`.
  - Resaltado visual premium para comentarios importantes: borde dorado/ámbar lateral, fondo cálido tintado y badge `⭐ Informe`.
  - El flag se mantiene editable al modificar un comentario existente.
  - Solo los comentarios con `es_importante = true` aparecen en los informes ejecutivos generados por el motor de reportes.
- **Campo `proyecto_cerrado` en `Estados_Proyecto`**:
  - Nuevo campo booleano para marcar los estados que representan un proyecto cerrado (ej: Cierre, Cancelado).
  - Editable en el Panel de Administración junto al nombre, icono y orden del estado.
  - Se persiste correctamente en la base de datos.
- **Multi-selección de Estados en Control Ejecutivo**:
  - Los botones de segmentación por estado ahora permiten seleccionar múltiples estados simultáneamente.
  - Botón rápido `📂 Proyectos abiertos` que selecciona automáticamente todos los estados donde `proyecto_cerrado = false`.
  - Botón `🧹 Limpiar selección` para restablecer la vista completa.

### Modificado
- **Muro de Comunicación** reubicado a la pestaña **Ficha General** del proyecto (anteriormente en la pestaña de Comunicaciones) ya que no está directamente relacionado con los planes de comunicación.
- Ampliada la paleta de colores del editor WYSIWYG con verde, azul y morado.
- Mejorado el selector de colores del editor para aplicar correctamente los colores seleccionados.

### Solucionado
- **🐛 Bug `SQLITE_MISMATCH` al crear tareas**: Corregida la limpieza del payload de creación de tareas para evitar enviar campos no válidos al modelo.
- **🐛 Bug de persistencia de `proyecto_cerrado`**: Corregido el reinicio del servidor backend necesario para cargar cambios de esquema de base de datos.

---

## [1.1.0] - 2026-06-10

### Añadido
- **Módulo Multiperfil y Autenticación**:
  - Pantalla de login formal en el frontend con soporte para perfiles `ADMINISTRADOR`, `PM` y `DIRECTOR`.
  - Hashing SHA-256 de contraseñas nativo en el backend para seguridad de cuentas.
  - Gestión de sesiones persistentes en `localStorage` con inyección automática de cabecera de autenticación (`x-pm-id`).
  - Tarjeta de usuario en el menú lateral de navegación con avatar, nombre, rol y botón de "Cerrar Sesión".
- **Maestro de Estados Configurable (`Estados_Proyecto`)**:
  - Tabla maestra en la base de datos que sustituye a los estados hardcodeados en código.
  - Mantenimiento CRUD para estados en el Panel de Administración que permite configurar nombres, emojis y el orden secuencial del flujo.
  - Sincronización automática de conteos de estados y filtros dinámicos en los cuadros de mando del Dashboard y Governance Dashboard.
- **Panel de Administración (`AdminPanel.jsx`)**:
  - Vistas y CRUDs para gestión total de usuarios del sistema (nombre, correo, perfil, contraseña y estado activo/inactivo).
  - Vistas y CRUDs para la gestión del maestro de estados.
  - Acceso restringido estrictamente a usuarios con perfil de permisos `ADMINISTRADOR`.
- **Selector Autocomplete de Key Users (`SearchableKeyUserSelect.jsx`)**:
  - Componente de búsqueda predictiva en tiempo real (Combobox).
  - Agrupación visual de los Key Users por su empresa/proveedor correspondiente.
  - Ordenación prioritaria y badge destacando a usuarios pertenecientes a **Dacsa** en la parte superior.
  - Soporte flexible para modo selección simple (como Sponsor) y selección múltiple (para participantes en planes de comunicación y KU involucrados).
- **Muro de Comentarios con WYSIWYG y Auditoría (`RichTextEditor.jsx`)**:
  - Feed cronológico inverso de comentarios por proyecto bajo la pestaña de *Comunicaciones*.
  - Editor enriquecido con controles de negrita, cursiva, listas ordenadas/desordenadas y colores.
  - Conversión automática de imágenes copiadas en el portapapeles a Base64 e inserción directa.
  - Sanitización en el evento de pegado para remover etiquetas y clases de formato pesadas y excedentes provenientes de Microsoft Word y Outlook.
  - Incorporación de estilos CSS en línea (`list-style-type: disc`) en elementos de listas para mantener la correcta visualización al copiar comentarios a Outlook.
  - Sistema de logs de auditoría visualizado como tooltip: `"Editado por [Nombre Apellidos] el [Fecha] a las [Hora]"`.

### Modificado
- **Renombrado de Empresa**: Sustituida la nomenclatura genérica `"Mi Empresa"` por el nombre oficial de la organización: **`"Dacsa"`** en base de datos, semillas de configuración y vistas.

### Solucionado
- **🐛 Bug de Formato de Fechas en Hitos/Tareas**:
  - Añadido middleware en el backend que valida estrictamente que las fechas de las tareas tengan el formato estándar ISO-8601 (`YYYY-MM-DD`).
  - Estandarización de inputs en el frontend e inserción controlada de datos, evitando bloqueos por parseos y discrepancias de zonas horarias.

---

## [1.0.0] - 2026-06-08

### Añadido
- **Lanzamiento Inicial**:
  - Dashboard técnico interactivo con listado de proyectos y barra de filtros rápidos por RAG, PM y Partner.
  - Vista ejecutiva de gobernanza consolidada con métricas financieras (Budget Actualizado, Consumo Real, Presupuesto Disponible) y alertas de desvíos en CAPEX e inactividad.
  - Panel Vendor 360º de socios tecnológicos externos con historial de incidencias registradas y base de datos de Lecciones Aprendidas asociadas.
  - CRUDs de Facturas, Riesgos, Incidencias, Hitos/Tareas y Cambios de Alcance (CR) integrados en el detalle del proyecto.
  - Base de datos local SQLite y script de semilla inicial con datos de prueba realistas.
