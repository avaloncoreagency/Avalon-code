# Activación segura de los formularios públicos

**Fecha:** 2026-12-02. **Estado:** REVIEW ONLY; ningún SQL productivo aplicado. **Motivo:** los dos RPC originales siguen ejecutables por anon y las variables Turnstile y AVALON_INTAKE_TOKEN no constan para producción.

## Orden del despliegue

1. BACKUP: confirmar y restaurar una copia real de DB/Auth y revisar el inventario de Storage en un destino aislado. Sin evidencia de restauración, detenerse.
2. PREPARE: revisar y ejecutar primero en Preview aislado el archivo docs/sql/public-intake-prepare-review.sql; **no** revoca todavía las dos funciones antiguas.
3. TOKEN: generar el secreto aleatorio fuera del repositorio. Guardar solo su SHA-256 en crm_private.intake_tokens y el secreto original en Vercel como variable del servidor AVALON_INTAKE_TOKEN, nunca NEXT_PUBLIC_. No poner su valor en GitHub ni logs.
4. HUMAN: configurar TURNSTILE_SITE_KEY, TURNSTILE_SECRET_KEY y TURNSTILE_EXPECTED_HOSTNAME del entorno de prueba. Validar Server Siteverify, action, hostname, expiración y duplicación.
5. DEPLOY GATED: probar cotización y funnel con visitante anónimo y usuario autenticado. Las wrappers tienen EXECUTE para anon, no para authenticated: comprobar explícitamente que las Server Actions usan la identidad correcta.
6. ENFORCE: únicamente tras aprobar todas las pruebas y con autorización expresa de Miguel y Samuel, revisar docs/sql/public-intake-enforce-review.sql. Confirma que hay wrappers y al menos un hash activo antes de retirar EXECUTE directo.
7. VERIFY: validar en el mismo entorno que los RPC antiguos devuelven permission denied y que los formularios siguen guardando. Probar tokens ausentes, incorrectos y revocados, consentimiento, límites y recuperación del borrador.

## Detención y rollback

Si falla la ruta gated, conservar registros y borradores; detener nuevas escrituras antes de reintentar. Revertir el despliegue de aplicación a una versión aprobada solo cuando sus RPC sean compatibles. **No reabrir automáticamente los permisos anon de las funciones originales**, pues reintroduce el bypass. Un rollback que cambie grants requiere aprobación de riesgo separada.

El antiguo docs/sql/public-intake-role-review.sql queda como fixture histórico para pruebas SQL, **no** como procedimiento de publicación. No mezclar SQL de ambas vías.

## Aceptación obligatoria

- PREPARE instalado en Preview y test de wrappers válido, con originales sin revocar aún.
- Token privado presente y hash activo; el valor nunca es visible en navegador/logs.
- Turnstile de servidor obligatorio y con pruebas negativas (fallo de Siteverify = cero escritura).
- Formularios válidos con y sin sesión mantienen información y estado.
- ENFORCE revoca acceso anon y authenticated a las dos funciones originales.
- Respaldo de datos y plan de recuperación efectivamente ensayados; evidencia y SHA final conservados.

**Trazabilidad:** Issue #146 (responsable owner:miguel), coordinación #304, revisión por Claude y QA independiente de Codex. La implementación de estos archivos por sí sola no aplica SQL, no activa Turnstile y no certifica producción.

## Requisito de compatibilidad de sesiones y Turnstile

La acción pública usa `createClient({ anonymous: true })` sobre la **clave publishable**, sin cookies y sin `service_role`. Este modo debe ser independiente de la sesión de Miguel/Samuel; la función interna se llama como `anon` incluso si el visitante tiene una sesión del portal en su navegador. La modalidad de administración (`createClient()` normal) sigue leyendo cookies y mantiene RLS. Debe probarse con datos sintéticos tanto para un visitante anónimo como para un propietario conectado.

El código de `verifyHumanToken` para `avalon_quote`/`avalon_funnel` conserva explícitamente el modo `legacy` mientras **no exista** `AVALON_INTAKE_TOKEN`, para no interrumpir la recepción actual por una fusión prematura. Esa modalidad **NO es antibot segura**: las RPC directas continúan expuestas hasta ENFORCE. **Al configurar `AVALON_INTAKE_TOKEN`**, las solicitudes públicas fallan cerrado (`unavailable`) si Turnstile no está configurado; un token corto, incorrecto en longitud o una configuración parcial también se rechaza. El login de propietarios mantiene su activación independiente. **NO PUBLICAR EL CORTE SEGURO** sin configurar sitio, secreto, hostname, token, SQL de dos fases, ensayar restauración y ejecutar pruebas negativas. Esta distinción garantiza que CI sintética sin claves no necesite una excepción insegura.

## Effective ACL gate (2026-12-03)
ENFORCE now verifies effective EXECUTE after revoking direct grants, including inherited role privileges. If either legacy RPC remains executable or a wrapper has the wrong effective permissions, the transaction aborts. Do not automatically revoke unrelated inherited roles. Resolve the specific ACL in isolated QA first.
