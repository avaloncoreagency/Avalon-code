# Agent Portal — Manual del vendedor / Seller manual (ES/EN)

**Misión:** AVL-CLAUDE-PARALLEL-001 · **Versión:** 1.0-draft · **Fecha:** 2026-11-30
**Fuente verificada:** candidato integrado #371 @ `b7c2aa7` (rutas `src/app/staff/**`, `src/lib/staff/seller.ts`, `src/components/staff/**`).
**Estado:** el portal de vendedores existe en el candidato y **no está en producción**. Su publicación requiere el GO de Miguel y Samuel.
**Aviso:** los servicios del catálogo **no están aprobados para venta** mientras la dirección no apruebe cada oferta. Este manual no fija precios, comisiones ni condiciones contractuales.

Este manual explica cómo trabajar dentro del portal. La formación comercial (servicios, calificación, guiones y objeciones) está en el [Playbook](PLAYBOOK_ES.md), los [Guiones](SCRIPTS_ES_EN.md) y el [Kit de campo](FIELD_KIT_ES_EN.md). No los repite.

---

## ES — Español

### 1. Antes de empezar (día 0)
1. **Invitación.** La dirección te invita desde *Agent Portal* (`/admin/staff`). Recibirás un correo de `avalonacoreagency@gmail.com`. Abre el enlace en tu propio dispositivo.
2. **Contraseña.** Crea una contraseña propia. Nunca la compartas con nadie, ni siquiera con la dirección.
3. **Autenticador (obligatorio).** El portal exige un **autenticador TOTP verificado** (Google Authenticator, 1Password, Authy…) y una sesión con verificación de dos pasos (AAL2). Ve a `/staff/mfa`:
   - escanea el código QR;
   - escribe el código de 6 dígitos;
   - sin este paso no verás ningún dato.

   Ni el SMS ni las passkeys sustituyen al TOTP.
4. **Cargo.** Solo los empleados con cargo **Vendedor** o **Account executive** ven el pipeline comercial. Si tu cargo es otro, verás tus tareas y expedientes, pero no leads propios.
5. **Suspensión.** Si la dirección suspende tu acceso, pierdes al instante leads, propuestas, ventas y calendario.

### 2. Tu panel (`/staff`)
| Sección | Qué ves | Qué puedes hacer |
|---|---|---|
| **Mi dashboard** | Indicadores: leads asignados, actividades abiertas, vencidas, próximas 7 días, completadas en 30 días | Solo lectura |
| **Mis leads** | Los leads que son **tuyos**: los que creaste y los que la dirección te entregó | Crear, actualizar etapa, próximo paso y seguimiento |
| **Mis propuestas** | Cotizaciones de tus leads, con su estado | Crear, revisar, enviar a revisión, marcar enviada, aceptada o rechazada |
| **Mis ventas y comisiones** | Las ventas que **tú cerraste** y el estado de las comisiones que la dirección registró a tu nombre | Solo lectura |
| **Mi calendario** | Tus citas, tareas y seguimientos, y lo que la dirección te asigna | Crear actividades propias y completarlas con una nota de cómo se completaron |
| **Mis expedientes / notas** | Fichas de seguimiento privadas | Crear y editar |
| **Mensajes** | Mensajes privados con la dirección y compañeros listados | Enviar y marcar como leído |
| **Perfil y seguridad** | Autenticador y datos visibles | Gestionar tu autenticador |

**Qué nunca verás:** leads de otros vendedores, el pipeline completo de la empresa, pagos, facturas internas, márgenes ni las notas privadas de la dirección. Es intencional.

### 3. Leads
- **Crear un lead.** En *Nuevo lead* escribe la empresa (obligatoria) y, si los tienes, contacto, correo, teléfono, web, ciudad, valor estimado y próximo paso. Si guardas el mismo formulario dos veces, **no se duplica** (verás «Ese lead ya se había guardado»).
- **Etapas.** Mueve el lead por las etapas del pipeline. Dos reglas:
  - **«Ganado» no se marca a mano.** Un lead se gana solo al **cerrar la venta** desde una propuesta aceptada.
  - **«Perdido» exige motivo.** Escríbelo con honestidad; sirve para mejorar.
- **Conflictos.** Si otra persona cambió el lead mientras lo editabas, verás «El lead cambió mientras lo editabas». Recarga y vuelve a aplicar tu cambio.
- **Leads entregados por la dirección.** La dirección puede entregarte un lead que llegó por la web, o devolverlo a la dirección. Cuando un lead pasa a otro vendedor:
  - **tus ventas y comisiones ya registradas siguen siendo tuyas**;
  - el nuevo vendedor ve las propuestas, pero **no** tus notas internas, tu historial de negociación ni tu venta.

### 4. Propuestas (cotizaciones)
1. **Crear.** Desde *Mis propuestas → Nueva*, en el asistente de 5 pasos:
   - cliente;
   - objetivos;
   - servicios **del catálogo**;
   - alcance, plazos y exclusiones;
   - revisión.

   La sección *Información interna* (costos, margen, notas confidenciales) nunca aparece en el PDF.
2. **Revisión interna.** Envía la propuesta a *Revisión interna*. **La aprobación del precio la hace la dirección**: si intentas aprobarla verás «La aprobación del precio la hace la dirección».
3. **Aprobada → Enviada.** Cuando la dirección la aprueba, descarga el PDF y envíalo al cliente desde tu correo corporativo, o pide que la envíe la dirección. Después márcala como **Enviada**.
4. **Respuesta del cliente.** Márcala como **Aceptada** o **Rechazada**. Para aceptar necesitas la aceptación por escrito del cliente. Guarda la evidencia y adjúntala o descríbela en la nota.
5. **Cambios.** Puedes revisar una propuesta en *Borrador*, *Revisión interna* o *Aprobada*. Cada revisión vuelve a borrador y necesita una nueva aprobación. Una propuesta enviada o cerrada **no se edita**: crea otra si hace falta.
6. **Borrar.** Los vendedores **no borran** propuestas. Usa *Solicitar eliminación* y la dirección decide.
7. **Catálogo.** Si un servicio del catálogo cambió o no tiene aprobación comercial, verás que necesitas una nueva revisión y aprobación. No inventes precios fuera del catálogo.

### 5. Cerrar una venta
Solo puedes cerrar cuando se cumplen **las dos** condiciones:
1. la propuesta está **Aceptada** por el cliente, y
2. la dirección **registró y verificó el contrato firmado**. Hasta entonces verás «Antes de cerrar la venta, la dirección debe registrar y verificar el contrato firmado».

Pulsa **Cerrar venta**. Se registra exactamente la versión aceptada, **a tu nombre**. Si pulsas dos veces, no se duplica. Después:
- **los pagos, facturas, comisiones y liquidaciones los gestiona la dirección.** Tú ves el estado en *Mis ventas y comisiones*;
- el trabajo de entrega se asigna al equipo de producción, no a ti.

### 6. Calendario y seguimiento
- Registra cada cita, llamada o tarea en *Nueva actividad propia*, vinculada al lead o cliente.
- Al completar una actividad, escribe **cómo se completó** (obligatorio).
- Las actividades que te asigna la dirección aparecen como *Asignada por la dirección*.

### 7. Escalamiento: cuándo pedir ayuda
| Situación | A quién | Cómo |
|---|---|---|
| El cliente pide un precio o descuento fuera de lo aprobado | Dirección | Mensaje privado + propuesta en revisión interna |
| El cliente pide cláusulas, garantías o condiciones de pago especiales | Dirección | Mensaje privado. **No prometas nada** |
| Problema de acceso o con el autenticador | Dirección | Mensaje privado o correo corporativo |
| Un lead parece duplicado o de otro vendedor | Dirección | Mensaje privado |
| El cliente quiere cancelar o pide reembolso | Dirección | Mensaje privado el mismo día |
| Datos sensibles (contraseñas, tarjetas, salud) | Nadie | No los pidas ni los guardes. Avisa a la dirección |

### 8. Preguntas frecuentes
- **¿Por qué no veo el valor de algunos leads?** Los leads que alguien te comparte en modo consulta muestran un resumen sin valores. Tus leads propios sí muestran el valor estimado.
- **¿Por qué no puedo marcar «Ganado»?** Porque una venta solo existe cuando hay contrato verificado y cierre desde la propuesta aceptada.
- **¿Quién decide mi comisión?** La dirección, por escrito. Las condiciones de comisión están **en negociación** y no las define este manual.
- **¿Puedo usar mi correo personal con clientes?** No. Usa solo los canales corporativos.
- **¿Puedo trabajar desde el móvil?** Sí. El portal está pensado para iPhone y Android. Mantén el autenticador en otro dispositivo o en una app protegida.

### 9. Checklist de tu primera semana
- [ ] Autenticador verificado y acceso probado.
- [ ] Leído el [Playbook](PLAYBOOK_ES.md) y el [Kit de campo](FIELD_KIT_ES_EN.md).
- [ ] Practicado con datos **sintéticos**: lead, propuesta, revisión interna, enviada, aceptada (sin cerrar).
- [ ] Revisado el procedimiento de escalamiento.
- [ ] Primera reunión con la dirección para validar tu agenda.

---

## EN — English

### 1. Before you start (day 0)
1. **Invitation.** Management invites you from *Agent Portal* (`/admin/staff`). You will receive an e-mail from `avalonacoreagency@gmail.com`. Open the link on your own device.
2. **Password.** Create your own password. Never share it with anyone, management included.
3. **Authenticator (mandatory).** The portal requires a **verified TOTP authenticator** (Google Authenticator, 1Password, Authy…) and a two-step-verified (AAL2) session. Go to `/staff/mfa`:
   - scan the QR code;
   - enter the 6-digit code;
   - without this step you will see no data.

   SMS and passkeys do not replace TOTP.
4. **Job title.** Only employees titled **Seller** or **Account executive** see the commercial pipeline. Other titles see their tasks and case files, but no leads of their own.
5. **Suspension.** If management suspends your access, you immediately lose leads, proposals, sales and calendar.

### 2. Your dashboard (`/staff`)
| Section | What you see | What you can do |
|---|---|---|
| **My dashboard** | Assigned leads, open activities, overdue, next 7 days, completed in 30 days | Read only |
| **My leads** | Leads that are **yours**: the ones you created and the ones management handed to you | Create, update stage, next step and follow-up |
| **My proposals** | Quotes for your leads, with their status | Create, revise, submit for review, mark sent, accepted or rejected |
| **My sales and commissions** | Sales **you closed** and the status of the commissions management recorded for you | Read only |
| **My calendar** | Your appointments, tasks and follow-ups, plus what management assigns to you | Create your own activities and complete them with a note on how they were completed |
| **My case files / notes** | Private follow-up records | Create and edit |
| **Messages** | Private messages with management and listed colleagues | Send and mark as read |
| **Profile and security** | Authenticator and visible details | Manage your authenticator |

**What you will never see:** other sellers' leads, the company's full pipeline, payments, internal invoices, margins or management's private notes. This is intentional.

### 3. Leads
- **Create a lead.** In *New lead* enter the company (required) and, when you have them, contact, e-mail, phone, website, city, estimated value and next step. Saving the same form twice **does not duplicate** it.
- **Stages.** Move the lead through the pipeline stages. Two rules:
  - **"Won" is never set by hand.** A lead is won only by **closing the sale** from an accepted proposal.
  - **"Lost" requires a reason.** Write it honestly; it helps the team improve.
- **Conflicts.** If someone else changed the lead while you were editing it, reload and apply your change again.
- **Leads handed over by management.** Management may hand you a lead that came from the website, or take it back. When a lead moves to another seller:
  - **your recorded sales and commissions stay yours**;
  - the new seller sees the proposals, but **not** your internal notes, your negotiation history or your sale.

### 4. Proposals (quotes)
1. **Create.** From *My proposals → New*, in the 5-step wizard:
   - client;
   - goals;
   - **catalogue** services;
   - scope, timeline and exclusions;
   - review.

   The *Internal information* section (costs, margin, confidential notes) never appears in the PDF.
2. **Internal review.** Submit the proposal for *Internal review*. **Price approval belongs to management.**
3. **Approved → Sent.** Once management approves it, download the PDF and send it to the client from your corporate e-mail, or ask management to send it. Then mark it **Sent**.
4. **Client answer.** Mark it **Accepted** or **Rejected**. Accepting requires the client's written acceptance. Keep the evidence and attach or describe it in the note.
5. **Changes.** You can revise a proposal in *Draft*, *Internal review* or *Approved*. Every revision returns it to draft and needs a new approval. A sent or closed proposal **cannot be edited**: create a new one if needed.
6. **Delete.** Sellers **do not delete** proposals. Use *Request deletion* and management decides.
7. **Catalogue.** If a catalogue service changed or lacks commercial approval, the proposal needs a new revision and approval. Never invent prices outside the catalogue.

### 5. Closing a sale
You can close only when **both** conditions are met:
1. the proposal is **Accepted** by the client, and
2. management has **recorded and verified the signed contract**.

Press **Close sale**. Exactly the accepted revision is recorded, **in your name**. A double click does not duplicate it. After that:
- **payments, invoices, commissions and settlements are handled by management.** You see their status in *My sales and commissions*;
- delivery work goes to the production team, not to you.

### 6. Calendar and follow-up
- Log every meeting, call or task in *New own activity*, linked to the lead or client.
- When you complete an activity, write **how it was completed** (required).
- Activities assigned by management show as *Assigned by management*.

### 7. Escalation
| Situation | To whom | How |
|---|---|---|
| Client asks for a price or discount outside what was approved | Management | Private message + proposal in internal review |
| Client asks for special clauses, warranties or payment terms | Management | Private message. **Promise nothing** |
| Access or authenticator problem | Management | Private message or corporate e-mail |
| A lead looks duplicated or belongs to another seller | Management | Private message |
| Client wants to cancel or asks for a refund | Management | Private message the same day |
| Sensitive data (passwords, cards, health) | Nobody | Do not ask for it or store it. Tell management |

### 8. FAQ
- **Why can't I see the value of some leads?** Leads shared with you for consultation show a summary without values. Your own leads show the estimated value.
- **Why can't I mark "Won"?** Because a sale exists only with a verified contract and a close from the accepted proposal.
- **Who decides my commission?** Management, in writing. Commission terms are **under negotiation** and are not defined by this manual.
- **Can I use my personal e-mail with clients?** No. Use corporate channels only.
- **Can I work from my phone?** Yes. The portal is designed for iPhone and Android. Keep your authenticator on another device or in a protected app.

### 9. First-week checklist
- [ ] Authenticator verified and access tested.
- [ ] Read the [Playbook](PLAYBOOK_EN.md) and the [Field kit](FIELD_KIT_ES_EN.md).
- [ ] Practised with **synthetic** data: lead, proposal, internal review, sent, accepted (without closing).
- [ ] Reviewed the escalation procedure.
- [ ] First meeting with management to validate your agenda.
