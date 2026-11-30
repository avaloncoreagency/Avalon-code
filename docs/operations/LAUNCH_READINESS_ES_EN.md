# Apertura comercial de Avalon — Launch readiness (ES/EN)

**Misión:** AVL-CLAUDE-PARALLEL-001 · **Versión:** 1.0-draft · **Fecha:** 2026-11-30
**Candidato evaluado:** #371 `codex/avalon-dev-evolution-001` @ `b7c2aa7`. `main` está en `894d73b` y **no** contiene este candidato.
**Estado:** documento de preparación. **No autoriza** publicar, aplicar migraciones, cobrar, enviar correos a clientes ni iniciar campañas. El release requiere el GO específico de Miguel Hobaica y Samuel Muñoz sobre el SHA final.

**Reutiliza, sin duplicar:**
- [Manual operativo de Client Operations](../client-operations/OPERATING_MANUAL_V1.md)
- [Checklists de onboarding y entrega](../client-operations/ONBOARDING_AND_DELIVERY_CHECKLISTS.md)
- [Puertas de aceptación](../client-operations/ACCEPTANCE_GATES_ES.md)
- [Kit welcome-to-delivery](../client-operations/welcome-delivery-v1/README.md)
- [Sales Enablement](../sales-enablement/README.md), con el [Manual del portal](../sales-enablement/AGENT_PORTAL_GUIDE_ES_EN.md) y el [Kit sectorial](../sales-enablement/SECTOR_KIT_LOCAL_ES_EN.md)
- [Matriz de aprobación de la biblioteca](../library/APPROVAL_MATRIX.md)

---

## 1. Checklist de apertura comercial / Commercial opening checklist
Marca cada punto solo con evidencia (SHA, captura o registro). Ningún punto se marca por suposición.

### A. Plataforma (responsable: Codex + propietarios)
- [ ] Candidato final con **CI completo en verde en el SHA exacto**.
- [ ] Aceptación independiente de Codex registrada en #304.
- [ ] Copia de seguridad de producción verificada **antes** de aplicar migraciones.
- [ ] Migraciones del candidato aplicadas primero en una rama de preview, con prueba sintética, y después en producción con GO.
- [ ] Merge a `main` y despliegue con GO de ambos propietarios. Preview y producción verificadas en móvil.

### B. Comunicaciones (responsable: propietarios)
- [ ] `AVALON_SMTP_PASS` configurada en Vercel Production como *Sensitive* (App Password de `avalonacoreagency@gmail.com`).
- [ ] App Password válida en Supabase Auth → SMTP (hoy rechazada por Gmail: `535 BadCredentials`).
- [ ] Prueba de envío **a una dirección controlada** por los propietarios. Nunca a un cliente.

### C. Oferta comercial (responsable: propietarios)
- [ ] Cada servicio que se vaya a vender tiene la **oferta aprobada** en el catálogo: precio, entregables, exclusiones y condiciones de pago. Hoy hay 0 de 7 aprobados según la última auditoría.
- [ ] Decididas las reglas de anticipo para servicios con costo recurrente, solo donde aplique.
- [ ] Cláusulas contractuales aprobadas **conjuntamente** y con **revisión jurídica** registrada. Hoy las propuestas de 3 días hábiles y de anticipo para herramientas mensuales siguen en borrador.
- [ ] Documentos de la biblioteca aprobados por los propietarios. Hoy hay 0 de 22.
- [ ] **Comisiones: fuera del alcance de la apertura.** Siguen en negociación y no se activan.

### D. Equipo (responsable: propietarios)
- [ ] Primer vendedor invitado, con autenticador verificado y cargo «Vendedor».
- [ ] El vendedor completó la semana 1 del [Manual del portal](../sales-enablement/AGENT_PORTAL_GUIDE_ES_EN.md) con datos sintéticos.
- [ ] Acuerdo de comisión del vendedor firmado por escrito, cuando la negociación termine.

---

## 2. Procedimiento de primera venta / First-sale procedure
| Paso | Quién | Dónde | Evidencia exigida |
|---|---|---|---|
| 1. Solicitud o lead | Web o vendedor | Bandeja de solicitudes o *Mis leads* | Lead creado, sin duplicado |
| 2. Cliente en Clients 360 | Dirección | Clients 360 | Cliente único vinculado a su oportunidad |
| 3. Cotización | Vendedor o dirección | Quoting Studio o *Mis propuestas* | Líneas del **catálogo aprobado** |
| 4. Aprobación de precio | **Dirección** | Revisión interna | Revisión aprobada por un propietario |
| 5. Envío y aceptación | Vendedor o dirección | PDF y correo corporativo | Aceptación **por escrito** del cliente |
| 6. Contrato | Dirección | Contract Studio | Firma con evidencia y verificación por un propietario |
| 7. Venta | Vendedor (propia) o dirección | Cerrar venta | Venta con la versión aceptada exacta |
| 8. Factura | Dirección | Sales Center | Factura emitida, sin exceder el total de la venta |
| 9. Cobro | Dirección | Sales Center | Pago **verificado** con evidencia (extracto o comprobante) |
| 10. Onboarding | Client Operations | Onboarding | Checklist del servicio y Welcome Package aprobado |

**Reglas que no se saltan:**
- Sin contrato verificado no hay venta.
- Sin pago verificado no hay comisión devengada.
- Los correos a clientes se preparan, se aprueban y luego se envían. Ninguno sale solo.

## 3. Procedimiento de entrega / Delivery procedure
1. El proyecto se vincula al **cliente canónico** y al producto contratado (Project Bridge o Product Studio).
2. Producción trabaja en una rama o Preview. El cliente revisa en Preview, nunca en producción.
3. Las revisiones se cuentan según el contrato. Lo que excede el alcance se cotiza aparte.
4. **Aviso de entrega:** solo con URL real y la fecha de entrega registradas. El sistema bloquea el aviso si faltan.
5. **Aceptación del cliente:** por escrito, con la evidencia registrada en el onboarding.
6. Se entregan los manuales del servicio y se activa el soporte o mantenimiento contratado.

## 4. Protocolo de soporte / Support protocol
| Prioridad | Ejemplo | Primera respuesta objetivo* | Escala a |
|---|---|---|---|
| P1 | Sitio caído, pago bloqueado | Mismo día hábil | Propietario de guardia |
| P2 | Función rota sin bloqueo total | 1 día hábil | Responsable del proyecto |
| P3 | Cambio menor o duda | 2 días hábiles | Responsable del proyecto |

\*Los objetivos de respuesta son **propuestas** y solo obligan si se aprueban y figuran en el contrato.

**Canal oficial:** `avalonacoreagency@gmail.com`. Nunca se piden contraseñas por correo; los accesos se delegan. Cada incidencia queda registrada en el CRM con su resolución.

## 5. Incorporación de empleados / Employee onboarding checklist
- [ ] Invitación desde Agent Portal con el cargo correcto.
- [ ] Autenticador TOTP verificado (obligatorio).
- [ ] Nombre visible configurado y lectura de las normas de datos personales.
- [ ] Revisión de permisos: solo lo necesario. Los vendedores reciben leads únicamente por asignación.
- [ ] Capacitación de la semana 1 completada y evaluada.
- [ ] Al salir: suspensión inmediata del acceso. Las ventas y comisiones quedan atribuidas a quien las cerró.

## 6. Incorporación de clientes / Client onboarding checklist
Ver [ONBOARDING_AND_DELIVERY_CHECKLISTS](../client-operations/ONBOARDING_AND_DELIVERY_CHECKLISTS.md). Resumen:
- [ ] Contrato verificado.
- [ ] Factura o anticipo según el contrato.
- [ ] Welcome Package generado desde el onboarding y aprobado.
- [ ] Correo de bienvenida aprobado.
- [ ] Brief y checklist de materiales enviados.
- [ ] Kickoff con fecha confirmada.
- [ ] Accesos delegados (nunca contraseñas por correo).

---

## 7. Matriz de decisiones pendientes / Pending owner decisions
| # | Decisión | Dueño | Bloquea | Estado |
|---|---|---|---|---|
| D1 | GO de release del candidato final (merge, migraciones, despliegue) | Miguel + Samuel | Todo | Pendiente |
| D2 | Aprobar oferta, precio y condiciones de cada servicio vendible | Miguel + Samuel | Cotizar y vender | 0/7 aprobados |
| D3 | Política de comisiones, bonos y revenue share | Miguel + Samuel | Comisiones (fuera de la apertura) | En negociación |
| D4 | Cláusulas contractuales (cancelación de 3 días hábiles, anticipos, revisiones, garantía, impago, propiedad intelectual) | Miguel + Samuel + abogado | Contratos firmables | Borradores |
| D5 | Aprobación de los 22 documentos de la biblioteca | Miguel + Samuel | Welcome Package completo | 0/22 |
| D6 | Configurar SMTP (Vercel + Supabase) con App Password válida | Propietarios | Correos automáticos e invitaciones | Pendiente |
| D7 | Proveedores de IA, telefonía y mensajería (chatbots y recepcionistas), con presupuesto | Miguel + Samuel | Productos de IA | No conectados |
| D8 | Chyno Barber: transferencia a Claude y canal privado para el archivo | Codex + Samuel | Piloto | Pendiente |
| D9 | Objetivos de tiempo de soporte (SLA) | Miguel + Samuel | Contratos de mantenimiento | Propuesta |
| D10 | Umbral de capacitación de vendedores (85/100 propuesto) | Miguel + Samuel | Alta de vendedores | Propuesta |

## 8. Matriz de aceptación funcional / Functional acceptance matrix
Las pruebas se ejecutaron **en local** sobre `b7c2aa7` con PostgreSQL (PGlite) y datos sintéticos. Una prueba de base de datos demuestra las reglas del backend; **no** sustituye el recorrido manual en el navegador, que queda marcado como `NOT_RUN` cuando no se ejecutó.

| Escenario | Prueba automatizada | Resultado DB (local) | Recorrido manual en navegador |
|---|---|---|---|
| Solicitud web → lead | `public-inquiry.database` | PASS | NOT_RUN |
| Lead → cliente nuevo o existente (Clients 360) | `crm-flow.database`, `fv2-commercial-chain.database` | PASS | NOT_RUN |
| Cotización: catálogo, revisión, aprobación del propietario | `quotes.database`, `quote-delete.database` | PASS | NOT_RUN |
| Contrato verificado → venta (una o varias líneas) | `core-engine.database`, `backbone-e2e.database` | PASS | NOT_RUN |
| Factura, pago completo y pago parcial | `sales-center.database`, `core-engine.database` | PASS | NOT_RUN |
| Financiamiento y cuotas | `sales-schedule.database` | PASS | NOT_RUN |
| Revenue share y atribución | `crm-attribution.database` | PASS | NOT_RUN |
| Mensualidades y suscripción (renovar, suspender, cancelar) | `convergence.database` | PASS | NOT_RUN |
| Reembolsos y contracargos | `sales-center.database` | PASS | NOT_RUN |
| Asignación de vendedor y transferencia | `staff-seller-pipeline.database`, `convergence-pipeline.database` | PASS | NOT_RUN |
| Comisión (solo integridad; la política está fuera del alcance) | `core-engine.database` | PASS | NOT_RUN |
| Onboarding, Welcome Package y entrega | `client-experience.database`, `product-delivery.database` | PASS | NOT_RUN |
| Cliente B2C | `commercial-b2c.database` | PASS | NOT_RUN |

### 8.1 Resultado de la ejecución local (2026-11-30, SHA `b7c2aa7`)
- **Comando:** `NODE_PATH=tests/qa/node_modules node --test --test-concurrency=4` sobre las 16 suites: `public-inquiry`, `crm-flow`, `fv2-commercial-chain`, `backbone-e2e`, `quotes`, `quote-delete`, `sales-center`, `sales-schedule`, `core-engine`, `crm-attribution`, `convergence`, `convergence-pipeline`, `staff-seller-pipeline`, `client-experience`, `product-delivery` y `commercial-b2c` (todas `.database.cjs`).
- **Resultado: 39/39 PASS, 0 fallos.** Se cubren, entre otros:
  - Nova Test Business, de la solicitud a finanzas, con dos propietarios;
  - piloto sintético de barbería y caso Chino sintético: revenue share del 33 % → $330 adeudados sobre una base verificada de $1,000, **sin inventar el pago**;
  - cotización fija con cierre único e idempotente;
  - varios servicios con componentes separados;
  - cuotas, recibos y morosidad;
  - reembolsos y contracargos con tope e idempotentes;
  - suscripciones;
  - aislamiento entre vendedores;
  - ciclo de entrega con evidencia.
- **Navegador (Chromium, build de producción local, puente REST sintético) en el mismo SHA: 3/3 PASS.**
  - `staff-portal.browser`: el propietario asigna trabajo; la vendedora solo ve lo suyo; revocar y suspender funcionan; sin desbordamiento a 320, 375, 390, 430 y 768 px.
  - `quotes.browser`: asistente, PDF sin datos internos, estados, descarga, contrato desde la cotización y vista iPhone.
  - `agent-portal.browser`: invitaciones y gestión de agentes.
  - `next build` OK.
- **Limitaciones:**
  - es PGlite local, no la base real;
  - no incluye el navegador (marcado NOT_RUN en la matriz);
  - Safari físico: NOT_RUN;
  - el CI de #371 en este SHA aún estaba en curso cuando se escribió este documento.

## 9. Registro de defectos / Defect log
| ID | Área | Descripción | Pasos | Esperado | Obtenido | SHA | Responsable | Estado |
|---|---|---|---|---|---|---|---|---|
| — | — | Sin defectos nuevos abiertos por Claude en este ciclo | — | — | — | `b7c2aa7` | — | — |

**Revisión de coherencia documental (2026-11-30).** Se revisaron los kits `docs/client-operations/**` (welcome-delivery-v1, manuales, puertas de aceptación) frente al comportamiento del candidato.

Ninguno introduce SLA, garantías, renovaciones automáticas, tasas, impuestos ni condiciones de pago no aprobadas; todos remiten al contrato firmado.

Única nota para los propietarios (no es un defecto): en suscripciones, la renovación es **manual por defecto**. La opción «automática» solo debe elegirse si el contrato firmado contiene esa cláusula aprobada. El kit dice «sin renovaciones automáticas» y eso sigue siendo cierto mientras no se apruebe la cláusula.

Defectos conocidos que ya están en manos de Codex (referencia, no duplicar):
- Desbordamiento de cotizaciones a 320 px y aviso de contrato firmado en `sales.browser.cjs:806` (registrados por Codex en #304 el 2026-11-28 sobre #369; su estado en #371 lo verifica Codex).
