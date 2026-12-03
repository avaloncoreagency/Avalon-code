# Avalon — Seguimiento, retención y continuidad de clientes / Client retention

**AVL-SALES-STABLE-TEAM-001 · v1.1-draft · 2026-12-03 · P1 · Sales & Marketing**
**Estado:** SOP propuesto, no activado. Complementa Client Operations, no reemplaza contratos, soporte, mantenimiento, finanzas, ni genera campañas. No presupone clientes actuales. Todos los intervalos son sugerencias a aprobar, no SLA.

## 1. Handoff sin pérdida de información / Clean sales handoff
Sales registra ID canónico de oportunidad y cliente, versión aceptada, contrato verificado, términos aprobados, exclusiones, persona decisora, permisos de contacto, origen y responsable, evidencia de materiales, fechas aprobadas y siguiente acción. Client Operations acepta o devuelve la ficha. No enviar secretos, contraseñas, contratos completos ni datos de terceros a GitHub.

**Fuente:** [SOP Client Operations](../client-operations/OPERATING_MANUAL_V1.md), [checklists](../client-operations/ONBOARDING_AND_DELIVERY_CHECKLISTS.md), [kit de entrega](../client-operations/welcome-delivery-v1/README.md). **Sales no inicia proyectos ni aprueba cambios técnicos, créditos o reembolsos.**

## 2. Cadencia sugerida / Suggested cadence
Usar Calendar, actividades y notas en el CRM existente por permisos. La frecuencia depende del contrato, preferencias y capacidad; no crear recordatorios automatizados.
| Momento / Timing | Acción propuesta / Proposed action | Responsable / Owner | Evidencia |
|---|---|---|---|
| Handoff | Confirmar recepción, responsable de cuenta y canal de soporte | Sales → Ops | Aceptación del expediente |
| Kickoff acordado | Alinear alcance, dependencias y próximo hito; usar paquete de bienvenida aprobado | Ops | Kickoff realizado, acuerdos |
| Durante entrega | Revisar hitos según contrato, resolver información pendiente | Ops/Product | Hito, riesgo, decisión y fecha |
| Aceptación | Confirmar entrega y aceptación escrita; manual y soporte contratado | Ops/QA | URL/versión, aceptación, derechos |
| 7 días tras aceptación (propuesto) | Preguntar si puede usar lo entregado y si algo bloquea su trabajo | Account owner con Ops | Respuesta real, incidencia o ninguna respuesta |
| 30 días (propuesto) | Revisión breve de valor percibido y necesidades expresadas, sin vender extra automáticamente | Account owner | Evidencias y próxima acción acordada |
| Antes de renovación (solo si contrato recurrente) | Revisar vigencia, alcance, pagos y voluntad de renovar según plazo contractual | Owner + Finance/Ops | Renovación explícita o cancelación |
| Salida | Aplicar procedimiento legal de cierre, accesos, devolución/exportación y soporte | Ops + Legal/Cloud/Finance | Confirmación, evidencias, cierre |

**EN:** The contact cadence is proposed only; use contracted service windows and customer preferences. Separate technical support from marketing; do not use a service relationship as unrestricted promotional permission.

## 3. Señales de riesgo y acciones / Risk signals
| Estado propuesto | Evidencia (no intuición) | Acción |
|---|---|---|
| Verde / Healthy | Entregables aceptados y sin bloqueo reportado; no inferir satisfacción por silencio | Mantener revisión acordada |
| Amarillo / At risk | Información faltante, demora documentada, duda expresa, incidencia repetida, pago pendiente confirmado | Asignar responsable y fecha; escalar según contrato |
| Rojo / Critical | Acceso caído, problema de privacidad, disputa formal, cancelación solicitada o incumplimiento confirmado | Detener promesas; avisar al responsable técnico/Legal/Finance/owners según caso |
| N/D | No hay evidencia suficiente | Preguntar si autorizado y revisar registro; no marcar verde por defecto |

**Separación:** el color es una decisión humana propuesta, no nuevo campo/automatización CRM. Una deuda no equivale a autorización de suspensión. Sales no modifica facturas, reembolsos, datos, RLS ni servicios; escalar a owner. Incidente crítico: preservar evidencia mínima y no copiar información privada. Responder según canal y SLA aprobados.

## 4. Guiones bilingües de continuidad / Retention scripts (unsent)
**R01 · Confirmación de entrega ES:** “Hola [nombre], según la aceptación registrada de [entregable], quería confirmar si puedes utilizarlo según lo acordado. ¿Hay alguna duda o incidencia que debamos trasladar a [responsable de soporte]? Si prefieres otro canal para soporte, avísanos”.
**EN:** “Hi [name], following the recorded acceptance of [deliverable], can you use it as agreed? Is there a question or issue we should route to [support owner]? Let us know if you'd prefer an approved support channel.”

**R02 · Revisión de 30 días ES:** “¿Qué parte de lo entregado te resulta útil y qué parte necesita atención? Revisaremos las solicitudes contra el alcance antes de comprometer cambios”.
**EN:** “What's useful about the deliverable, and what needs attention? We'll review requests against the agreed scope before committing to changes.”

**R03 · Incidencia ES:** “Gracias por informarlo. Registraré el problema y lo remitiré al responsable. No quiero prometer un plazo o solución que no esté confirmado; te indicaremos el próximo paso por el canal acordado”.
**EN:** “Thanks for reporting it. I'll log the issue and route it to the responsible team. I won't promise an unconfirmed fix or timing; we'll share the next step through the agreed channel.”

**R04 · Renovación ES:** “El acuerdo [referencia] tiene una revisión prevista en [fecha contractual]. Antes de decidir, podemos confirmar servicios, condiciones vigentes y las necesidades que quieras plantear. No cambiaremos tarifas o términos sin la revisión correspondiente”.
**EN:** “Your agreement [reference] has a review scheduled for [contractual date]. We can confirm current scope, terms and any new needs before deciding. We won't change pricing or terms without the required review.”

**R05 · Cancelación ES:** “Recibimos tu solicitud de cancelación. La dirección y Client Operations revisarán las condiciones aplicables y confirmarán los pasos por escrito. No prometo importes ni fechas de devolución sin revisión”.
**EN:** “We've received your cancellation request. Management and Client Operations will review the applicable terms and confirm the next steps in writing. I won't promise refund amounts or dates before review.”

**R06 · Nueva necesidad / expansión ES:** “Entiendo que necesitas [necesidad expresada]. Revisaremos si está incluida o requiere un nuevo alcance; si no existe una oferta aprobada no te comprometeré precio ni fecha”.
**EN:** “I understand you need [stated need]. We'll check whether it's included or requires a new scope; without an approved offer I won't commit to a price or date.”

**R07 · Referido voluntario ES:** “Si alguien te pide una recomendación y desea conocernos, puede escribirnos por el canal aprobado. No necesitas compartir su contacto sin permiso”. **EN:** “If someone asks for a recommendation and wants an introduction, they can reach us through the approved channel. Please don't share their details without permission.” 
Todos los textos son borradores para revisión Legal/owners; no se han enviado. No pedir reseñas a cambio de recompensa; no reactivar a quien pidió no recibir marketing. Los avisos de servicio legítimos se gestionan según contrato y Legal.

## 5. Retención y KPI / Retention measurement
| Métrica | Definición y fuente (sujeta a Finance) |
|---|---|
| Entregas aceptadas | Clientes únicos con aceptación escrita del entregable; separar contratos firmados |
| Seguimiento realizado | Actividad efectivamente completada, no programada; cliente/fecha/propósito |
| Incidencias abiertas/resueltas | Fuente de soporte autorizada; no confundir cierre con aceptación de cliente |
| Renovación | Contratos recurrentes elegibles renovados ÷ contratos elegibles del mismo período |
| Retención de clientes | Clientes de cohorte inicial activos al cierre ÷ clientes de la cohorte al inicio; no sumar altas nuevas al numerador |
| Cancelación | Cancelaciones verificadas de cohorte elegible; denominador definido por Finance |
| Expansión | Nueva venta contractual validada, no propuesta; solo producto autorizado |
| MRR y cobros | MRR contractual activo distinto de pagos conciliados, impuestos/devoluciones según Finance |

No calcular tasas de retención de compras puntuales como si fueran suscripciones. N/D con fuentes incompletas/denominador cero. No atribuir el volumen del negocio cliente a Avalon. Revisar métricas con [KPI Dictionary](../commercial-foundation/KPI_DICTIONARY.md); sin dashboards nuevos.

## 6. Checklist de cuenta / Account review checklist
- [ ] ID cliente canónico y responsable de cuenta.
- [ ] Contrato, vigencia, alcance, restricciones y canal de contacto comprobados.
- [ ] Entrega/aceptación real y siguientes hitos registrados.
- [ ] Incidencias con responsable y resolución documentada; privacidad preservada.
- [ ] Finance confirma estado económico; no asumir pago por una factura.
- [ ] Solicitudes fuera de alcance pasan a nueva revisión; no prometer gratuitas.
- [ ] Renovación/cancelación revisada por responsables y cliente.
- [ ] Referidos solo con consentimiento, sin incentivos no aprobados.
- [ ] Próxima acción acordada en sistema existente.

**Caso sintético:** Cliente Gamma — FICTICIO acepta un sitio informativo, luego solicita formulario conectado. Correcto: abrir necesidad nueva para Product/owner, no prometer integración; si comunica una incidencia sobre alcance original, Ops la revisa conforme a contrato. Si solicita cancelar mantenimiento futuro, Legal/Finance revisan términos; no cobrar ni reembolsar desde Sales.

**HANDOFF:** procedimiento listo para revisión. Client Operations conserva entrega y soporte; Finance verifica indicadores/cobro; Legal revisa contactos y renovación; owners ratifican frecuencia, canal y responsabilidad. Seguimientos, retención y clientes reales: NOT_RUN.
