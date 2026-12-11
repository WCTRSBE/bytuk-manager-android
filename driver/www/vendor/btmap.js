/* BY TUK · mapa partilhado (Motorista, Cliente, Manager e Parceiros)
   MapLibre GL + OpenFreeMap (OpenStreetMap) com o estilo BY TUK: azul-escuro e verde.
   Plano B automático: se o OpenFreeMap não responder, usa o mapa escuro da CARTO. */
(function () {
  'use strict';
  var C = { bg: '#071a33', land: '#0a1f3b', park: '#0b2e2c', water: '#06294d', water2: '#0b3a66', bld: '#0e2747', bldLine: '#173560', bld3d: '#123058',
    casing: '#051326', road: '#1b3b63', roadMid: '#25507f', roadMajor: '#2c6196', rail: '#1a3150', roadText: '#d6e6fb', place: '#9cb9de', poiText: '#5fe3a1',
    g: '#2ee68a', g2: '#19b86a', amber: '#f5b23c', blue: '#5aa9ff' };
  var STYLE_URL = 'https://tiles.openfreemap.org/styles/fiord';
  var styleCache = null;

  /* ---------- Tours: paragens de cada percurso (o percurso exato é desenhado pela BY TUK) ---------- */
  var S = {
    comercio: { n: 'Praça do Comércio', c: [-9.1366, 38.7077], t: 'Antiga praça do palácio real, destruído no terramoto de 1755.' },
    se: { n: 'Sé de Lisboa', c: [-9.1335, 38.7098], t: 'A catedral mais antiga de Lisboa, iniciada em 1147.' },
    luzia: { n: 'Miradouro de Santa Luzia', c: [-9.1302, 38.7117], t: 'Telhados de Alfama, o Tejo e painéis de azulejo do séc. XVIII.' },
    portas: { n: 'Portas do Sol', c: [-9.1296, 38.7125], t: 'Antiga porta da cerca moura, com vista para o Panteão.' },
    castelo: { n: 'Castelo de São Jorge', c: [-9.1334, 38.7136], t: 'Castelo mouro do séc. XI. Paragem para fotos.' },
    graca: { n: 'Miradouro da Graça', c: [-9.1314, 38.7163], t: 'Miradouro Sophia de Mello Breyner Andresen, vista para o castelo.' },
    monte: { n: 'Senhora do Monte', c: [-9.1328, 38.7192], t: 'O miradouro mais alto de Lisboa. Foto de grupo.' },
    justa: { n: 'Elevador de Santa Justa', c: [-9.1394, 38.7121], t: 'Elevador neogótico de 1902 que liga a Baixa ao Carmo.' },
    carmo: { n: 'Convento do Carmo', c: [-9.1405, 38.7120], t: 'Igreja sem telhado desde o terramoto de 1755.' },
    spa: { n: 'São Pedro de Alcântara', c: [-9.1446, 38.7155], t: 'Miradouro com vista para o castelo e a Baixa.' },
    camoes: { n: 'Praça Luís de Camões', c: [-9.1433, 38.7105], t: 'O coração do Chiado, entre o Bairro Alto e a Baixa.' },
    pink: { n: 'Pink Street', c: [-9.1443, 38.7069], t: 'A rua cor-de-rosa do Cais do Sodré, antiga rua dos marinheiros.' },
    garrett: { n: 'Rua Garrett · A Brasileira', c: [-9.1424, 38.7107], t: 'Café histórico e estátua de Fernando Pessoa.' },
    jeronimos: { n: 'Mosteiro dos Jerónimos', c: [-9.2068, 38.6979], t: 'Obra-prima do manuelino, Património Mundial.' },
    pasteis: { n: 'Pastéis de Belém', c: [-9.2032, 38.6975], t: 'A receita original desde 1837.' },
    padrao: { n: 'Padrão dos Descobrimentos', c: [-9.2057, 38.6936], t: 'Homenagem aos navegadores portugueses.' },
    torre: { n: 'Torre de Belém', c: [-9.2160, 38.6916], t: 'Fortaleza do séc. XVI à entrada do Tejo.' },
    maat: { n: 'MAAT', c: [-9.1946, 38.6957], t: 'Museu de Arte, Arquitetura e Tecnologia, junto ao rio.' }
  };
  var TOURS = {
    alfama1h: ['comercio', 'se', 'luzia', 'portas', 'castelo', 'graca', 'monte'],
    chiado1h: ['comercio', 'justa', 'carmo', 'spa', 'camoes', 'pink', 'garrett'],
    belem2h: ['maat', 'padrao', 'torre', 'jeronimos', 'pasteis'],
    ab3h: ['comercio', 'se', 'luzia', 'portas', 'castelo', 'graca', 'maat', 'padrao', 'torre', 'jeronimos', 'pasteis'],
    full: ['comercio', 'se', 'luzia', 'portas', 'castelo', 'graca', 'monte', 'justa', 'carmo', 'spa', 'camoes', 'pink', 'garrett', 'maat', 'padrao', 'torre', 'jeronimos', 'pasteis']
  };
  function tourKey(b) {
    if (!b) return null;
    if (b.tour_key && TOURS[b.tour_key]) return b.tour_key;
    var s = String(b.service || '').toLowerCase();
    if (/transfer|aeroporto|airport/.test(s)) return null;
    if (/dia inteiro|full|8h|8 h/.test(s)) return 'full';
    if (/3h|3 h/.test(s) && /bel/.test(s)) return 'ab3h';
    if (/bel[eé]m/.test(s)) return 'belem2h';
    if (/chiado|bairro alto|pink/.test(s)) return 'chiado1h';
    if (/alfama|castelo|mouraria/.test(s)) return 'alfama1h';
    return null;
  }
  function stops(b) { var k = tourKey(b); return k ? TOURS[k].map(function (id) { return { id: id, n: S[id].n, c: S[id].c, t: S[id].t }; }) : []; }

  /* ---------- Estilo ---------- */
  function paint(l, k, v) { l.paint = l.paint || {}; l.paint[k] = v; }
  function restyle(st) {
    var firstSym = null, src = null;
    Object.keys(st.sources || {}).forEach(function (k) { if (st.sources[k].type === 'vector') src = k; });
    (st.layers || []).forEach(function (l) {
      var id = l.id, sl = l['source-layer'] || '';
      if (l.type === 'symbol' && !firstSym) firstSym = id;
      if (l.type === 'background') paint(l, 'background-color', C.bg);
      else if (l.type === 'fill') {
        if (l.paint && l.paint['fill-pattern']) delete l.paint['fill-pattern'];
        if (sl === 'water') paint(l, 'fill-color', C.water);
        else if (sl === 'building') { paint(l, 'fill-color', C.bld); paint(l, 'fill-outline-color', C.bldLine); }
        else if (sl === 'park' || /park|wood|grass|forest|garden|cemetery|pitch/.test(id)) paint(l, 'fill-color', C.park);
        else if (sl === 'landuse' || sl === 'landcover' || sl === 'aeroway') paint(l, 'fill-color', C.land);
      } else if (l.type === 'line') {
        if (sl === 'waterway') paint(l, 'line-color', C.water2);
        else if (sl === 'transportation') {
          if (/casing|outline/.test(id)) paint(l, 'line-color', C.casing);
          else if (/rail|transit|tram|subway/.test(id)) paint(l, 'line-color', C.rail);
          else if (/motorway|trunk|primary/.test(id)) paint(l, 'line-color', C.roadMajor);
          else if (/secondary|tertiary/.test(id)) paint(l, 'line-color', C.roadMid);
          else paint(l, 'line-color', C.road);
        } else if (sl === 'boundary') paint(l, 'line-color', '#24406a');
        else if (sl === 'building') paint(l, 'line-color', C.bldLine);
      } else if (l.type === 'fill-extrusion') { paint(l, 'fill-extrusion-color', C.bld3d); paint(l, 'fill-extrusion-opacity', 0.85); }
      else if (l.type === 'symbol') {
        paint(l, 'text-halo-color', C.bg); paint(l, 'text-halo-width', 1.4);
        if (sl === 'transportation_name') { paint(l, 'text-color', C.roadText); l.layout = l.layout || {}; l.layout['text-size'] = ['interpolate', ['linear'], ['zoom'], 14, 11, 17, 14, 19, 16]; }
        else if (sl === 'poi') paint(l, 'text-color', C.poiText);
        else if (sl === 'water_name') paint(l, 'text-color', '#4f86b8');
        else paint(l, 'text-color', C.place);
      }
    });
    if (src && !(st.layers || []).some(function (l) { return l.type === 'fill-extrusion'; })) {
      var b3 = { id: 'bt-3d', type: 'fill-extrusion', source: src, 'source-layer': 'building', minzoom: 15,
        paint: { 'fill-extrusion-color': C.bld3d, 'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 8], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': 0.82 } };
      var i = firstSym ? st.layers.findIndex(function (l) { return l.id === firstSym; }) : st.layers.length;
      st.layers.splice(i < 0 ? st.layers.length : i, 0, b3);
    }
    st._btSrc = src; st._btFirstSym = firstSym;
    return st;
  }
  function fallbackStyle() {
    return { version: 8, sources: { carto: { type: 'raster', tileSize: 256, maxzoom: 20, attribution: '© OpenStreetMap © CARTO',
      tiles: ['a', 'b', 'c', 'd'].map(function (s) { return 'https://' + s + '.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png'; }) } },
      layers: [{ id: 'bg', type: 'background', paint: { 'background-color': C.bg } }, { id: 'carto', type: 'raster', source: 'carto', paint: { 'raster-opacity': 0.92, 'raster-contrast': 0.1 } }] };
  }
  function loadStyle() {
    if (styleCache) return Promise.resolve(JSON.parse(JSON.stringify(styleCache)));
    var ctl = window.AbortController ? new AbortController() : null;
    var to = setTimeout(function () { if (ctl) ctl.abort(); }, 6000);
    return fetch(STYLE_URL, ctl ? { signal: ctl.signal } : {}).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) { clearTimeout(to); styleCache = restyle(j); return JSON.parse(JSON.stringify(styleCache)); })
      .catch(function () { clearTimeout(to); return fallbackStyle(); });
  }

  /* ---------- CSS dos marcadores ---------- */
  var css = '.btm-tuk{width:40px;height:40px;position:relative;cursor:pointer}' +
    '.btm-tuk .h{position:absolute;inset:-12px;border-radius:50%;background:radial-gradient(circle,rgba(46,230,138,.38),rgba(46,230,138,0) 65%);animation:btmP 2s infinite}' +
    '.btm-tuk .b{position:absolute;inset:4px;border-radius:50%;background:#0b2240;border:3px solid #2ee68a;box-shadow:0 0 16px rgba(46,230,138,.65);display:grid;place-items:center;font:800 11px/1 -apple-system,system-ui,sans-serif;color:#2ee68a;letter-spacing:.3px}' +
    '.btm-tuk .a{position:absolute;left:50%;top:-9px;width:0;height:0;margin-left:-7px;border-left:7px solid transparent;border-right:7px solid transparent;border-bottom:11px solid #2ee68a;transform-origin:7px 29px;filter:drop-shadow(0 0 4px rgba(46,230,138,.8))}' +
    '.btm-tuk.free .b{border-color:#9cb9de;color:#d6e6fb;box-shadow:0 4px 14px rgba(0,0,0,.5)}.btm-tuk.free .h{display:none}.btm-tuk.free .a{border-bottom-color:#9cb9de;filter:none}' +
    '.btm-tuk.off .b{border-color:#4b5d78;color:#7f93b0;box-shadow:none}.btm-tuk.off .h,.btm-tuk.off .a{display:none}' +
    '.btm-tuk.sel .b{box-shadow:0 0 0 5px rgba(46,230,138,.3),0 0 22px rgba(46,230,138,.8)}' +
    '@keyframes btmP{0%,100%{transform:scale(.85);opacity:.9}50%{transform:scale(1.15);opacity:.35}}' +
    '.btm-pin{width:30px;height:30px;border-radius:50% 50% 50% 4px;transform:rotate(-45deg);background:#fff;display:grid;place-items:center;box-shadow:0 6px 16px rgba(0,0,0,.5)}' +
    '.btm-pin span{transform:rotate(45deg);font:800 10px/1 -apple-system,system-ui,sans-serif;color:#071a33}' +
    '.btm-pin .btm-dot{display:block;width:11px;height:11px;border-radius:50%;background:#19b86a;box-shadow:0 0 0 3px rgba(25,184,106,.25)}' +
    '.btm-pin.amber{background:#f5b23c}.btm-pin.amber span{color:#2a1a00}' +
    '.btm-stop{width:26px;height:26px;border-radius:50%;background:#0b2240;border:2px solid rgba(46,230,138,.55);color:#2ee68a;display:grid;place-items:center;font:800 12px/1 -apple-system,system-ui,sans-serif;box-shadow:0 4px 12px rgba(0,0,0,.5)}' +
    '.btm-stop.done{background:#19b86a;color:#04220f;border-color:#2ee68a}.btm-stop.next{border-color:#2ee68a;box-shadow:0 0 0 5px rgba(46,230,138,.2),0 4px 12px rgba(0,0,0,.5)}' +
    '.maplibregl-map{background:#071a33}.maplibregl-ctrl-attrib{background:rgba(7,22,44,.65)!important;color:#8fa9cc!important;font-size:10px}.maplibregl-ctrl-attrib a{color:#8fa9cc!important}' +
    '.maplibregl-ctrl-group{background:rgba(7,22,44,.8)!important;border:1px solid rgba(120,170,230,.18)}.maplibregl-ctrl-group button{filter:invert(1) hue-rotate(180deg)}' +
    '.maplibregl-popup-content{background:#0b2240!important;color:#e8f1ff!important;border-radius:12px!important;border:1px solid rgba(120,170,230,.25);font:600 12.5px/1.35 -apple-system,system-ui,sans-serif!important;padding:7px 11px!important;box-shadow:0 8px 20px rgba(0,0,0,.45)!important}.maplibregl-popup-tip{border-top-color:#0b2240!important;border-bottom-color:#0b2240!important}' +
    '@media (prefers-reduced-motion:reduce){.btm-tuk .h{animation:none}}';
  function injectCss() { if (document.getElementById('btm-css')) return; var s = document.createElement('style'); s.id = 'btm-css'; s.textContent = css; document.head.appendChild(s); }

  /* ---------- Mapa ---------- */
  function create(el, o) {
    o = o || {};
    injectCss();
    if (!window.maplibregl) return Promise.reject(new Error('maplibre'));
    if (window.maplibregl.setWorkerUrl && !create._w) { create._w = 1; try { maplibregl.setWorkerUrl(o.workerUrl || 'vendor/maplibre-gl-csp-worker.js'); } catch (e) {} }
    return loadStyle().then(function (st) {
      return new Promise(function (res) {
        var map = new maplibregl.Map({ container: el, style: st, center: o.center || [-9.1393, 38.7223], zoom: o.zoom || 14, pitch: o.pitch || 0, bearing: o.bearing || 0,
          maxPitch: 70, attributionControl: { compact: true }, interactive: o.interactive !== false, dragRotate: o.rotate !== false, pitchWithRotate: o.rotate !== false,
          maxBounds: o.maxBounds || [[-35, 27], [6, 46]], minZoom: 5, fadeDuration: 150 });
        map._btFirstSym = st._btFirstSym || null; map._btSrc = st._btSrc || null; map._btLines = {};
        if (o.controls !== false) map.addControl(new maplibregl.NavigationControl({ showCompass: true, visualizePitch: true }), o.controlsPos || 'bottom-right');
        var done = false; function ok() { if (!done) { done = true; res(map); } }
        map.on('load', ok); setTimeout(ok, 8000);
        map.on('error', function (e) { if (window.console) console.warn('[mapa]', e && e.error && e.error.message); });
      });
    });
  }
  function line(map, id, coords, o) {
    o = o || {}; if (!map || !map.getStyle()) return;
    var data = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords && coords.length > 1 ? coords : [] } };
    var src = map.getSource(id);
    if (src) { src.setData(data); return; }
    try {
      map.addSource(id, { type: 'geojson', data: data });
      var before = map._btFirstSym && map.getLayer(map._btFirstSym) ? map._btFirstSym : undefined, w = o.width || 6;
      if (o.glow) map.addLayer({ id: id + '-glow', type: 'line', source: id, layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': o.color || C.g, 'line-opacity': 0.35, 'line-blur': 6, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, w * 0.9, 18, w * 2.4] } }, before);
      var p = { 'line-color': o.color || C.g, 'line-opacity': o.opacity == null ? 1 : o.opacity, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, w * 0.45, 18, w * 1.2] };
      if (o.dash) p['line-dasharray'] = o.dash;
      map.addLayer({ id: id, type: 'line', source: id, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: p }, before);
    } catch (e) {}
  }
  function removeLine(map, id) { if (!map) return; try { if (map.getLayer(id + '-glow')) map.removeLayer(id + '-glow'); if (map.getLayer(id)) map.removeLayer(id); if (map.getSource(id)) map.removeSource(id); } catch (e) {} }
  function el(cls, html) { injectCss(); var d = document.createElement('div'); d.className = cls; d.innerHTML = html || ''; return d; }
  function tuk(label, cls) { return el('btm-tuk ' + (cls || ''), '<div class="h"></div><div class="a"></div><div class="b">' + (label || 'BT') + '</div>'); }
  function pin(label, cls) { return el('btm-pin ' + (cls || ''), '<span>' + (label || '') + '</span>'); }
  function stopEl(n) { return el('btm-stop', String(n)); }
  /* seta de direção do tuk: o rumo real (GPS) menos a rotação atual do mapa */
  function heading(marker, h, map) {
    var a = marker && marker.getElement().querySelector('.a'); if (!a) return;
    if (h == null || !isFinite(h)) { a.style.display = 'none'; return; }
    a.style.display = ''; a.style.transform = 'rotate(' + (h - (map ? map.getBearing() : 0)) + 'deg)';
  }
  function glide(marker, to, ms) {
    if (!marker) return; ms = ms || 900;
    var f = marker.getLngLat(), t0 = performance.now();
    if (Math.abs(f.lng - to[0]) > 0.2 || Math.abs(f.lat - to[1]) > 0.2) { marker.setLngLat(to); return; }
    cancelAnimationFrame(marker._btA);
    var step = function (t) { var k = Math.min(1, (t - t0) / ms), e = k * (2 - k);
      marker.setLngLat([f.lng + (to[0] - f.lng) * e, f.lat + (to[1] - f.lat) * e]); if (k < 1) marker._btA = requestAnimationFrame(step); };
    marker._btA = requestAnimationFrame(step);
  }
  function fit(map, pts, pad, maxZoom, dur) {
    pts = (pts || []).filter(function (p) { return p && isFinite(p[0]) && isFinite(p[1]); });
    if (!map || !pts.length) return;
    if (pts.length === 1) { map.easeTo({ center: pts[0], zoom: Math.max(map.getZoom(), maxZoom || 15), duration: dur == null ? 700 : dur }); return; }
    var b = new maplibregl.LngLatBounds(pts[0], pts[0]); pts.forEach(function (p) { b.extend(p); });
    map.fitBounds(b, { padding: pad == null ? 50 : pad, maxZoom: maxZoom || 16, duration: dur == null ? 700 : dur });
  }
  function hav(a, b) { var R = 6371e3, t = Math.PI / 180, dl = (b[1] - a[1]) * t, dn = (b[0] - a[0]) * t,
    x = Math.sin(dl / 2) * Math.sin(dl / 2) + Math.cos(a[1] * t) * Math.cos(b[1] * t) * Math.sin(dn / 2) * Math.sin(dn / 2); return 2 * R * Math.asin(Math.sqrt(x)); }
  function segDist(p, a, b) { var kx = Math.cos(p[1] * Math.PI / 180) * 111320, ky = 110540, ax = (a[0] - p[0]) * kx, ay = (a[1] - p[1]) * ky, bx = (b[0] - p[0]) * kx, by = (b[1] - p[1]) * ky,
    dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / ((dx * dx + dy * dy) || 1))), x = ax + dx * t, y = ay + dy * t; return Math.sqrt(x * x + y * y); }
  /* nome da rua onde o tuk está (dos dados OpenStreetMap já carregados) */
  function street(map, p) {
    if (!map || !map._btSrc || !p) return null;
    var feats; try { feats = map.querySourceFeatures(map._btSrc, { sourceLayer: 'transportation_name' }); } catch (e) { return null; }
    var best = null, bd = 35;
    feats.forEach(function (f) { var n = f.properties['name:pt'] || f.properties.name; if (!n) return; var g = f.geometry,
      ls = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
      ls.forEach(function (c) { for (var i = 0; i < c.length - 1; i++) { var d = segDist(p, c[i], c[i + 1]); if (d < bd) { bd = d; best = n; } } }); });
    return best;
  }
  /* rota de carro (OSRM público) com reserva em linha reta */
  function route(a, b) {
    var straight = { coords: [a, b], meters: hav(a, b), secs: hav(a, b) / (15 / 3.6), approx: true };
    return fetch('https://router.project-osrm.org/route/v1/driving/' + a[0] + ',' + a[1] + ';' + b[0] + ',' + b[1] + '?overview=full&geometries=geojson')
      .then(function (r) { return r.json(); }).then(function (j) { var r0 = j.routes && j.routes[0]; return r0 ? { coords: r0.geometry.coordinates, meters: r0.distance, secs: r0.duration * 1.25 } : straight; })
      .catch(function () { return straight; });
  }
  function nav(lat, lng) { var ll = lat + ',' + lng; return { waze: 'https://waze.com/ul?ll=' + ll + '&navigate=yes', google: 'https://www.google.com/maps/dir/?api=1&destination=' + ll + '&travelmode=driving', apple: 'https://maps.apple.com/?daddr=' + ll + '&dirflg=d' }; }
  function fmtD(m) { return m >= 1000 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : Math.max(0, Math.round(m / 10) * 10) + ' m'; }

  window.BTMap = { C: C, TOURS: TOURS, SPOTS: S, tourKey: tourKey, stops: stops, create: create, line: line, removeLine: removeLine, tuk: tuk, pin: pin, stop: stopEl,
    heading: heading, glide: glide, fit: fit, hav: hav, street: street, route: route, nav: nav, fmtD: fmtD, injectCss: injectCss };
})();
