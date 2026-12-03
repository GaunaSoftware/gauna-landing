// Acceso al tarificador privado: usuario y clave por HTTP Basic, guardados en Vercel
// (TARIFICADOR_USUARIO y TARIFICADOR_CLAVE). Sin las dos variables, la página no existe (404).
import {createHash, timingSafeEqual} from 'node:crypto';

const digest = (value) => createHash('sha256').update(String(value)).digest();
const same = (a, b) => timingSafeEqual(digest(a), digest(b));

/** @returns {'disabled'|'denied'|'ok'} */
export function tarificadorAccess(request, env) {
 const user = env.TARIFICADOR_USUARIO, key = env.TARIFICADOR_CLAVE;
 if (!user || !key || String(key).length < 12) return 'disabled';
 const header = request.headers.get('authorization') || '';
 const match = header.match(/^Basic\s+([A-Za-z0-9+/=]+)$/);
 if (!match) return 'denied';
 let decoded = '';
 try { decoded = Buffer.from(match[1], 'base64').toString('utf8'); } catch { return 'denied'; }
 const split = decoded.indexOf(':');
 if (split < 0) return 'denied';
 const okUser = same(decoded.slice(0, split), user);
 const okKey = same(decoded.slice(split + 1), key);
 return okUser && okKey ? 'ok' : 'denied';
}

export const privateHeaders = {
 'Cache-Control': 'private, no-store',
 'X-Robots-Tag': 'noindex, nofollow, noarchive',
 'Referrer-Policy': 'no-referrer',
};
