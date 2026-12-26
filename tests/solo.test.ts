import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { openPage } from './page';

function daily(seed: number) {
  const page = openPage();
  return { page, ...page.newGame('DEFAULT', { seed }) };
}

test('daily spawns repeat on retry and across games, independent of effect randomness', () => {
  function play(seed: number) {
    const { page, game, player, enemies } = daily(seed);
    const run = () => {
      player.health = 1e6;
      game.begin(true);
      game.touch.down(1, 'aim', 0, 0);
      const roster: [string, number, number][] = [];
      for (let frame = 0; frame < 17 * 30 && roster.length < 5; frame++) {
        for (const enemy of enemies.slice(roster.length)) {
          roster.push([enemy.role, enemy.position.x, enemy.position.z]);
        }
        page.advance(1 / 30, 30);
      }
      assert.equal(game.getState().wave, 1);
      assert.equal(roster.length, 5);
      return roster;
    };
    const first = run();
    game.restart();
    assert.deepEqual(run(), first);
    game.dispose();
    return first;
  }
  assert.deepEqual(play(0), play(0));
  assert.notDeepEqual(play(1), play(0));
});

test('avoiding a moving player changes daily spawns without changing later waves', () => {
  function play(block?: THREE.Vector3) {
    const { page, game, player, enemies } = daily(27);
    game.begin();
    const roles: string[] = [];
    const positions: THREE.Vector3[] = [];
    for (let i = 0; i < 100 && game.getState().wave !== 4; i++) {
      for (const enemy of enemies) {
        roles.push(enemy.role);
        positions.push(enemy.position.clone());
        enemy.takeDamage(1e6);
      }
      if (block && roles.length === 3) player.camera.position.set(block.x, 1.8, block.z);
      page.advance(0.25, 30);
    }
    assert.equal(game.getState().wave, 4);
    game.dispose();
    return { roles, positions };
  }
  const stationary = play();
  const moving = play(stationary.positions[3]);
  assert.notDeepEqual(moving.positions[3], stationary.positions[3]);
  assert.deepEqual(moving.roles, stationary.roles);
});

test('clearing finite waves advances through larger rosters and one boss every third wave', () => {
  const { page, game, enemies } = daily(27);
  game.begin();
  for (let wave = 1; wave <= 6; wave++) {
    assert.equal(game.getState().wave, wave);
    assert.equal(game.getState().boss, wave % 3 === 0);
    assert.equal(enemies.length, 3);
    let count = 0;
    let bosses = 0;
    for (let i = 0; i < 90 && game.getState().wave === wave; i++) {
      for (const enemy of enemies) {
        if (enemy.role === 'BOSS') bosses++;
        enemy.takeDamage(1e6);
        count++;
      }
      page.advance(0.25, 30);
    }
    assert.equal(count, 5 + 2 * (wave - 1));
    assert.equal(bosses, wave % 3 === 0 ? 1 : 0);
    assert.equal(game.getState().wave, wave + 1);
  }
  game.dispose();
});

test('one airborne rocket scores a direct hit, two kills, a combo and one multikill', () => {
  const { page, game, player, enemies } = daily(27);
  const initial = game.getState();
  player.camera.position.set(-15, 1.8, 9);
  player.camera.rotation.set(0, 0, 0);
  for (const [i, enemy] of enemies.entries()) {
    enemy.position.set(i === 2 ? 15 : -15 + i * 1.8, 0, 0);
    enemy.mesh.position.copy(enemy.position);
    enemy.health = 1;
    enemy.speed = 0;
    enemy.canShoot = false;
  }
  page.lock();
  game.begin();
  page.advance(1 / 60);
  page.send('keydown', { code: 'Space' });
  page.send('keyup', { code: 'Space' });
  page.send('mousedown', { button: 0 });
  page.send('mouseup', { button: 0 });
  page.send('mousedown', { button: 2 });
  page.advance(0.45);
  const state = game.getState();
  assert.deepEqual([state.shots, state.hits, state.directHits, state.jumps], [1, 1, 1, 0]);
  assert.deepEqual([state.enemiesKilled, state.airKills, state.multiKills, state.combo], [2, 2, 1, 2]);
  assert.ok(state.score >= 525);
  assert.match(state.bonus ?? '', /2× kill/);

  page.advance(1.6);
  assert.equal(game.getState().bonus, '');
  player.camera.position.set(-15, 1.8, 0);
  page.advance(0.1);
  assert.equal(game.getState().pickups, 0, 'full health leaves the pickup in place');
  player.takeDamage(9);
  page.advance(0.1);
  assert.deepEqual([game.getState().playerHealth, game.getState().pickups], [100, 1]);
  player.takeDamage(30);
  page.advance(0.1);
  assert.equal(player.health, 70, 'one pickup can only heal once');
  page.advance(2.5);
  assert.equal(game.getState().combo, 0);
  game.restart();
  assert.deepEqual(game.getState(), initial);
  game.dispose();
});

test('a rocket at the feet costs less than ten health and still launches the player', () => {
  const { page, game, player, enemies } = daily(4);
  for (const [i, enemy] of enemies.entries()) {
    enemy.position.set(15, 0, i * 3);
    enemy.mesh.position.copy(enemy.position);
  }
  player.camera.position.set(-15, 1.8, 9);
  player.camera.rotation.set(-Math.PI / 2, 0, 0);
  game.begin(true);
  game.touch.down(1, 'fire', 0, 0);
  game.touch.up(1);
  game.touch.down(2, 'aim', 0, 0);
  page.advance(0.5);
  const state = game.getState();
  assert.ok(state.playerHealth > 90 && state.playerHealth < 100);
  assert.ok(player.position.y > 5.5);
  assert.deepEqual([state.shots, state.hits, state.jumps], [1, 0, 1]);
  game.dispose();
});

test('a tap recharges on real time while the world slows down', () => {
  const { game, page } = daily(4);
  game.begin(true);
  const tap = () => {
    game.touch.down(1, 'fire', 0, 0);
    game.touch.up(1);
    page.advance(1 / 60);
  };
  tap();
  assert.ok((game.getState().cooldown ?? 0) > 0.9);
  page.advance(0.7);
  assert.ok((game.getState().timeScale ?? 1) < 0.1);
  assert.equal(game.getState().cooldown, 0);
  tap();
  assert.equal(game.getState().shots, 2);
  game.dispose();
});

test('touch assistance only bends a nearby visible shot and never turns the camera', () => {
  const { game, player, enemies } = daily(27);
  const [enemy] = enemies;
  enemy.position.set(-15.5, 0, -2);
  enemy.mesh.position.copy(enemy.position);
  player.camera.position.set(-15, 1.8, 9);
  player.camera.lookAt(-15, 1, -2);
  const view = player.camera.quaternion.clone();
  const shot = () => {
    player.weapon.reset();
    const direction = player.camera.getWorldDirection(new THREE.Vector3());
    return player.weapon.fire()!.velocity.angleTo(direction);
  };
  game.begin();
  assert.ok(shot() < 1e-6, 'mouse');
  game.halt();
  game.begin(true);
  const assist = shot();
  assert.ok(assist > 1e-4 && assist <= THREE.MathUtils.degToRad(1.51));
  assert.ok(player.camera.quaternion.equals(view));
  game.aimAssist = false;
  assert.ok(shot() < 1e-6, 'disabled');
  game.aimAssist = true;
  enemy.position.set(-14.5, 0, -2);
  enemy.mesh.position.copy(enemy.position);
  enemy.mesh.updateMatrixWorld(true);
  assert.ok(shot() < 1e-6, 'already on target');
  enemy.position.set(-8, 0, -9);
  enemy.mesh.position.copy(enemy.position);
  enemy.mesh.updateMatrixWorld(true);
  player.camera.position.set(-8, 1.8, 4);
  player.camera.lookAt(-8.5, 1, -9);
  assert.ok(shot() < 1e-6, 'behind cover');
  game.dispose();
});

test('sensitivity changes at runtime and survives a retry', () => {
  const { game, page, player } = daily(3);
  game.begin(true);
  const turn = () => {
    player.camera.rotation.set(0, 0, 0);
    game.touch.down(1, 'look', 0, 0);
    game.touch.move(1, 50, 0);
    game.touch.up(1);
    page.advance(1 / 60);
    return THREE.MathUtils.radToDeg(-player.camera.rotation.y);
  };
  assert.equal(Math.round(turn()), 24);
  game.sensitivity = 0.5;
  assert.equal(Math.round(turn()), 12);
  game.restart();
  game.begin(true);
  assert.equal(Math.round(turn()), 12);
  game.dispose();
});
