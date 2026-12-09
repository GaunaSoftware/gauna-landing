// Mapa de parkings para camiones (navegador). MapLibre + OpenFreeMap; los puntos van en una capa, no como marcadores.
import { stopName, STOP_KINDS } from './truck-route.mjs';

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c] as string));
export const directions = (s: { lat: number; lng: number }) => `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}`;

export async function parkingMap(container: HTMLElement, stops: any[], opts: { center?: [number, number]; zoom?: number; fit?: boolean } = {}) {
  const { default: maplibregl } = await import('maplibre-gl');
  await import('maplibre-gl/dist/maplibre-gl.css');
  const css = getComputedStyle(container);
  const forest = css.getPropertyValue('--forest').trim() || '#123f34';
  const orange = css.getPropertyValue('--orange').trim() || '#eab57c';
  const map = new maplibregl.Map({
    container, style: 'https://tiles.openfreemap.org/styles/positron',
    center: opts.center ? [opts.center[1], opts.center[0]] : [-3.7, 40.2], zoom: opts.zoom ?? 5,
    attributionControl: { compact: true }, cooperativeGestures: true,
  });
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  const data = (list: any[]) => ({ type: 'FeatureCollection', features: list.map((s, i) => ({ type: 'Feature', id: i, properties: { i, v: (s.x || []).includes('vigilado') ? 1 : 0 }, geometry: { type: 'Point', coordinates: [s.lng, s.lat] } })) });
  let current = stops;
  const ready = new Promise<void>((resolve) => map.on('load', () => {
    map.addSource('pk', { type: 'geojson', data: data(current) as any });
    map.addLayer({ id: 'pk', type: 'circle', source: 'pk', paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 3.5, 10, 7], 'circle-color': ['case', ['==', ['get', 'v'], 1], orange, forest],
      'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1.5,
    } });
    map.on('click', 'pk', (e: any) => {
      const s = current[e.features[0].properties.i];
      new maplibregl.Popup({ closeButton: true, maxWidth: '260px' }).setLngLat([s.lng, s.lat])
        .setHTML(`<strong>${esc(stopName(s))}</strong><br><span>${esc((STOP_KINDS as any)[s.k] || '')}${s.x?.length ? ` · ${esc(s.x.join(', '))}` : ''}</span><br><a href="${directions(s)}" target="_blank" rel="noopener">Cómo llegar</a>`).addTo(map);
    });
    map.on('mouseenter', 'pk', () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'pk', () => { map.getCanvas().style.cursor = ''; });
    if (opts.fit && stops.length) fit(stops);
    resolve();
  }));
  let here: any = null;
  function fit(list: any[], center?: [number, number]) {
    const b = new maplibregl.LngLatBounds();
    list.forEach((s) => b.extend([s.lng, s.lat]));
    if (center) b.extend([center[1], center[0]]);
    if (!b.isEmpty()) map.fitBounds(b, { padding: 40, maxZoom: 12, duration: 0 });
  }
  return {
    async show(list: any[], center?: [number, number]) {
      await ready;
      current = list;
      (map.getSource('pk') as any).setData(data(list));
      here?.remove();
      if (center) {
        const el = document.createElement('span');
        el.style.cssText = `width:16px;height:16px;border-radius:50%;background:#2f6fde;border:3px solid #fff;box-shadow:0 0 0 1px #2f6fde`;
        el.title = 'Tú';
        here = new maplibregl.Marker({ element: el }).setLngLat([center[1], center[0]]).addTo(map);
      }
      fit(list, center);
    },
  };
}
