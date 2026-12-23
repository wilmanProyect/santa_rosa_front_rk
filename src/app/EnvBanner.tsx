import { useEffect } from "react";
import { env } from "@/shared/config/env";
import "./env-banner.css";

/**
 * Aviso fijo arriba de la pantalla que distingue un ambiente (p. ej. pruebas)
 * de producción. No ocupa lugar ni bloquea clics. También marca la pestaña.
 */
export function EnvBanner() {
  const label = env.envBanner;

  useEffect(() => {
    if (!label) return;
    const mark = `[${label}] `;
    const tag = () => {
      if (!document.title.startsWith(mark))
        document.title = mark + document.title;
    };
    tag();
    // Las páginas cambian el título al navegar: se vuelve a marcar.
    const title = document.querySelector("title");
    if (!title) return;
    const observer = new MutationObserver(tag);
    observer.observe(title, { childList: true });
    return () => observer.disconnect();
  }, [label]);

  if (!label) return null;
  return (
    <div className="env-banner" role="status" aria-label={label}>
      <span className="env-banner__label">{label}</span>
    </div>
  );
}
