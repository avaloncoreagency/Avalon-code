export function onboardingReadError(code: string): [string, string] {
  if (["42P01", "42703", "PGRST204", "PGRST205"].includes(code)) {
    return ["El servicio no encuentra la estructura de datos requerida. Pide al administrador que revise la configuración.", "The service could not find the required data structure. Ask the administrator to check the configuration."];
  }
  if (["42501", "PGRST301", "PGRST302", "PGRST303"].includes(code)) {
    return ["Se denegó el acceso a los datos. Vuelve a iniciar sesión o pide al administrador que revise tus permisos.", "Access to the data was denied. Sign in again or ask the administrator to check your permissions."];
  }
  if (code.startsWith("08") || ["PGRST000", "PGRST001", "PGRST002", "PGRST003", "57014"].includes(code)) {
    return ["El servicio de datos no respondió a tiempo o está temporalmente indisponible. Vuelve a intentarlo.", "The data service timed out or is temporarily unavailable. Please try again."];
  }
  return ["No se pudieron cargar los datos. Recarga la página para volver a intentarlo.", "The data could not be loaded. Reload the page to try again."];
}
