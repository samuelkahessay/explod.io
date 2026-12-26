import type { Skin } from '@/config/loadout';
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { Entity } from './Entity';
import { IDamageable, InputState } from '../types/GameTypes';
import { RocketLauncher } from '../weapons/RocketLauncher';
import { WeaponViewModel } from '../weapons/WeaponViewModel';
import { GAME_CONFIG } from '@/config/gameConfig';
import { ThemeType } from '@/config/themeConfig';
import { CollisionUtils } from '../utils/CollisionUtils';

// Spawn clear of the tree in the center of the Christmas arena, and look at the
// center. Straight ahead stands a wall, so near that the first shot would hurt.
const SPAWN_POSITION = new THREE.Vector3(6, GAME_CONFIG.PLAYER.HEIGHT, -8);
const SPAWN_VIEW = new THREE.Vector3(0, GAME_CONFIG.PLAYER.HEIGHT, 0);

export class Player extends Entity implements IDamageable {
  // Health
  public health: number = GAME_CONFIG.PLAYER.HEALTH;
  public maxHealth: number = GAME_CONFIG.PLAYER.HEALTH;

  // Movement
  public velocity: THREE.Vector3 = new THREE.Vector3();
  public speed: number = GAME_CONFIG.PLAYER.SPEED;

  // Controls
  public controls: PointerLockControls;
  public camera: THREE.PerspectiveCamera;

  // State
  private canJump: boolean = true;
  private launched: boolean = false; // a blast carries the player until they land
  private moveDirection: THREE.Vector3 = new THREE.Vector3();
  private isAiming: boolean = false;
  private baseSpeed: number = GAME_CONFIG.PLAYER.SPEED;

  // Scratch vectors to reduce per-frame allocations (not re-entrant)
  private readonly scratchForward = new THREE.Vector3();
  private readonly scratchRight = new THREE.Vector3();
  private readonly scratchHorizontalMove = new THREE.Vector3();
  private readonly scratchFeet = new THREE.Vector3();
  private readonly scratchUp = new THREE.Vector3(0, 1, 0);
  private readonly scratchView = new THREE.Euler(0, 0, 0, 'YXZ');

  // Weapon
  public weapon: RocketLauncher;
  private weaponViewModel: WeaponViewModel;

  // Collidables for movement
  private collidables: THREE.Object3D[] = [];
  private obstacleBounds: THREE.Box3[] = [];

  // Physics constants
  private readonly GRAVITY: number = GAME_CONFIG.PHYSICS.GRAVITY;
  private readonly PLAYER_HEIGHT: number = GAME_CONFIG.PLAYER.HEIGHT;
  private readonly JUMP_SPEED: number = GAME_CONFIG.PLAYER.JUMP_SPEED;
  // Feet this far below the top of an obstacle still land on it
  private readonly LANDING_DEPTH: number = 0.1;

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    domElement: HTMLElement,
    theme: ThemeType = 'DEFAULT',
    skin: Skin = 'classic'
  ) {
    super(scene, SPAWN_POSITION);
    this.camera = camera;
    this.camera.position.copy(this.position);
    this.camera.lookAt(SPAWN_VIEW);
    this.controls = new PointerLockControls(camera, domElement);
    this.mesh = this.createMesh();
    this.weapon = new RocketLauncher(scene, camera);
    this.weaponViewModel = new WeaponViewModel(scene, camera, theme, skin);

    // Connect weapon to get muzzle position from view model
    this.weapon.getMuzzlePosition = () => this.weaponViewModel.getMuzzlePosition();
  }

  protected createMesh(): THREE.Object3D {
    // Player doesn't need visible mesh in first-person
    const group = new THREE.Group();
    group.position.copy(this.position);
    return group;
  }

  public setCollidables(collidables: THREE.Object3D[]): void {
    this.collidables = collidables;
    this.weapon.setCollidables(collidables);
    this.obstacleBounds = [];
    for (const obj of collidables) {
      if (obj.userData?.type === 'obstacle') {
        this.obstacleBounds.push(new THREE.Box3().setFromObject(obj));
      }
    }
  }

  public update(deltaTime: number, realSeconds = deltaTime): void {
    // Apply gravity
    this.velocity.y -= this.GRAVITY * deltaTime;

    // The camera never tilts sideways, so its right is horizontal even when it
    // looks straight up or down, where its own direction says nothing
    const right = this.scratchRight.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const forward = this.scratchForward.crossVectors(this.scratchUp, right);

    // Calculate horizontal movement
    const horizontalMove = this.scratchHorizontalMove;
    horizontalMove.set(0, 0, 0);
    horizontalMove.addScaledVector(forward, this.moveDirection.z);
    horizontalMove.addScaledVector(right, this.moveDirection.x);

    if (horizontalMove.lengthSq() > 0) {
      horizontalMove.normalize().multiplyScalar(this.speed * deltaTime);
      this.moveHorizontally(horizontalMove);
    }

    // Apply vertical movement
    const feetBefore = this.camera.position.y - this.PLAYER_HEIGHT;
    let rise = this.velocity.y * deltaTime;
    if (this.launched) {
      // The longer a frame, the more gravity cuts off a flight. Correct for the
      // difference to 60 fps, so a shot goes as far on every machine.
      rise += (this.GRAVITY * (deltaTime - 1 / 60) * deltaTime) / 2;
      const hitsFloor = feetBefore + rise < 0;
      this.carry(hitsFloor ? (deltaTime * feetBefore) / -rise : deltaTime);
    }
    this.camera.position.y += rise;

    // Check for landing on obstacles (when falling)
    if (this.velocity.y < 0) {
      const feetNow = this.camera.position.y - this.PLAYER_HEIGHT;
      const landingHeight = this.checkObstacleLanding(feetBefore, feetNow);
      if (landingHeight !== null) this.land(landingHeight);
    }

    // Ground collision
    if (this.camera.position.y < this.PLAYER_HEIGHT) this.land(0);

    // Keep within arena bounds
    const bounds = GAME_CONFIG.ARENA.SIZE / 2 - 1;
    this.camera.position.x = Math.max(-bounds, Math.min(bounds, this.camera.position.x));
    this.camera.position.z = Math.max(-bounds, Math.min(bounds, this.camera.position.z));

    // Update weapon
    this.weapon.update(realSeconds);

    // Update weapon view model
    const isMoving = this.moveDirection.lengthSq() > 0;
    this.weaponViewModel.update(deltaTime, isMoving, this.velocity);

    // Sync position
    this.position.copy(this.camera.position);
  }

  public processInput(input: InputState): void {
    this.moveDirection.set(input.x, 0, input.z);
    if (input.lookX || input.lookY) this.drag(input.lookX, input.lookY);

    // Handle ADS state
    this.isAiming = input.aim;
    this.weaponViewModel.setAiming(this.isAiming);

    // Adjust speed based on ADS (slower movement while aiming)
    this.speed = this.isAiming
      ? this.baseSpeed * GAME_CONFIG.PLAYER.ADS_SPEED_MULTIPLIER
      : this.baseSpeed;

    if (input.jump && this.canJump) {
      this.velocity.y = this.JUMP_SPEED;
      this.canJump = false;
    }

    if (input.fire) {
      const projectile = this.weapon.fire();
      if (projectile) {
        this.weaponViewModel.triggerRecoil();
      }
    }
  }

  /** Turn the view by a drag in CSS pixels, slower while zoomed in. */
  private drag(x: number, y: number): void {
    const { DEFAULT_FOV } = GAME_CONFIG.PLAYER;
    const turn = THREE.MathUtils.degToRad(GAME_CONFIG.TOUCH.LOOK_DEGREES_PER_PIXEL) * (this.camera.fov / DEFAULT_FOV);
    const view = this.scratchView.setFromQuaternion(this.camera.quaternion);
    view.y -= x * turn;
    view.x = THREE.MathUtils.clamp(view.x - y * turn, -Math.PI / 2, Math.PI / 2);
    this.camera.quaternion.setFromEuler(view);
  }

  public takeDamage(amount: number): void {
    this.health = Math.max(0, this.health - amount);
  }

  public applyKnockback(force: THREE.Vector3): void {
    this.velocity.y += force.y;
    this.velocity.x += force.x * GAME_CONFIG.PLAYER.KNOCKBACK_SIDEWAYS;
    this.velocity.z += force.z * GAME_CONFIG.PLAYER.KNOCKBACK_SIDEWAYS;
    this.launched = true;
    this.canJump = false; // until they land
  }

  public isDead(): boolean {
    return this.health <= 0;
  }

  public getIsAiming(): boolean {
    return this.isAiming;
  }

  public getAdsProgress(): number {
    return this.weaponViewModel.getAdsProgress();
  }

  public lock(): void {
    this.controls.lock();
  }

  /** Let go of the mouse, if this round holds it. */
  public unlock(): void {
    if (this.controls.isLocked) this.controls.unlock();
  }

  /** Take a step, sliding along whatever is in the way. Returns the way made. */
  private moveHorizontally(step: THREE.Vector3): THREE.Vector3 {
    // Check collision at the feet, just above the height at which they land
    // on top. Higher up a low crate is missed, and a fixed height would block
    // a player who flies over cover.
    const feet = this.scratchFeet.copy(this.camera.position);
    feet.y -= this.PLAYER_HEIGHT - this.LANDING_DEPTH;
    const collision = CollisionUtils.checkMovementCollision(
      feet,
      step,
      this.collidables,
      GAME_CONFIG.PLAYER.RADIUS
    );
    this.camera.position.add(collision.adjustedDirection);
    return collision.adjustedDirection;
  }

  /**
   * Move with the push of a blast. The collision check sees one radius ahead,
   * and several rockets are faster than that, so go in steps of half a radius.
   */
  private carry(seconds: number): void {
    const distance = Math.hypot(this.velocity.x, this.velocity.z) * seconds;
    const steps = Math.ceil(distance / (GAME_CONFIG.PLAYER.RADIUS / 2));
    for (let i = 0; i < steps; i++) {
      const step = this.scratchHorizontalMove.copy(this.velocity).setY(0);
      const made = this.moveHorizontally(step.multiplyScalar(seconds / steps));
      // A wall takes the speed towards it
      this.velocity.x = (made.x * steps) / seconds;
      this.velocity.z = (made.z * steps) / seconds;
    }
  }

  private land(height: number): void {
    this.velocity.set(0, 0, 0);
    this.camera.position.y = height + this.PLAYER_HEIGHT;
    this.canJump = true;
    this.launched = false;
  }

  /**
   * Check if the feet came down through the top of an obstacle in this step.
   * One step of a fast fall is longer than any fixed distance to the top.
   * Returns the obstacle top height if landing, null otherwise
   */
  private checkObstacleLanding(feetBefore: number, feetNow: number): number | null {
    const playerX = this.camera.position.x;
    const playerZ = this.camera.position.z;
    const radius = GAME_CONFIG.PLAYER.RADIUS;

    for (const box of this.obstacleBounds) {
      const topY = box.max.y;

      // Check if player is within horizontal bounds of obstacle (with some tolerance)
      const withinX = playerX >= box.min.x - radius && playerX <= box.max.x + radius;
      const withinZ = playerZ >= box.min.z - radius && playerZ <= box.max.z + radius;

      const cameThroughTop = feetBefore >= topY - this.LANDING_DEPTH && feetNow <= topY;

      if (withinX && withinZ && cameThroughTop) {
        return topY;
      }
    }

    return null;
  }

  public reset(): void {
    this.health = this.maxHealth;
    this.position.copy(SPAWN_POSITION);
    this.camera.position.copy(this.position);
    this.camera.lookAt(SPAWN_VIEW);
    this.camera.updateMatrixWorld();
    this.velocity.set(0, 0, 0);
    this.canJump = true;
    this.launched = false;
    this.weapon.reset();
    this.weaponViewModel.reset();
  }

  public dispose(): void {
    this.controls.dispose();
    this.weaponViewModel.dispose();
  }
}
