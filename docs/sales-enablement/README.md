# Avalon Sales Enablement — Agent Portal Training Package

**Misión:** AVL-SALES-TEAM-001 · **Prioridad:** P1 · **Owner funcional:** SALES & MARKETING · **Versión:** 1.1-draft · **Fecha de revisión:** 2026-12-03  
**Estado:** CONTENIDO DOCUMENTAL CONSOLIDADO / EN REVISIÓN · **Agent Portal:** fuente integrada en `main`, permisos y aceptación operativa NO VERIFICADOS por Sales · **Ventas y campañas:** NO-GO sin autorización específica.

## Propósito / Purpose
**ES:** Paquete reutilizable para capacitar a futuros vendedores de Avalon Core Agency: qué servicios se estudian, qué se puede afirmar con evidencia, cómo se califica un negocio, cómo se documenta una oportunidad y cómo se traslada a Client Operations sin inventar ventas.  
**EN:** Reusable training package for future Avalon Core Agency sellers: evidence-grounded service knowledge, qualification, discovery, handoff and daily operations. No live customer outreach or seller provisioning is authorized.

**Aviso obligatorio en interfaz / Required notice:** **“Material de capacitación interno — servicios NO APROBADOS PARA VENTA / Training only — services NOT APPROVED FOR SALE.”**

## Índice canónico / Package contents
| Módulo | Español / English | Documento | Uso |
| --- | --- | --- | --- |
| 00 | ES/EN | [README](README.md) | Inicio y reglas |
| 01 | ES | [Playbook completo ES](PLAYBOOK_ES.md) | Formación de extremo a extremo |
| 02 | EN | [Full Playbook EN](PLAYBOOK_EN.md) | End-to-end seller manual |
| 03 | ES/EN | [Scripts de venta](SCRIPTS_ES_EN.md) | 12 guiones, solo con permiso legal |
| 04 | ES/EN | [Kit de campo](FIELD_KIT_ES_EN.md) | Servicios, FAQ, checklists, objeciones, cotización, CRM |
| 05 | ES/EN | [Roofing/Fencing Sector Kit](../pm-v3/sales/sector-outreach-kit.md) | SM-V3-01, discovery y tres mensajes por industria |
| 06 | ES/EN | [Programa de 7 días](TRAINING_7_DAYS_ES_EN.md) | Ejercicios sintéticos, evaluación y umbrales propuestos |
| 07 | ES/EN | [Operación diaria](DAILY_OPERATIONS_ES_EN.md) | CRM, métricas, reportes, escalamiento, handoff |
| 08 | ES/EN | [Presentación comercial](PRESENTATION_ES_EN.md) | Guion canónico y PPTX ES/EN editables entregados por separado; no binarios en GitHub |
| 09 | ES/EN | [Welcome Package + inventario](WELCOME_PACKAGE_INVENTORY.md) | Correo de bienvenida, onboarding y datos para Claude |
| 10 | ES/EN | [Manual del Agent Portal](AGENT_PORTAL_GUIDE_ES_EN.md) | Navegación y operaciones de vendedor; contrastar grants reales |
| 11 | ES/EN | [Kit sectorial local](SECTOR_KIT_LOCAL_ES_EN.md) | Discovery por sectores, usar solo necesidades y productos autorizados |
| 12 | ES/EN | [Recorrido comercial](COMMERCIAL_JOURNEY_ES_EN.md) | Leads propios/asignados, CRM, Clients 360, Sales Center, calendario y cierre |
| 13 | ES/EN | [Primeros diez clientes](FIRST_TEN_CLIENTS_ES_EN.md) | Piloto, referidos voluntarios, capacidad y crecimiento por gates |
| 14 | ES/EN | [Retención y continuidad](RETENTION_ES_EN.md) | Postventa, riesgos, renovación, seguimiento y handoff a Ops |
| Datos | es-ES/en-US | [manifest.json](manifest.json) | Inventario legible por máquina, **sin nuevo sistema de distribución** |

## Fuentes de verdad / Authoritative references
1. **Backlog y coordinación:** [Issue #303](https://github.com/avaloncoreagency/Avalon-code/issues/303), [Issue #304](https://github.com/avaloncoreagency/Avalon-code/issues/304) y protocolo de Dev Bridge en [COOPERATION](../dev-bridge/COOPERATION.md).
2. **Ofertas y autorización:** [STABLE V1](../stable-v1/FINAL_INTEGRATION.md), [Playbook Sales V2](../sales-marketing/AVALON_SALES_001.md), [SOP existente](../sales-marketing/EXECUTION_CHECKLIST_001.md).
3. **CRM y métricas:** [Commercial Foundation Playbook](../commercial-foundation/SALES_PLAYBOOK.md), [KPI Dictionary](../commercial-foundation/KPI_DICTIONARY.md), [Campaign Policy](../commercial-foundation/CAMPAIGN_POLICY.md).
4. **Decisión de WP-01:** Business Strategy BS-005/006 en el espacio Avalon; alcance candidato **NO SELLABLE**. El documento no prueba que ahora esté aprobado.
5. **Agent Portal:** PR [#349](https://github.com/avaloncoreagency/Avalon-code/pull/349) y [#371](https://github.com/avaloncoreagency/Avalon-code/pull/371) figuran fusionados; el corte de fuente es `main@e83b6778771a11658c45447e191d151ec9389891` al 03-dic. PR [#364](https://github.com/avaloncoreagency/Avalon-code/pull/364) permanece abierto. Confirmar despliegue, grants individuales, TOTP/MFA y comportamiento real con Samuel y QA; no inferirlos del merge.
6. **Integración operativa:** [Sales Center](../sales-pro/SALES_CENTER.md), [Commercial Core 360](../crm/COMMERCIAL_CORE_360.md), [Launch readiness](../operations/LAUNCH_READINESS_ES_EN.md) y [Client Operations](../client-operations/OPERATING_MANUAL_V1.md). Los cortes históricos no acreditan estado live. Ante contradicción, prevalece el catálogo/aprobación vigente y el permiso real de servidor.

Si un código nuevo o decisión aprobada contradice este kit, **no intentar forzar la venta**: detenerse, verificar la fuente/versionado y escalar a PROJECT MANAGER. Un documento o PR abierto no equivale a un GO comercial.

## Camino de capacitación / Training path
**ES:** Día 1 identidad → 2 servicios/ICP → 3 CRM/portal/roles → 4 prospección y permisos → 5 demo/cotización → 6 negociación/cierre → 7 práctica y revisión de 100 puntos. El umbral de 85/100 + cero faltas críticas es **propuesto**, no aprobado.  
**EN:** Day 1 identity → 2 services/ICP → 3 CRM and role grants → 4 lawful outreach → 5 demo/quotes → 6 negotiation/close → 7 synthetic graded practical. Threshold 85/100 and no critical errors is **proposed**, not an approved employment standard.

**Nunca entrenar con credenciales reales de otros usuarios, pacientes, correos/clientes o ventas productivas.**

## C0–C7 Checkpoints
| Fase | Resultado documental | Estado en esta rama | Falta para aceptación funcional |
| --- | --- | --- | --- |
| C0 Recuperación | #303/#304, catálogo STABLE V1, #349 y documentos Sales leídos | VERIFICADO (fuentes inspeccionadas) | Revisiones continuas de SKU/portal |
| C1 Playbook | Guías completas ES y EN | PREPARADO / REVISIÓN | Legal, Strategy, Product, owners |
| C2 Guiones | 12 tipos de comunicación, roofing/fencing, opt-out | PREPARADO / REVISIÓN | Aprobar canal, mensajes, identidad |
| C3 Materiales | Fichas, FAQ, matriz, checklists y dos PPTX editables (10 diapositivas por idioma) | PREPARADO / REVISIÓN | Logo oficial, branding final y aprobación externa |
| C4 Formación | Siete días, diez preguntas, ocho tarjetas de decisión, clave separada y rúbrica 100 puntos | PREPARADO / REVISIÓN DE MESA | Aprobar evaluación e impartir formación real |
| C5 Operación | SOP, taxonomía de eventos, KPIs y handoff Ops | PREPARADO / REVISIÓN | Finance valida, accesos CRM/Staff y QA |
| C6 Welcome Package | Carta ES/EN, onboarding, inventario diez docs y JSON | PREPARADO / REVISIÓN | Legal/owners y distribución Staff aprobada |
| C7 Handoff | [PR #352](https://github.com/avaloncoreagency/Avalon-code/pull/352): revisión histórica de 11 archivos, 43 enlaces y manifiesto | **Archivos presentes en main; PR aún abierto, no repetir merge** | Revisar sucesión y aprobación documental |
| STABLE 1.1 | Guías Portal/sector ya existentes, tres anexos nuevos, manuales reconciliados, evaluación práctica y referencia PPTX | **PREPARADO EN RAMA AISLADA / REVISIÓN** | Validar cambios, integrar según PM y aceptar gates operativos |

**No confundir:** PREPARADO = archivo de contenido leído/confirmado; APROBADO = revisión documentada; INTEGRADO = merge autorizado con SHA y QA; PUBLICADO = deployment comprobado; ENTRENADO = persona evaluada. No se presume ningún paso posterior.

## Matriz de cierre de los 14 entregables — STABLE 1.1
| # | Entrega | Fuente vigente / Uso |
|---|---|---|
| 1 | Manual de ventas ES/EN | PLAYBOOK_ES/EN |
| 2–3 | Llamadas y mensajes de prospección | SCRIPTS_ES_EN (sin envío) |
| 4 | Presentación comercial | PRESENTATION_ES_EN, dos PPTX editables entregados fuera del repositorio, [evidencia #304](https://github.com/avaloncoreagency/Avalon-code/issues/304#issuecomment-7392555547) |
| 5–6 | Discovery y objeciones | FIELD_KIT, SCRIPTS y ambos kits sectoriales |
| 7 | Seguimiento de leads | DAILY_OPERATIONS y COMMERCIAL_JOURNEY |
| 8–9 | Captación local y referidos | FIRST_TEN_CLIENTS y SALES-012 (consentidos; no activados) |
| 10 | Capacitación vendedores independientes | TRAINING_7_DAYS y Welcome; clasificación contractual y compensación requieren Legal/owners |
| 11 | Leads propios/asignados | COMMERCIAL_JOURNEY y AGENT_PORTAL_GUIDE, sujetos a grants reales |
| 12 | Cotización, negociación, cierre | COMMERCIAL_JOURNEY, FIELD_KIT, Sales Center y Contract Studio |
| 13 | Retención | RETENTION; Ops conserva entrega y soporte |
| 14 | Primeros diez clientes | FIRST_TEN_CLIENTS; meta acumulada propuesta, no resultado |

**Regla de uso:** 14 entregables preparados documentalmente no significan 14 aprobaciones. El primer cliente requiere F0 del plan, política de venta aprobada y prueba humana de permisos. Para capacitación, entregar los enunciados de [Día 7](TRAINING_7_DAYS_ES_EN.md) sin clave; observar role-play, puntuar con los ocho anclajes de rúbrica (85/100 propuesto y cero faltas críticas) y conservar evidencia privada. No certificar automáticamente. Los textos antiguos sobre un PR pendiente o funciones de un candidato son históricos y quedan sujetos a la referencia de corte anterior. El vendedor no tiene por defecto permisos por su cargo, ni acceso global a CRM/Clients 360.

## Aceptación del departamento / Department acceptance
- [x] Manual ES/EN con recorrido completo desde prospecto hasta Client Operations.
- [x] Guiones solicitados y material comercial de consulta sin datos privados.
- [x] Formación de siete días con puntuación y stop rules; no empleados reales evaluados.
- [x] Rutina diaria, métricas auditables sin cuotas ni comisiones inventadas.
- [x] Welcome Package e inventario con versión, idioma, audiencia, aprobación y acceso.
- [x] Ninguna modificación del CRM, Agent Portal, RLS, SQL, staff o producción.
- [ ] Legal/Finance/Business/owners aprobaron claims, contenidos y permisos.
- [ ] Integración documental con revisión del PR y CI, si aplica.
- [ ] Agent Portal acepta/representa docs con grants verificados; NO IMPLEMENTADO AQUÍ.
- [ ] Agentes reales capacitados y certificados; NO EVALUADO.

## Handoff al PROJECT MANAGER
**ID:** AVL-SALES-TEAM-001 / SM-V3-01 · **Departamento:** Sales & Marketing · **Prioridad:** P1.  
**Problema:** futuros vendedores carecían de un paquete coherente, bilingüe, con límites de producto, guiones, entrenamiento, operación y manifiesto de bienvenida.  
**Entregado:** paquete anterior presente en `main` (verificado 03-dic); PR #352 permanece abierto y no debe fusionarse por duplicado. Suplemento STABLE 1.1 en [PR #390](https://github.com/avaloncoreagency/Avalon-code/pull/390): recorrido comercial, primeros diez clientes, retención, manuales ES/EN y kit reconciliados, examen y clave, PPTX documentados e inventario actualizado en rama Sales aislada. No se modifica runtime.  
**Dependencias:** Legal/Compliance (canales/contratos), Finance/KPIs (métricas, comisiones), Business/Product/QA (SKU y demos), Client Operations (entrega), Samuel/Claude/Codex/PM (integración Staff/Agent Portal, con ownership y QA).  
**Criterio:** revisión editorial de quince documentos inventariados, enlaces válidos, permisos reales verificados y aprobaciones por versión; ningún contacto/producto no autorizado. El guion y los PPTX son materiales de capacitación; logo y uso comercial externo pendientes. No se distribuyeron por Agent Portal.  
**Siguiente acción:** PM revisa paquete y asigna únicamente la incorporación del **inventario** en la distribución existente cuando Agent Portal y permisos estén aceptados; sin construir otro sistema ni fusionar de oficio.

**No realizar campañas ni activar Radar, Guardian, OpenRouter, bots comerciales o proveedores pagados.**
