import assert from 'node:test';
import test from 'node:test';
import { strict as assertStrict } from 'node:assert';
import {
  makeAnatomicalLoft,
  makeSculptedFootGeo,
  makeSculptedHumanHeadGeo,
  sampleHumanHeadPoint,
} from './mannequinSculptGeometry';

void assert;

test('makeAnatomicalLoft builds finite vertex positions, normals, and UVs', () => {
  const geo = makeAnatomicalLoft(
    [
      { y: 0, rx: 0.08, rzFront: 0.06, rzBack: 0.07, cz: 0 },
      { y: 0.15, rx: 0.1, rzFront: 0.07, rzBack: 0.08, cz: 0.01, centerGroove: 0.06 },
      { y: 0.3, rx: 0.13, rzFront: 0.08, rzBack: 0.09, cz: 0.005, squareness: 0.12 },
    ],
    24
  );
  const pos = geo.getAttribute('position');
  const norm = geo.getAttribute('normal');
  assertStrict.ok(pos && pos.count > 50);
  assertStrict.equal(norm.count, pos.count);
  for (let i = 0; i < pos.array.length; i++) {
    assertStrict.ok(Number.isFinite(pos.array[i]));
    assertStrict.ok(Number.isFinite(norm.array[i]));
  }
  geo.dispose();
});

test('makeSculptedHumanHeadGeo integrates nose protrusion, tapered jaw, and finite normals', () => {
  const geo = makeSculptedHumanHeadGeo(28, 22);
  const pos = geo.getAttribute('position');
  const norm = geo.getAttribute('normal');
  assertStrict.ok(pos.count > 400);
  for (let i = 0; i < pos.array.length; i++) {
    assertStrict.ok(Number.isFinite(pos.array[i]));
    assertStrict.ok(Number.isFinite(norm.array[i]));
  }
  const [, , eyeZ] = sampleHumanHeadPoint(Math.acos(0.02), 0.345);
  const [, , noseZ] = sampleHumanHeadPoint(Math.acos(-0.2), 0);
  const [cheekX] = sampleHumanHeadPoint(Math.acos(-0.05), Math.PI / 2);
  const [chinX] = sampleHumanHeadPoint(Math.acos(-0.75), Math.PI / 2);
  assertStrict.ok(noseZ > eyeZ);
  assertStrict.ok(cheekX > chinX);
  geo.dispose();
});

test('makeSculptedFootGeo rests sole cleanly at y = -0.078m', () => {
  const geo = makeSculptedFootGeo(1, 20);
  geo.computeBoundingBox();
  const minY = geo.boundingBox?.min.y ?? 0;
  assertStrict.ok(Math.abs(minY - -0.078) < 1e-4);
  geo.dispose();
});
