import type { ArenaId } from '@/config/loadout';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GAME_CONFIG } from '@/config/gameConfig';
import { ThemeType } from '@/config/themeConfig';
import { ProceduralTextures } from '../utils/ProceduralTextures';
import { setVertexColor } from '../utils/setVertexColor';

function createEmissiveInstanceMaterial(
  params: THREE.MeshStandardMaterialParameters
): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    ...params,
    color: 0xffffff,
    emissive: 0xffffff,
  });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n#ifdef USE_COLOR\ntotalEmissiveRadiance *= vColor;\n#endif'
    );
  };
  material.customProgramCacheKey = () => 'emissive-vcolor';
  return material;
}

export class Arena {
  private scene: THREE.Scene;
  private theme: ThemeType;
  private readonly SIZE = GAME_CONFIG.ARENA.SIZE;
  private readonly WALL_HEIGHT = GAME_CONFIG.ARENA.WALL_HEIGHT;
  private readonly invisibleColliderMaterial = new THREE.MeshBasicMaterial({
    visible: false,
  });

  constructor(scene: THREE.Scene, theme: ThemeType = 'DEFAULT', private readonly arena: ArenaId = 'yard') {
    this.scene = scene;
    this.theme = theme;
  }

  public build(): void {
    this.createFloor();
    this.createWalls();
    this.createObstacles();

    // Add Christmas decorations for the Christmas theme
    if (this.theme === 'CHRISTMAS') {
      this.createChristmasDecorations();
    }
  }

  private createFloor(): void {
    const isChristmas = this.theme === 'CHRISTMAS';

    const { map, normalMap } = isChristmas
      ? ProceduralTextures.createSnowTexture()
      : ProceduralTextures.createFloorTexture();

    const geometry = new THREE.PlaneGeometry(this.SIZE, this.SIZE);
    const material = new THREE.MeshStandardMaterial({
      map: map,
      normalMap: normalMap,
      normalScale: new THREE.Vector2(isChristmas ? 0.3 : 0.5, isChristmas ? 0.3 : 0.5),
      roughness: isChristmas ? 0.9 : 0.8,
      metalness: isChristmas ? 0.0 : 0.2,
    });

    const floor = new THREE.Mesh(geometry, material);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floor.userData.type = 'floor';
    floor.userData.collidable = true; // Floor triggers explosions

    this.scene.add(floor);
  }

  private createWalls(): void {
    const { map, normalMap } = ProceduralTextures.createWallTexture();

    const wallMaterial = new THREE.MeshStandardMaterial({
      map: map,
      normalMap: normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.7,
      metalness: 0.1,
    });

    const positions = [
      { x: 0, z: -this.SIZE / 2, rotY: 0 }, // North
      { x: 0, z: this.SIZE / 2, rotY: Math.PI }, // South
      { x: -this.SIZE / 2, z: 0, rotY: Math.PI / 2 }, // West
      { x: this.SIZE / 2, z: 0, rotY: -Math.PI / 2 }, // East
    ];

    const wallGeometry = new THREE.BoxGeometry(this.SIZE, this.WALL_HEIGHT, 1);
    const walls = new THREE.InstancedMesh(wallGeometry, wallMaterial, positions.length);
    const matrix = new THREE.Matrix4();

    positions.forEach((pos, index) => {
      matrix.makeRotationY(pos.rotY).setPosition(pos.x, this.WALL_HEIGHT / 2, pos.z);
      walls.setMatrixAt(index, matrix);

      const collider = new THREE.Mesh(wallGeometry, this.invisibleColliderMaterial);
      collider.position.set(pos.x, this.WALL_HEIGHT / 2, pos.z);
      collider.rotation.y = pos.rotY;
      collider.userData.type = 'wall';
      collider.userData.collidable = true;
      this.scene.add(collider);
    });

    walls.castShadow = true;
    walls.receiveShadow = true;
    walls.computeBoundingSphere();
    this.scene.add(walls);
  }

  private createObstacles(): void {
    const isChristmas = this.theme === 'CHRISTMAS';

    let obstacleMaterial: THREE.MeshStandardMaterial;

    if (isChristmas) {
      // Wooden crates for Christmas theme
      const { map, normalMap } = ProceduralTextures.createWoodCrateTexture();
      obstacleMaterial = new THREE.MeshStandardMaterial({
        map: map,
        normalMap: normalMap,
        normalScale: new THREE.Vector2(1, 1),
        roughness: 0.8,
        metalness: 0.0,
      });
    } else {
      // Metal crates for default theme
      const { map, normalMap, emissiveMap } = ProceduralTextures.createMetalTexture();
      obstacleMaterial = new THREE.MeshStandardMaterial({
        map: map,
        normalMap: normalMap,
        normalScale: new THREE.Vector2(1, 1),
        emissiveMap: emissiveMap,
        emissive: new THREE.Color(0xff4400),
        emissiveIntensity: 0.5,
        roughness: 0.4,
        metalness: 0.6,
      });
    }

    // Two obstacle types:
    // - Cover walls: 1 wide x 3.5 tall x 4 deep (hide behind)
    // - Jump platforms: 4 wide x 0.8 tall x 4 deep (jump on top)
    // Note: Player jump height is ~1.07 units (v²/2g = 8²/60), so 0.8 allows comfortable landing
    const yard = [
      // Cover walls (tall, thin)
      { x: 10, z: 5, width: 1, height: 3.5, depth: 4 },
      { x: -8, z: -6, width: 1, height: 3.5, depth: 4 },
      { x: -3, z: 0, width: 1, height: 3.5, depth: 4 },
      { x: -12, z: 8, width: 1, height: 3.5, depth: 4 },
      { x: 8, z: -10, width: 4, height: 3.5, depth: 1 }, // Rotated cover
      // Jump platforms (low, wide)
      { x: 3, z: 0, width: 4, height: 0.8, depth: 4 },
      { x: -5, z: 12, width: 4, height: 0.8, depth: 4 },
      { x: 8, z: -5, width: 4, height: 0.8, depth: 4 },
      { x: -10, z: -10, width: 4, height: 0.8, depth: 4 },
      { x: 12, z: 12, width: 4, height: 0.8, depth: 4 },
    ];

    const obstacleData = this.arena === 'yard' ? yard : this.alternateCover();
    if (this.arena === 'crossfire') obstacleMaterial.color.setHex(0x70deee);
    if (this.arena === 'spire') obstacleMaterial.color.setHex(0xf4a1eb);
    const visualGeometries: THREE.BufferGeometry[] = [];

    obstacleData.forEach((data) => {
      const colliderGeometry = new THREE.BoxGeometry(data.width, data.height, data.depth);
      const collider = new THREE.Mesh(colliderGeometry, this.invisibleColliderMaterial);
      collider.position.set(data.x, data.height / 2, data.z);
      collider.userData.type = 'obstacle';
      collider.userData.collidable = true;
      this.scene.add(collider);

      const visualGeometry = colliderGeometry.clone();
      visualGeometry.translate(data.x, data.height / 2, data.z);
      visualGeometries.push(visualGeometry);
    });

    const mergedObstacles = mergeGeometries(visualGeometries, false);
    visualGeometries.forEach((g) => g.dispose());

    if (mergedObstacles) {
      const obstaclesMesh = new THREE.Mesh(mergedObstacles, obstacleMaterial);
      obstaclesMesh.castShadow = true;
      obstaclesMesh.receiveShadow = true;
      this.scene.add(obstaclesMesh);
    }
  }

  private alternateCover() {
    const blocks = [];
    for (const x of [-1, 1]) {
      for (const z of [-1, 1]) {
        if (this.arena === 'crossfire') {
          blocks.push(
            { x: x * 10, z: z * 5, width: 5, height: 2.5, depth: 1 },
            { x: x * 4, z: z * 12, width: 1, height: 3, depth: 5 },
            { x: x * 5, z: z * 4, width: 3, height: 0.8, depth: 3 },
          );
        } else {
          blocks.push(
            { x: x * 9, z: z * 9, width: 4, height: 3.4, depth: 4 },
            { x: x * 10, z: z * 4, width: 4, height: 1.9, depth: 3 },
            { x: x * 6, z: z * 3, width: 3, height: 0.95, depth: 3 },
            { x: x * 3, z: z * 11, width: 2.5, height: 2.8, depth: 3 },
          );
        }
      }
    }
    return blocks;
  }

  private createChristmasDecorations(): void {
    // Create all five Christmas trees in shared batched meshes
    this.createChristmasTrees();

    // Add presents scattered around
    this.createPresents();

    // Add candy canes around the perimeter
    this.createCandyCanes();

    // Add string lights along the walls
    this.createStringLights();
  }

  private createChristmasTrees(): void {
    const trees = [
      { x: 0, z: 0, scale: 1 },
      { x: -15, z: 15, scale: 0.6 },
      { x: 15, z: -15, scale: 0.6 },
      { x: -15, z: -15, scale: 0.5 },
      { x: 15, z: 15, scale: 0.5 },
    ];

    const treeColors = [0x1a5a1a, 0x2d6b2d, 0x228b22];
    const layerData = [
      { radius: 2.5, height: 3, y: 2.5 },
      { radius: 2.0, height: 2.5, y: 4.5 },
      { radius: 1.5, height: 2, y: 6 },
      { radius: 0.8, height: 1.5, y: 7.2 },
    ];
    const ornamentColors = [0xff0000, 0x0000ff, 0xffd700, 0xc0c0c0, 0x00ff00].map(
      (hex) => new THREE.Color(hex)
    );

    const trunks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.3, 0.4, 1, 8),
      new THREE.MeshStandardMaterial({
        color: 0x4a3728,
        roughness: 0.9,
        metalness: 0.0,
      }),
      trees.length
    );

    const stars = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.4, 0),
      new THREE.MeshStandardMaterial({
        color: 0xffd700,
        emissive: 0xffd700,
        emissiveIntensity: 0.8,
        roughness: 0.2,
        metalness: 0.8,
      }),
      trees.length
    );

    const ornamentGeometry = new THREE.SphereGeometry(0.15, 8, 8);
    const ornamentMaterial = createEmissiveInstanceMaterial({
      emissiveIntensity: 0.3,
      roughness: 0.3,
      metalness: 0.6,
    });

    const coneGeometries: THREE.BufferGeometry[] = [];
    const matrix = new THREE.Matrix4();
    const scaleVec = new THREE.Vector3();
    const starQuat = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 1, 0),
      Math.PI / 4
    );
    const identityQuat = new THREE.Quaternion();
    const posVec = new THREE.Vector3();

    trees.forEach(({ x, z, scale }, treeIndex) => {
      // Invisible collision box for spawn prevention (base of tree)
      const collisionBox = new THREE.Mesh(
        new THREE.BoxGeometry(3 * scale, 4 * scale, 3 * scale),
        this.invisibleColliderMaterial
      );
      collisionBox.position.set(x, 2 * scale, z);
      collisionBox.userData.type = 'obstacle';
      collisionBox.userData.collidable = true;
      this.scene.add(collisionBox);

      // Trunk instance
      posVec.set(x, 0.5 * scale, z);
      scaleVec.setScalar(scale);
      matrix.compose(posVec, identityQuat, scaleVec);
      trunks.setMatrixAt(treeIndex, matrix);

      // Tree layers (cones)
      layerData.forEach((layer, i) => {
        const coneGeometry = new THREE.ConeGeometry(
          layer.radius * scale,
          layer.height * scale,
          12
        );
        coneGeometry.translate(x, layer.y * scale, z);
        setVertexColor(coneGeometry, treeColors[i % treeColors.length]);
        coneGeometries.push(coneGeometry);
      });

      // Star instance
      posVec.set(x, 8.2 * scale, z);
      matrix.compose(posVec, starQuat, scaleVec);
      stars.setMatrixAt(treeIndex, matrix);

      // One batch per tree lets the renderer cull ornaments outside the view.
      const ornamentCount = Math.floor(20 * scale);
      const ornaments = new THREE.InstancedMesh(ornamentGeometry, ornamentMaterial, ornamentCount);
      for (let i = 0; i < ornamentCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const layerIndex = Math.floor(Math.random() * layerData.length);
        const layer = layerData[layerIndex];
        const radiusAtHeight = layer.radius * 0.7 * scale;

        posVec.set(
          x + Math.cos(angle) * radiusAtHeight,
          layer.y * scale - Math.random() * layer.height * 0.3 * scale,
          z + Math.sin(angle) * radiusAtHeight
        );
        matrix.compose(posVec, identityQuat, scaleVec);
        ornaments.setMatrixAt(i, matrix);
        ornaments.setColorAt(i, ornamentColors[i % ornamentColors.length]);
      }

      this.scene.add(ornaments);

      // Point light at the top for glow effect
      const treeLight = new THREE.PointLight(0xffd700, 2 * scale, 10 * scale);
      treeLight.position.set(x, 8 * scale, z);
      this.scene.add(treeLight);
    });

    trunks.castShadow = true;
    trunks.receiveShadow = true;
    trunks.computeBoundingSphere();
    this.scene.add(trunks);

    const mergedCones = mergeGeometries(coneGeometries, false);
    coneGeometries.forEach((g) => g.dispose());
    if (mergedCones) {
      const conesMesh = new THREE.Mesh(
        mergedCones,
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          vertexColors: true,
          roughness: 0.8,
          metalness: 0.0,
        })
      );
      conesMesh.castShadow = true;
      conesMesh.receiveShadow = true;
      this.scene.add(conesMesh);
    }

    stars.computeBoundingSphere();
    this.scene.add(stars);
  }

  private createPresents(): void {
    const presentColors = [
      { box: 0xff0000, ribbon: 0xffd700 }, // Red with gold
      { box: 0x00aa00, ribbon: 0xff0000 }, // Green with red
      { box: 0x0066cc, ribbon: 0xc0c0c0 }, // Blue with silver
      { box: 0xffd700, ribbon: 0xff0000 }, // Gold with red
      { box: 0x8b008b, ribbon: 0xffd700 }, // Purple with gold
    ];

    // Cluster presents around the center tree
    const presentPositions = [
      { x: 2, z: 1, size: 0.8 },
      { x: -1.5, z: 2, size: 0.6 },
      { x: 1, z: -2, size: 0.7 },
      { x: -2, z: -1, size: 0.5 },
      { x: 2.5, z: -0.5, size: 0.9 },
      { x: -1, z: 1.5, size: 0.5 },
    ];

    const boxes = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 0.8, 1),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.5,
        metalness: 0.1,
      }),
      presentPositions.length
    );

    const ribbonGeometries: THREE.BufferGeometry[] = [];
    const presentMatrix = new THREE.Matrix4();
    const partMatrix = new THREE.Matrix4();
    const scaleVec = new THREE.Vector3();
    const posVec = new THREE.Vector3();
    const rotQuat = new THREE.Quaternion();
    const yAxis = new THREE.Vector3(0, 1, 0);
    const boxColor = new THREE.Color();

    presentPositions.forEach((pos, i) => {
      const colors = presentColors[i % presentColors.length];
      const rotY = Math.random() * Math.PI * 2;
      const { x, z, size } = pos;

      rotQuat.setFromAxisAngle(yAxis, rotY);
      posVec.set(x, size * 0.4, z);
      scaleVec.setScalar(size);
      partMatrix.compose(posVec, rotQuat, scaleVec);
      boxes.setMatrixAt(i, partMatrix);
      boxes.setColorAt(i, boxColor.setHex(colors.box));

      presentMatrix.makeRotationY(rotY).setPosition(x, 0, z);

      // Ribbon (horizontal)
      const ribbonH = new THREE.BoxGeometry(size * 1.02, size * 0.15, size * 0.15);
      partMatrix.makeTranslation(0, size * 0.4, 0).premultiply(presentMatrix);
      ribbonH.applyMatrix4(partMatrix);
      setVertexColor(ribbonH, colors.ribbon);
      ribbonGeometries.push(ribbonH);

      // Ribbon (vertical)
      const ribbonV = new THREE.BoxGeometry(size * 0.15, size * 0.82, size * 1.02);
      partMatrix.makeTranslation(0, size * 0.4, 0).premultiply(presentMatrix);
      ribbonV.applyMatrix4(partMatrix);
      setVertexColor(ribbonV, colors.ribbon);
      ribbonGeometries.push(ribbonV);

      // Bows on top
      const bow1 = new THREE.TorusGeometry(size * 0.15, size * 0.05, 8, 12);
      partMatrix
        .makeRotationY(Math.PI / 4)
        .setPosition(size * 0.1, size * 0.85, 0)
        .premultiply(presentMatrix);
      bow1.applyMatrix4(partMatrix);
      setVertexColor(bow1, colors.ribbon);
      ribbonGeometries.push(bow1);

      const bow2 = new THREE.TorusGeometry(size * 0.15, size * 0.05, 8, 12);
      partMatrix
        .makeRotationY(-Math.PI / 4)
        .setPosition(-size * 0.1, size * 0.85, 0)
        .premultiply(presentMatrix);
      bow2.applyMatrix4(partMatrix);
      setVertexColor(bow2, colors.ribbon);
      ribbonGeometries.push(bow2);
    });

    boxes.castShadow = true;
    boxes.receiveShadow = true;
    boxes.computeBoundingSphere();
    this.scene.add(boxes);

    const mergedRibbons = mergeGeometries(ribbonGeometries, false);
    ribbonGeometries.forEach((g) => g.dispose());
    if (mergedRibbons) {
      const ribbonsMesh = new THREE.Mesh(
        mergedRibbons,
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          vertexColors: true,
          roughness: 0.4,
          metalness: 0.3,
        })
      );
      this.scene.add(ribbonsMesh);
    }
  }

  private createCandyCanes(): void {
    // Place candy canes around the arena perimeter
    const positions = [
      { x: 18, z: 0, rotY: Math.PI / 2 },
      { x: -18, z: 0, rotY: -Math.PI / 2 },
      { x: 0, z: 18, rotY: Math.PI },
      { x: 0, z: -18, rotY: 0 },
      { x: 14, z: 14, rotY: (Math.PI * 3) / 4 },
      { x: -14, z: 14, rotY: (-Math.PI * 3) / 4 },
      { x: 14, z: -14, rotY: Math.PI / 4 },
      { x: -14, z: -14, rotY: -Math.PI / 4 },
    ];

    const stripeCount = 8;
    const stripeHeight = 0.3;
    const hookSegments = 6;
    const hookRadius = 0.4;

    // White base so per-instance color alone sets red or white
    const material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.4,
      metalness: 0.1,
    });
    const red = new THREE.Color(0xcc0000);
    const white = new THREE.Color(0xffffff);

    const stripes = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.12, 0.12, stripeHeight, 8),
      material,
      positions.length * stripeCount
    );
    const hooks = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.12, 8, 8),
      material,
      positions.length * hookSegments
    );

    const cane = new THREE.Matrix4();
    const part = new THREE.Matrix4();
    positions.forEach((pos, c) => {
      cane.makeRotationY(pos.rotY).setPosition(pos.x, 0, pos.z);

      // Straight part (alternating stripes)
      for (let i = 0; i < stripeCount; i++) {
        const index = c * stripeCount + i;
        part.makeTranslation(0, i * stripeHeight + stripeHeight / 2, 0);
        stripes.setMatrixAt(index, part.premultiply(cane));
        stripes.setColorAt(index, i % 2 === 0 ? red : white);
      }

      // Curved hook at the top (torus segment)
      for (let i = 0; i < hookSegments; i++) {
        const index = c * hookSegments + i;
        const angle = (i / hookSegments) * Math.PI;
        part.makeTranslation(
          Math.sin(angle) * hookRadius,
          stripeCount * stripeHeight + Math.cos(angle) * hookRadius,
          0
        );
        hooks.setMatrixAt(index, part.premultiply(cane));
        hooks.setColorAt(index, i % 2 === 0 ? red : white);
      }
    });

    for (const mesh of [stripes, hooks]) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      this.scene.add(mesh);
    }
  }

  private createStringLights(): void {
    // Create string lights along the top of walls
    const lightColors = [0xff0000, 0x00ff00, 0x0000ff, 0xffff00, 0xff00ff].map(
      (hex) => new THREE.Color(hex)
    );
    const lightSpacing = 3;
    const lightHeight = this.WALL_HEIGHT - 0.3;
    const halfSize = this.SIZE / 2 - 1;

    // Create lights along all four walls
    const wallConfigs = [
      { start: { x: -halfSize, z: -halfSize }, dir: { x: 1, z: 0 }, length: this.SIZE - 2 },
      { start: { x: halfSize, z: -halfSize }, dir: { x: 0, z: 1 }, length: this.SIZE - 2 },
      { start: { x: halfSize, z: halfSize }, dir: { x: -1, z: 0 }, length: this.SIZE - 2 },
      { start: { x: -halfSize, z: halfSize }, dir: { x: 0, z: -1 }, length: this.SIZE - 2 },
    ];

    const bulbGeometry = new THREE.SphereGeometry(0.1, 8, 8);
    const bulbMaterial = createEmissiveInstanceMaterial({
      emissiveIntensity: 1,
      roughness: 0.3,
      metalness: 0,
    });
    const wireGeometry = new THREE.CylinderGeometry(0.02, 0.02, lightSpacing, 4);
    const wireMaterial = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.9 });
    const matrix = new THREE.Matrix4();
    let colorIndex = 0;
    wallConfigs.forEach((config) => {
      const numLights = Math.floor(config.length / lightSpacing);
      const bulbs = new THREE.InstancedMesh(bulbGeometry, bulbMaterial, numLights + 1);
      const wires = new THREE.InstancedMesh(wireGeometry, wireMaterial, numLights);
      const alignX = Math.abs(config.dir.x) > 0;

      for (let i = 0; i <= numLights; i++) {
        const progress = i / numLights;
        const x = config.start.x + config.dir.x * config.length * progress;
        const z = config.start.z + config.dir.z * config.length * progress;

        matrix.makeTranslation(x, lightHeight, z);
        bulbs.setMatrixAt(i, matrix);
        bulbs.setColorAt(i, lightColors[colorIndex % lightColors.length]);

        if (i < numLights) {
          const nextX = config.start.x + config.dir.x * config.length * ((i + 1) / numLights);
          const nextZ = config.start.z + config.dir.z * config.length * ((i + 1) / numLights);

          if (alignX) {
            matrix.makeRotationZ(Math.PI / 2);
          } else {
            matrix.makeRotationX(Math.PI / 2);
          }
          matrix.setPosition((x + nextX) / 2, lightHeight, (z + nextZ) / 2);
          wires.setMatrixAt(i, matrix);
        }

        colorIndex++;
      }
      this.scene.add(bulbs, wires);
    });
  }
}
