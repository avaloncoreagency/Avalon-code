# Procedimiento de incorporación y mantenimiento de conocimiento

**ID:** KNI-SOP-001 · **Versión:** v0.4 · **Custodio propuesto:** Knowledge & Innovation.
**Solidez:** PROPUESTO · **Vigencia:** POR REVISAR · **Aprobación:** BORRADOR · **Clasificación:** PUBLICABLE · **Última revisión:** 2026-12-03.

El procedimiento no habilita agentes, gastos, integraciones, aprobaciones automáticas ni cambios productivos.

**Objetivo:** hacer que PROJECT MANAGER encuentre una respuesta respaldada por su fuente original, sin duplicar información ni confundir decisiones de propietarios, planes históricos y resultados de implementación. Este procedimiento no habilita ningún agente, gasto, integración o cambio de producción.

## Alcance y entradas permitidas

Entradas: decisiones de Miguel y Samuel, manuales operativos validados por su departamento, estándares, guías de soporte, PR/Issue y evidencia técnica, investigaciones fechadas y lecciones aprendidas. No importar automáticamente el historial de otros chats: un resumen o mensaje aislado es una **pista documental**, no una aprobación ni evidencia de sistema.

Este repositorio es público. No guardar aquí datos reales de clientes, contratos firmados, información financiera privada, credenciales, incidentes sensibles, datos personales o enlaces de acceso no públicos. Cuando un documento necesite privacidad, dejar **la ficha y el archivo completo** en un repositorio privado autorizado y registrar aquí solo una referencia genérica segura, si corresponde. No migrar datos a servicios externos sin permiso.

## Flujo operativo para cada nueva entrada

1. **Recepción.** Obtener contenido original, área, autor/solicitante, fecha de observación y enlace a la fuente. Comprobar si existe otro registro del mismo tema.
2. **Seguridad.** Clasificar PUBLICABLE / INTERNO / CONFIDENCIAL / RESTRINGIDO. Solo PUBLICABLE pasa al GitHub público tras comprobar que no contiene datos privados ni claves. `INTERNO` no significa publicable.
3. **Tipo y custodia.** Identificar DEC (decisión/directriz), SOP (procedimiento), STD (estándar), LEG (modelo legal), ARCH (arquitectura), RUN (soporte), RES (investigación), LES (aprendizaje), IMP (mejora). Asignar departamento responsable y una ID sin reutilizar otras existentes.
4. **Fuentes y tiempo.** Registrar fecha de la fuente, fecha de revisión y `main@SHA` si afirma algo sobre el código. Distinguir `main`, rama/PR, CI, Preview y producción. No equiparar `success` de un check con aceptación hospedada.
5. **Tres ejes independientes (V2).** Solidez: VERIFICADO / REPORTADO / PROPUESTO / DESCARTADO / PAUSADO / DESCONOCIDO. Vigencia: VIGENTE / HISTÓRICO / SUSTITUIDO / REVOCADO / POR REVISAR. Aprobación: BORRADOR / EN REVISIÓN / APROBADO / RECHAZADO. **PENDIENTE** corresponde a acciones, no a evidencia.
6. **Revisión por responsable.** El departamento custodio verifica exactitud y contradicciones. Si dos fuentes discrepan, conservar ambas con fecha y marcar la decisión como `POR REVISAR`. No resolver contradicciones adjudicando autoridad a un modelo.
7. **Autorización.** Los owners deciden política empresarial, gastos, contratación, cambios sensibles y cualquier excepción que requiera su aprobación. Ningún PR documental o texto generado por IA equivale a una aprobación corporativa.
8. **Publicación e historial.** Actualizar el índice canónico, enlazar fuente y sucesor, registrar versión; no borrar el historial ni reescribir retrospectivamente una decisión anterior.
9. **Handoff.** PROJECT MANAGER recibe el ID, estado de las tres dimensiones, evidencia, cambios, dependencias, decisiones pendientes y una siguiente acción reproducible. El chat central **no se sincroniza automáticamente** con este repositorio.

## Criterios de aceptación del registro

| Control | Aceptación | Si falta evidencia |
| --- | --- | --- |
| Fuente y fecha | URL/identificador real, fecha comprobable y alcance | DESCONOCIDO; no publicar como hecho |
| Responsable | Custodio editorial identificado; sin adjudicar un rol por suposición | EN REVISIÓN |
| Estados | Los tres ejes independientes con valores exactos | Corregir antes de publicar |
| Vigencia | Snapshot fechado y enlace al contenido nuevo si está sustituido | POR REVISAR |
| Seguridad | Sin secretos, datos de clientes ni enlaces de acceso restringidos en GitHub público | No publicar; escalar |
| Reutilización | Una fuente canónica y enlaces, no archivos duplicados | Consolidar o explicar la excepción |
| Implementación | PR y SHA; pruebas ejecutadas, resultado y entorno | No afirmar que está desplegado |
| Aprobar | Autoridad humana, fecha y registro de la decisión específica | BORRADOR o EN REVISIÓN |
| Integridad del índice | Enlaces locales existentes y formato Markdown correcto | Corregir antes de revisión |

## Prueba manual con tres escenarios sintéticos

**Caso A — Documento antiguo que parece vigente.** Se recibe un reporte fechado 2026-11-02 con un título `single source of truth`. Se registra como `HISTÓRICO`, aun si describe correctamente el sistema de su época. Resultado esperado: PROJECT MANAGER no lo usa para asegurar el estado actual.

**Caso B — PR verde sin despliegue.** Se recibe un commit con checks correctos y despliegue `Ignored`. Resultado esperado: registrar `CI verificado` y `Preview no ejecutado` como hechos independientes. No marcar funcionamiento real en navegador.

**Caso C — Recomendación de IA.** Se propone contratar una herramienta para buscar documentos. Resultado esperado: conservar `PROPUESTO + POR REVISAR + BORRADOR` hasta que Miguel/Samuel evalúen costo, privacidad y uso. No crear cuentas ni activar la integración.

Estos son **criterios de revisión**; no representan pruebas automatizadas o realizadas contra sistemas externos.

## Continuidad y transferencia de un proyecto — STABLE V1

Este procedimiento **reutiliza** [SOURCE-OWNERSHIP-001 y Dev Mode](../dev-mode/EVOLUTION.md), [Project Bridge](../project-bridge/PROJECT_BRIDGE.md), [cooperación](../dev-bridge/COOPERATION.md) y [procedimiento de recuperación](../recovery/BACKUP_AND_RESTORE.md). No concede acceso a sistemas externos ni sustituye sus controles. Aplicable a websites, e-commerce, CRM y al propio Avalon OS.

### Recepción y cambio de responsable

1. Abrir el [índice maestro](./README.md), localizar el expediente del producto en **Settings → Developer Mode → Source Code Center**, o en Clients 360 / editor especializado mediante su enlace de source. Para Avalon OS, consultar GitHub, el Issue y `main@SHA`.
2. Comprobar identidad canónica del producto y responsable técnico. En un canal privado autorizado, registrar repositorio y visibilidad, rama, SHA, ruta, versión sellada de Project Bridge y limitaciones; no copiar identificadores o URL privadas al catálogo público. Si una referencia no abre con permisos propios, registrar **DESCONOCIDO / BLOQUEADO** y pedir al custodio que resuelva el acceso. No tomar la sesión de otra persona.
3. Verificar estándar de código fuente: fuente editable completa, activos/licencias, lockfiles, README, configuración de ejemplo sin valores secretos, schema/migraciones aplicables, instrucciones de build/deploy, pruebas, evidencia y registro de cambios. Usar la revisión de la versión seleccionada de Source Code Center; no crear un segundo registro de archivos.
4. Consultar **Repositories** para la referencia Git exacta, **Bridges** para handoffs de trabajo, e **Infrastructure / Deployments / Security & Recovery** para contexto de infraestructura, ambiente, respaldo y restauración. El propietario técnico de cada registro confirma su exactitud. Si existe un informe antiguo, etiquetarlo HISTÓRICO y enlazar la fuente sucesora.
5. Obtener, sólo con acceso autorizado, la versión sellada o copia privada exacta. Verificar manifiesto y huella SHA-256; el comando de comprobación ya documentado por Dev Mode es `node scripts/project-bridge/verify-export.cjs <ZIP> [SHA-256 esperado]`. No ejecutar importación o restauración en producción desde Knowledge. Preservar el original y cualquier despliegue vigente.
6. Reproducir la recuperación y build en un entorno aislado, sin datos reales ni credenciales productivas, por el custodio técnico. Separar pruebas del código, sesión, permisos, backup y deploy; utilizar el SHA exacto. Si requiere servicios, permisos o gastos no autorizados, detener ese paso y registrar dependencia.
7. Usar **Continue development** de la versión privada seleccionada o el handoff existente de Dev Bridge. Entregar sólo al propietario/agente autorizado; especificar qué se completó, qué falta, criterios y una acción siguiente. Un prompt copiado no ejecuta una IA ni otorga acceso.
8. El propietario receptor confirma que puede localizar la fuente y recuperar la versión correcta de forma independiente. Registrar fecha, responsable, evidencia, resultado y aceptación explícita en el sistema autorizado. Sin confirmación, el handoff queda REPORTADO; sin prueba de recuperación, la restauración queda NOT_RUN/DESCONOCIDA.

### Registro mínimo en el expediente privado existente

| Campo requerido | Criterio de aceptación |
| --- | --- |
| Identidad y propiedad | Producto/servicio, responsable y custodio; referencia al Issue si aplica |
| Fuente exacta | Repositorio autorizado, rama, SHA, ruta, versión sellada, fecha y clasificación |
| Dependencias | Stack y lockfiles, licencias, configuración de ejemplo, proveedores y restricciones |
| Continuidad | Historial, README, build/deploy documentados, pruebas y limitaciones |
| Recuperación | Ubicación privada aprobada, tipo de respaldo, fecha, huella y evidencia de restore aislado |
| Estado | Solidez V2, vigencia, aprobación, alcance, ambiente, SHA, resultado o motivo del bloqueo |
| Transferencia | Responsable receptor, confirmación de acceso y prueba propia, acción siguiente y fecha |

No guardar contraseñas, tokens, cookies, secretos, datos sensibles, archivos de clientes ni respaldos en GitHub público ni en prompts. Los mecanismos de credenciales, retención, permisos y custodia privada requieren aprobación de los propietarios. La comprobación de acceso y restauración se hace por los responsables autorizados, no se presume.

### Aceptación de continuidad

El índice y este procedimiento pueden verificarse editorialmente. **Un proyecto sólo se declara recuperable** cuando el responsable y el receptor localizan la versión exacta, comprueban que el código/activos son completos y validan recuperación aislada con evidencia suficiente. El estándar existente exige además controles de publicación y de calidad; consultar [Quality Gates](../product-studio/QUALITY.md) y [aceptación de entrega](../client-operations/ACCEPTANCE_GATES_ES.md). Si falta fuente privada, backup o acceso, registrar la tarea pendiente en el expediente y escalar a PROJECT MANAGER, sin generar otro backlog.

## Cadencia y escalamiento propuestos

| Evento | Acción editorial |
| --- | --- |
| Una decisión nueva o revocada | Revisar de inmediato todas las referencias a la decisión previa |
| Cambio en permisos, plataforma o normativa | Escalar a CLOUD & SECURITY / LEGAL y revisar documentos afectados |
| Cierre de una incidencia crítica | Incorporar causa raíz y paso de prevención, con evidencia verificada |
| Cada mes | Revisar manuales de alto uso y enlaces señalados |
| Cada trimestre | Revisar documentos estables; detectar duplicados, fuentes sin custodia y vigencia vencida |

El calendario no autoriza tareas programadas ni llamadas automáticas. Durante la congelación STABLE V1, conservar únicamente revisiones justificadas por cambios, incidencias o handoffs reales. No investigar nuevas tecnologías ni activar Super Powers; PROJECT MANAGER decide el seguimiento operativo según recursos disponibles.

## Handoff mínimo a PROJECT MANAGER

```text
Registro: [ID] / [título]
Custodio / clasificación:
Solidez V2: [VERIFICADO|REPORTADO|PROPUESTO|DESCARTADO|PAUSADO|DESCONOCIDO]
Vigencia: [VIGENTE|HISTÓRICO|SUSTITUIDO|REVOCADO|POR REVISAR]
Aprobación: [BORRADOR|EN REVISIÓN|APROBADO|RECHAZADO]
Fuente y fecha / entorno / SHA:
Hecho comprobado y límite de la evidencia:
Diferencia con la versión anterior:
Riesgos y dependencias:
Decisión reservada a los owners:
Next action: [acción verificable + responsable]
```

**Relacionados:** [Índice](./README.md), [control documental](./DOCUMENT_CONTROL.md), [registro de decisiones](./DECISION_REGISTER.md), [catálogo de fuentes](./SOURCE_CATALOG.md) y [plantillas](./TEMPLATES.md).

**Pendiente de aprobación:** herramienta de custodia corporativa, matriz de autoridad de Miguel/Samuel y custodios designados por departamento.
