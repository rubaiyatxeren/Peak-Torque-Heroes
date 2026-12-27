import test from 'node:test';
import assert from 'node:assert/strict';
import { CHARACTER_ORDER } from './characters';
import {
  computeBoardingPose,
  computeSeatWorldPos,
  getBoardingStyle,
  getHeroIdleActivity,
  getStandingHeroWorldX,
} from './characterIdle';

test('every character has a valid idle activity and boarding style', () => {
  for (const id of CHARACTER_ORDER) {
    const act = getHeroIdleActivity(id);
    const style = getBoardingStyle(id);
    assert.ok(act.length > 0);
    assert.ok(['jump', 'fly', 'dash', 'teleport'].includes(style));
  }
  assert.equal(getHeroIdleActivity('doctor_strange'), 'magic_portal');
  assert.equal(getHeroIdleActivity('iron_man'), 'hover_repulsor');
  assert.equal(getHeroIdleActivity('thor'), 'lightning_summon');
  assert.equal(getHeroIdleActivity('spider_man'), 'web_hang');
  assert.equal(getBoardingStyle('dr_doom'), 'teleport');
  assert.equal(getBoardingStyle('iron_man'), 'fly');
  assert.equal(getBoardingStyle('the_flash'), 'dash');
});

test('standing hero spawns clearly to the left outside the vehicle chassis', () => {
  const heroX = getStandingHeroWorldX(0, 4.0);
  assert.ok(heroX < -2.4);
});

test('computeSeatWorldPos rotates local driver offset with vehicle pitch', () => {
  const flat = computeSeatWorldPos(10, 2, 0, -0.3, 0.9);
  assert.equal(flat.x, 9.7);
  assert.equal(flat.y, 2.9);

  const tilted = computeSeatWorldPos(0, 0, Math.PI / 2, 1, 0);
  assert.ok(Math.abs(tilted.x) < 1e-6);
  assert.ok(Math.abs(tilted.y - 1) < 1e-6);
});

test('computeBoardingPose lands on the exact driver seat for all boarding styles', () => {
  for (const style of ['jump', 'fly', 'dash', 'teleport'] as const) {
    const start = computeBoardingPose(0, -3, 1, 0, 2.5, style);
    const mid = computeBoardingPose(0.5, -3, 1, 0, 2.5, style);
    const end = computeBoardingPose(1, -3, 1, 0, 2.5, style);
    assert.equal(start.x, -3);
    assert.ok(Math.abs(end.x - 0) < 1e-6);
    assert.ok(Math.abs(end.y - 2.5) < 1e-6);
    assert.equal(end.alpha, 1);
    if (style === 'fly' || style === 'jump') {
      assert.ok(mid.y > 1.8, `${style} should arc cleanly over the car door`);
    }
    if (style === 'teleport') {
      assert.ok(start.portalAlpha >= 0 && mid.portalAlpha >= 0);
    }
  }
});
