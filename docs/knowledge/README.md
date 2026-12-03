# Avalon Knowledge — índice y reglas de consulta

**ID:** KNI-INDEX-001 · **Versión:** v0.4 · **Custodio propuesto:** Knowledge & Innovation.
**Solidez:** PROPUESTO · **Vigencia:** POR REVISAR · **Aprobación:** BORRADOR · **Clasificación:** PUBLICABLE · **Última revisión:** 2026-12-03.

Este documento no acredita aprobación de los owners ni despliegue.

## Finalidad y límites

Este directorio organiza **referencias documentales** para PROJECT MANAGER y los departamentos. No es el módulo histórico «Library» de productos, no crea una segunda base de datos, no cambia el CRM ni sustituye al almacenamiento de productos de Avalon OS. El repositorio es **público**: únicamente se admiten referencias y documentos sanitizados, nunca contratos firmados, precios privados, nombres/datos reales de clientes, contraseñas, tokens, URLs privadas ni información personal.

**Fuentes de verdad**: para implementación, código en `main`, PR y SHA exacto, CI y pruebas; para decisiones corporativas, aprobación trazable por los owners en el sistema autorizado; para operaciones, procedimientos vigentes validados por su departamento. Un prompt, un issue, un PR abierto y una captura de pantalla por sí solos no son pruebas de entrega ni de funcionamiento en producción.

## Índice maestro consolidado — STABLE V1

**Corte de consulta:** `main@e83b6778771a11658c45447e191d151ec9389891` (2026-12-03). El registro canónico de prioridades es [#303](https://github.com/avaloncoreagency/Avalon-code/issues/303); la coordinación y propiedad corresponden a [#304](https://github.com/avaloncoreagency/Avalon-code/issues/304). Knowledge conserva **referencias** a las fuentes de cada custodio y no duplica sus registros operativos. No inferir aprobación ni funcionamiento remoto por la existencia de una ruta, archivo o PR fusionado.

| ID | Registro requerido | Fuente canónica de consulta / custodio funcional | Evidencia y límite al corte |
| --- | --- | --- | --- |
| KNI-C01 | Documentación maestra | Este índice, [catálogo](./SOURCE_CATALOG.md), [control documental](./DOCUMENT_CONTROL.md), [glosario](./GLOSSARY.md) y [plantillas](./TEMPLATES.md); Knowledge | VERIFICADO como archivos; política empresarial BORRADOR |
| KNI-C02 | Productos y tecnologías | [Product Control](../PRODUCT_CONTROL_RELEASE.md), [inventario Product Studio](../product-studio/INVENTORY.md), [package.json](../../package.json), [lockfile](../../package-lock.json); Product Studio / propietarios técnicos | VERIFICADO para alcance de código; productos individuales y versiones privadas DESCONOCIDOS |
| KNI-C03 | Repositorios y source code | [Dev Mode / SOURCE-OWNERSHIP-001](../dev-mode/EVOLUTION.md), [Project Bridge](../project-bridge/PROJECT_BRIDGE.md); registro privado de Source Code Center/Repositories | VERIFICADO en código/documento; no se inspeccionaron los registros privados |
| KNI-C04 | Arquitectura y dependencias | [Dev Bridge arquitectura](../dev-bridge/ARCHITECTURE.md), [integración](../integration/UNIFIED.md), [código](../../src/), [migraciones](../../supabase/migrations/), [lockfile](../../package-lock.json); integrador técnico y Cloud Security | VERIFICADO como fuentes; los informes de arquitectura fechados son históricos |
| KNI-C05 | Decisiones | [Registro de decisiones](./DECISION_REGISTER.md), [decisiones técnicas Dev Bridge](../dev-bridge/DECISIONS.md); propietarios y custodios | VERIFICADO documentalmente; actas corporativas privadas DESCONOCIDAS |
| KNI-C06 | Continuidad y transferencia | [Procedimiento Knowledge](./CURATION_RUNBOOK.md), [cooperación](../dev-bridge/COOPERATION.md), [handoff](../dev-bridge/HANDOFF_PROTOCOL.md), [estándar source](../dev-mode/EVOLUTION.md) | PROPUESTO para aprobación; no concede acceso a otros chats ni cuentas |
| KNI-C07 | Procedimientos operativos | [Client Operations](../client-operations/OPERATING_MANUAL_V1.md), [onboarding/entrega](../client-operations/ONBOARDING_AND_DELIVERY_CHECKLISTS.md), [Welcome Package](../client-operations/welcome-delivery-v1/README.md), [Sales Enablement](../sales-enablement/README.md), [soporte e incidentes](../security/RESPUESTA_A_INCIDENTES.md) | VERIFICADO como manuales disponibles; revisar aprobación y vigencia antes de usarlos |
| KNI-C08 | Estándares de producción | [SOURCE-OWNERSHIP-001](../dev-mode/EVOLUTION.md), [Quality Gates](../product-studio/QUALITY.md), [aceptación de entrega](../client-operations/ACCEPTANCE_GATES_ES.md), [release readiness](../operations/LAUNCH_READINESS_ES_EN.md) | VERIFICADO como estándares documentados; aceptación de cada producto requiere evidencia propia |
| KNI-C09 | Backups y recuperación | [Procedimiento de respaldo/restauración](../recovery/BACKUP_AND_RESTORE.md), [Dev Mode recovery](../dev-mode/EVOLUTION.md); Cloud Security / propietarios | REPORTADO ensayo sintético del 2026-12-02; restauración de producción y copias privadas DESCONOCIDAS |
| KNI-C10 | Proveedores, integraciones y consumo | [Infrastructure Center](../../src/app/admin/settings/dev-mode/infrastructure.tsx), [Dev Mode](../dev-mode/EVOLUTION.md), [registro IA](../../src/lib/ai/provider-registry.ts), [mapa histórico](../AVALON_OMEGA_INTEGRATIONS.md) | VERIFICADO en fuente; planes, facturación, credenciales y conexiones efectivas DESCONOCIDOS |
| KNI-C11 | Entregables terminados, pendientes y obsoletos | [Catálogo y sucesión](./SOURCE_CATALOG.md), [KN-V3-01](../pm-v3/knowledge/evidence-and-decisions.md), [matriz de aprobación](../library/APPROVAL_MATRIX.md), [#303](https://github.com/avaloncoreagency/Avalon-code/issues/303) | VERIFICADO para el corte; no equivale a cierre comercial |

## Productos, código fuente y arquitectura

### Inventario de familias, no de clientes

| Familia / superficie | Referencia técnica en el corte | Límite de evidencia |
| --- | --- | --- |
| Avalon OS, CRM y ventas (Clients 360, leads, cotizaciones, ventas, contratos y calendario) | [workspace CRM](../../src/app/admin/workspace/crm/), [Sales Core](../SALES_CORE.md), [integración comercial](../commercial-os-v5/INTEGRATION.md) | VERIFICADO como código; no certificar transacciones, datos reales o estado productivo |
| Websites, e-commerce y CRM personalizados | [Website Designer](../../src/app/admin/workspace/website-designer/), [E-commerce Designer](../../src/app/admin/workspace/ecommerce-designer/), [CRM Creator](../../src/app/admin/workspace/crm-creator/) | VERIFICADO como módulos; cada entrega externa necesita expediente y versión propios |
| Marketing, funnels y comunicaciones | [Marketing Hub](../../src/app/admin/workspace/marketing-hub/), [Communication Hub](../COMMUNICATIONS_HUB.md) | VERIFICADO como fuente; campañas y proveedores efectivos DESCONOCIDOS |
| Agent Portal | [Staff](../../src/app/admin/staff/), [#363](https://github.com/avaloncoreagency/Avalon-code/pull/363), [#371](https://github.com/avaloncoreagency/Avalon-code/pull/371) | VERIFICADO como código fusionado; QA de accesos, invitaciones y operación corresponde a Samuel e integrador |
| AI Receptionist, AI Chatbots y motores | [registro de proveedores IA](../../src/lib/ai/provider-registry.ts), [recepcionistas](../../src/app/admin/workspace/ai-receptionist/), [chatbots](../../src/app/admin/workspace/ai-chatbots/) | PAUSADO para activación; UI/estimador no equivale a servicio habilitado |
| Radar, Guardian y OpenRouter | [Radar hibernado](../radar/RADAR_REACTIVATION_PLAN.md), [#303](https://github.com/avaloncoreagency/Avalon-code/issues/303) | Radar y Guardian PAUSADOS; OpenRouter DESCARTADO del alcance actual |
| Herramientas de ingeniería | [Dev Mode](../dev-mode/EVOLUTION.md), [registro de navegación](../../src/lib/dev-mode/registry.ts) | VERIFICADO como código; no activar Super Powers, bridges o proveedores por su mera existencia |

El **inventario por proyecto** (nombre, cliente, repositorio, rama/SHA, versión, ubicación, responsable, licencia, dependencias y backup) reside en los expedientes privados autorizados. Su contenido actual y la prueba de acceso de ambos owners son **DESCONOCIDOS** en esta revisión; no crear registros duplicados ni publicar identificadores de clientes.

### Dependencias declaradas

El [package.json](../../package.json) y [package-lock.json](../../package-lock.json) del corte son la fuente para versiones de Avalon OS, no para productos externos ni para la versión ejecutada en producción.

| Componente | Versión declarada en el corte |
| --- | --- |
| Next.js | 15.5.29 |
| React / React DOM | 19.1.10 |
| TypeScript | 5.9.2 |
| Supabase JS / SSR | 2.57.0 / 0.6.1 |
| Three.js / Leaflet | 0.169.0 / 1.9.4 |
| AJV / Nodemailer | 6.15.0 / rango ^10.6.1 |

**Arquitectura de referencia:** Next.js App Router y acciones/handlers del servidor → autorización de sesión y roles → Supabase Auth/PostgreSQL con RLS y Storage → adaptadores de integraciones aprobados. Vercel publica la aplicación; GitHub mantiene versiones y CI. Los productos se vinculan a CRM y a la versión privada existente mediante Project Bridge. Consultar el código, no inferir despliegue por la arquitectura. En el árbol estático del SHA indicado se contaron **103 archivos page.tsx, 46 route.ts y 83 archivos SQL de migración**; no son conteos de rutas probadas ni migraciones remotas aplicadas. El [inventario Infinity](../convergence/INFINITY.md) es un corte anterior.

### Repositorio y ubicaciones autorizadas

| Registro | Fuente / destino | Evidencia |
| --- | --- | --- |
| Código Avalon OS | [avaloncoreagency/Avalon-code](https://github.com/avaloncoreagency/Avalon-code), `main@e83b6778771a11658c45447e191d151ec9389891` | VERIFICADO; repositorio público, main protegido en la consulta |
| Source Code Center | Settings → Developer Mode → Source, ruta `/admin/settings/dev-mode/source`; [estándar](../dev-mode/EVOLUTION.md) | VERIFICADO en el registro de navegación y marco owner-only |
| Repositories | `/admin/settings/dev-mode/repositories`; referencia Git vinculada a expediente privado y revisión por versión | VERIFICADO como diseño y ruta de código; referencias individuales DESCONOCIDAS |
| Project Bridge | `/admin/workspace/library` y ficha del producto; [protocolo](../project-bridge/PROJECT_BRIDGE.md) | Fuente privada de versión sellada y restauración, no nueva Library paralela |
| Bridges | `/admin/settings/dev-mode/bridges` agrupa Dev, Project y Creative Bridge | VERIFICADO en [registry](../../src/lib/dev-mode/registry.ts); no implica conexión activa |
| Infrastructure / Recovery | `/admin/settings/dev-mode/infrastructure`, `/admin/settings/dev-mode/deployments`, `/admin/settings/dev-mode/recovery` | VERIFICADO como navegación; evidencias remotas requieren custodio autorizado |
| Repositorios y archivos de cada cliente | Registro privado del producto y acceso verificado por ambos propietarios | DESCONOCIDO; no inventar URL, SHA, ZIP ni acceso |

El [marco Dev Mode](../../src/app/admin/settings/dev-mode/frame.tsx) llama a `requireOwner()`; esto prueba la intención de autorización en fuente, no una prueba remota. Reutilizar los registros de Source Code Center, Dev Mode e Infrastructure. No copiar código privado, credenciales, rutas locales, archivos de backup o identificadores sensibles a este índice.

## Estándares de entrega y recuperación

**Fuente de estándares:** [SOURCE-OWNERSHIP-001](../dev-mode/EVOLUTION.md), [Quality Gates](../product-studio/QUALITY.md) y [aprobación de entregas](../client-operations/ACCEPTANCE_GATES_ES.md). Cada producto necesita código editable y activos autorizados, lockfiles, README, configuración de ejemplo sin secretos, schema/migraciones si aplica, instrucciones de build/deploy, historial y SHA exacto, pruebas y limitaciones, enlace al expediente privado, respaldo con huella y evidencia de restauración aislada. La [guía de continuidad](./CURATION_RUNBOOK.md) reúne el orden de transferencia; la certificación y firma siguen en el expediente de cada producto. Un sitio visible o ZIP por sí solo no cumple el estándar.

| Tipo de respaldo | Referencia autorizada | Estado comprobable |
| --- | --- | --- |
| Código de Avalon OS | GitHub historial, SHA y ramas protegidas | VERIFICADO como historial disponible; copia independiente y recuperación actual DESCONOCIDAS |
| Código/activos de productos | Project Bridge versión sellada + export privado, manifiesto y SHA-256; [verificación](../dev-mode/EVOLUTION.md) | VERIFICADO como procedimiento; restauraciones por producto DESCONOCIDAS |
| DB/Auth/Storage | [Backup and Restore](../recovery/BACKUP_AND_RESTORE.md) (Supabase Backups, export privado, inventario y restauración aislada) | REPORTADO ensayo sintético del 2 de diciembre de 2026; respaldo real, retención y restore productivo DESCONOCIDOS |
| Despliegues | Infrastructure / Deployments y consola Vercel | Referencia de rollback; despliegue anterior recuperable y compatibilidad con esquema DESCONOCIDOS |

La [guía histórica de seguridad](../security/RESPALDOS_Y_RECUPERACION.md) describe un plan y retención de noviembre. **No** trasladar sus datos a un presupuesto actual. Rollback de aplicación no restaura DB, Auth, Storage ni credenciales.

## Proveedores e integraciones — registro de referencias

| Proveedor / capacidad | Función registrada | Evidencia / restricción |
| --- | --- | --- |
| GitHub | Source control, PR, CI | VERIFICADO repositorio y checks; consumo/facturación actuales DESCONOCIDOS |
| Supabase | Auth, DB, RLS, Storage y backups | VERIFICADO dependencias y procedimientos; configuración remota, plan y retención DESCONOCIDOS |
| Vercel | Hosting, Preview, despliegues y rollback | VERIFICADO [configuración en repo](../../vercel.json) como archivo; estado, plan y consumo remoto DESCONOCIDOS |
| Cloudflare / Turnstile | DNS y verificación humana | VERIFICADO como referencia en Infrastructure y [código](../../src/lib/security/turnstile.ts); configuración y enforcement remoto DESCONOCIDOS; [#384](https://github.com/avaloncoreagency/Avalon-code/pull/384) pendiente de revisión |
| SMTP / correo | Invitaciones y comunicaciones corporativas | VERIFICADO Nodemailer como dependencia; identidad, configuración, entregabilidad y cuotas DESCONOCIDAS |
| Higgsfield, Claude Code y Codex | Origen de artefactos y cooperación técnica | REFERENCIAS REPORTADAS en [cooperación](../dev-bridge/COOPERATION.md) y [handoff creativo](../creative-bridge/HIGGSFIELD_MEDIA_HANDOFF.md); no generar contenido ni asumir créditos |
| Motores IA / Super Powers | Registro de proveedores y evaluación de capacidades | PAUSADO: no activar ni instalar. El código de proveedor IA declara presupuesto mensual por defecto cero; no es un saldo real. |

**Regla de consumo:** ninguna suscripción, compra, aumento de cuota, activación de Super Powers, llamada pagada ni reactivación de motores se autoriza desde Knowledge. Los propietarios deben validar el plan, precio y límites con la fuente oficial vigente antes de una decisión que genere consumo. Las evidencias de factura/consumo permanecen en el sistema privado autorizado.

## Entregables, vigencia y duplicados

| Entregable | Evidencia al 2026-12-03 | Tratamiento |
| --- | --- | --- |
| Knowledge #268 / #318 / #319 | GitHub: los tres PR fusionados; 8 documentos Knowledge y el suplemento KN-V3-01 presentes | VERIFICADO en repo; política de custodia aún no ratificada |
| Dev Mode / comercial / Agent Portal | [#371](https://github.com/avaloncoreagency/Avalon-code/pull/371), [#369](https://github.com/avaloncoreagency/Avalon-code/pull/369), [#363](https://github.com/avaloncoreagency/Avalon-code/pull/363), [#379](https://github.com/avaloncoreagency/Avalon-code/pull/379) fusionados | VERIFICADO merge; estado productivo DESCONOCIDO |
| Capacitación de vendedores | [#352](https://github.com/avaloncoreagency/Avalon-code/pull/352) abierto; 11/11 archivos idénticos a su HEAD en main | VERIFICADO contenido; revisión del PR redundante por PM, no fusionar de nuevo a ciegas |
| Welcome y onboarding | [#353](https://github.com/avaloncoreagency/Avalon-code/pull/353) abierto; 15/15 archivos idénticos a su HEAD en main | VERIFICADO contenido; revisión del PR redundante por PM |
| Documentos utilizables por agentes/clientes | [Matriz generada de aprobación](../library/APPROVAL_MATRIX.md) indica 22 pendientes, 0 aprobados en este SHA | VERIFICADO en archivo; no enviar, publicar ni declarar aprobados |
| QA manual del piloto | [#346](https://github.com/avaloncoreagency/Avalon-code/pull/346) abierto; `docs/pm-v3/qa/manual-pilot-uat.md` ausente de main | PENDIENTE de integración y pruebas; custodio QA |
| Seguridad, login y menú | [#384](https://github.com/avaloncoreagency/Avalon-code/pull/384), [#383](https://github.com/avaloncoreagency/Avalon-code/pull/383), [#386](https://github.com/avaloncoreagency/Avalon-code/pull/386) abiertos | PENDIENTE de sus responsables; no intervenir desde Knowledge |
| Informes anteriores de V5, Omega, Phoenix, Project State y lanzamiento | [sucesión](./SOURCE_CATALOG.md), [estado histórico](../../PROJECT_STATE.md), [release de 2026-11-22](../stable-v1/RELEASE_CANDIDATE.md), [lanzamiento 2026-11-30](../operations/LAUNCH_READINESS_ES_EN.md) | HISTÓRICO/SUSTITUIDO como evidencia de estado actual; conservar, no eliminar |
| [Innovación](./INNOVATION_BACKLOG.md) | Cartera existente | PAUSADO por congelación; no iniciar investigación o herramientas nuevas |

La matriz de aprobación se genera desde los manifiestos de sus departamentos: **no editarla manualmente** ni confundir merge con permiso de uso externo. Consultar primero los propietarios de cada fuente; el índice no reemplaza expedientes de producto, procesos operativos, registros de infraestructura o el backlog PM.

## Acceso rápido para PROJECT MANAGER

- **¿Dónde está la fuente y de qué fecha es?** [Catálogo de fuentes](./SOURCE_CATALOG.md), con distinción explícita entre archivos históricos y conocimiento por revisar.
- **¿Qué evidencia reemplaza un checkpoint anterior?** [Sucesión incremental STABLE V1 (KN-V3-01)](../pm-v3/knowledge/evidence-and-decisions.md), siempre subordinada a las fuentes primarias.
- **¿Quién aprobó una decisión?** [Registro de decisiones](./DECISION_REGISTER.md). Sin aprobador explícito, el resultado permanece en borrador.
- **¿Qué significa lead, cliente, venta, cobro o PR verificado?** [Glosario operativo](./GLOSSARY.md), pendiente de ratificación por los departamentos.
- **¿Cómo documentamos una operación repetible?** [Plantillas de decisión, SOP, investigación, incidente y handoff](./TEMPLATES.md).
- **¿Cómo se recibe y acepta un nuevo conocimiento?** [Procedimiento de incorporación con criterios de aceptación](./CURATION_RUNBOOK.md).
- **¿Cómo se actualiza y archiva la información?** [Protocolo documental](./DOCUMENT_CONTROL.md).
- **¿Qué ideas se conservaron?** [Cartera de innovación](./INNOVATION_BACKLOG.md), PAUSADA durante STABLE V1.

Un elemento del catálogo puede estar **VERIFICADO como archivo existente** y **DESCONOCIDO como estado de producción**. La información actual depende de la comprobación del sistema y de su fecha, no del título del documento.

## Cómo contestar una pregunta operativa

1. Identificar tema, responsable y documento canónico.
2. Comprobar rama `main`, commit SHA, PR/issue, fecha de la fuente y si el documento está sustituido.
3. Clasificar la evidencia como **VERIFICADO**, **REPORTADO**, **PROPUESTO**, **DESCARTADO**, **PAUSADO** o **DESCONOCIDO** (V2). Usar **PENDIENTE** para tareas; documentar vigencia y aprobación por separado.
4. Para sistemas, exigir pruebas reales del entorno y alcance afirmados. CI verde no equivale a navegador móvil probado ni a producción aceptada.
5. Enviar a PROJECT MANAGER un resumen breve con fuente, riesgo, responsable, decisión humana y próxima acción. Nunca autoaprobar ni invocar proveedores por una sugerencia.

## Restricciones actuales comunicadas por los propietarios

- Radar suspendido. No reactivar trabajadores, búsquedas ni proveedores asociados sin nueva aprobación.
- No activar recepcionistas/chatbots comerciales u OpenRouter.
- Samuel es responsable del portal de empleados: no editar esas áreas ni atribuir progreso sin evidencia.
- Claude Code tiene desarrollo técnico asignado; Knowledge & Innovation no duplica código ni migraciones.
- No crear clientes, productos piloto, ventas o contratos reales mediante esta biblioteca.
- Expansión congelada: preservar conocimiento, no activar Super Powers, instalar herramientas, contratar servicios ni generar gastos.

Revisar estas restricciones frente a **instrucciones posteriores** de los owners antes de tratarlas como definitivas.

## Estado comprobado de integración documental — corte histórico 2026-11-22

- **VERIFICADO en repositorio:** los nueve archivos del [PR #268](https://github.com/avaloncoreagency/Avalon-code/pull/268) se integraron en `main@ff8191d23c99e3e4230f0d6e224230821c94aa43` a través de [#300](https://github.com/avaloncoreagency/Avalon-code/pull/300). No reconstruirlos ni crear otra biblioteca de producto.
- **POR REVISAR:** las fuentes históricas permanecen en el [catálogo](./SOURCE_CATALOG.md), ahora con su cadena de sucesión. Consultar siempre el SHA vivo antes de recomendar una integración.
- **REQUIERE APROBACIÓN:** esta integración no ratifica el protocolo documental, los custodios, el almacenamiento privado ni las decisiones empresariales de Miguel/Samuel.
- **NO CERTIFICADO:** la mera documentación de CI, migraciones o Preview no valida producción ni Safari físico.

La biblioteca sigue siendo un **índice editorial** y no el backlog del PROJECT MANAGER. Los módulos de colaboradores externos y cualquier documentación privada permanecen bajo sus responsables y permisos.

**Actualización 2026-12-03:** #268, #318 y #319 figuran fusionados; [#264](https://github.com/avaloncoreagency/Avalon-code/issues/264) conserva el historial, y [#303](https://github.com/avaloncoreagency/Avalon-code/issues/303) es el backlog de coordinación. Los estados de noviembre no se deben usar como estado actual. Los once registros anteriores son el mapa de consulta de continuidad; la política empresarial permanece pendiente de ratificación.

## Cambios al propio índice

Abrir issue/PR trazable con propietario, SHA, fuente y pruebas de enlaces. La aprobación de una PR documental no equivale automáticamente a la aprobación de un cambio de política. La fuente jurídica/financiera de cada departamento prevalece sobre resúmenes divulgativos hasta revisión humana.
