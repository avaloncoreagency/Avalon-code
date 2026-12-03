# Kit sectorial — Barberías, smoke shops, negocios locales y e-commerce (ES/EN)

**Misión:** AVL-CLAUDE-PARALLEL-001 · **Versión:** 1.0-draft · **Fecha:** 2026-11-30
**Estado:** documentación interna. **Campañas y mensajes externos NO AUTORIZADOS.** Ningún servicio se presenta como aprobado para venta hasta que la dirección apruebe su oferta en el catálogo.

**Complementa a:**
- el [kit de Roofing y Fencing](../pm-v3/sales/sector-outreach-kit.md), que no se duplica aquí;
- el [Playbook](PLAYBOOK_ES.md), los [Guiones](SCRIPTS_ES_EN.md) y el [Manual del portal](AGENT_PORTAL_GUIDE_ES_EN.md).

## Reglas comunes / Common rules
- **Sin datos inventados.** Nunca se afirman cifras de ingresos, de clientes perdidos ni resultados garantizados.
- **Hechos verificados.** Solo se mencionan hechos públicos verificables (web, perfil público), con su fuente y fecha.
- **Solo servicios del catálogo vigente.** Si un servicio no está aprobado, se dice «lo estamos preparando» y no se cotiza.
- **Contacto con base legal y opción de baja.** Se respeta de inmediato cualquier «no me contacten».
- **Registro en el CRM existente.** Todo se registra en *Mis leads* del portal. No se usan hojas paralelas.
- **Comisiones o revenue share.** No se proponen. Si el cliente pregunta, se responde que **no hay condiciones aprobadas** y se escala a la dirección.

## 1. Barberías / Barbershops
| Necesidad por confirmar | Evidencia permitida | No prometer |
|---|---|---|
| Reservas online, horarios, servicios y precios visibles, galería de cortes con permiso, reseñas | Web, Google Business Profile, Instagram público | «Llenar la agenda», número de clientes nuevos, integración con una app de reservas que no esté verificada |

**Descubrimiento ES:** «¿Cómo reservan hoy sus clientes: teléfono, Instagram, una app? ¿Qué le gustaría conservar? ¿Muestran servicios y precios? ¿Tienen fotos de trabajos con permiso del cliente? ¿Quién actualiza la web y el perfil de Google?»
**Discovery EN:** "How do clients book today: phone, Instagram, an app? What would you keep? Do you show services and prices? Do you have photos of cuts with the client's permission? Who updates the website and Google profile?"

**Servicios candidatos (si están aprobados):** sitio web (`desarrollo-web`) y, según el caso, marketing mensual. El agente de reservas por IA **no** se ofrece mientras no exista un proveedor conectado y aprobado.

**Objeción ES:** «Ya uso Instagram.» → «Perfecto, no lo reemplazamos. Una web puede reunir servicios, horarios y reservas en un solo lugar y enlazar a su Instagram.»
**Objection EN:** "I already use Instagram." → "Great, we don't replace it. A website can bring services, hours and booking together in one place and link to your Instagram."

**Piloto:** *Chyno Barber* es el piloto interno y su código es **privado**. No lo uses como caso público ni compartas capturas sin la autorización escrita de los propietarios.

## 2. Smoke shops / vape shops
**Atención regulatoria / Regulatory caution.** Los productos de tabaco, vapeo y similares están sujetos a restricciones de edad y de publicidad que varían por estado. Las plataformas de anuncios (Google, Meta) restringen o prohíben su promoción.

Antes de proponer cualquier cosa:
1. **Sin campañas de anuncios** de estos productos.
2. **Verificación de edad:** la necesidad (y su forma) la decide el cliente con su asesor legal. Avalon no da asesoría legal.
3. **Sin venta online de productos restringidos.** No se propone tienda online para ellos mientras la dirección y el área jurídica no lo aprueben por escrito.
4. **Alcance seguro sugerido:** web informativa (ubicación, horario, contacto, políticas visibles), perfil de Google y señalización digital en tienda.

**Descubrimiento ES:** «¿Qué información necesitan encontrar sus clientes: horario, ubicación, contacto? ¿Tienen políticas de edad que deban mostrarse? ¿Quién revisa el cumplimiento legal de sus publicaciones?»
**Discovery EN:** "What information do your customers need: hours, location, contact? Do you have age policies that must be shown? Who reviews the legal compliance of your posts?"

**Cuándo detener la conversación / Stop condition:** si el cliente pide publicidad o venta online de productos restringidos, se detiene la conversación y se escala a la dirección. Nunca se promete «lo resolvemos».

## 3. Negocios locales (servicios, restaurantes, clínicas no médicas, talleres)
| Necesidad por confirmar | Evidencia permitida | No prometer |
|---|---|---|
| Claridad de servicios, contacto, horario, presencia en Google, seguimiento de solicitudes | Web y perfiles públicos | Posiciones en buscadores, volumen de leads, automatizaciones no conectadas |

**Descubrimiento ES:** «Cuando alguien le pide información, ¿por dónde llega y quién responde? ¿Cuánto tarda la respuesta? ¿Qué parte del proceso le quita más tiempo?» (sin estimar cifras).
**Discovery EN:** "When someone asks for information, where does it come in and who answers? How long does the reply take? Which part of the process takes the most time?" (no estimated figures).

**Servicios candidatos (si están aprobados):** sitio web, CRM personalizado, marketing mensual, generación de leads.
**Datos regulados:** en clínicas o en cualquier negocio con datos de salud, **no** se recogen datos de pacientes en formularios mientras el área jurídica no lo apruebe.

## 4. E-commerce
| Necesidad por confirmar | Evidencia permitida | No prometer |
|---|---|---|
| Catálogo, pagos, envíos, políticas de devolución, inventario | Tienda pública, políticas publicadas | Volumen de ventas, conversión, integraciones de pago no verificadas |

**Descubrimiento ES:** «¿Qué plataforma usan hoy (si alguna)? ¿Cuántos productos maneja y quién los actualiza? ¿Qué medios de pago y envío necesita? ¿Tiene políticas de devolución y privacidad publicadas?»
**Discovery EN:** "Which platform do you use today (if any)? How many products do you manage and who updates them? Which payment and shipping methods do you need? Do you have published return and privacy policies?"

**Servicio candidato:** `tienda-online` (si está aprobado). La pasarela de pagos (por ejemplo, Stripe) es una cuenta **del cliente**. Avalon **no** cobra en nombre del cliente ni guarda datos de tarjetas.

## 5. Handoff a Client Operations (todos los sectores)
1. La propuesta se **acepta** por escrito.
2. La dirección **verifica el contrato firmado**.
3. Cierras la venta en el portal.
4. Client Operations abre el **onboarding** con el checklist del servicio (web, e-commerce, CRM, marketing) y prepara el **Welcome Package**.
5. Tú no prometes fechas de entrega distintas del contrato. Las dudas del cliente sobre la entrega pasan a Client Operations.

## Checklist de aceptación del kit / Acceptance checklist
- [ ] Sin cifras inventadas ni garantías de resultados.
- [ ] Cada servicio mencionado está aprobado en el catálogo, o se presenta como «en preparación».
- [ ] Las restricciones regulatorias de smoke shops quedan escaladas.
- [ ] Todo contacto queda registrado en el CRM existente.
- [ ] Ninguna comisión ni revenue share se presenta como aprobada.
