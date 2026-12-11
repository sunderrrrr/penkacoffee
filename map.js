(() => {
  const figure = document.querySelector('.map');
  const frame = figure.querySelector('.map-frame');
  const canvas = figure.querySelector('.map-canvas');
  const status = figure.querySelector('.map-status');
  const fallback = figure.querySelector('.map-fallback');
  const link = new URL(figure.querySelector('.map-footer a').href);
  const center = ['mlon', 'mlat'].map(key => Number(link.searchParams.get(key)));
  const metro = [37.610848, 55.729391];
  const cyrillic = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдеёжзийклмнопрстуфхцчшщъыьэюя';
  const russianName = [
    'let', 'localName', ['to-string', ['coalesce', ['get', 'name:nonlatin'], ['get', 'name'], '']],
    ['coalesce', ['get', 'name:ru'], ['get', 'name_ru'], [
      'case',
      ['in', ['slice', ['var', 'localName'], 0, 1], cyrillic],
      ['var', 'localName'],
      ''
    ]]
  ];
  const libraryUrl = 'https://unpkg.com/maplibre-gl@6.21.0/dist/maplibre-gl';
  const styleUrl = 'https://tiles.openfreemap.org/styles/positron';
  let map;
  let failed = false;

  function showStatus(message) {
    status.textContent = message;
    status.hidden = !message;
  }

  function loadStylesheet() {
    return new Promise((resolve, reject) => {
      const stylesheet = document.createElement('link');
      stylesheet.rel = 'stylesheet';
      stylesheet.href = libraryUrl + '.css';
      stylesheet.addEventListener('load', resolve, { once: true });
      stylesheet.addEventListener('error', reject, { once: true });
      document.head.append(stylesheet);
    });
  }

  async function loadMapStyle() {
    const request = new AbortController();
    const timeout = setTimeout(() => request.abort(), 8000);
    try {
      const response = await fetch(styleUrl, { signal: request.signal });
      if (!response.ok) throw new Error('Map style unavailable');
      const style = await response.json();

      const colors = {
        'background:': ['background-color', '#fff9ee'],
        'fill:water': ['fill-color', '#c4d5ef'],
        'fill:park': ['fill-color', '#e7e8ce']
      };
      for (const layer of style.layers) {
        if (layer.type === 'symbol') {
          const text = JSON.stringify(layer.layout?.['text-field']);
          if (/"name(?:[:_][^"]+)?"|\{name(?:[:_][^}]+)?\}/.test(text)) {
            layer.layout['text-field'] = russianName;
          }
        }
        const color = colors[layer.type + ':' + (layer['source-layer'] ?? '')];
        if (color) layer.paint = { ...layer.paint, [color[0]]: color[1] };
      }

      return style;
    } finally {
      clearTimeout(timeout);
    }
  }

  function showFallback() {
    if (failed) return;
    failed = true;
    map?.remove();
    canvas.hidden = true;
    showStatus('');
    frame.append(fallback.content.cloneNode(true));
  }

  function addMarker(maplibre, coordinates, kind, label, details) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = 'map-pin map-pin--' + kind;
    element.setAttribute('aria-label', label + '. ' + details);

    const text = document.createElement('span');
    text.className = 'map-pin-label';
    text.textContent = label;
    const tip = document.createElement('span');
    tip.className = 'map-pin-tip';
    tip.setAttribute('aria-hidden', 'true');
    element.append(text, tip);

    const popup = new maplibre.Popup({ offset: 46 }).setText(details);
    new maplibre.Marker({ element, anchor: 'bottom' })
      .setLngLat(coordinates)
      .setPopup(popup)
      .addTo(map);
  }

  async function initMap() {
    if (typeof window.WebGL2RenderingContext !== 'function') {
      showFallback();
      return;
    }
    showStatus('Загружаем карту');
    const timeout = setTimeout(showFallback, 12000);
    try {
      const [maplibre, style] = await Promise.all([
        import(libraryUrl + '.mjs'),
        loadMapStyle(),
        loadStylesheet()
      ]);
      if (failed) return;

      map = new maplibre.Map({
        container: canvas,
        style,
        center,
        zoom: 15.3,
        maxPitch: 0,
        dragRotate: false,
        cooperativeGestures: true,
        attributionControl: { compact: true },
        locale: {
          'AttributionControl.ToggleAttribution': 'Источники карты',
          'AttributionControl.MapFeedback': 'Обратная связь по карте',
          'Map.Title': 'Карта Москвы',
          'Marker.Title': 'Отметка на карте',
          'NavigationControl.ZoomIn': 'Приблизить',
          'NavigationControl.ZoomOut': 'Отдалить',
          'Popup.Close': 'Закрыть подсказку',
          'CooperativeGesturesHandler.MobileHelpText': 'Двигай карту двумя пальцами',
          'CooperativeGesturesHandler.WindowsHelpText': 'Используй Ctrl и прокрутку для масштаба',
          'CooperativeGesturesHandler.MacHelpText': 'Используй ⌘ и прокрутку для масштаба'
        }
      });
      map.touchZoomRotate.disableRotation();
      map.addControl(new maplibre.NavigationControl({ showCompass: false }), 'top-right');

      const bounds = new maplibre.LngLatBounds().extend(center).extend(metro);
      map.fitBounds(bounds, { padding: { top: 52, left: 62, bottom: 36, right: 62 }, maxZoom: 16, duration: 0 });
      addMarker(maplibre, center, 'penka', 'ПЕНКА!', 'Крымский Вал, 9. Ориентир - Парк Горького');
      addMarker(maplibre, metro, 'metro', 'м. «Октябрьская»', 'Выход № 2 к Крымскому Валу');

      map.once('load', () => {
        clearTimeout(timeout);
        showStatus('');
      });
    } catch {
      clearTimeout(timeout);
      showFallback();
    }
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      initMap();
    }, { rootMargin: '240px' });
    observer.observe(figure);
  } else {
    initMap();
  }
})();
