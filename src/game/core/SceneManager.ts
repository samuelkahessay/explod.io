import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { FusedBloomPass } from './FusedBloomPass';
import { GAME_CONFIG } from '@/config/gameConfig';
import { ThemeType } from '@/config/themeConfig';

// Layer constants for rendering order
export const LAYER_DEFAULT = 0;
export const LAYER_WEAPON = 1;

/** Half of an angle in degrees, as a length at a distance of 1. */
const halfWidth = (degrees: number) => Math.tan(THREE.MathUtils.degToRad(degrees / 2));

export class SceneManager {
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;
  public renderer: THREE.WebGLRenderer;

  // Moves the picture of the world, but neither the camera nor the weapon
  public readonly shakeOffset = new THREE.Vector3();
  private readonly eyeScratch = new THREE.Vector3();

  // Post-processing
  private composer: EffectComposer;
  private bloomPass: FusedBloomPass;
  private usePostProcessing: boolean = true;

  // Quality controls
  private pixelRatioCap: number = 2;
  private shadowsEnabled: boolean = true;

  // Bloom configuration
  private baseBloomStrength: number = 0.3;
  private currentBloomStrength: number = 0.3;
  private targetBloomStrength: number = 0.3;

  // FOV configuration
  private baseFOV: number = 75;
  private targetFOV: number = 75;
  private currentFOV: number = 75;
  private readonly FOV_LERP_SPEED: number = 10;

  // Collidable object caching
  private cachedCollidables: THREE.Object3D[] = [];
  private collidablesDirty: boolean = true;

  private sizeScratch = new THREE.Vector2();

  private container: HTMLElement;
  private readonly containerSize = new ResizeObserver(() => this.onResize());
  private theme: ThemeType;

  constructor(container: HTMLElement, theme: ThemeType = 'DEFAULT') {
    this.container = container;
    this.theme = theme;

    const isChristmas = theme === 'CHRISTMAS';

    // Scene
    this.scene = new THREE.Scene();

    // Set sky/background based on theme
    if (isChristmas) {
      // Dark night sky for Christmas
      this.scene.background = new THREE.Color(0x0a1628);
      this.scene.fog = new THREE.Fog(0x0a1628, 30, 120);
    } else {
      // Light blue sky for default
      this.scene.background = new THREE.Color(0x87ceeb);
      this.scene.fog = new THREE.Fog(0x87ceeb, 20, 100);
    }

    // Camera
    this.camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
    this.fitCamera(container.clientWidth, container.clientHeight);
    this.camera.position.set(0, 1.8, 0);
    this.camera.layers.enableAll();

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.pixelRatioCap));
    // Count the whole frame across shadow, world, bloom, and weapon passes.
    this.renderer.info.autoReset = false;
    this.renderer.shadowMap.enabled = true;
    this.shadowsEnabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;

    container.appendChild(this.renderer.domElement);

    // Setup post-processing
    this.composer = new EffectComposer(this.renderer);
    this.bloomPass = new FusedBloomPass(
      new THREE.Vector2(container.clientWidth, container.clientHeight),
      this.baseBloomStrength, // strength
      0.4, // radius
      0.85 // threshold
    );

    this.setupPostProcessing();

    // Handle resize. The window tells of a new pixel ratio, but iOS sends its
    // event before a turned phone has its new layout, so watch the container too.
    window.addEventListener('resize', this.onResize);
    this.containerSize.observe(container);
  }

  /** Fill the canvas, and widen a view that would be a tunnel. */
  private fitCamera(width: number, height: number): void {
    const { DEFAULT_FOV, MIN_FOV_ACROSS, MAX_FOV } = GAME_CONFIG.PLAYER;
    const normal = halfWidth(DEFAULT_FOV);
    const needed = halfWidth(MIN_FOV_ACROSS) / (width / height);
    this.camera.aspect = width / height;
    // Below 1 this widens every angle alike, the zoomed one too
    this.camera.zoom = normal / Math.min(Math.max(normal, needed), halfWidth(MAX_FOV));
    this.camera.updateProjectionMatrix();
  }

  private setupPostProcessing(): void {
    // Render pass - renders the scene
    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);

    // Bloom pass - adds glow to bright objects
    this.composer.addPass(this.bloomPass);
  }

  private onResize = (): void => {
    // Respect pixel ratio cap (also used by performance tuning shortcuts)
    const pixelRatio = Math.min(window.devicePixelRatio, this.pixelRatioCap);
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;

    // Both listeners report the same change
    const size = this.renderer.getSize(this.sizeScratch);
    if (size.x === width && size.y === height && this.renderer.getPixelRatio() === pixelRatio) return;

    this.fitCamera(width, height);
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);

    // Resizing blanks the canvas, and no frame follows while the game is
    // paused or over. Before the first round there is no picture to restore.
    if (this.renderer.info.render.frame > 0) this.render();
  };

  public render(): void {
    // Smoothly interpolate bloom strength
    if (this.currentBloomStrength !== this.targetBloomStrength) {
      const diff = this.targetBloomStrength - this.currentBloomStrength;
      if (Math.abs(diff) < 0.01) {
        this.currentBloomStrength = this.targetBloomStrength;
      } else {
        this.currentBloomStrength += diff * 0.1;
      }
      this.bloomPass.strength = this.currentBloomStrength;
    }

    this.renderer.info.reset();
    this.camera.layers.set(LAYER_DEFAULT);
    this.eyeScratch.copy(this.camera.position);
    this.camera.position.add(this.shakeOffset);
    if (this.usePostProcessing) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    this.camera.position.copy(this.eyeScratch);

    // The weapon casts no shadows. Keep the world shadow map for this pass.
    // A background color makes Three.js clear even with every autoClear flag off,
    // which WebGL reports as an empty clear on each frame.
    const { renderer, camera, scene } = this;
    const { background } = scene;
    const { autoClear, autoClearColor, autoClearDepth, autoClearStencil } = renderer;
    const shadowAutoUpdate = renderer.shadowMap.autoUpdate;
    camera.layers.set(LAYER_WEAPON);
    renderer.shadowMap.autoUpdate = false;
    renderer.autoClear = false;
    renderer.autoClearColor = false;
    renderer.autoClearDepth = false;
    renderer.autoClearStencil = false;
    scene.background = null;
    try {
      renderer.clearDepth();
      renderer.render(scene, camera);
    } finally {
      scene.background = background;
      renderer.shadowMap.autoUpdate = shadowAutoUpdate;
      renderer.autoClear = autoClear;
      renderer.autoClearColor = autoClearColor;
      renderer.autoClearDepth = autoClearDepth;
      renderer.autoClearStencil = autoClearStencil;
      camera.layers.enableAll();
    }
  }

  /**
   * Set bloom intensity (0-2 recommended range)
   */
  public setBloomIntensity(intensity: number): void {
    this.targetBloomStrength = intensity;
  }

  /**
   * Trigger a bloom spike for explosions
   */
  public triggerExplosionBloom(): void {
    this.currentBloomStrength = 1.2; // Immediate spike
    this.targetBloomStrength = this.baseBloomStrength; // Decay back to base
    this.bloomPass.strength = this.currentBloomStrength;
  }

  /**
   * Drop a bloom spike and an ADS zoom at once
   */
  public resetView(): void {
    this.currentBloomStrength = this.targetBloomStrength = this.baseBloomStrength;
    this.bloomPass.strength = this.baseBloomStrength;
    this.currentFOV = this.targetFOV = this.camera.fov = this.baseFOV;
    this.camera.updateProjectionMatrix();
  }

  /**
   * Toggle post-processing on/off
   */
  public setPostProcessing(enabled: boolean): void {
    this.usePostProcessing = enabled;
  }

  public getPostProcessingEnabled(): boolean {
    return this.usePostProcessing;
  }

  public setShadowsEnabled(enabled: boolean): void {
    this.shadowsEnabled = enabled;
    this.renderer.shadowMap.enabled = enabled;
  }

  public getShadowsEnabled(): boolean {
    return this.shadowsEnabled;
  }

  public setPixelRatioCap(cap: number): void {
    this.pixelRatioCap = Math.max(0.5, Math.min(2, cap));
    this.onResize();
  }

  public getPixelRatioCap(): number {
    return this.pixelRatioCap;
  }

  public getPixelRatio(): number {
    return this.renderer.getPixelRatio();
  }

  public getRenderSize(): { width: number; height: number } {
    this.renderer.getSize(this.sizeScratch);
    return { width: this.sizeScratch.x, height: this.sizeScratch.y };
  }

  /**
   * Get current bloom strength
   */
  public getBloomStrength(): number {
    return this.currentBloomStrength;
  }

  /**
   * Set target FOV for ADS zoom
   */
  public setTargetFOV(fov: number): void {
    this.targetFOV = fov;
  }

  /**
   * Update FOV with smooth interpolation
   */
  public updateFOV(deltaTime: number): void {
    if (Math.abs(this.currentFOV - this.targetFOV) > 0.01) {
      this.currentFOV = THREE.MathUtils.lerp(
        this.currentFOV,
        this.targetFOV,
        deltaTime * this.FOV_LERP_SPEED
      );
      this.camera.fov = this.currentFOV;
      this.camera.updateProjectionMatrix();
    }
  }

  /**
   * Get current FOV
   */
  public getCurrentFOV(): number {
    return this.currentFOV;
  }

  public dispose(): void {
    window.removeEventListener('resize', this.onResize);
    this.containerSize.disconnect();
    this.bloomPass.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    // Browsers keep only 16 contexts and free an unused one late. This canvas
    // belongs to this game alone, so nothing else can lose its picture.
    this.renderer.forceContextLoss();
    this.container.removeChild(this.renderer.domElement);
  }

  public getCollidableObjects(): THREE.Object3D[] {
    if (this.collidablesDirty) {
      this.cachedCollidables = [];
      this.scene.traverse((object) => {
        if (object.userData.collidable) {
          this.cachedCollidables.push(object);
        }
      });
      this.collidablesDirty = false;
    }
    return this.cachedCollidables;
  }

  /**
   * Mark collidables cache as dirty - call when adding/removing collidable objects
   */
  public invalidateCollidables(): void {
    this.collidablesDirty = true;
  }
}
