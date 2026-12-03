# Registro inicial de decisiones y directrices

**ID:** KNI-DEC-REG-001 · **Versión:** v0.5 · **Custodio propuesto:** Knowledge & Innovation.
**Solidez:** PROPUESTO · **Vigencia:** POR REVISAR · **Aprobación:** BORRADOR · **Clasificación:** PUBLICABLE · **Última revisión:** 2026-12-03.

Los registros individuales distinguen directrices verificadas documentalmente de aprobaciones reales. Corte histórico: `main@207ed3a3dc8fdae5dd949a7361733e441c530519`. Corte intermedio: `main@ff8191d23c99e3e4230f0d6e224230821c94aa43` (2026-11-22). Nueva verificación documental: `main@e83b6778771a11658c45447e191d151ec9389891` (2026-12-03).

Este es un registro de **directrices y recomendaciones rastreables**, no un acta de aprobación conjunta. Las tres columnas de estado se usan con los valores exactos de [control documental](./DOCUMENT_CONTROL.md). La etiqueta de solidez usa desde esta revisión los seis valores V2; `PENDIENTE` queda reservado a tareas y decisiones por tomar. `VERIFICADO` solo significa que la fuente citada fue encontrada y respalda la **existencia de la directriz**; no significa que su implementación esté activa en producción.

| ID | Tipo | Directriz o propuesta | Solidez | Vigencia | Aprobación del registro | Fuente pública |
| --- | --- | --- | --- | --- | --- | --- |
| KDEC-001 | Directriz de arquitectura | Avalon OS administra productos creados externamente, sin reconstruir sus constructores. | VERIFICADO | POR REVISAR | BORRADOR | [Product Control](../PRODUCT_CONTROL_RELEASE.md) |
| KDEC-002 | Regla de entrega | Una referencia/URL de producto no demuestra una venta, pago, entrega, publicación ni uptime; preservar vínculo canónico y versión. | VERIFICADO | POR REVISAR | BORRADOR | [Product Control](../PRODUCT_CONTROL_RELEASE.md), [Dev Bridge](../dev-bridge/COOPERATION.md) |
| KDEC-003 | Procedimiento de desarrollo | Verificar SHA exacto y diferenciar pruebas CI, Preview, navegador y producción. | VERIFICADO | VIGENTE | BORRADOR | [AGENTS.md](../../AGENTS.md), [Cooperación](../dev-bridge/COOPERATION.md) |
| KDEC-004 | Restricción operativa | Radar debe mantenerse suspendido, sin activar búsqueda, campañas ni costos. | VERIFICADO | VIGENTE | BORRADOR | [Plan de hibernación](../radar/RADAR_REACTIVATION_PLAN.md), [PR #262](https://github.com/avaloncoreagency/Avalon-code/pull/262) |
| KDEC-005 | Límite de responsabilidad | El portal de empleados pertenece a Samuel y no es alcance de Knowledge. #233/#317 son antecedentes de la línea staff; las integraciones #363/#371 se observan fusionadas al corte. | VERIFICADO | VIGENTE | BORRADOR | [Antecedente #233](https://github.com/avaloncoreagency/Avalon-code/pull/233), [#317](https://github.com/avaloncoreagency/Avalon-code/pull/317), [#363](https://github.com/avaloncoreagency/Avalon-code/pull/363), [#371](https://github.com/avaloncoreagency/Avalon-code/pull/371) |
| KDEC-006 | Restricción de proveedores | No activar recepcionistas/chatbots comerciales ni OpenRouter en esta fase. | VERIFICADO | VIGENTE | BORRADOR | Instrucción de coordinación del proyecto; **sin acta corporativa en GitHub** |
| KDEC-007 | Recomendación documental | Evaluar Google Drive como custodia corporativa principal y GitHub como índice técnico. | PROPUESTO | POR REVISAR | BORRADOR | [Índice Knowledge](./README.md) |
| KDEC-008 | Estado de integración documental | La biblioteca de #268/#300 y los incrementos #318/#319 figuran fusionados en GitHub. La integración no ratifica la política ni certifica producción. | VERIFICADO | VIGENTE | BORRADOR | [#268](https://github.com/avaloncoreagency/Avalon-code/pull/268), [#300](https://github.com/avaloncoreagency/Avalon-code/pull/300), [#318](https://github.com/avaloncoreagency/Avalon-code/pull/318), [#319](https://github.com/avaloncoreagency/Avalon-code/pull/319) |
| KDEC-009 | Directriz de misión | STABLE V1: congelar expansión, preservar conocimiento, no instalar herramientas, activar Super Powers ni contratar servicios. | REPORTADO | VIGENTE | BORRADOR | Directriz de misión del 2026-12-03; [índice de continuidad](./README.md). Sin acta corporativa pública |
| KDEC-010 | Directriz comercial reportada | Los vendedores trabajan sus propios leads, propuestas y ventas; pagos, devoluciones, comisiones y liquidaciones se mantienen bajo autoridad de propietarios según el alcance de #363. No fijar montos ni aprobar términos a partir de un PR. | REPORTADO | POR REVISAR | BORRADOR | [#363](https://github.com/avaloncoreagency/Avalon-code/pull/363), [Sales Enablement](../sales-enablement/README.md) |
| KDEC-011 | Control técnico de acceso | La retirada de acceso de un agente preserva identidad e historial comercial y exige dos confirmaciones; el cambio está registrado en #379 y #371 fusionados. | VERIFICADO | POR REVISAR | BORRADOR | [#379](https://github.com/avaloncoreagency/Avalon-code/pull/379), [#371](https://github.com/avaloncoreagency/Avalon-code/pull/371); aceptación remota DESCONOCIDA |
| KDEC-012 | Estándar técnico de entrega | Fuente editable, activos autorizados, lockfile, revisión de versión, build y recuperación deben documentarse en el expediente privado existente. | VERIFICADO | VIGENTE | BORRADOR | [SOURCE-OWNERSHIP-001](../dev-mode/EVOLUTION.md), [continuidad](./CURATION_RUNBOOK.md) |
| KDEC-013 | Aprobación de documentación comercial | La matriz generada desde los manifiestos es la referencia de aprobación de manuales; en el corte muestra 22 pendientes y cero aprobados. No editarla a mano ni distribuir como material autorizado. | VERIFICADO | POR REVISAR | BORRADOR | [Matriz de aprobación](../library/APPROVAL_MATRIX.md) |

**Precauciones:** KDEC-006 se respalda en el mandato del proyecto, no en una verificación de que los proveedores estén apagados remotamente. KDEC-005 identifica exclusión de alcance: los PR fusionados #363/#371 no certifican publicación, permisos ni acceso real a los productos. El estado del PR #317 no sustituye la evidencia de integración posterior. KDEC-004 cita documentación y código fusionado; el estado remoto no fue comprobado por esta misión. KDEC-007 **no** autoriza crear ni compartir carpetas de Drive. KDEC-008 prueba integración técnica, **no** ratificación de políticas corporativas.

## Fuentes por dominio de decisión

- **Comercial y financiero:** términos y cifras vinculantes requieren evidencia de aprobación de los propietarios, revisión de Finance/Sales/Legal y la versión correspondiente. [KPI Dictionary](../commercial-foundation/KPI_DICTIONARY.md), [semántica financiera](../finance/FIN_002_KPI_SEMANTICS.md), [Sales Playbook](../commercial-foundation/SALES_PLAYBOOK.md). No convertir estimaciones en tarifas, ventas, cobros o comisiones aprobadas.
- **Contratos:** [checklist de Contract Studio](../contracts/AVALON_CONTRACTS_RELEASE.md) es material de preparación fechado; confirmar la fuente legal vigente y la aprobación antes de firmar o enviar. El estado jurídico actual es DESCONOCIDO sin evidencia competente.
- **Técnico:** [decisiones Dev Bridge](../dev-bridge/DECISIONS.md), [SOURCE-OWNERSHIP-001](../dev-mode/EVOLUTION.md), [ownership](../dev-bridge/OWNERSHIP.md), GitHub y evidencias de ambiente. No publicar secretos ni expedientes privados.
- **Operación y continuidad:** [índice maestro](./README.md), [coordinación #303](https://github.com/avaloncoreagency/Avalon-code/issues/303) y aprobación por el custodio correspondiente.

La aprobación corporativa, la integración de código y la comprobación operativa son tres hechos distintos. No sustituir actas privadas por resúmenes de Knowledge ni marcar decisiones como APROBADO por defecto.

## Cómo añadir una decisión aprobada

1. Conservar el ID, fuentes y contexto; identificar si es una directriz, recomendación o aprobación.
2. Registrar en el sistema corporativo **autorizado** el objeto aprobado, fecha, identidad del propietario y evidencia explícita. No publicar el acta privada ni datos personales en GitHub público.
3. Al recibirse una referencia pública o sanitizada adecuada, actualizar `Aprobación` a `APROBADO` (o `RECHAZADO`) indicando solo metadatos no sensibles y una ubicación controlada cuando proceda.
4. Si una decisión sustituye otra, marcar la antigua `SUSTITUIDO` y enlazarla con su sucesora; no borrar el histórico.
5. Si no puede probarse la fuente o el aprobador, mantener `BORRADOR` o `EN REVISIÓN`, nunca inventar aprobación por un prompt, PR verde o afirmación de un agente.

## Ficha de decisión reutilizable

```text
ID / tipo:
Título y contexto:
Solidez (evidencia V2): VERIFICADO | REPORTADO | PROPUESTO | DESCARTADO | PAUSADO | DESCONOCIDO
Vigencia: VIGENTE | HISTÓRICO | SUSTITUIDO | REVOCADO | POR REVISAR
Aprobación: BORRADOR | EN REVISIÓN | APROBADO | RECHAZADO
Alternativas y opción de no actuar:
Decisión exacta (si aprobada):
Fecha, autoridad y evidencia (si falta: PENDIENTE):
Fuente pública segura / commit SHA / entorno:
Riesgos, reversibilidad y dependencias:
Responsable de verificación:
Sustituye a / sustituido por:
Próximo evento de revisión:
```

**Pendiente:** Miguel y Samuel deben definir la matriz de autoridad documental y ratificar qué registros representan decisiones corporativas formales. Knowledge & Innovation solo ordena evidencias y propone clasificaciones.
