'use strict';

const EARTH_RADIUS_KM = 6371.0088;
const MAX_FILE_BYTES = 12 * 1024 * 1024;
const SAMPLE = 'Juniper Ridge · sample';

function distanceBetween(a, b) {
  const radians = Math.PI / 180;
  const lat = (b.lat - a.lat) * radians;
  const lon = (b.lon - a.lon) * radians;
  const h = Math.sin(lat / 2) ** 2 +
    Math.cos(a.lat * radians) * Math.cos(b.lat * radians) * Math.sin(lon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(Math.min(1, h)));
}

function readGpx(xml, fallbackName) {
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  const root = document.documentElement;
  if (root.localName !== 'gpx' || document.getElementsByTagName('parsererror').length) {
    throw new Error('This file could not be read as GPX.');
  }
  const children = (element, tag) => Array.from(element.children)
    .filter(child => child.localName === tag);
  const tracks = children(root, 'trk');
  const name = tracks.length === 1 && children(tracks[0], 'name')[0]?.textContent.trim();
  const segments = tracks.flatMap(track => children(track, 'trkseg')).map(segment =>
    children(segment, 'trkpt').map(point => {
      const latText = point.getAttribute('lat')?.trim();
      const lonText = point.getAttribute('lon')?.trim();
      const lat = latText ? Number(latText) : NaN;
      const lon = lonText ? Number(lonText) : NaN;
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
        throw new Error('A track point has invalid coordinates.');
      }
      const elevation = children(point, 'ele')[0]?.textContent.trim();
      const metres = elevation ? Number(elevation) : NaN;
      return { lat, lon, elevation: Number.isFinite(metres) ? metres : null };
    }),
  );
  return { name: name || fallbackName, segments };
}

function profileOf(segments) {
  let distance = 0;
  let ascent = 0;
  let low = Infinity;
  let high = -Infinity;
  let gaps = false;
  const lines = [];
  for (const segment of segments) {
    let previous;
    let line = [];
    for (const point of segment) {
      if (previous) distance += distanceBetween(previous, point);
      if (point.elevation === null) {
        gaps = true;
        if (line.length) lines.push(line);
        line = [];
      } else {
        if (previous && previous.elevation !== null) {
          ascent += Math.max(0, point.elevation - previous.elevation);
        }
        low = Math.min(low, point.elevation);
        high = Math.max(high, point.elevation);
        line.push({ distance, elevation: point.elevation });
      }
      previous = point;
    }
    if (line.length) lines.push(line);
  }
  if (!distance) throw new Error('The GPX needs a track with at least two distinct points in one segment.');
  if (!Number.isFinite(high)) throw new Error('The GPX track has no recorded elevation.');
  return { distance, ascent, low, high, lines, gaps };
}

function draw(canvas, profile) {
  const context = canvas.getContext('2d');
  const left = 150;
  const top = 44;
  const right = canvas.width - 68;
  const bottom = canvas.height - 100;
  const mid = (profile.high + profile.low) / 2;
  const half = Math.max(20, (profile.high - profile.low) * .58);
  const x = km => left + (right - left) * km / profile.distance;
  const y = metres => bottom - (bottom - top) * (metres - mid + half) / (2 * half);

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.font = '30px system-ui';
  context.fillStyle = '#33483c';
  context.textAlign = 'right';
  context.textBaseline = 'middle';
  context.strokeStyle = '#d0d6c7';
  context.lineWidth = 2;
  for (let tick = 0; tick <= 4; tick++) {
    const altitude = mid - half + half * tick / 2;
    context.beginPath();
    context.moveTo(left, y(altitude));
    context.lineTo(right, y(altitude));
    context.stroke();
    context.fillText(Math.round(altitude) + ' m', left - 16, y(altitude));
  }
  context.textAlign = 'center';
  for (let tick = 0; tick <= 4; tick++) {
    const km = profile.distance * tick / 4;
    const decimals = profile.distance < 2 ? 2 : 1;
    context.fillText(km.toFixed(decimals) + ' km', x(km), bottom + 46);
  }

  const gradient = context.createLinearGradient(0, top, 0, bottom);
  gradient.addColorStop(0, '#8cab83');
  gradient.addColorStop(1, '#e0e7cf');
  context.fillStyle = gradient;
  context.strokeStyle = '#254838';
  context.lineWidth = 6;
  context.lineJoin = 'round';
  for (const line of profile.lines) {
    const [first] = line;
    if (line.length === 1) {
      context.beginPath();
      context.arc(x(first.distance), y(first.elevation), 5, 0, Math.PI * 2);
      context.stroke();
      continue;
    }
    const last = line.at(-1);
    context.beginPath();
    context.moveTo(x(first.distance), bottom);
    for (const point of line) context.lineTo(x(point.distance), y(point.elevation));
    context.lineTo(x(last.distance), bottom);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(x(first.distance), y(first.elevation));
    for (const point of line.slice(1)) context.lineTo(x(point.distance), y(point.elevation));
    context.stroke();
  }
}

function sampleRoute() {
  const anchors = [642, 671, 683, 764, 754, 881, 940, 911, 1036, 1004, 892, 862, 805, 824, 693];
  const points = Array.from({ length: 141 }, (_, index) => {
    const next = Math.min(Math.floor(index / 10) + 1, anchors.length - 1);
    const height = anchors[Math.floor(index / 10)];
    return {
      lat: 46.85 + index * .00036,
      lon: -121.76 + Math.sin(index / 28) * .012,
      elevation: height + (anchors[next] - height) * (index % 10) / 10,
    };
  });
  return { name: SAMPLE, segments: [points] };
}

function startApp() {
  const byId = id => document.getElementById(id);
  const fileInput = byId('file');
  const status = byId('status');
  const canvas = byId('profile');
  let request = 0;

  function render(route) {
    const profile = profileOf(route.segments);
    draw(canvas, profile);
    byId('route-name').textContent = route.name;
    byId('distance').textContent = profile.distance.toFixed(2) + ' km';
    byId('ascent').textContent = Math.round(profile.ascent) + ' m';
    byId('high').textContent = Math.round(profile.high) + ' m';
    canvas.setAttribute('aria-label', route.name + ' elevation profile. Lowest recorded elevation ' +
      Math.round(profile.low) + ' metres and highest ' + Math.round(profile.high) + ' metres.');
    byId('route-card').hidden = false;
    byId('print').disabled = false;
    status.textContent = profile.gaps
      ? 'Some track points lack elevation. The chart leaves gaps and skips those points when counting ascent.'
      : 'GPX files are processed on this device.';
  }

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    if (!file) return;
    const current = ++request;
    fileInput.value = '';
    status.textContent = 'Reading ' + file.name + '…';
    try {
      if (file.size > MAX_FILE_BYTES) throw new Error('Choose a GPX file no larger than 12 MiB.');
      const xml = await file.text();
      if (current === request) render(readGpx(xml, file.name.replace(/\.gpx$/i, '')));
    } catch (error) {
      if (current === request) status.textContent = error.message + ' The previous profile is still shown.';
    }
  });
  byId('sample').addEventListener('click', () => {
    request++;
    render(sampleRoute());
  });
  byId('print').addEventListener('click', () => window.print());
  render(sampleRoute());
}

if (typeof document !== 'undefined') startApp();
if (typeof module !== 'undefined') module.exports = { distanceBetween, profileOf, sampleRoute };
