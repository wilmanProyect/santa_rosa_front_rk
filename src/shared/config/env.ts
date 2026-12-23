export const env = {
  apiUrl: (import.meta.env.VITE_API_URL as string | undefined) ?? "/api",
  /**
   * Texto del aviso de ambiente ("AMBIENTE DE PRUEBAS"). Se fija al compilar
   * con VITE_ENV_BANNER; vacío (producción y desarrollo) no muestra nada.
   */
  envBanner: (
    (import.meta.env.VITE_ENV_BANNER as string | undefined) ?? ""
  ).trim(),
};
