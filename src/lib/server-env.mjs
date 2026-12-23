// Variables de entorno privadas (claves de Resend, Stripe, HubSpot…).
// Desde Astro 6, `import.meta.env.CLAVE` se sustituye por su valor al compilar, así que las claves quedarían
// escritas dentro del código generado. Este plugin de Vite mantiene lo de siempre: en el código del servidor
// se leen de `process.env` al ejecutarse. Las públicas (PUBLIC_*) y las propias de Astro no cambian.
import { existsSync } from 'node:fs';

const PRIVATE_ENV = /\bimport\.meta\.env\b(?!\.(?:PUBLIC_\w+|DEV|PROD|SSR|MODE|BASE_URL|SITE|ASSETS_PREFIX)\b)/g;

export function readPrivateEnvAtRuntime(code) {
  return code.replace(PRIVATE_ENV, 'process.env');
}

// En local, las variables del archivo .env solo llegan a `import.meta.env`: se cargan también en `process.env`,
// sin pisar las que ya existan. En Vercel no hay archivo .env.
export function loadLocalEnv(file = '.env') {
  if (existsSync(file)) process.loadEnvFile(file);
}

export function privateEnvPlugin() {
  return {
    name: 'gauna:private-env',
    enforce: 'pre',
    transform(code, id, options) {
      if (!options?.ssr || !/\/src\/.*\.(?:astro|[cm]?[jt]s)$/.test(id.split('?')[0].replaceAll('\\', '/'))) return;
      const result = readPrivateEnvAtRuntime(code);
      if (result !== code) return { code: result, map: null };
    },
  };
}
