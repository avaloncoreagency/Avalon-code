# Avalon — Recorrido operativo del vendedor / Seller operating journey

**AVL-SALES-STABLE-TEAM-001 · v1.1-draft · 2026-12-03 · P1 · Sales & Marketing**
**Estado:** procedimiento humano listo para revisión y ensayo; NO-GO para ventas/contacto externo hasta las autorizaciones aplicables. No cambia CRM, roles, rutas ni producción.
**Base inspeccionada:** main e83b6778771a11658c45447e191d151ec9389891. [#371](https://github.com/avaloncoreagency/Avalon-code/pull/371) fusionado; [#364](https://github.com/avaloncoreagency/Avalon-code/pull/364) abierto al corte; funciones en fuente no prueban despliegue, grants reales ni pruebas live.

## 1. Un registro, dos orígenes / One record, two lead origins
| Regla / Rule | Lead propio / Self-sourced | Lead asignado / Assigned |
|---|---|---|
| Origen / Source | Vendedor identifica una empresa por fuente pública legítima o introducción consentida; no es cliente aún / Seller identifies a business; not yet a customer | Dirección asigna oportunidad existente, por inbound válido, referidos u otra fuente aprobada / Management assigns existing opportunity |
| Identidad / Identity | Revisar duplicado antes de crear; si no puede consultarlo por permisos, solicitar revisión a dirección / Check duplicates through authorized scope; escalate if restricted | Usar el ID canónico recibido; no crear copia / Use existing canonical ID |
| Acceso / Access | `lead_create` y `lead_edit` solo cuando se concedieron; cargo y sesión válidos / Only granted actions with valid role/session | Grant verificable; una ficha compartida solo lectura no autoriza cotización, edición ni contacto / Read-only access is not selling authority |
| Evidencia / Evidence | Fuente, fecha, motivo de encaje, responsable, canal permitido / Source, date, fit hypothesis, owner and allowed channel | Responsable anterior/nuevo, motivo y fecha de asignación, restricciones, última interacción y próximo paso / Transfer context, restrictions and next step |
| Comisión / Commission | Marcar origen comprobado, no porcentaje / Record verified source, not a rate | Origen de Avalon no equivale a porcentaje; transferencia no reescribe venta histórica / No assumed rate; transfers do not rewrite sales history |

**Reglas de traspaso:** Dirección revisa duplicados y autoriza reasignación. Separar originador, responsable actual, vendedor que cierra y beneficiario según política escrita. Si el lead se reasigna, detener acciones anteriores y preservar historial autorizado; no copiar notas confidenciales de otro vendedor ni modificar atribución económica. Si se disputa el origen, congelar cálculo de incentivo hasta resolución Finance/Legal/owners; no frenar soporte autorizado al cliente. Si el acceso falta, NO duplicar ni iniciar sesión con credenciales ajenas.

**EN:** Management authorizes reassignment and duplicate resolution. Track originator, current assignee, closer and commission beneficiary separately, under the approved policy. Reassignment stops the previous seller's work and preserves authorized history; it does not rewrite historical attribution. A source dispute blocks incentive decisions until Finance/Legal/owners resolve it, not legitimate customer support.

## 2. Herramientas existentes y fronteras / Existing surfaces and boundaries
| Módulo / Surface | Responsable y uso / Owner & use | Evidencia / Evidence |
|---|---|---|
| Agent Portal `/staff` | Vendedor con sesión/rol/grants: Mis leads, propuestas, ventas propias, calendario y actividades. No acceso global / Seller works assigned or own records under actual grants | [Manual del portal](AGENT_PORTAL_GUIDE_ES_EN.md); `src/app/staff/page.tsx`, `src/lib/staff/commercial-permissions.ts` |
| CRM `/admin/workspace/crm` | Dirección: pipeline global, inbound, deduplicación y asignación; vendedor no usa cuenta owner / Owners handle global pipeline, intake, deduplication and assignment | 13 etapas / 5 grupos en `src/lib/crm/pipeline-groups.ts` |
| Clients 360 `/admin/workspace/crm/clients` | Dirección vincula cliente único a lead canónico, revisa contactos, contratos y resultados / Owner links canonical client and opportunity; no duplicate customer | [Commercial Core 360](../crm/COMMERCIAL_CORE_360.md) |
| Sales Center `/admin/workspace/crm/sales` | Dirección: cotizaciones, ventas cerradas, cobros, liquidaciones y postventa. El vendedor opera su superficie autorizada / Owner manages full commercial view; seller uses granted view | [Sales Center](../sales-pro/SALES_CENTER.md) |
| Calendar `/admin/workspace/crm/calendar` | Agenda de owners; citas y agenda operativa. Vendedor registra sus eventos en Mi calendario con permiso / Owners' calendar vs own staff work items | `src/app/admin/workspace/crm/calendar/page.tsx` requiere owner; `src/app/staff/actions.ts` verifica permiso para crear actividad |
| Activities `/admin/workspace/crm/activity` | Dirección revisa historial; vendedor registra lo ocurrido en sus superficies permitidas. No crear actividad “completada” para un hecho no ocurrido / Owner activity overview; seller logs actual events only | `src/app/admin/workspace/crm/activity/page.tsx` requiere owner |

**No asumir sincronización perfecta** de work items y crm_events. Mantener una cita real con su ID y responsable, consultar primero la agenda asignada y pedir reconciliación a dirección si aparecen duplicados. No sumar registros espejo como dos reuniones. EN: Do not assume both calendars synchronize; reconcile references through management instead of double-counting.

## 3. Desde la primera llamada hasta el handoff / First call to handoff
| Paso / Step | Qué hace el agente / Seller action | Estado y evidencia exigidos / Required evidence | Bloqueo / Stop |
|---|---|---|---|
| 0 | Revisar catálogo vigente, identidad, canal autorizado, supresión, duplicado y grants / Check catalog, allowed channel, suppression, duplicate and permissions | SKU/permiso/owner comprobados | Sin permiso: no contacto; sin SKU: solo investigación autorizada |
| 1 | Lead propio: usar Nuevo lead si grant; asignado: abrir existente / Create own only with grant; open assigned record | ID único, fuente y responsable | Acceso denegado, duplicado, opt-out |
| 2 | Llamada manual autorizada o respuesta inbound limitada / Approved manual call or limited inbound response | Fecha, canal, resultado verdadero; tarea futura si no contestó | No contacto externo desde este documento |
| 3 | Discovery ES/EN; escuchar, registrar problema confirmado, herramientas actuales, decisor / Discover need, tools and decision-maker | Score manual 1–5 o N/D con evidencia; Hunter 0–100 separado | Score no implica permiso o venta |
| 4 | Crear cita y próximo paso consentido / Schedule agreed appointment | Hora/zona, lead ID, responsable; distinguir programada, realizada, cancelada | No declarar reunión celebrada por una invitación |
| 5 | Dirección revisa creación/vínculo de cliente en Clients 360 / Management verifies canonical customer link | Cliente único y origin_lead_id cuando aplica | No abrir otro cliente por cambiar de vendedor |
| 6 | Preparar demo validada y propuesta de SKU aprobado / Prepare approved demo and quote | Alcance, exclusiones, versión, condiciones aprobadas; precio N/D = bloqueo | Concepto ≠ demo funcional; nada se envía sin aprobación |
| 7 | En Mis propuestas, solicitar revisión; owner aprueba precio, alcance y versión / Request owner review | `quote_review`; aprobación de revisión exacta | Agente no se autoaprueba |
| 8 | Owner o agente con `quote_send` y distribución habilitada presenta PDF aprobado por canal permitido / Present approved PDF | Fecha y canal de envío real; PDF limpio de datos internos | Descarga o borrador ≠ enviado |
| 9 | Registrar aceptación escrita por representante autorizado / Record written authorized acceptance | `quote_accept`, identidad del firmante y evidencia; versión exacta | Aceptación verbal, revisión nueva o vencida: detener |
| 10 | Dirección registra y verifica contrato firmado enlazado a revisión aceptada / Owner verifies signed contract for exact revision | Contrato y estado verificados | Contrato de otra revisión no sirve |
| 11 | Agente con `sale_close` o dirección usa Cerrar venta / Authorized close action | Venta única de versión aceptada; no duplicar ante error o replay | Sin contrato, permiso, aprobación o modelo completo: no cierre |
| 12 | Dirección/Finance verifica factura y cobro; vendedor consulta solo lo permitido / Owner handles invoicing and reconciliation | Contratado, facturado, cobrado y comisiones separados | No cobrar, cambiar importe ni registrar comisión supuesta |
| 13 | Enviar internamente referencia privada a Client Operations y esperar aceptación / Hand off minimal record and await acknowledgement | Contrato, alcance, cliente, responsables, capacidad, siguiente paso, estado económico verificado | No iniciar entrega por un simple mensaje |

**Estados del pipeline (no se añaden etapas):** Nuevo: new, researched, contact-pending; En conversación: contacted, replied, qualified, meeting, diagnosed, nurture; Propuesta: proposal, negotiation; Ganado: won; Perdido: lost. No marcar won manualmente para evitar gate; lost con motivo real. El score 4/5 requiere oferta autorizada según playbook vigente. Si el producto no está autorizado, registrar necesidad y detener propuesta.

## 4. Permisos comprobados en código / Permissions observed in source
Las etiquetas del archivo `src/lib/staff/commercial-permissions.ts` incluyen lead_create, lead_edit, quote_create, quote_edit, quote_review, quote_send, quote_accept, quote_delete_request, sale_close, sales_history, commission_history. Esto **no concede ninguno** a un vendedor real. El formulario de cotización filtra transiciones por grants, exige contrato para la revisión y gate de distribución; la acción servidor impide al agente pasar por sí mismo a approved. Ver [manual del portal](AGENT_PORTAL_GUIDE_ES_EN.md) para navegación, sujeto a versión liberada.

**EN:** Source declares separate grants; actual assigned permissions remain to be verified. Title alone is insufficient. A seller cannot approve their own price; permission plus exact-version approval and contract checks are required. Do not attempt direct URLs or other accounts to bypass controls.

**Dependencia Samuel/QA:** validar usuario vendedor con y sin cada grant, owner, soporte y vendedor ajeno; altas, reasignación, suspensión y MFA, acceso directo negado, PDF sin notas internas, un cierre único y captura Safari/iPhone. Registrar SHA, entorno, PASS/FAIL/NOT_RUN. Sales no ejecutó estos tests ni tocó permisos.

## 5. Cotización y modelos / Quotes and commercial models
Usar la misma cotización y su versión en Sales Center, contrato y venta. El registro histórico manual no sustituye el flujo normal. Cambios de alcance o tarifa exigen revisión nueva y autorización; después del envío no editar la versión presentada.

- **Fee fijo:** setup, recurrencia y gastos externos separados, con aprobación del dueño y Finance.
- **Financiación:** calendario, anticipos y fechas acordados, revisados por Finance/Legal; no prometer condiciones.
- **Revenue share/comisión por resultado:** base elegible, exclusiones, período, atribución, evidencia, liquidación, devoluciones, salida y disputa definidos por escrito y aprobados. No usar el ingreso bruto de un cliente como ingreso de Avalon.
- **Comisión del vendedor:** distinta del acuerdo revenue share con cliente. Registrar origen/closer, versión de política, base, elegibilidad, devolución y pago; sin tasa aprobada el cálculo queda pendiente. No prometer compensación ni equiparar devengado con pagado.

**EN:** Fixed fee, installments and variable agreements require approved scope/price and written terms. Customer revenue-share is distinct from seller compensation. Record verified origin and closer, policy version, eligible base, refunds and settlement; missing approval blocks calculation. No invented rates or discounts.

## 6. Ejercicio sintético / Synthetic role-play (no real CRM writes)
Caso A: el agente localiza “Negocio Alfa — FICTICIO”, score 2 por hipótesis; permiso de contacto ausente → sin llamada, cotización ni cita. Una segunda ficha ya existe → solicitar deduplicación.
Caso B: “Negocio Beta — FICTICIO”, lead asignado. En un escenario de formación futuro, cliente acepta revisión V2 por escrito; contrato solo enlaza V1 → cierre bloqueado. Dirección corrige contrato por flujo legal autorizado; luego se simula cierre único, cobro separado y handoff aceptado. Nunca usar estos IDs en producción.
Caso C: se reasigna lead a otro vendedor mientras primera cotización está en revisión. Vendedor anterior cesa acciones; supervisor valida acceso y atribución, sin cambiar comisión histórica. Opt-out se conserva.

**Pass propuesto:** los tres casos se explican sin duplicar lead, inventar contacto o cierre, asumir acceso, cambiar tasa, divulgar datos ni usar otra cuenta. Práctica real: NOT_RUN.

## 7. Checklist de preparación / Readiness checklist
- [ ] Catálogo autorizado para SKU específico, precio/contrato/entrega aprobados (owners).
- [ ] Identidad, relación de vendedor independiente y facultades aprobadas por Legal; no presumir clasificación laboral.
- [ ] Grants individuales, MFA, aislamiento y pruebas móviles aprobados por Samuel/QA.
- [ ] Formación de siete días y evaluación firmada por instructor y owners; 85/100 + cero faltas críticas sigue propuesta.
- [ ] Política de origen, comisión, liquidación, reasignación y salida ratificada por Finance/Legal.
- [ ] Ejercicio end-to-end con datos ficticios verificado y handoff Ops aceptado en entorno aislado.
- [ ] Canal/contactabilidad y permiso individual autorizados antes de cualquier comunicación real.

**Fuentes:** [Playbook ES](PLAYBOOK_ES.md) · [EN](PLAYBOOK_EN.md) · [Guiones](SCRIPTS_ES_EN.md) · [Kit de campo](FIELD_KIT_ES_EN.md) · [Operación diaria](DAILY_OPERATIONS_ES_EN.md) · [KPI Dictionary](../commercial-foundation/KPI_DICTIONARY.md) · [Launch readiness](../operations/LAUNCH_READINESS_ES_EN.md) · [Client Operations](../client-operations/OPERATING_MANUAL_V1.md).
**Cierre:** procedimiento preparado; aprobaciones, acceso y ventas reales no verificados. Sin cambios técnicos, mensajes, importación o gasto.
