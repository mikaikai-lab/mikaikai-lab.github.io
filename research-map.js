(() => {
  'use strict';

  const canvas = document.getElementById('field-map-canvas');
  const list = document.getElementById('field-map-places');
  const status = document.getElementById('field-map-status');

  function link(label, url) {
    const anchor = document.createElement('a');
    anchor.textContent = label;
    anchor.href = url;
    return anchor;
  }

  function photoFigure(photo) {
    const figure = document.createElement('figure');
    figure.className = 'field-map-photo';
    const image = document.createElement('img');
    image.src = photo.src;
    image.alt = photo.alt;
    image.loading = 'lazy';
    image.decoding = 'async';

    const credit = document.createElement('figcaption');
    credit.append(
      '現地写真 ',
      link(photo.credit, photo.source),
      '（' + photo.year + '年） ',
      link(photo.license, photo.licenseUrl),
    );
    figure.append(image, credit);
    return figure;
  }

  function recordLink(record, label) {
    const anchor = link(label, '#' + record.id);
    anchor.addEventListener('click', event => {
      if (location.hash === anchor.hash && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
        revealResearchArticle();
      }
    });
    return anchor;
  }

  function placeCard(record) {
    const place = record.location;
    const card = document.createElement('li');
    card.className = 'field-map-place';
    const info = document.createElement('div');
    const area = document.createElement('small');
    area.textContent = place.area;
    const title = document.createElement('h3');
    title.append(recordLink(record, place.name));
    const summary = document.createElement('p');
    summary.textContent = record.summary;
    info.append(area, title, summary);
    card.append(photoFigure(place.photo), info);
    return card;
  }

  function placePopup(record) {
    const place = record.location;
    const panel = document.createElement('div');
    panel.className = 'field-map-popup';
    const title = document.createElement('h3');
    title.textContent = place.name;
    const summary = document.createElement('p');
    summary.textContent = record.summary;

    const coordinates = new URLSearchParams({ api: '1', query: place.lat + ',' + place.lon });
    const links = document.createElement('div');
    links.className = 'field-map-popup-links';
    links.append(
      recordLink(record, '研究記録を読む'),
      link('Google マップで見る', 'https://www.google.com/maps/search/?' + coordinates),
    );
    panel.append(title, photoFigure(place.photo), summary, links);
    return panel;
  }

  archiveReady.then(records => {
    const locations = records.filter(record => record.location);
    if (locations.length === 0) {
      status.textContent = '地点を読み込めませんでした。';
      return;
    }
    list.replaceChildren(...locations.map(placeCard));

    const leaflet = window.L;
    if (!leaflet) {
      status.textContent = '地図を表示できませんでした。地点一覧から研究記録を開けます。';
      return;
    }

    canvas.hidden = false;
    status.hidden = true;
    const map = leaflet.map(canvas, {
      scrollWheelZoom: false,
      minZoom: 9,
      maxZoom: 18,
      attributionControl: false,
    });
    const points = locations.map(({ location: place }) => [place.lat, place.lon]);
    map.fitBounds(points, { padding: [30, 30], maxZoom: 15 });
    leaflet.control.attribution({ prefix: false }).addTo(map);
    const layer = leaflet.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png', {
      attribution: '<a href="https://maps.gsi.go.jp/development/ichiran.html">地理院タイル（国土地理院）</a>',
    });
    layer.on('load', () => {
      status.hidden = Boolean(canvas.querySelector('.leaflet-tile-loaded'));
      status.textContent = '背景地図を表示できませんでした。ピンや地点一覧から研究記録を開けます。';
    });
    layer.addTo(map);

    locations.forEach((record, index) => {
      const place = record.location;
      const icon = leaflet.divIcon({
        className: 'field-map-pin',
        html: '<span aria-hidden="true">' + (index + 1) + '</span>',
        iconSize: [30, 30],
        iconAnchor: [15, 15],
        popupAnchor: [0, -13],
      });
      const marker = leaflet.marker(points[index], { icon, title: place.name }).addTo(map);
      marker.getElement().setAttribute('aria-label', place.name);
      marker.bindPopup(() => placePopup(record), { maxWidth: 270 });
    });
  });
})();
