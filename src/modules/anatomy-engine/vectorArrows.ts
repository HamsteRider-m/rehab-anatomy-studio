import * as THREE from 'three';
import type { VectorArrowSpec } from './types';

/** Plan A mineral pigment tones (zero specular glare). */
const TONE_HEX: Record<VectorArrowSpec['tone'], number> = {
  primary: 0xc26f61, // Bengara terracotta
  accent: 0x6b849e,  // Ainezumi slate blue
  warning: 0xb89362, // Karecha ochre
};

let sharedArrowGradientMap: THREE.DataTexture | null = null;

function getArrowGradientMap(): THREE.DataTexture {
  if (!sharedArrowGradientMap) {
    const data = new Uint8Array([
      226, 226, 226, 255,
      255, 255, 255, 255,
    ]);
    const tex = new THREE.DataTexture(data, 2, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    sharedArrowGradientMap = tex;
  }
  return sharedArrowGradientMap;
}

function makeArrowMaterial(tone: VectorArrowSpec['tone']): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color: TONE_HEX[tone],
    gradientMap: getArrowGradientMap(),
    transparent: false,
    opacity: 1,
    depthTest: true,
  });
}

function buildLinearArrow(spec: VectorArrowSpec): THREE.Group {
  const group = new THREE.Group();
  const start = new THREE.Vector3(...spec.origin);
  const end = new THREE.Vector3(...spec.axisOrEnd);
  const dir = new THREE.Vector3().subVectors(end, start);
  const length = dir.length();
  if (length < 0.01) return group;

  const unitDir = dir.clone().normalize();
  const headLen = Math.min(0.048, length * 0.34);
  const shaftLen = Math.max(0.01, length - headLen);
  const shaftRadius = 0.0065;
  const headRadius = 0.016;
  const mat = makeArrowMaterial(spec.tone);

  // Origin anchor sphere
  const anchor = new THREE.Mesh(new THREE.SphereGeometry(0.009, 14, 14), mat);
  anchor.position.copy(start);
  group.add(anchor);

  // Shaft cylinder
  const shaftGeo = new THREE.CylinderGeometry(shaftRadius, shaftRadius, shaftLen, 14);
  const shaft = new THREE.Mesh(shaftGeo, mat);
  const shaftMid = start.clone().addScaledVector(unitDir, shaftLen * 0.5);
  shaft.position.copy(shaftMid);
  shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), unitDir);
  group.add(shaft);

  // Cone arrowhead
  const coneGeo = new THREE.ConeGeometry(headRadius, headLen, 18);
  const cone = new THREE.Mesh(coneGeo, mat);
  const coneMid = start.clone().addScaledVector(unitDir, shaftLen + headLen * 0.5);
  cone.position.copy(coneMid);
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), unitDir);
  group.add(cone);

  return group;
}

function buildArcArrow(spec: VectorArrowSpec): THREE.Group {
  const group = new THREE.Group();
  const center = new THREE.Vector3(...spec.origin);
  const axis = new THREE.Vector3(...spec.axisOrEnd).normalize();
  const startRad = new THREE.Vector3(...(spec.startRadial ?? [0.12, 0, 0]));
  // Ensure radial is orthogonal to axis
  startRad.addScaledVector(axis, -startRad.dot(axis));
  const radius = startRad.length();
  if (radius < 0.015) return group;

  const sweepRad = THREE.MathUtils.degToRad(spec.sweepDeg ?? 95);
  const segments = 28;
  const points: THREE.Vector3[] = [];
  const q = new THREE.Quaternion();

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    q.setFromAxisAngle(axis, sweepRad * t);
    const pt = startRad.clone().applyQuaternion(q).add(center);
    points.push(pt);
  }

  const mat = makeArrowMaterial(spec.tone);

  // Curved tube body
  const curve = new THREE.CatmullRomCurve3(points);
  const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.006, 12, false);
  const tube = new THREE.Mesh(tubeGeo, mat);
  group.add(tube);

  // Tangent arrowhead at arc end
  const lastPt = points[points.length - 1];
  const prevPt = points[points.length - 2];
  const tangent = new THREE.Vector3().subVectors(lastPt, prevPt).normalize();
  const coneGeo = new THREE.ConeGeometry(0.0165, 0.044, 18);
  const cone = new THREE.Mesh(coneGeo, mat);
  cone.position.copy(lastPt).addScaledVector(tangent, 0.014);
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
  group.add(cone);

  // Subtle matte joint axis reference pin
  const axisMat = new THREE.MeshBasicMaterial({
    color: TONE_HEX[spec.tone],
    transparent: true,
    opacity: 0.36,
  });
  const pinLen = Math.min(0.14, radius * 1.1);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0024, 0.0024, pinLen, 10), axisMat);
  pin.position.copy(center);
  pin.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
  group.add(pin);

  return group;
}

/**
 * Build a Three.js Group containing all 3D biomechanics vector arrows
 * (linear force vectors and rotational arc cues).
 */
export function buildVectorArrowsGroup(specs: VectorArrowSpec[]): THREE.Group {
  const root = new THREE.Group();
  root.name = 'biomechanics_vector_arrows';
  for (const spec of specs) {
    const sub = spec.kind === 'arc' ? buildArcArrow(spec) : buildLinearArrow(spec);
    sub.name = `arrow_${spec.id}`;
    root.add(sub);
  }
  return root;
}
