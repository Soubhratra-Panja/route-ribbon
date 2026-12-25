const test = require('node:test');
const assert = require('node:assert/strict');
const { distanceBetween, profileOf, sampleRoute, steepestClimb } = require('./route.js');

test('uses the short distance across the antimeridian', () => {
  const km = distanceBetween({ lat: 0, lon: 179.5 }, { lat: 0, lon: -179.5 });
  assert.ok(Math.abs(km - 111.195) < 0.01);
});

test('breaks elevation lines at gaps and does not bridge track segments', () => {
  const point = (lon, elevation) => ({ lat: 0, lon, elevation });
  const result = profileOf([
    [point(0, 100), point(0.01, 115), point(0.02, null), point(0.03, 160)],
    [point(10, 200), point(10.01, 190)],
  ]);
  assert.ok(Math.abs(result.distance - 4.448) < .01);
  assert.equal(result.ascent, 15);
  assert.equal(result.high, 200);
  assert.equal(result.gaps, true);
  assert.deepEqual(result.lines.map(line => line.length), [2, 1, 2]);
});

test('rejects tracks without distance or elevation', () => {
  const point = { lat: 0, lon: 0, elevation: null };
  assert.throws(() => profileOf([[point]]), /two distinct points/);
  assert.throws(() => profileOf([[point, { ...point, lon: 1 }]]), /no recorded elevation/);
});

test('generates a complete sample profile', () => {
  const result = profileOf(sampleRoute().segments);
  assert.ok(result.distance > 5 && result.distance < 7);
  assert.equal(result.high, 1036);
  assert.equal(result.gaps, false);
});

const track = pairs => pairs.map(([distance, elevation]) => ({ distance, elevation }));

test('interpolates the start when a summit ends the strongest half-kilometre', () => {
  const climb = steepestClimb([track([[0, 0], [.4, 10], [.7, 80], [1, 20]])]);
  assert.ok(Math.abs(climb.start - .2) < 1e-9);
  assert.equal(climb.end, .7);
  assert.equal(climb.gain, 75);
  assert.equal(climb.grade, 15);
});

test('interpolates the end and uses the last reading at a repeated distance', () => {
  const climb = steepestClimb([track([[0, 20], [.2, 35], [.2, 0], [.5, 60], [1, 70]])]);
  assert.equal(climb.start, .2);
  assert.equal(climb.gain, 64);
});

test('skips short and downhill sections without bridging missing elevation', () => {
  const lines = [track([[0, 0], [.4, 95]]), track([[.5, 150], [1.5, 100]])];
  assert.equal(steepestClimb(lines), null);
  assert.throws(() => steepestClimb(lines, 0), /positive distance/);
});
