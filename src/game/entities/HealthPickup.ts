import * as THREE from 'three';
import { Entity } from './Entity';

export class HealthPickup extends Entity {
  private remaining = 18;

  constructor(scene: THREE.Scene, position: THREE.Vector3) {
    super(scene, position);
    this.position.y = 0.65;
    this.mesh = this.createMesh();
    this.mesh.position.copy(this.position);
    this.addToScene();
  }

  protected createMesh(): THREE.Object3D {
    const group = new THREE.Group();
    const green = new THREE.MeshBasicMaterial({ color: 0x30ffa1, toneMapped: false });
    const white = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    group.add(
      new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.055, 6, 20), green),
      new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.62, 0.16), white),
      new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.16), white)
    );
    return group;
  }

  public update(deltaTime: number): void {
    this.remaining -= deltaTime;
    this.isActive = this.remaining > 0;
    this.mesh.rotation.y += deltaTime * 1.7;
    this.mesh.position.y = this.position.y + 0.1 * Math.sin(this.remaining * 4);
    this.mesh.scale.setScalar(Math.min(1, Math.max(0, this.remaining)));
  }
}
