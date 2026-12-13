import { rooms } from '../../src/engine/world/campus';
import assert from 'node:assert/strict';
import { it } from 'node:test';
import * as THREE from 'three';
import { DEFAULT_AVATAR } from '../../src/domain/avatar';
import { PLAYER } from '../../src/config/gameConfig';
import { AvatarModel } from '../../src/engine/characters/avatarModel';
import { Tweens } from '../../src/engine/core/tween';
import { NavGrid } from '../../src/engine/core/navGrid';
import { Particles } from '../../src/engine/fx/particles';
import { LAYOUT } from '../../src/engine/palette';
import { PlayerController } from '../../src/engine/systems/player';
import { InteractionSystem } from '../../src/engine/systems/interaction';
import { SchoolWorld } from '../../src/engine/world/SchoolWorld';
import type { AudioEngine } from '../../src/audio/AudioEngine';

const paint = new Proxy(
  {},
  {
    get: (_target, key) =>
      key === 'measureText'
        ? () => ({ width: 10 })
        : key === 'createLinearGradient' || key === 'createRadialGradient'
          ? () => ({ addColorStop() {} })
          : () => {},
    set: () => true,
  },
);
Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ getContext: () => paint }) } });
const audio = { play() {} } as unknown as AudioEngine;
function setup() {
  const world = new SchoolWorld(new Tweens(), new Particles(), new Date('2026-10-17'), 'Sample');
  const nav = new NavGrid(
    world.structure.collisions,
    { minX: LAYOUT.nook.minX, maxX: LAYOUT.greenhouse.maxX, minZ: LAYOUT.hall.minZ, maxZ: LAYOUT.hall.maxZ + 0.5 },
    0.32,
  );
  const avatar = new AvatarModel({ ...DEFAULT_AVATAR });
  const player = new PlayerController(avatar, world.structure.collisions, nav, audio);
  return { world, nav, player };
}

it('each room has an unobstructed landing, matching prompt and walkable route through the school', () => {
  const { world, nav, player } = setup();
  const interaction = new InteractionSystem(world.interactables);
  for (const room of rooms) {
    assert.ok(!world.structure.collisions.blocked(room.x, room.z, PLAYER.radius), room.title);
    assert.ok(nav.isWalkable(room), room.title);
    player.teleport(0, 12.8);
    assert.ok(player.walkTo(room.x, room.z), room.title);
    for (let i = 0; i < 900 && player.isWalkingPath; i++) player.update(1 / 30, null);
    assert.ok(Math.hypot(player.position.x - room.x, player.position.z - room.z) < 0.42, room.title + ' arrival');
    if (['Hoot', 'Pippa', 'Digit', 'Nova', 'Mira'].includes(room.hint))
      assert.equal(interaction.computeFocus(player.position)?.id, room.hint.toLowerCase(), room.title);
  }
  for (const def of world.interactables.filter((d) => d.enabled && !d.seat)) {
    assert.ok(nav.findPath(rooms[6], def.approach), def.id);
  }
  assert.equal(world.structure.collisions.has('nook-curtain'), true);
});

it('the gallery has walls beside its openings and folds when the camera is across a doorway', () => {
  const { world } = setup();
  const { collisions, cutaways } = world.structure;
  for (const dir of [-1, 1]) {
    assert.equal(collisions.blocked(dir * 3.65, 12, PLAYER.radius), true);
    assert.equal(collisions.blocked(dir * 3.65, 16, PLAYER.radius), false);
  }
  const wall = cutaways.find((c) => c.partition?.axis === 'z' && c.partition.center > 9)!;
  const from = new THREE.Vector3(0, 1, 7),
    to = new THREE.Vector3(0, 3, 13);
  world.structure.updateCutaways(new THREE.Vector3(0, 0, -1), 1, from, to);
  assert.equal(wall.upper.visible, false);
  world.structure.updateCutaways(new THREE.Vector3(0, 0, 1), 1, to, from);
  assert.equal(wall.upper.visible, false);
  world.structure.updateCutaways(new THREE.Vector3(0, 0, -1), 1, to, new THREE.Vector3(0, 4, 18));
  assert.equal(wall.upper.visible, true);
});
