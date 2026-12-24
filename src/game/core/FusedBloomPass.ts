// Adapted from three.js r182 UnrealBloomPass. See public/three-license.txt.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const BLUR_DIRECTION_X = new THREE.Vector2(1.0, 0.0);
const BLUR_DIRECTION_Y = new THREE.Vector2(0.0, 1.0);

/**
 * UnrealBloomPass variant that fuses the full-screen scene copy, intermediate
 * 5-mip composite, and additive screen blend into a single tone-mapped output
 * pass when rendering to the default framebuffer.
 */
export class FusedBloomPass extends UnrealBloomPass {
  private readonly finalMaterial: THREE.ShaderMaterial;
  private readonly quad: FullScreenQuad;
  private readonly savedClearColor = new THREE.Color();

  constructor(
    resolution: THREE.Vector2,
    strength: number,
    radius: number,
    threshold: number
  ) {
    super(resolution, strength, radius, threshold);

    this.finalMaterial = new THREE.ShaderMaterial({
      defines: {
        NUM_MIPS: this.nMips,
      },
      uniforms: {
        tScene: { value: null },
        blurTexture1: { value: this.renderTargetsVertical[0].texture },
        blurTexture2: { value: this.renderTargetsVertical[1].texture },
        blurTexture3: { value: this.renderTargetsVertical[2].texture },
        blurTexture4: { value: this.renderTargetsVertical[3].texture },
        blurTexture5: { value: this.renderTargetsVertical[4].texture },
        bloomStrength: { value: strength },
        bloomRadius: { value: radius },
        bloomFactors: this.compositeMaterial.uniforms.bloomFactors,
        bloomTintColors: { value: this.bloomTintColors },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;

        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;

        uniform sampler2D tScene;
        uniform sampler2D blurTexture1;
        uniform sampler2D blurTexture2;
        uniform sampler2D blurTexture3;
        uniform sampler2D blurTexture4;
        uniform sampler2D blurTexture5;
        uniform float bloomStrength;
        uniform float bloomRadius;
        uniform float bloomFactors[NUM_MIPS];
        uniform vec3 bloomTintColors[NUM_MIPS];

        float lerpBloomFactor(const in float factor) {
          float mirrorFactor = 1.2 - factor;
          return mix(factor, mirrorFactor, bloomRadius);
        }

        void main() {
          gl_FragColor = texture2D(tScene, vUv);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>

          vec3 bloom = 3.0 * bloomStrength * (
            lerpBloomFactor(bloomFactors[0]) * bloomTintColors[0] * texture2D(blurTexture1, vUv).rgb +
            lerpBloomFactor(bloomFactors[1]) * bloomTintColors[1] * texture2D(blurTexture2, vUv).rgb +
            lerpBloomFactor(bloomFactors[2]) * bloomTintColors[2] * texture2D(blurTexture3, vUv).rgb +
            lerpBloomFactor(bloomFactors[3]) * bloomTintColors[3] * texture2D(blurTexture4, vUv).rgb +
            lerpBloomFactor(bloomFactors[4]) * bloomTintColors[4] * texture2D(blurTexture5, vUv).rgb
          );

          gl_FragColor = vec4(clamp(gl_FragColor.rgb, 0.0, 1.0) + bloom, 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false,
      toneMapped: true,
    });

    this.quad = new FullScreenQuad(this.finalMaterial);
  }

  override render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
    deltaTime: number,
    maskActive: boolean
  ): void {
    if (!this.renderToScreen) {
      super.render(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
      return;
    }

    renderer.getClearColor(this.savedClearColor);
    const oldClearAlpha = renderer.getClearAlpha();
    const oldAutoClear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setClearColor(this.clearColor, 0);

    if (maskActive) renderer.state.buffers.stencil.setTest(false);

    // 1. Extract bright areas
    this.materialHighPassFilter.uniforms.tDiffuse.value = readBuffer.texture;
    this.materialHighPassFilter.uniforms.luminosityThreshold.value = this.threshold;
    this.quad.material = this.materialHighPassFilter;
    renderer.setRenderTarget(this.renderTargetBright);
    renderer.clear();
    this.quad.render(renderer);

    // 2. Blur all mips progressively
    let inputRenderTarget = this.renderTargetBright;
    for (let i = 0; i < this.nMips; i++) {
      const blurMaterial = this.separableBlurMaterials[i];
      this.quad.material = blurMaterial;

      blurMaterial.uniforms.colorTexture.value = inputRenderTarget.texture;
      blurMaterial.uniforms.direction.value = BLUR_DIRECTION_X;
      renderer.setRenderTarget(this.renderTargetsHorizontal[i]);
      renderer.clear();
      this.quad.render(renderer);

      blurMaterial.uniforms.colorTexture.value = this.renderTargetsHorizontal[i].texture;
      blurMaterial.uniforms.direction.value = BLUR_DIRECTION_Y;
      renderer.setRenderTarget(this.renderTargetsVertical[i]);
      renderer.clear();
      this.quad.render(renderer);

      inputRenderTarget = this.renderTargetsVertical[i];
    }

    // 3. Tone-map scene and additively composite bloom mips directly to screen
    this.finalMaterial.uniforms.tScene.value = readBuffer.texture;
    this.finalMaterial.uniforms.bloomStrength.value = this.strength;
    this.finalMaterial.uniforms.bloomRadius.value = this.radius;
    this.finalMaterial.uniforms.bloomTintColors.value = this.bloomTintColors;
    this.quad.material = this.finalMaterial;

    if (maskActive) renderer.state.buffers.stencil.setTest(true);

    renderer.setRenderTarget(null);
    renderer.clear();
    this.quad.render(renderer);

    renderer.setClearColor(this.savedClearColor, oldClearAlpha);
    renderer.autoClear = oldAutoClear;
  }

  override dispose(): void {
    this.finalMaterial.dispose();
    super.dispose();
  }
}
