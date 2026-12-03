# Respaldos y restauración: procedimiento (Operation Phoenix, CP9)

**Restauración de producción pendiente.** El ensayo sintético con PostgreSQL 17 del 2 de diciembre de 2026 restauró la base de prueba y aplicó las diez migraciones de #371. La verificación de producción requiere generar y restaurar la copia lógica de DB/Auth en un destino aislado.

## 1. Qué hay que comprobar (requiere acceso del owner)

| Recurso | Dónde mirar | Qué anotar |
|---|---|---|
| Respaldos de Supabase | Dashboard → proyecto `ltbwzcrxeuczdhhtbqgm` → **Database → Backups** | Plan (Free: sin respaldos gestionados; Pro: diarios durante 7 días; PITR es un complemento de pago), fecha del último respaldo y retención |
| Archivos privados | **Storage → `avalon-projects`** | Los blobs están direccionados por contenido (`blobs/<sha256>`); el manifiesto de cada versión está en `os_project_files` |
| Versiones de proyectos | Tablas `os_project_versions` y `os_project_files` (inmutables por trigger) | Los proyectos se restauran como versión nueva con `os_project_restore_version` |
| Dev Bridge | Actions → artefactos de `dev-bridge-sync` (ahora solo manual) | Último checkpoint cifrado; **no borrar** artefactos ni secretos |
| Vercel | Proyecto `avalon-core-agency` → Deployments | Despliegue anterior marcado como *rollback candidate*. Vuelta atrás: **Promote to Production** sobre él |

## 2. Respaldo lógico antes de publicar

Usa un equipo privado autorizado con `pg_dump` de la misma versión mayor que el servidor o una compatible más reciente. Comprueba el proyecto en **Supabase → Connect**. Usa la conexión directa si hay IPv6 o **Session pooler** en el puerto 5432. Usa la cadena sin contraseña y deja que PostgreSQL la solicite de forma interactiva. En un entorno de mantenimiento administrado, vincula la credencial a través del gestor privado de secretos. El acceso de metadatos, la clave publicable y el token de administración no sustituyen la conexión PostgreSQL.

En el directorio privado designado para el respaldo, ejecuta lo siguiente en Bash. Sustituye la URI por la que muestra **Connect**, sin contraseña. `sslrootcert=system` requiere un cliente PostgreSQL compatible.

```bash
set -euo pipefail
umask 077
archive="avalon-db-auth-$(date -u +%Y%m%dT%H%M%SZ).dump"
connection='postgresql://USER@SESSION_POOLER_HOST:5432/postgres?sslmode=verify-full&sslrootcert=system'
pg_dump --password --format=custom --lock-wait-timeout=10s --dbname="$connection" --file="$archive.partial"
pg_restore --list "$archive.partial" > "$archive.contents"
mv "$archive.partial" "$archive"
sha256sum "$archive" > "$archive.sha256"
```

La copia completa incluye las tablas de Auth y los metadatos de Storage si la cuenta puede leerlos. Verifica que el inventario incluye los esquemas esperados y las entradas de datos de Auth y del negocio antes de aceptarla. Trátala como datos de producción. Conserva copia, inventario y huella cifrados en almacenamiento privado. Los bytes de Storage, los roles del clúster y la configuración externa de Auth, SMTP y Edge Functions se comprueban aparte.

## 3. Prueba de recuperación y migraciones

1. Verifica la huella del archivo y el inventario de Storage. Prepara una instancia local aislada con versiones compatibles de PostgreSQL y de las extensiones, sin salida a proveedores ni acceso desde producción. Conserva los roles esperados y desactiva integraciones salientes durante el ensayo.
2. Restaura en una base vacía con `pg_restore --exit-on-error`. Registra los errores de permisos, roles o extensiones y resuélvelos en el destino antes de aceptar la restauración.
3. Compara esquema, ledger, cuentas, identidades, membresías, registros críticos y metadatos de Storage usando totales y restricciones. Comprueba lecturas con un propietario sintético y un rol sin autorización. Mantén detalles sensibles fuera de la evidencia compartida.
4. Ensaya únicamente las migraciones pendientes, en orden, para el SHA candidato. Comprueba compatibilidad con el despliegue actual, conteos, integridad, privilegios y las rutas privadas antes de solicitar el GO.
5. Registra fecha, SHA de aplicación, huella del respaldo, alcance, resultado, diferencias justificadas y versión de PostgreSQL. Distingue ensayo sintético, copia generada y restauración real verificada.

## 4. Vuelta atrás de la aplicación (Vercel)

En Vercel → Deployments → elegir el despliegue de producción anterior → **Promote to Production**. No borra nada y es inmediato.

Las migraciones **no** se deshacen con esto. Son aditivas y la aplicación anterior funciona con el esquema nuevo; la prueba `prod-schema-compat` cubre el caso contrario.
