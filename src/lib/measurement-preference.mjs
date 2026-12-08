// Oposición del visitante (07/12/2026): desde /politica-cookies/ puede desactivar la medición.
// La elección se guarda en este navegador (localStorage), porque la ha pedido el propio visitante.
// También se respeta la señal «Global Privacy Control» del navegador.
export const OPT_OUT_KEY = 'gauna_medicion';

export function measurementAllowed(win) {
  try {
    if (win.navigator?.globalPrivacyControl === true) return false;
    return win.localStorage?.getItem(OPT_OUT_KEY) !== 'no';
  } catch { return true; }
}

export function setMeasurement(win, allowed) {
  try {
    if (allowed) win.localStorage.removeItem(OPT_OUT_KEY);
    else win.localStorage.setItem(OPT_OUT_KEY, 'no');
    return true;
  } catch { return false; }
}
