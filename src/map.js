import * as THREE from 'three';
import { SURFACE_TYPES } from './config.js';

/**
 * Generates the golden-hour desert military sky dome with solar glow and horizon haze.
 */
function createSkyDome(sunDirection) {
  const skyGeo = new THREE.SphereGeometry(195, 40, 24);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: sunDirection.clone().normalize() },
      uZenithColor: { value: new THREE.Color(0x284a70) },
      uMidColor: { value: new THREE.Color(0xc49567) },
      uHorizonColor: { value: new THREE.Color(0xefc48b) },
      uSunColor: { value: new THREE.Color(0xfff3d4) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uZenithColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 4; i++) {
          v += amp * noise(p);
          p *= 2.03;
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);

        // Layered warm golden-hour gradient
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.30, h));
        col = mix(col, uZenithColor, smoothstep(0.16, 0.86, h));

        // Atmospheric haze band near horizon (uses uHorizonColor so Night/Sandstorm stay cohesive)
        float dustBand = exp(-abs(dir.y) * 8.5);
        col = mix(col, uHorizonColor * 1.04, dustBand * 0.45);

        // Soft drifting high-altitude cirrus clouds & warm sunlit undersides
        float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
        if (dir.y > 0.03) {
          vec2 cloudUv = dir.xz / (dir.y + 0.18) * 1.45;
          cloudUv.x += uTime * 0.012;
          cloudUv.y += uTime * 0.004;
          float c = fbm(cloudUv * vec2(1.0, 2.1));
          float wisps = smoothstep(0.46, 0.80, c);
          float horizonFade = smoothstep(0.03, 0.22, dir.y) * (1.0 - smoothstep(0.65, 0.98, dir.y) * 0.45);
          vec3 cloudTint = mix(vec3(0.90, 0.82, 0.72), vec3(1.0, 0.90, 0.72), pow(sunAmt, 3.0) * 0.85 + 0.15);
          col = mix(col, cloudTint, wisps * horizonFade * 0.46);
        }

        // Soft solar halo + crisp disc
        col += uSunColor * pow(sunAmt, 14.0) * 0.36;
        col += vec3(1.0, 0.96, 0.86) * pow(sunAmt, 240.0) * 1.15;

        // Subtle warm ground bounce below horizon
        if (dir.y < 0.0) {
          col = mix(uHorizonColor * 0.78, vec3(0.42, 0.34, 0.25), clamp(-dir.y * 5.0, 0.0, 1.0));
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(skyGeo, skyMat);
}

/**
 * Repeats a tiled texture proportionally across box dimensions when cloned,
 * optionally registering cloned textures for clean disposal.
 */
function makeTiledMat(baseMat, rx, ry, clonedTextures = null) {
  if (!baseMat || !baseMat.map) return baseMat;
  const mat = baseMat.clone();
  const map = baseMat.map.clone();
  map.needsUpdate = true;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(rx, ry);
  mat.map = map;
  if (clonedTextures) clonedTextures.push(map);

  if (baseMat.bumpMap) {
    const bump = baseMat.bumpMap.clone();
    bump.needsUpdate = true;
    bump.wrapS = THREE.RepeatWrapping;
    bump.wrapT = THREE.RepeatWrapping;
    bump.repeat.set(rx, ry);
    mat.bumpMap = bump;
    if (clonedTextures) clonedTextures.push(bump);
  }
  if (baseMat.roughnessMap) {
    const rough = baseMat.roughnessMap.clone();
    rough.needsUpdate = true;
    rough.wrapS = THREE.RepeatWrapping;
    rough.wrapT = THREE.RepeatWrapping;
    rough.repeat.set(rx, ry);
    mat.roughnessMap = rough;
    if (clonedTextures) clonedTextures.push(rough);
  }
  return mat;
}

/**
 * Builds the 80m x 80m multi-level urban military compound "OUTPOST DUSTLINE".
 */
export function buildCombatMap(scene, textureLib) {
  const mats = textureLib.materials;
  const clonedTextures = [];
  const tileMat = (baseMat, rx, ry) => makeTiledMat(baseMat, rx, ry, clonedTextures);

  const colliders = [];
  const ramps = [];
  const raycastMeshes = [];
  const minimapShapes = [];
  const animatedProps = [];
  const staticPointLights = [];
  const groundZones = [];
  let activeAtmosphere = 'dustline';

  const mapGroup = new THREE.Group();
  mapGroup.name = 'OutpostDustlineMap';
  scene.add(mapGroup);

  const bounds = { minX: -39, maxX: 39, minZ: -39, maxZ: 39 };

  // ---------------------------------------------------------------------------
  // Atmosphere, Sky & Golden-Hour Lighting
  // ---------------------------------------------------------------------------
  const sunDir = new THREE.Vector3(46, 52, 28).normalize();
  const skyDome = createSkyDome(sunDir);
  mapGroup.add(skyDome);
  animatedProps.push({
    update(dt, elapsed) {
      if (skyDome.material && skyDome.material.uniforms?.uTime) {
        skyDome.material.uniforms.uTime.value = elapsed;
      }
    },
  });

  scene.background = new THREE.Color(0xdcb486);
  scene.fog = new THREE.FogExp2(0xd8b184, 0.0068);

  const hemiLight = new THREE.HemisphereLight(0xfce2b8, 0x876c4e, 1.15);
  mapGroup.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffe1b5, 2.4);
  sunLight.position.set(46, 52, 28);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 155;
  sunLight.shadow.camera.left = -48;
  sunLight.shadow.camera.right = 48;
  sunLight.shadow.camera.top = 48;
  sunLight.shadow.camera.bottom = -48;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.03;
  mapGroup.add(sunLight);

  // Cool sky fill light from opposite side for crisp shadowed silhouettes
  const fillLight = new THREE.DirectionalLight(0x95bee6, 0.68);
  fillLight.position.set(-40, 22, -32);
  mapGroup.add(fillLight);

  // ---------------------------------------------------------------------------
  // Shared Geometry & Physics Helpers (Single Source of Truth)
  // ---------------------------------------------------------------------------
  function addBox({
    cx,
    cy,
    cz,
    w,
    h,
    d,
    material,
    surface = SURFACE_TYPES.CONCRETE,
    tag = 'prop',
    castShadow = true,
    receiveShadow = true,
    collide = true,
    raycast = true,
    noStand = false,
    minimap = null,
    rotY = 0,
  }) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(cx, cy, cz);
    if (rotY !== 0) mesh.rotation.y = rotY;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    mesh.userData.surface = surface;
    mesh.userData.tag = tag;
    mapGroup.add(mesh);

    if (raycast) raycastMeshes.push(mesh);

    if (collide && rotY !== 0) {
      console.warn(`[map.js] Skipping AABB collider for rotated box "${tag}" (rotY=${rotY})`);
    } else if (collide) {
      colliders.push({
        minX: cx - w * 0.5,
        maxX: cx + w * 0.5,
        minY: cy - h * 0.5,
        maxY: cy + h * 0.5,
        minZ: cz - d * 0.5,
        maxZ: cz + d * 0.5,
        surface,
        tag,
        noStand,
      });
    }

    if (minimap) {
      minimapShapes.push({
        x: cx,
        z: cz,
        w,
        d,
        color: minimap.color,
        type: minimap.type,
      });
    }
    return mesh;
  }

  function addSlab({
    minX,
    maxX,
    minY,
    maxY,
    minZ,
    maxZ,
    material,
    surface = SURFACE_TYPES.CONCRETE,
    tag = 'structure',
    castShadow = true,
    receiveShadow = true,
    collide = true,
    raycast = true,
    noStand = false,
    minimap = null,
  }) {
    return addBox({
      cx: (minX + maxX) * 0.5,
      cy: (minY + maxY) * 0.5,
      cz: (minZ + maxZ) * 0.5,
      w: maxX - minX,
      h: maxY - minY,
      d: maxZ - minZ,
      material,
      surface,
      tag,
      castShadow,
      receiveShadow,
      collide,
      raycast,
      noStand,
      minimap,
    });
  }

  function addGroundPatch(minX, maxX, minZ, maxZ, y, material, surface, tileX = 4, tileZ = 4) {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const geo = new THREE.PlaneGeometry(w, d);
    geo.rotateX(-Math.PI / 2);
    const mat = tileMat(material, tileX, tileZ);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((minX + maxX) * 0.5, y, (minZ + maxZ) * 0.5);
    mesh.receiveShadow = true;
    mesh.userData.surface = surface;
    mapGroup.add(mesh);
    raycastMeshes.push(mesh);
    groundZones.push({ minX, maxX, minZ, maxZ, surface });
    return mesh;
  }

  function addWalkableRamp({
    minX,
    maxX,
    minZ,
    maxZ,
    axis,
    startY,
    endY,
    dir,
    material,
    surface = SURFACE_TYPES.CONCRETE,
    tag = 'ramp',
    railSides = true,
    stepped = true,
    solidUnder = true,
    minimapColor = '#7d786b',
  }) {
    const deckThickness = 0.24;
    ramps.push({
      minX,
      maxX,
      minZ,
      maxZ,
      axis,
      startY,
      endY,
      dir,
      surface,
      tag,
      solidUnder,
      thickness: deckThickness,
    });

    const w = maxX - minX;
    const d = maxZ - minZ;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const run = axis === 'x' ? w : d;
    const rise = endY - startY;
    const slopeLen = Math.sqrt(run * run + rise * rise);
    const angle = Math.atan2(rise, run);

    const rampMesh = new THREE.Mesh(
      new THREE.BoxGeometry(axis === 'x' ? slopeLen : w, deckThickness, axis === 'z' ? slopeLen : d),
      material
    );
    const midY = (startY + endY) * 0.5 - deckThickness * 0.48;
    rampMesh.position.set(cx, midY, cz);
    if (axis === 'x') {
      rampMesh.rotation.z = dir === 1 ? angle : -angle;
    } else {
      rampMesh.rotation.x = dir === 1 ? -angle : angle;
    }
    rampMesh.castShadow = true;
    rampMesh.receiveShadow = true;
    rampMesh.userData.surface = surface;
    rampMesh.userData.tag = tag;
    mapGroup.add(rampMesh);
    raycastMeshes.push(rampMesh);

    // Subtle visual treads + safety stripes
    if (stepped) {
      const steps = Math.max(8, Math.round(run / 0.55));
      for (let i = 0; i < steps; i++) {
        const t = (i + 0.5) / steps;
        const sH = startY + rise * t;
        const treadGeo = new THREE.BoxGeometry(
          axis === 'x' ? run / steps : w - 0.04,
          0.04,
          axis === 'z' ? run / steps : d - 0.04
        );
        const treadMat = (i === 0 || i === steps - 1) ? mats.tarmacMarking : mats.metalDark;
        const tread = new THREE.Mesh(treadGeo, treadMat);
        if (axis === 'x') {
          const px = dir === 1 ? minX + run * t : maxX - run * t;
          tread.position.set(px, sH - 0.015, cz);
        } else {
          const pz = dir === 1 ? minZ + run * t : maxZ - run * t;
          tread.position.set(cx, sH - 0.015, pz);
        }
        tread.receiveShadow = true;
        mapGroup.add(tread);
      }
    }

    // Stepped underside support slices strictly below slope so side entry is blocked
    // without interfering with players walking on top of the ramp.
    if (solidUnder) {
      const slices = 5;
      for (let i = 0; i < slices; i++) {
        const t0 = i / slices;
        const t1 = (i + 1) / slices;
        const sliceTop = startY + rise * ((t0 + t1) * 0.5) - 0.24;
        if (sliceTop < 0.7) continue;

        let sMinX = minX;
        let sMaxX = maxX;
        let sMinZ = minZ;
        let sMaxZ = maxZ;
        if (axis === 'x') {
          if (dir === 1) {
            sMinX = minX + run * t0;
            sMaxX = minX + run * t1;
          } else {
            sMaxX = maxX - run * t0;
            sMinX = maxX - run * t1;
          }
        } else {
          if (dir === 1) {
            sMinZ = minZ + run * t0;
            sMaxZ = minZ + run * t1;
          } else {
            sMaxZ = maxZ - run * t0;
            sMinZ = maxZ - run * t1;
          }
        }
        addSlab({
          minX: sMinX,
          maxX: sMaxX,
          minY: 0,
          maxY: sliceTop,
          minZ: sMinZ,
          maxZ: sMaxZ,
          material: surface === SURFACE_TYPES.METAL ? mats.metalDark : mats.concreteDark,
          surface,
          tag: `${tag}_support`,
          noStand: true,
        });
      }
    }

    // Side guardrails (visual + side containment colliders ONLY on open flanks, never entry/exit!)
    if (railSides) {
      const railH = 0.92;
      const railGeoLen = slopeLen;
      const railPositions = axis === 'x'
        ? [minZ + 0.08, maxZ - 0.08]
        : [minX + 0.08, maxX - 0.08];

      railPositions.forEach((coord) => {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(
            axis === 'x' ? railGeoLen : 0.08,
            0.07,
            axis === 'z' ? railGeoLen : 0.08
          ),
          mats.metalDark
        );
        if (axis === 'x') {
          rail.position.set(cx, (startY + endY) * 0.5 + railH, coord);
          rail.rotation.z = dir === 1 ? angle : -angle;
        } else {
          rail.position.set(coord, (startY + endY) * 0.5 + railH, cz);
          rail.rotation.x = dir === 1 ? -angle : angle;
        }
        rail.castShadow = true;
        mapGroup.add(rail);

        // Vertical stanchions
        const posts = 4;
        for (let p = 0; p < posts; p++) {
          const tp = p / (posts - 1);
          const py = startY + rise * tp;
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, railH, 0.08), mats.metalDark);
          if (axis === 'x') {
            const px = dir === 1 ? minX + run * tp : maxX - run * tp;
            post.position.set(px, py + railH * 0.5, coord);
          } else {
            const pz = dir === 1 ? minZ + run * tp : maxZ - run * tp;
            post.position.set(coord, py + railH * 0.5, pz);
          }
          post.castShadow = true;
          mapGroup.add(post);
        }
      });
    }

    minimapShapes.push({
      x: cx,
      z: cz,
      w,
      d,
      color: minimapColor,
      type: 'ramp',
    });
  }

  function addSteelColumn(x, z, baseY, height, thickness = 0.28) {
    addBox({
      cx: x,
      cy: baseY + height * 0.5,
      cz: z,
      w: thickness,
      h: height,
      d: thickness,
      material: mats.metalDark,
      surface: SURFACE_TYPES.METAL,
      tag: 'column',
    });
  }

  function addShippingContainer({
    cx,
    cz,
    length = 6.2,
    width = 2.6,
    height = 2.7,
    axis = 'x',
    material,
    openThrough = false,
    minimapColor = '#7d4438',
    baseY = 0,
  }) {
    const w = axis === 'x' ? length : width;
    const d = axis === 'x' ? width : length;
    const minX = cx - w * 0.5;
    const maxX = cx + w * 0.5;
    const minZ = cz - d * 0.5;
    const maxZ = cz + d * 0.5;

    if (openThrough) {
      const wallT = 0.16;
      // Floor
      addSlab({
        minX,
        maxX,
        minY: baseY,
        maxY: baseY + 0.08,
        minZ,
        maxZ,
        material: mats.metalDark,
        surface: SURFACE_TYPES.METAL,
        tag: 'container_floor',
      });
      // Ceiling
      addSlab({
        minX,
        maxX,
        minY: baseY + height - 0.16,
        maxY: baseY + height,
        minZ,
        maxZ,
        material,
        surface: SURFACE_TYPES.METAL,
        tag: 'container_roof',
      });
      // Side walls
      if (axis === 'x') {
        addSlab({
          minX,
          maxX,
          minY: baseY,
          maxY: baseY + height,
          minZ,
          maxZ: minZ + wallT,
          material,
          surface: SURFACE_TYPES.METAL,
          tag: 'container_wall',
        });
        addSlab({
          minX,
          maxX,
          minY: baseY,
          maxY: baseY + height,
          minZ: maxZ - wallT,
          maxZ,
          material,
          surface: SURFACE_TYPES.METAL,
          tag: 'container_wall',
        });
      } else {
        addSlab({
          minX,
          maxX: minX + wallT,
          minY: baseY,
          maxY: baseY + height,
          minZ,
          maxZ,
          material,
          surface: SURFACE_TYPES.METAL,
          tag: 'container_wall',
        });
        addSlab({
          minX: maxX - wallT,
          maxX,
          minY: baseY,
          maxY: baseY + height,
          minZ,
          maxZ,
          material,
          surface: SURFACE_TYPES.METAL,
          tag: 'container_wall',
        });
      }
    } else {
      addBox({
        cx,
        cy: baseY + height * 0.5,
        cz,
        w,
        h: height,
        d,
        material,
        surface: SURFACE_TYPES.METAL,
        tag: 'container',
      });
    }

    // Structural ISO frame corner beams (visual detail only)
    const beamMat = mats.metalDark;
    const cornerGeo = new THREE.BoxGeometry(0.18, height + 0.06, 0.18);
    [
      [minX + 0.07, minZ + 0.07],
      [maxX - 0.07, minZ + 0.07],
      [minX + 0.07, maxZ - 0.07],
      [maxX - 0.07, maxZ - 0.07],
    ].forEach(([px, pz]) => {
      const post = new THREE.Mesh(cornerGeo, beamMat);
      post.position.set(px, baseY + height * 0.5, pz);
      post.castShadow = true;
      mapGroup.add(post);
    });

    // Ribbed top/bottom rails
    [baseY + 0.08, baseY + height - 0.06].forEach((ry) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.1, d + 0.06), beamMat);
      rail.position.set(cx, ry, cz);
      if (openThrough && ry < baseY + 1) return;
      mapGroup.add(rail);
    });

    // End doors / locking bar detail on closed containers
    if (!openThrough) {
      const barGeo = new THREE.CylinderGeometry(0.025, 0.025, height - 0.3, 6);
      [-0.35, 0.35].forEach((off) => {
        [1, -1].forEach((endDir) => {
          const bar = new THREE.Mesh(barGeo, mats.chrome);
          if (axis === 'x') {
            bar.position.set(cx + endDir * (w * 0.5 + 0.03), baseY + height * 0.5, cz + off);
          } else {
            bar.position.set(cx + off, baseY + height * 0.5, cz + endDir * (d * 0.5 + 0.03));
          }
          mapGroup.add(bar);
        });
      });
    }

    minimapShapes.push({
      x: cx,
      z: cz,
      w,
      d,
      color: minimapColor,
      type: openThrough ? 'container_open' : 'container',
    });
  }

  function addJerseyBarrier(cx, cz, axis = 'x', length = 2.8, baseY = 0) {
    const w = axis === 'x' ? length : 0.68;
    const d = axis === 'x' ? 0.68 : length;
    const h = 1.06;

    // Main barrier mesh + raycast (collision extended to top of upper cap)
    addBox({
      cx,
      cy: baseY + h * 0.5,
      cz,
      w,
      h,
      d,
      material: mats.concrete,
      surface: SURFACE_TYPES.CONCRETE,
      tag: 'barrier',
      collide: false,
      minimap: { color: '#9c9689', type: 'barrier' },
    });
    colliders.push({
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minY: baseY,
      maxY: baseY + h + 0.11,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
      surface: SURFACE_TYPES.CONCRETE,
      tag: 'barrier',
      noStand: false,
    });

    // Tapered upper cap (raycast-enabled!) + yellow hazard stripes
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(
        axis === 'x' ? length - 0.04 : 0.34,
        0.18,
        axis === 'z' ? length - 0.04 : 0.34
      ),
      mats.concreteDark
    );
    cap.position.set(cx, baseY + h + 0.02, cz);
    cap.castShadow = true;
    cap.receiveShadow = true;
    cap.userData.surface = SURFACE_TYPES.CONCRETE;
    cap.userData.tag = 'barrier_cap';
    mapGroup.add(cap);
    raycastMeshes.push(cap);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(
        axis === 'x' ? length * 0.55 : 0.72,
        0.1,
        axis === 'z' ? length * 0.55 : 0.72
      ),
      mats.tarmacMarking
    );
    stripe.position.set(cx, baseY + h - 0.14, cz);
    mapGroup.add(stripe);
  }

  function addSandbagWall(cx, cz, length = 3.0, axis = 'x', baseY = 0, height = 1.02) {
    const rows = Math.max(3, Math.round(height / 0.25));
    const exactHeight = rows * 0.24 + 0.01;
    const bagDepth = 0.54;
    const w = axis === 'x' ? length : bagDepth;
    const d = axis === 'x' ? bagDepth : length;

    // Single crisp collider matching stacked burlap sandbag footprint
    colliders.push({
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minY: baseY,
      maxY: baseY + exactHeight,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
      surface: SURFACE_TYPES.DIRT,
      tag: 'sandbags',
      noStand: false,
    });

    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(w, exactHeight, d),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.set(cx, baseY + exactHeight * 0.5, cz);
    hitBox.userData.surface = SURFACE_TYPES.DIRT;
    mapGroup.add(hitBox);
    raycastMeshes.push(hitBox);

    // Visual stacked burlap sandbag layers tightly matching hitbox
    const bagLen = 0.68;
    const bagGeo = new THREE.BoxGeometry(
      axis === 'x' ? bagLen : 0.52,
      0.24,
      axis === 'z' ? bagLen : 0.52
    );

    for (let r = 0; r < rows; r++) {
      const stagger = (r % 2 === 0 ? 0 : 0.28);
      const count = Math.max(2, Math.floor((length - stagger * 0.5) / bagLen));
      for (let i = 0; i < count; i++) {
        const offset = -length * 0.5 + bagLen * 0.5 + i * bagLen + stagger * 0.35;
        if (Math.abs(offset) > length * 0.48) continue;
        const bag = new THREE.Mesh(bagGeo, mats.sandbag);
        const jitter = ((r * 7 + i * 13) % 5 - 2) * 0.01;
        if (axis === 'x') {
          bag.position.set(cx + offset, baseY + 0.13 + r * 0.24, cz + jitter);
        } else {
          bag.position.set(cx + jitter, baseY + 0.13 + r * 0.24, cz + offset);
        }
        bag.scale.set(1.02, 0.96, 1.02);
        bag.castShadow = true;
        bag.receiveShadow = true;
        mapGroup.add(bag);
      }
    }

    minimapShapes.push({
      x: cx,
      z: cz,
      w,
      d,
      color: '#a38b65',
      type: 'sandbag',
    });
  }

  function addWoodCrate(cx, cz, size = 1.15, baseY = 0, rotY = 0) {
    return addBox({
      cx,
      cy: baseY + size * 0.5,
      cz,
      w: size,
      h: size,
      d: size,
      material: mats.woodCrate,
      surface: SURFACE_TYPES.WOOD,
      tag: 'crate',
      rotY,
      minimap: rotY === 0 ? { color: '#8f6b43', type: 'crate' } : null,
    });
  }

  function addOilDrum(cx, cz, colorMat, baseY = 0) {
    const r = 0.32;
    const h = 0.94;
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 14), colorMat);
    drum.position.set(cx, baseY + h * 0.5, cz);
    drum.castShadow = true;
    drum.receiveShadow = true;
    drum.userData.surface = SURFACE_TYPES.METAL;
    mapGroup.add(drum);
    raycastMeshes.push(drum);

    // Steel rolling ribs
    [0.25, 0.5, 0.75].forEach((frac) => {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(r + 0.01, 0.018, 6, 16), mats.metalDark);
      rib.rotation.x = Math.PI / 2;
      rib.position.set(cx, baseY + h * frac, cz);
      mapGroup.add(rib);
    });

    colliders.push({
      minX: cx - r,
      maxX: cx + r,
      minY: baseY,
      maxY: baseY + h,
      minZ: cz - r,
      maxZ: cz + r,
      surface: SURFACE_TYPES.METAL,
      tag: 'drum',
      noStand: false,
    });
  }

  function addFloodlightTower(x, z, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 10.5, 8), mats.metalDark);
    pole.position.y = 5.25;
    pole.castShadow = true;
    g.add(pole);

    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 0.2), mats.metalDark);
    bar.position.set(0, 10.5, 0);
    g.add(bar);

    [-0.8, 0, 0.8].forEach((lx) => {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.32, 0.26), mats.metalDark);
      lamp.position.set(lx, 10.65, 0.18);
      lamp.rotation.x = 0.45;
      g.add(lamp);

      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 0.05), mats.emissiveWarm);
      lens.position.set(lx, 10.58, 0.31);
      lens.rotation.x = 0.45;
      g.add(lens);
    });
    mapGroup.add(g);
  }

  // ---------------------------------------------------------------------------
  // 1. Ground Terrain, Roads, Plaza & Tarmac Markings
  // ---------------------------------------------------------------------------
  const outerDirt = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    tileMat(mats.dirt, 28, 28)
  );
  outerDirt.rotation.x = -Math.PI / 2;
  outerDirt.position.y = -0.02;
  outerDirt.receiveShadow = true;
  outerDirt.userData.surface = SURFACE_TYPES.DIRT;
  mapGroup.add(outerDirt);
  raycastMeshes.push(outerDirt);

  // Main compound concrete foundation (slightly raised at y=0)
  addGroundPatch(-34, 34, -36, 36, 0.0, mats.concrete, SURFACE_TYPES.CONCRETE, 14, 14);
  // Central asphalt crossroads
  addGroundPatch(-7.5, 7.5, -36, 36, 0.008, mats.asphalt, SURFACE_TYPES.CONCRETE, 3, 14);
  addGroundPatch(-36, 36, -6.5, 6.5, 0.008, mats.asphalt, SURFACE_TYPES.CONCRETE, 14, 3);
  // Inner concrete courtyard pad
  addGroundPatch(-15.5, 15.5, -16.5, 16.5, 0.012, mats.concreteDark, SURFACE_TYPES.CONCRETE, 6, 6);

  // Dirt outer lane shoulders
  addGroundPatch(-39.5, -33.5, -39.5, 39.5, 0.004, mats.dirt, SURFACE_TYPES.DIRT, 2, 16);
  addGroundPatch(33.5, 39.5, -39.5, 39.5, 0.004, mats.dirt, SURFACE_TYPES.DIRT, 2, 16);

  // Road dashed yellow markings
  for (let z = -34; z <= 34; z += 5.5) {
    if (Math.abs(z) < 12) continue;
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 2.6), mats.tarmacMarking);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(0, 0.018, z);
    stripe.receiveShadow = true;
    mapGroup.add(stripe);
  }
  for (let x = -34; x <= 34; x += 5.5) {
    if (Math.abs(x) < 14) continue;
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.24), mats.tarmacMarking);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(x, 0.018, 0);
    stripe.receiveShadow = true;
    mapGroup.add(stripe);
  }

  // Painted Helipad circle in central courtyard
  const padRing = new THREE.Mesh(new THREE.RingGeometry(5.6, 6.15, 40), mats.tarmacMarking);
  padRing.rotation.x = -Math.PI / 2;
  padRing.position.set(0, 0.02, -1);
  padRing.receiveShadow = true;
  mapGroup.add(padRing);

  // Scorch mark decal under downed helicopter
  const scorchMat = new THREE.MeshBasicMaterial({
    color: 0x161310,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const scorch = new THREE.Mesh(new THREE.CircleGeometry(4.4, 20), scorchMat);
  scorch.rotation.x = -Math.PI / 2;
  scorch.position.set(0, 0.024, -1);
  mapGroup.add(scorch);

  // ---------------------------------------------------------------------------
  // 2. Perimeter Blast Walls & Distant Horizon Silhouettes
  // ---------------------------------------------------------------------------
  const wallH = 5.6;
  const wallT = 1.2;
  // North, South, West, East perimeter reinforced concrete walls (inner face at ±39.4)
  addSlab({ minX: -40.6, maxX: 40.6, minY: 0, maxY: wallH, minZ: -40.6, maxZ: -39.4, material: tileMat(mats.concrete, 16, 1.5), tag: 'perimeter' });
  addSlab({ minX: -40.6, maxX: 40.6, minY: 0, maxY: wallH, minZ: 39.4, maxZ: 40.6, material: tileMat(mats.concrete, 16, 1.5), tag: 'perimeter' });
  addSlab({ minX: -40.6, maxX: -39.4, minY: 0, maxY: wallH, minZ: -39.4, maxZ: 39.4, material: tileMat(mats.concrete, 16, 1.5), tag: 'perimeter' });
  addSlab({ minX: 39.4, maxX: 40.6, minY: 0, maxY: wallH, minZ: -39.4, maxZ: 39.4, material: tileMat(mats.concrete, 16, 1.5), tag: 'perimeter' });

  // Buttress pilasters & security fence tops along perimeter walls
  for (let p = -36; p <= 36; p += 12) {
    [
      [p, -39.3, 1.0, 0.6],
      [p, 39.3, 1.0, 0.6],
      [-39.3, p, 0.6, 1.0],
      [39.3, p, 0.6, 1.0],
    ].forEach(([bx, bz, bw, bd]) => {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(bw, wallH + 0.35, bd), mats.concreteDark);
      pilaster.position.set(bx, (wallH + 0.35) * 0.5, bz);
      pilaster.castShadow = true;
      pilaster.receiveShadow = true;
      mapGroup.add(pilaster);
    });
  }

  // Corner floodlight towers
  addFloodlightTower(-37.8, -37.8, Math.PI * 0.25);
  addFloodlightTower(37.8, -37.8, -Math.PI * 0.25);
  addFloodlightTower(-37.8, 37.8, Math.PI * 0.75);
  addFloodlightTower(37.8, 37.8, -Math.PI * 0.75);

  // Sculpted multi-peak desert mountain ridge ring (blends seamlessly into horizon fog)
  {
    const segs = 128;
    const rings = 5;
    const baseRadius = 92;
    const outerRadius = 152;
    const positions = [];
    const colors = [];
    const indices = [];

    const lowCol = new THREE.Color(0xb89066);
    const midCol = new THREE.Color(0x9a734f);
    const peakCol = new THREE.Color(0xcfa57a);
    const tmpCol = new THREE.Color();

    const ridgeHeight = (angle, rFrac) => {
      // Multi-octave ridged profile for natural jagged desert mesas & peaks
      const o1 = Math.sin(angle * 5.0 + 0.4) * 0.5 + 0.5;
      const o2 = 1.0 - Math.abs(Math.sin(angle * 11.0 - 1.1));
      const o3 = 1.0 - Math.abs(Math.sin(angle * 23.0 + 0.7));
      const o4 = Math.sin(angle * 37.0 + 2.3) * 0.5 + 0.5;
      const ridgeShape = Math.pow(o1 * 0.45 + o2 * 0.35 + o3 * 0.14 + o4 * 0.06, 1.35);
      // Cross-section envelope: rises from desert floor, crests near rFrac=0.58, drops softly behind
      const env = Math.sin(Math.pow(rFrac, 0.85) * Math.PI);
      return Math.max(0, (10 + ridgeShape * 36) * env);
    };

    for (let r = 0; r <= rings; r++) {
      const rFrac = r / rings;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const radJitter = Math.sin(a * 9.0 + r * 0.8) * 6.0;
        const radius = baseRadius + (outerRadius - baseRadius) * rFrac + radJitter;
        const y = r === 0 || r === rings ? -1.2 : ridgeHeight(a, rFrac) - 0.6;
        positions.push(Math.cos(a) * radius, y, Math.sin(a) * radius);

        const hNorm = Math.min(1, Math.max(0, y / 34));
        tmpCol.copy(lowCol).lerp(midCol, Math.min(1, hNorm * 1.3));
        if (hNorm > 0.52) {
          tmpCol.lerp(peakCol, (hNorm - 0.52) * 1.2);
        }
        // Subtle sunlit golden side bias
        const sunFace = Math.max(0, Math.cos(a - 0.55));
        tmpCol.lerp(peakCol, sunFace * 0.14);
        colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
      }
    }

    const rowStride = segs + 1;
    for (let r = 0; r < rings; r++) {
      for (let i = 0; i < segs; i++) {
        const a = r * rowStride + i;
        const b = a + 1;
        const c = a + rowStride;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const ridgeGeo = new THREE.BufferGeometry();
    ridgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    ridgeGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    ridgeGeo.setIndex(indices);
    ridgeGeo.computeVertexNormals();

    const ridgeMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.0,
      flatShading: true,
    });
    const mountainRange = new THREE.Mesh(ridgeGeo, ridgeMat);
    mountainRange.receiveShadow = false;
    mountainRange.castShadow = false;
    mapGroup.add(mountainRange);
  }

  // Secondary softer haze range slightly farther out
  const farRangeMat = new THREE.MeshBasicMaterial({
    color: 0xc9a378,
    transparent: true,
    opacity: 0.45,
    fog: true,
  });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.2;
    const dist = 162;
    const w = 52 + (i % 3) * 14;
    const h = 24 + ((i * 19) % 24);
    const mesa = new THREE.Mesh(new THREE.BoxGeometry(w, h, 8), farRangeMat);
    mesa.position.set(Math.cos(a) * dist, h * 0.45 - 2, Math.sin(a) * dist);
    mesa.rotation.y = -a + Math.PI * 0.5;
    mapGroup.add(mesa);
  }

  // Distant desert urban skyline silhouettes & radio towers
  const cityMat = new THREE.MeshStandardMaterial({
    color: 0x9b8267,
    roughness: 0.92,
    metalness: 0.05,
  });
  const cityTrimMat = new THREE.MeshStandardMaterial({
    color: 0x6f5e4d,
    roughness: 0.88,
    metalness: 0.1,
  });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + 0.14;
    const dist = 62 + ((i * 13) % 20);
    const bh = 9 + ((i * 17) % 18);
    const bw = 6.5 + (i % 5) * 2.1;
    const bd = 6.5 + ((i + 2) % 4) * 2.2;
    const bx = Math.cos(a) * dist;
    const bz = Math.sin(a) * dist;
    const bldg = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), cityMat);
    bldg.position.set(bx, bh * 0.5 - 0.1, bz);
    bldg.rotation.y = a * 0.5;
    mapGroup.add(bldg);

    // Rooftop parapet trim
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.4, 0.55, bd + 0.4), cityTrimMat);
    roofTrim.position.set(bx, bh - 0.1, bz);
    roofTrim.rotation.y = a * 0.5;
    mapGroup.add(roofTrim);

    // Add distant radio masts on every 4th building
    if (i % 4 === 0) {
      const spireH = 9 + (i % 3) * 4;
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.2, spireH, 5), mats.metalDark);
      spire.position.set(bx, bh + spireH * 0.5, bz);
      mapGroup.add(spire);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 6), mats.emissiveRed);
      tip.position.set(bx, bh + spireH, bz);
      mapGroup.add(tip);
    }
  }

  // ---------------------------------------------------------------------------
  // 3. NORTH COMMAND BUILDING (2-Story Enterable + Twin Exterior Assault Ramps)
  //    Footprint: x -13..13, z -35..-21 | 2nd floor deck y = 3.8
  // ---------------------------------------------------------------------------
  const nbMat = tileMat(mats.concrete, 4, 2);
  const nbPlaster = tileMat(mats.plaster, 4, 2);
  const nbDark = tileMat(mats.concreteDark, 5, 2);

  // Ground floor walls (height 3.5, slab rests from 3.5..3.8)
  // South front wall (z: -21.5..-21.0): TWO 4m doorways (-7..-3 and 3..7) + center firing window (-3..3)
  addSlab({ minX: -13.0, maxX: -7.0, minY: 0, maxY: 3.5, minZ: -21.5, maxZ: -21.0, material: nbPlaster, tag: 'north_bldg' });
  addSlab({ minX: -3.0, maxX: 3.0, minY: 0, maxY: 1.05, minZ: -21.5, maxZ: -21.0, material: nbMat, tag: 'north_bldg_sill' });
  addSlab({ minX: -3.0, maxX: 3.0, minY: 2.55, maxY: 3.5, minZ: -21.5, maxZ: -21.0, material: nbPlaster, tag: 'north_bldg_lintel' });
  addSlab({ minX: 7.0, maxX: 13.0, minY: 0, maxY: 3.5, minZ: -21.5, maxZ: -21.0, material: nbPlaster, tag: 'north_bldg' });
  // Doorway header lintels for visual framing
  addSlab({ minX: -7.0, maxX: -3.0, minY: 2.85, maxY: 3.5, minZ: -21.5, maxZ: -21.0, material: nbDark, tag: 'north_bldg_lintel' });
  addSlab({ minX: 3.0, maxX: 7.0, minY: 2.85, maxY: 3.5, minZ: -21.5, maxZ: -21.0, material: nbDark, tag: 'north_bldg_lintel' });

  // North rear wall (z: -35.0..-34.5): wide rear flank doorway (-2.5..2.5)
  addSlab({ minX: -13.0, maxX: -2.5, minY: 0, maxY: 3.5, minZ: -35.0, maxZ: -34.5, material: nbPlaster, tag: 'north_bldg' });
  addSlab({ minX: 2.5, maxX: 13.0, minY: 0, maxY: 3.5, minZ: -35.0, maxZ: -34.5, material: nbPlaster, tag: 'north_bldg' });
  addSlab({ minX: -2.5, maxX: 2.5, minY: 2.85, maxY: 3.5, minZ: -35.0, maxZ: -34.5, material: nbDark, tag: 'north_bldg_lintel' });

  // West side wall (x: -13.0..-12.5): doorway z -28.0..-24.5
  addSlab({ minX: -13.0, maxX: -12.5, minY: 0, maxY: 3.5, minZ: -34.5, maxZ: -28.0, material: nbPlaster, tag: 'north_bldg' });
  addSlab({ minX: -13.0, maxX: -12.5, minY: 0, maxY: 3.5, minZ: -24.5, maxZ: -21.5, material: nbPlaster, tag: 'north_bldg' });
  addSlab({ minX: -13.0, maxX: -12.5, minY: 2.85, maxY: 3.5, minZ: -28.0, maxZ: -24.5, material: nbDark, tag: 'north_bldg_lintel' });

  // East side wall (x: 12.5..13.0): doorway z -28.0..-24.5
  addSlab({ minX: 12.5, maxX: 13.0, minY: 0, maxY: 3.5, minZ: -34.5, maxZ: -28.0, material: nbPlaster, tag: 'north_bldg' });
  addSlab({ minX: 12.5, maxX: 13.0, minY: 0, maxY: 3.5, minZ: -24.5, maxZ: -21.5, material: nbPlaster, tag: 'north_bldg' });
  addSlab({ minX: 12.5, maxX: 13.0, minY: 2.85, maxY: 3.5, minZ: -28.0, maxZ: -24.5, material: nbDark, tag: 'north_bldg_lintel' });

  // Interior tactical cover inside North Command Building
  addJerseyBarrier(-7.2, -29.0, 'x', 2.4, 0);
  addJerseyBarrier(7.2, -29.0, 'x', 2.4, 0);
  addWoodCrate(-10.5, -23.0, 1.1, 0);
  addWoodCrate(10.5, -23.0, 1.1, 0);

  // Interior warm lighting
  const nbLight1 = new THREE.PointLight(0xffcb88, 12, 18, 1.6);
  nbLight1.position.set(-6.5, 2.9, -28.0);
  mapGroup.add(nbLight1);
  staticPointLights.push(nbLight1);
  const nbLight2 = new THREE.PointLight(0xffcb88, 12, 18, 1.6);
  nbLight2.position.set(6.5, 2.9, -28.0);
  mapGroup.add(nbLight2);
  staticPointLights.push(nbLight2);

  // Overhead 2nd-floor balcony deck slab (y = 3.8)
  addSlab({
    minX: -13.0,
    maxX: 13.0,
    minY: 3.5,
    maxY: 3.8,
    minZ: -35.0,
    maxZ: -21.0,
    material: nbDark,
    tag: 'north_bldg_deck',
    minimap: { color: '#6b655a', type: 'building' },
  });

  // 2nd-floor chest-high parapet cover (open on West & East north corners z: -34.5..-31.0 for ramps!)
  addSlab({ minX: -13.0, maxX: 13.0, minY: 3.8, maxY: 4.82, minZ: -21.5, maxZ: -21.0, material: nbMat, tag: 'north_parapet' });
  addSlab({ minX: -13.0, maxX: 13.0, minY: 3.8, maxY: 4.85, minZ: -35.0, maxZ: -34.5, material: nbMat, tag: 'north_parapet' });
  addSlab({ minX: -13.0, maxX: -12.5, minY: 3.8, maxY: 4.82, minZ: -31.0, maxZ: -21.5, material: nbMat, tag: 'north_parapet' });
  addSlab({ minX: 12.5, maxX: 13.0, minY: 3.8, maxY: 4.82, minZ: -31.0, maxZ: -21.5, material: nbMat, tag: 'north_parapet' });

  // Sandbag topper strips & tactical columns along front overlook
  addSandbagWall(-5.0, -21.65, 3.6, 'x', 3.8, 0.98);
  addSandbagWall(5.0, -21.65, 3.6, 'x', 3.8, 0.98);

  // Rear half roof canopy (y = 7.2) leaving front balcony sunny and open
  addSteelColumn(-12.6, -27.8, 3.8, 3.4, 0.34);
  addSteelColumn(0.0, -27.8, 3.8, 3.4, 0.34);
  addSteelColumn(12.6, -27.8, 3.8, 3.4, 0.34);
  addSteelColumn(-12.6, -34.5, 3.8, 3.4, 0.34);
  addSteelColumn(12.6, -34.5, 3.8, 3.4, 0.34);
  addSlab({
    minX: -13.4,
    maxX: 13.4,
    minY: 7.2,
    maxY: 7.6,
    minZ: -35.4,
    maxZ: -27.3,
    material: nbDark,
    tag: 'north_roof',
    noStand: true,
  });

  // Roof communications dish & military banner accent
  const banner = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.85, 0.08), mats.containerRed);
  banner.position.set(0, 3.15, -20.92);
  mapGroup.add(banner);
  const bannerStripe = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.16, 0.1), mats.tarmacMarking);
  bannerStripe.position.set(0, 3.15, -20.9);
  mapGroup.add(bannerStripe);

  // Twin Exterior Assault Ramps leading seamlessly onto 2nd-floor deck (y=3.8)
  addWalkableRamp({
    minX: -23.0,
    maxX: -12.92,
    minZ: -34.2,
    maxZ: -31.4,
    axis: 'x',
    startY: 0,
    endY: 3.8,
    dir: 1,
    material: nbMat,
    surface: SURFACE_TYPES.CONCRETE,
    tag: 'north_west_ramp',
  });
  addWalkableRamp({
    minX: 12.92,
    maxX: 23.0,
    minZ: -34.2,
    maxZ: -31.4,
    axis: 'x',
    startY: 0,
    endY: 3.8,
    dir: -1,
    material: nbMat,
    surface: SURFACE_TYPES.CONCRETE,
    tag: 'north_east_ramp',
  });

  // ---------------------------------------------------------------------------
  // 4. SOUTH HANGAR / WAREHOUSE (2-Story Overlook + Elevated Steel Gantry)
  //    Footprint: x -14..14, z 22..35 | Gantry deck y = 3.6
  // ---------------------------------------------------------------------------
  const hgWall = tileMat(mats.metalCorrugated, 4, 2);
  const hgRoof = tileMat(mats.metalCorrugated, 6, 4);

  // North front wall (z: 22.0..22.5): MASSIVE 11m open bay door (-5.5..5.5)
  addSlab({ minX: -14.0, maxX: -5.5, minY: 0, maxY: 7.2, minZ: 22.0, maxZ: 22.5, material: hgWall, surface: SURFACE_TYPES.METAL, tag: 'hangar_wall' });
  addSlab({ minX: 5.5, maxX: 14.0, minY: 0, maxY: 7.2, minZ: 22.0, maxZ: 22.5, material: hgWall, surface: SURFACE_TYPES.METAL, tag: 'hangar_wall' });
  addSlab({ minX: -5.5, maxX: 5.5, minY: 4.8, maxY: 7.2, minZ: 22.0, maxZ: 22.5, material: mats.metalDark, surface: SURFACE_TYPES.METAL, tag: 'hangar_lintel' });

  // South rear wall
  addSlab({ minX: -14.0, maxX: 14.0, minY: 0, maxY: 7.2, minZ: 34.5, maxZ: 35.0, material: hgWall, surface: SURFACE_TYPES.METAL, tag: 'hangar_wall' });

  // West wall (x: -14.0..-13.5): wide side doorway z 23.2..27.0
  addSlab({ minX: -14.0, maxX: -13.5, minY: 0, maxY: 7.2, minZ: 22.5, maxZ: 23.2, material: hgWall, surface: SURFACE_TYPES.METAL, tag: 'hangar_wall' });
  addSlab({ minX: -14.0, maxX: -13.5, minY: 0, maxY: 7.2, minZ: 27.0, maxZ: 34.5, material: hgWall, surface: SURFACE_TYPES.METAL, tag: 'hangar_wall' });
  addSlab({ minX: -14.0, maxX: -13.5, minY: 3.4, maxY: 7.2, minZ: 23.2, maxZ: 27.0, material: mats.metalDark, surface: SURFACE_TYPES.METAL, tag: 'hangar_lintel' });

  // East wall (x: 13.5..14.0): wide side doorway z 23.2..27.0
  addSlab({ minX: 13.5, maxX: 14.0, minY: 0, maxY: 7.2, minZ: 22.5, maxZ: 23.2, material: hgWall, surface: SURFACE_TYPES.METAL, tag: 'hangar_wall' });
  addSlab({ minX: 13.5, maxX: 14.0, minY: 0, maxY: 7.2, minZ: 27.0, maxZ: 34.5, material: hgWall, surface: SURFACE_TYPES.METAL, tag: 'hangar_wall' });
  addSlab({ minX: 13.5, maxX: 14.0, minY: 3.4, maxY: 7.2, minZ: 23.2, maxZ: 27.0, material: mats.metalDark, surface: SURFACE_TYPES.METAL, tag: 'hangar_lintel' });

  // Hangar roof + steel bay stripe
  addSlab({
    minX: -14.4,
    maxX: 14.4,
    minY: 7.2,
    maxY: 7.6,
    minZ: 21.6,
    maxZ: 35.4,
    material: hgRoof,
    surface: SURFACE_TYPES.METAL,
    tag: 'hangar_roof',
    noStand: true,
    minimap: { color: '#585c5e', type: 'building' },
  });

  // Elevated Industrial Steel Command Gantry (y = 3.6) overlooking the entire bay door
  addSlab({
    minX: -4.5,
    maxX: 13.4,
    minY: 3.35,
    maxY: 3.6,
    minZ: 29.8,
    maxZ: 34.4,
    material: mats.metalDark,
    surface: SURFACE_TYPES.METAL,
    tag: 'hangar_gantry',
  });
  // Gantry front low chest-high cover wall (open on West side x=-4.5 for ramp!)
  addSlab({
    minX: -4.2,
    maxX: 13.4,
    minY: 3.6,
    maxY: 4.55,
    minZ: 29.8,
    maxZ: 30.1,
    material: mats.metalDark,
    surface: SURFACE_TYPES.METAL,
    tag: 'hangar_gantry_rail',
  });
  addSteelColumn(-4.2, 30.1, 0, 3.35, 0.28);
  addSteelColumn(4.5, 30.1, 0, 3.35, 0.28);
  addSteelColumn(12.9, 30.1, 0, 3.35, 0.28);

  // Steel Catwalk Ramp climbing smoothly from ground (x=-13.2) to gantry (x=-4.5, y=3.6)
  addWalkableRamp({
    minX: -13.2,
    maxX: -4.42,
    minZ: 30.8,
    maxZ: 33.8,
    axis: 'x',
    startY: 0,
    endY: 3.6,
    dir: 1,
    material: mats.metalDark,
    surface: SURFACE_TYPES.METAL,
    tag: 'hangar_ramp',
    solidUnder: false,
    minimapColor: '#5c666d',
  });

  // Interior Hangar supply crates, drums & warm lights (keep doorway lane z=25.1 clear!)
  addWoodCrate(-8.8, 27.6, 1.25, 0);
  addWoodCrate(-8.8, 29.0, 1.1, 0);
  addWoodCrate(-8.8, 28.2, 0.95, 1.25);
  addWoodCrate(8.8, 27.4, 1.25, 0);
  addWoodCrate(10.1, 28.0, 1.1, 0);
  addOilDrum(6.8, 23.6, mats.containerRed, 0);
  addOilDrum(7.6, 23.8, mats.containerOlive, 0);
  addOilDrum(-6.8, 28.4, mats.metalDark, 0);

  // Hanging warm industrial bay lights
  [
    [-6.0, 5.9, 27.5],
    [6.0, 5.9, 27.5],
    [0, 6.2, 31.8],
  ].forEach(([lx, ly, lz]) => {
    const fixture = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.35), mats.emissiveWarm);
    fixture.position.set(lx, ly, lz);
    mapGroup.add(fixture);
    const pt = new THREE.PointLight(0xffd295, 14, 22, 1.5);
    pt.position.set(lx, ly - 0.5, lz);
    mapGroup.add(pt);
    staticPointLights.push(pt);
  });

  // ---------------------------------------------------------------------------
  // 5. CENTRAL COURTYARD — Downed Tactical Helicopter Wreck Centerpiece!
  // ---------------------------------------------------------------------------
  function buildHelicopterWreck(cx, cz, yaw) {
    const heli = new THREE.Group();
    heli.position.set(cx, 0, cz);
    heli.rotation.y = yaw;
    // Slight crash roll & nose-down attitude
    heli.rotation.z = -0.14;
    heli.rotation.x = 0.05;

    const hullMat = mats.camoOlive;
    const darkMat = mats.metalDark;

    // Main cabin fuselage
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.75, 4.9), hullMat);
    cabin.position.set(0, 1.25, 0);
    cabin.castShadow = true;
    cabin.receiveShadow = true;
    cabin.userData.surface = SURFACE_TYPES.METAL;
    heli.add(cabin);
    raycastMeshes.push(cabin);

    // Tapered nose cone
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.15, 1.9), hullMat);
    nose.position.set(0, 0.92, -3.1);
    nose.rotation.x = 0.22;
    nose.castShadow = true;
    nose.userData.surface = SURFACE_TYPES.METAL;
    heli.add(nose);
    raycastMeshes.push(nose);

    // Armored cockpit glass canopy
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.72, 1.45), mats.glassDark);
    canopy.position.set(0, 1.62, -2.55);
    canopy.rotation.x = 0.42;
    canopy.userData.surface = SURFACE_TYPES.METAL;
    heli.add(canopy);
    raycastMeshes.push(canopy);

    // Side weapon stub wings + rocket pods
    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.22, 1.05), darkMat);
      wing.position.set(side * 1.9, 1.25, -0.4);
      wing.castShadow = true;
      wing.userData.surface = SURFACE_TYPES.METAL;
      heli.add(wing);
      raycastMeshes.push(wing);

      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.35, 10), hullMat);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(side * 2.25, 1.05, -0.5);
      pod.castShadow = true;
      pod.userData.surface = SURFACE_TYPES.METAL;
      heli.add(pod);
      raycastMeshes.push(pod);

      // Twin top turbine engine nacelles
      const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.32, 2.2, 10), darkMat);
      nacelle.rotation.x = Math.PI / 2;
      nacelle.position.set(side * 0.75, 2.28, 0.25);
      nacelle.castShadow = true;
      nacelle.userData.surface = SURFACE_TYPES.METAL;
      heli.add(nacelle);
      raycastMeshes.push(nacelle);
    });

    // Long tapered tail boom
    const boom = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.86, 5.2), hullMat);
    boom.position.set(0, 1.55, 4.75);
    boom.rotation.x = 0.08;
    boom.castShadow = true;
    boom.userData.surface = SURFACE_TYPES.METAL;
    heli.add(boom);
    raycastMeshes.push(boom);

    // Swept vertical tail fin + horizontal stabilizer
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.85, 1.15), hullMat);
    fin.position.set(0, 2.48, 7.1);
    fin.rotation.x = -0.3;
    fin.castShadow = true;
    fin.userData.surface = SURFACE_TYPES.METAL;
    heli.add(fin);
    raycastMeshes.push(fin);

    const hStab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.72), darkMat);
    hStab.position.set(0, 1.8, 6.8);
    hStab.userData.surface = SURFACE_TYPES.METAL;
    heli.add(hStab);
    raycastMeshes.push(hStab);

    // Tail rotor (4 blades)
    const tailRotor = new THREE.Group();
    tailRotor.position.set(0.26, 2.75, 7.1);
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.25, 0.16), darkMat);
      blade.rotation.x = (i * Math.PI) / 2 + 0.3;
      blade.userData.surface = SURFACE_TYPES.METAL;
      tailRotor.add(blade);
      raycastMeshes.push(blade);
    }
    heli.add(tailRotor);

    // Massive overhead main rotor hub + 4 blades (one bent downward from crash!)
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.72, 10), darkMat);
    hub.position.set(0, 2.78, -0.2);
    hub.userData.surface = SURFACE_TYPES.METAL;
    heli.add(hub);
    raycastMeshes.push(hub);

    const bladeAngles = [0.25, 1.82, 3.38, 4.95];
    bladeAngles.forEach((ba, idx) => {
      const bladeHolder = new THREE.Group();
      bladeHolder.position.set(0, 3.04, -0.2);
      bladeHolder.rotation.y = ba;
      if (idx === 1) bladeHolder.rotation.z = -0.26; // Bent crash blade
      const blade = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.06, 0.34), darkMat);
      blade.position.x = 2.9;
      blade.castShadow = true;
      blade.userData.surface = SURFACE_TYPES.METAL;
      bladeHolder.add(blade);
      raycastMeshes.push(blade);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.07, 0.35), mats.tarmacMarking);
      tip.position.x = 5.45;
      bladeHolder.add(tip);
      heli.add(bladeHolder);
    });

    // Landing skids / wheels
    [-1.25, 1.25].forEach((sx) => {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 4.5, 8), darkMat);
      skid.rotation.x = Math.PI / 2;
      skid.position.set(sx, 0.22, -0.2);
      skid.userData.surface = SURFACE_TYPES.METAL;
      heli.add(skid);
      raycastMeshes.push(skid);
    });

    // Blinking emergency tail beacon
    const beaconMesh = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), mats.emissiveRed.clone());
    beaconMesh.position.set(0, 3.45, 7.22);
    heli.add(beaconMesh);

    const beaconLight = new THREE.PointLight(0xff2b1f, 6, 10, 2);
    beaconLight.position.set(0, 3.6, 7.22);
    heli.add(beaconLight);
    staticPointLights.push(beaconLight);

    mapGroup.add(heli);

    // Tight world-space AABB colliders matching angled nose, fuselage/rocket pods, and tail boom/fin
    colliders.push({
      minX: cx - 2.45,
      maxX: cx + 0.25,
      minY: 0,
      maxY: 1.75,
      minZ: cz - 4.05,
      maxZ: cz - 1.15,
      surface: SURFACE_TYPES.METAL,
      tag: 'heli_nose',
      noStand: true,
    });
    colliders.push({
      minX: cx - 2.25,
      maxX: cx + 2.05,
      minY: 0,
      maxY: 2.45,
      minZ: cz - 1.25,
      maxZ: cz + 2.85,
      surface: SURFACE_TYPES.METAL,
      tag: 'heli_body',
      noStand: true,
    });
    colliders.push({
      minX: cx + 0.55,
      maxX: cx + 3.15,
      minY: 0,
      maxY: 2.85,
      minZ: cz + 2.85,
      maxZ: cz + 7.25,
      surface: SURFACE_TYPES.METAL,
      tag: 'heli_tail',
      noStand: true,
    });

    // Subtle animated smoke plume rising from damaged engine nacelle
    const smokePuffs = [];
    const smokeMat = new THREE.MeshBasicMaterial({
      color: 0x26221e,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const puffGeo = new THREE.SphereGeometry(0.65, 8, 8);
    for (let i = 0; i < 8; i++) {
      const p = new THREE.Mesh(puffGeo, smokeMat.clone());
      p.position.set(cx, 2.8 + i * 0.9, cz);
      mapGroup.add(p);
      smokePuffs.push({ mesh: p, phase: i / 8 });
    }

    animatedProps.push({
      update(dt, elapsed) {
        const pulse = Math.sin(elapsed * 5.2) > 0.25 ? 1 : 0.08;
        beaconLight.intensity = pulse * 8.0;
        beaconMesh.visible = pulse > 0.5;

        for (let i = 0; i < smokePuffs.length; i++) {
          const sp = smokePuffs[i];
          const t = (sp.phase + elapsed * 0.14) % 1;
          sp.mesh.position.set(
            cx + 0.3 + Math.sin(elapsed * 0.8 + i) * 0.45 + t * 2.4,
            2.65 + t * 6.8,
            cz - 0.1 + t * 1.4
          );
          const sc = 0.55 + t * 2.15;
          sp.mesh.scale.setScalar(sc);
          sp.mesh.material.opacity = (1 - t) * 0.34;
        }
      },
    });

    minimapShapes.push({
      x: cx + 0.3,
      z: cz + 0.8,
      w: 3.8,
      d: 8.2,
      color: '#d48d3b',
      type: 'heli',
    });
  }

  buildHelicopterWreck(0, -1.0, 0.38);

  // Courtyard shipping containers (including an open walk-through olive tunnel!)
  addShippingContainer({ cx: -11.5, cz: -10.5, length: 6.2, axis: 'x', material: mats.containerRed, minimapColor: '#8d3b32' });
  addShippingContainer({ cx: 11.5, cz: 10.5, length: 6.2, axis: 'x', material: mats.containerBlue, minimapColor: '#365878' });
  addShippingContainer({ cx: -10.0, cz: 9.8, length: 6.2, axis: 'x', material: mats.containerOlive, openThrough: true, minimapColor: '#5c6b42' });
  addShippingContainer({ cx: 11.8, cz: -9.8, length: 6.2, axis: 'z', material: mats.containerRed, minimapColor: '#8d3b32' });

  // Courtyard tactical jersey barriers & sandbag bunkers
  addJerseyBarrier(0, -9.8, 'x', 3.0);
  addJerseyBarrier(0, 10.8, 'x', 3.0);
  addJerseyBarrier(-5.8, 14.8, 'x', 2.6);
  addJerseyBarrier(5.8, 14.8, 'x', 2.6);
  addJerseyBarrier(-6.2, -2.0, 'z', 2.6);
  addJerseyBarrier(6.2, 1.5, 'z', 2.6);

  addSandbagWall(-6.8, -14.8, 2.4, 'x', 0, 1.04);
  addSandbagWall(6.8, -14.8, 2.4, 'x', 0, 1.04);

  // Courtyard props: supply crates & fuel drums
  addWoodCrate(-7.6, -12.6, 1.08, 0);
  addWoodCrate(8.2, 13.0, 1.15, 0);
  addOilDrum(-8.2, -8.5, mats.containerRed, 0);
  addOilDrum(-7.5, -8.1, mats.containerOlive, 0);
  addOilDrum(8.4, 8.8, mats.containerRed, 0);
  addOilDrum(9.0, -7.2, mats.metalDark, 0);

  // ---------------------------------------------------------------------------
  // 6. EAST WATCHTOWER / GUARD POST (x: 25..33, z: -5..3, deck y = 3.8)
  // ---------------------------------------------------------------------------
  const wtDeckY = 3.8;
  // Steel corner columns & ground checkpoint cover
  addSteelColumn(25.3, -4.7, 0, 3.5, 0.38);
  addSteelColumn(32.7, -4.7, 0, 3.5, 0.38);
  addSteelColumn(25.3, 2.7, 0, 3.5, 0.38);
  addSteelColumn(32.7, 2.7, 0, 3.5, 0.38);
  addSandbagWall(29.0, -3.5, 3.6, 'x', 0, 1.05);
  addWoodCrate(31.2, 0.4, 1.15, 0);
  addOilDrum(26.6, 0.8, mats.containerRed, 0);

  // Elevated firing platform slab
  addSlab({
    minX: 25.0,
    maxX: 33.0,
    minY: 3.5,
    maxY: wtDeckY,
    minZ: -5.0,
    maxZ: 3.0,
    material: nbDark,
    tag: 'watchtower_deck',
    minimap: { color: '#706a5f', type: 'building' },
  });

  // Perimeter sandbagged parapets (South edge OPEN x: 27.4..30.8 for ramp!)
  addSandbagWall(25.35, -1.0, 7.6, 'z', wtDeckY, 1.02);
  addSandbagWall(29.0, -4.65, 7.6, 'x', wtDeckY, 1.02);
  addSandbagWall(32.65, -1.0, 7.6, 'z', wtDeckY, 1.02);
  addSandbagWall(26.2, 2.65, 2.2, 'x', wtDeckY, 1.02);
  addSandbagWall(31.8, 2.65, 2.2, 'x', wtDeckY, 1.02);

  // Canopy roof & tall rotating radar/comms mast
  addSteelColumn(25.3, -4.7, wtDeckY, 3.0, 0.22);
  addSteelColumn(32.7, -4.7, wtDeckY, 3.0, 0.22);
  addSlab({
    minX: 24.8,
    maxX: 33.2,
    minY: wtDeckY + 3.0,
    maxY: wtDeckY + 3.25,
    minZ: -5.2,
    maxZ: -1.4,
    material: mats.metalCorrugated,
    surface: SURFACE_TYPES.METAL,
    tag: 'watchtower_roof',
    noStand: true,
  });

  // Radar mast + rotating dish + blinking red beacon
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 6.2, 6), mats.metalDark);
  mast.position.set(29.0, wtDeckY + 6.3, -3.4);
  mast.castShadow = true;
  mapGroup.add(mast);

  const radarPivot = new THREE.Group();
  radarPivot.position.set(29.0, wtDeckY + 9.2, -3.4);
  const dish = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.85, 0.24), mats.chrome);
  radarPivot.add(dish);
  const dishBack = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), mats.metalDark);
  dishBack.position.z = -0.25;
  radarPivot.add(dishBack);
  mapGroup.add(radarPivot);

  const towerBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), mats.emissiveRed.clone());
  towerBeacon.position.set(29.0, wtDeckY + 9.95, -3.4);
  mapGroup.add(towerBeacon);
  const towerBeaconLight = new THREE.PointLight(0xff2020, 7, 14, 2);
  towerBeaconLight.position.set(29.0, wtDeckY + 10.1, -3.4);
  mapGroup.add(towerBeaconLight);
  staticPointLights.push(towerBeaconLight);

  // Precomputed Morse code bit pattern for "DUST79" (unit = 0.16s, night map beacon Easter egg)
  const MORSE_UNIT_SEC = 0.16;
  const MORSE_DUST79 = (() => {
    const code = { D: '-..', U: '..-', S: '...', T: '-', '7': '--...', '9': '----.' };
    const bits = [];
    const word = 'DUST79';
    for (let i = 0; i < word.length; i++) {
      const sym = code[word[i]] || '';
      for (let j = 0; j < sym.length; j++) {
        const len = sym[j] === '-' ? 3 : 1;
        for (let k = 0; k < len; k++) bits.push(1);
        if (j < sym.length - 1) bits.push(0); // intra-character gap
      }
      if (i < word.length - 1) {
        bits.push(0, 0, 0); // character gap
      }
    }
    bits.push(0, 0, 0, 0, 0, 0, 0); // word pause before repeat
    return bits;
  })();

  animatedProps.push({
    update(dt, elapsed) {
      radarPivot.rotation.y += dt * 1.15;
      let on;
      if (activeAtmosphere === 'night') {
        const idx = Math.floor(elapsed / MORSE_UNIT_SEC) % MORSE_DUST79.length;
        on = MORSE_DUST79[idx] === 1;
      } else {
        on = Math.sin(elapsed * 3.1) > 0.1;
      }
      towerBeacon.visible = on;
      towerBeaconLight.intensity = on ? (activeAtmosphere === 'night' ? 12 : 9) : 0;
    },
  });

  // East Watchtower Ramp climbing North from z=13.0 to z=3.0 (y=3.8)
  addWalkableRamp({
    minX: 27.6,
    maxX: 30.6,
    minZ: 2.92,
    maxZ: 13.0,
    axis: 'z',
    startY: 0,
    endY: wtDeckY,
    dir: -1,
    material: mats.metalDark,
    surface: SURFACE_TYPES.METAL,
    tag: 'watchtower_ramp',
    solidUnder: false,
    minimapColor: '#677078',
  });

  // East lane flank cover
  addShippingContainer({ cx: 34.0, cz: 19.5, length: 6.2, axis: 'z', material: mats.containerOlive, minimapColor: '#5c6b42' });
  addJerseyBarrier(28.0, -17.5, 'x', 3.0);
  addJerseyBarrier(21.5, 16.5, 'z', 2.8);
  addWoodCrate(33.5, -24.5, 1.3, 0);
  addWoodCrate(35.0, -24.5, 1.1, 0);
  addOilDrum(25.5, -19.2, mats.containerRed, 0);

  // ---------------------------------------------------------------------------
  // 7. WEST FLANK ALLEY, RUINED MARKET WALLS & OVERHEAD CATWALK PERCH
  // ---------------------------------------------------------------------------
  const brickMat = tileMat(mats.brick, 2.5, 1.5);
  const plasterMat = tileMat(mats.plaster, 2.5, 1.5);

  // Outer West ruined market buildings (creating tight tactical flanking alley!)
  addSlab({ minX: -35.8, maxX: -34.8, minY: 0, maxY: 3.6, minZ: -11.0, maxZ: -1.5, material: plasterMat, tag: 'west_ruin' });
  addSlab({ minX: -35.8, maxX: -34.8, minY: 0, maxY: 3.8, minZ: 6.5, maxZ: 17.5, material: brickMat, tag: 'west_ruin' });
  addSlab({ minX: -34.8, maxX: -30.5, minY: 0, maxY: 2.8, minZ: 16.5, maxZ: 17.5, material: plasterMat, tag: 'west_ruin' });
  // Broken mid-alley wall segments with wide sightlines & flank gaps
  addSlab({ minX: -24.6, maxX: -23.9, minY: 0, maxY: 2.9, minZ: -11.0, maxZ: -5.2, material: brickMat, tag: 'west_wall' });
  addSlab({ minX: -24.6, maxX: -23.9, minY: 0, maxY: 2.7, minZ: 5.5, maxZ: 11.8, material: plasterMat, tag: 'west_wall' });

  // South-West plaza container & bunker cover
  addShippingContainer({ cx: -28.0, cz: 31.0, length: 6.2, axis: 'x', material: mats.containerBlue, minimapColor: '#365878' });
  addSandbagWall(-24.0, 24.5, 3.2, 'x', 0, 1.04);
  addWoodCrate(-31.8, 12.2, 1.25, 0);
  addWoodCrate(-31.8, 13.5, 1.05, 0);
  addWoodCrate(-20.8, 4.1, 1.15, 0);
  addOilDrum(-22.8, -6.0, mats.containerRed, 0);
  addOilDrum(-27.2, 24.4, mats.metalDark, 0);

  // Overhead West Sniper Perch (y=3.2) + Steel Bridge Walkway + Courtyard Balcony
  const perchY = 3.2;
  addSlab({
    minX: -33.0,
    maxX: -26.0,
    minY: perchY - 0.25,
    maxY: perchY,
    minZ: -19.5,
    maxZ: -14.5,
    material: mats.metalDark,
    surface: SURFACE_TYPES.METAL,
    tag: 'west_perch',
    minimap: { color: '#61676e', type: 'building' },
  });
  addSteelColumn(-32.6, -19.1, 0, perchY - 0.25, 0.3);
  addSteelColumn(-26.4, -19.1, 0, perchY - 0.25, 0.3);
  addSteelColumn(-32.6, -14.9, 0, perchY - 0.25, 0.3);
  addSteelColumn(-26.4, -14.9, 0, perchY - 0.25, 0.3);

  // Bridge walkway connecting perch east to courtyard overlook balcony
  addSlab({
    minX: -26.0,
    maxX: -22.5,
    minY: perchY - 0.22,
    maxY: perchY,
    minZ: -19.0,
    maxZ: -16.0,
    material: mats.metalDark,
    surface: SURFACE_TYPES.METAL,
    tag: 'west_bridge',
    minimap: { color: '#565c63', type: 'building' },
  });

  // West Courtyard Overlook Balcony
  addSlab({
    minX: -22.5,
    maxX: -18.5,
    minY: perchY - 0.25,
    maxY: perchY,
    minZ: -19.5,
    maxZ: -14.5,
    material: mats.metalDark,
    surface: SURFACE_TYPES.METAL,
    tag: 'west_balcony',
    minimap: { color: '#61676e', type: 'building' },
  });
  addSteelColumn(-18.8, -19.1, 0, perchY - 0.25, 0.28);
  addSteelColumn(-18.8, -14.9, 0, perchY - 0.25, 0.28);

  // Parapet cover on West Perch & Overlook (leaving ramp entry x:-31.8..-29.0 & bridge open!)
  addSandbagWall(-32.65, -17.0, 4.4, 'z', perchY, 0.96);
  addSandbagWall(-29.5, -19.15, 6.2, 'x', perchY, 0.96);
  addSandbagWall(-27.4, -14.85, 2.2, 'x', perchY, 0.96);
  // Overlook balcony facing East & South
  addSandbagWall(-18.85, -17.0, 4.4, 'z', perchY, 0.98);
  addSandbagWall(-20.5, -14.85, 3.6, 'x', perchY, 0.98);
  addSandbagWall(-20.5, -19.15, 3.6, 'x', perchY, 0.98);

  // Walkable Steel Ramp climbing North from z=-5.5 to z=-14.5 onto West Perch (y=3.2)
  addWalkableRamp({
    minX: -31.8,
    maxX: -29.0,
    minZ: -14.58,
    maxZ: -5.5,
    axis: 'z',
    startY: 0,
    endY: perchY,
    dir: -1,
    material: mats.metalDark,
    surface: SURFACE_TYPES.METAL,
    tag: 'west_perch_ramp',
    solidUnder: false,
    minimapColor: '#677078',
  });

  // ---------------------------------------------------------------------------
  // 8. Tactical Cover Nodes (30 verified crouch/peek positions outside colliders)
  // ---------------------------------------------------------------------------
  const coverNodes = [
    // Courtyard & Helicopter flanks
    { id: 0, x: 0.0, y: 0, z: -8.3, coverNormalX: 0, coverNormalZ: -1, crouchCover: true },
    { id: 1, x: 0.0, y: 0, z: -11.3, coverNormalX: 0, coverNormalZ: 1, crouchCover: true },
    { id: 2, x: 0.0, y: 0, z: 9.3, coverNormalX: 0, coverNormalZ: 1, crouchCover: true },
    { id: 3, x: 0.0, y: 0, z: 12.3, coverNormalX: 0, coverNormalZ: -1, crouchCover: true },
    { id: 4, x: -5.8, y: 0, z: 16.3, coverNormalX: 0, coverNormalZ: -1, crouchCover: true },
    { id: 5, x: 5.8, y: 0, z: 16.3, coverNormalX: 0, coverNormalZ: -1, crouchCover: true },
    { id: 6, x: -7.7, y: 0, z: -2.0, coverNormalX: 1, coverNormalZ: 0, crouchCover: true },
    { id: 7, x: -4.7, y: 0, z: -2.0, coverNormalX: -1, coverNormalZ: 0, crouchCover: true },
    { id: 8, x: 7.7, y: 0, z: 1.5, coverNormalX: -1, coverNormalZ: 0, crouchCover: true },
    { id: 9, x: 4.7, y: 0, z: 1.5, coverNormalX: 1, coverNormalZ: 0, crouchCover: true },
    { id: 10, x: -6.3, y: 0, z: -13.4, coverNormalX: 0, coverNormalZ: -1, crouchCover: true },
    { id: 11, x: -6.8, y: 0, z: -16.3, coverNormalX: 0, coverNormalZ: 1, crouchCover: true },
    { id: 12, x: 6.8, y: 0, z: -13.3, coverNormalX: 0, coverNormalZ: -1, crouchCover: true },
    { id: 13, x: 6.8, y: 0, z: -16.3, coverNormalX: 0, coverNormalZ: 1, crouchCover: true },
    // Shipping containers
    { id: 14, x: -11.5, y: 0, z: -7.8, coverNormalX: 0, coverNormalZ: -1, crouchCover: false },
    { id: 15, x: -11.5, y: 0, z: -13.2, coverNormalX: 0, coverNormalZ: 1, crouchCover: false },
    { id: 16, x: 11.5, y: 0, z: 7.8, coverNormalX: 0, coverNormalZ: 1, crouchCover: false },
    { id: 17, x: 11.5, y: 0, z: 13.2, coverNormalX: 0, coverNormalZ: -1, crouchCover: false },
    { id: 18, x: 9.0, y: 0, z: -9.8, coverNormalX: 1, coverNormalZ: 0, crouchCover: false },
    { id: 19, x: 14.6, y: 0, z: -9.8, coverNormalX: -1, coverNormalZ: 0, crouchCover: false },
    // North Command Building (Ground + 2nd-floor balcony)
    { id: 20, x: -7.2, y: 0, z: -27.5, coverNormalX: 0, coverNormalZ: -1, crouchCover: true },
    { id: 21, x: 7.2, y: 0, z: -27.5, coverNormalX: 0, coverNormalZ: -1, crouchCover: true },
    { id: 22, x: -5.0, y: 3.8, z: -23.0, coverNormalX: 0, coverNormalZ: 1, crouchCover: true },
    { id: 23, x: 5.0, y: 3.8, z: -23.0, coverNormalX: 0, coverNormalZ: 1, crouchCover: true },
    // East lane & Watchtower
    { id: 24, x: 28.0, y: 0, z: -16.0, coverNormalX: 0, coverNormalZ: -1, crouchCover: true },
    { id: 25, x: 23.0, y: 0, z: 16.5, coverNormalX: -1, coverNormalZ: 0, crouchCover: true },
    { id: 26, x: 26.8, y: wtDeckY, z: -1.0, coverNormalX: -1, coverNormalZ: 0, crouchCover: true },
    // West flank alley & Perch
    { id: 27, x: -22.5, y: 0, z: -8.0, coverNormalX: -1, coverNormalZ: 0, crouchCover: false },
    { id: 28, x: -22.5, y: 0, z: 8.5, coverNormalX: -1, coverNormalZ: 0, crouchCover: false },
    { id: 29, x: -24.0, y: 0, z: 23.0, coverNormalX: 0, coverNormalZ: 1, crouchCover: true },
    { id: 30, x: -20.5, y: perchY, z: -17.0, coverNormalX: 1, coverNormalZ: 0, crouchCover: true },
  ];

  // ---------------------------------------------------------------------------
  // 9. Connected Tactical Navigation Graph (45 nodes across ALL lanes & decks)
  // ---------------------------------------------------------------------------
  const navNodes = [
    // South Hangar interior & bay mouth
    { id: 0, x: 0, y: 0, z: 26.0, neighbors: [1, 2, 3, 4] },
    { id: 1, x: 0, y: 0, z: 19.0, neighbors: [0, 5, 6] },
    { id: 2, x: -16.5, y: 0, z: 25.0, neighbors: [0, 8, 9] },
    { id: 3, x: 16.5, y: 0, z: 25.0, neighbors: [0, 10, 11, 17] },
    { id: 4, x: -13.0, y: 0, z: 32.3, neighbors: [0, 12] },
    // Gantry ramp top & deck
    { id: 12, x: -3.2, y: 3.6, z: 32.3, neighbors: [4, 13] },
    { id: 13, x: 8.0, y: 3.6, z: 32.3, neighbors: [12] },

    // South plaza approaches
    { id: 5, x: -3.5, y: 0, z: 13.0, neighbors: [1, 6, 7, 15] },
    { id: 6, x: 3.5, y: 0, z: 13.0, neighbors: [1, 5, 16] },
    // Open olive container EAST portal
    { id: 7, x: -5.6, y: 0, z: 9.8, neighbors: [5, 14, 15] },

    // Central Courtyard ring around helicopter wreck
    { id: 14, x: -10.0, y: 0, z: 9.8, neighbors: [7, 26] }, // Inside open olive container tunnel!
    { id: 15, x: -4.2, y: 0, z: 6.8, neighbors: [5, 7, 18, 19, 16] },
    { id: 16, x: 4.8, y: 0, z: 6.8, neighbors: [6, 15, 20] },
    { id: 17, x: 16.5, y: 0, z: 11.0, neighbors: [3, 21] },
    { id: 18, x: -16.5, y: 0, z: 2.0, neighbors: [15, 22, 23, 26] },
    { id: 19, x: -4.2, y: 0, z: -6.5, neighbors: [15, 23, 24] },
    { id: 20, x: 4.6, y: 0, z: -4.8, neighbors: [16, 21, 25] },
    { id: 21, x: 16.8, y: 0, z: -2.0, neighbors: [17, 20, 27] },

    // North plaza & North Command Building approaches
    { id: 24, x: -4.5, y: 0, z: -18.5, neighbors: [19, 25, 28, 29] },
    { id: 25, x: 4.5, y: 0, z: -18.5, neighbors: [20, 24, 30, 27] },

    // North Command Building interior + rear flank alley
    { id: 28, x: -5.0, y: 0, z: -26.2, neighbors: [24, 31, 32] },
    { id: 30, x: 5.0, y: 0, z: -26.2, neighbors: [25, 31, 33] },
    { id: 31, x: 0.0, y: 0, z: -32.2, neighbors: [28, 30, 34] },
    { id: 34, x: 0.0, y: 0, z: -37.2, neighbors: [31, 35, 36] },
    { id: 35, x: -17.5, y: 0, z: -37.2, neighbors: [34, 37] },
    { id: 36, x: 17.5, y: 0, z: -37.2, neighbors: [34, 38] },

    // North Command 2nd-floor balcony & twin ramps
    { id: 32, x: -16.5, y: 0, z: -26.2, neighbors: [28, 29, 37] },
    { id: 33, x: 16.5, y: 0, z: -26.2, neighbors: [30, 27, 38] },
    { id: 37, x: -25.0, y: 0, z: -32.8, neighbors: [32, 35, 39] },
    { id: 38, x: 25.0, y: 0, z: -32.8, neighbors: [33, 36, 40] },
    { id: 39, x: -11.0, y: 3.8, z: -32.8, neighbors: [37, 41] },
    { id: 40, x: 11.0, y: 3.8, z: -32.8, neighbors: [38, 41] },
    { id: 41, x: 0.0, y: 3.8, z: -26.0, neighbors: [39, 40] },

    // East lane & Watchtower
    { id: 10, x: 24.5, y: 0, z: 20.0, neighbors: [3, 11, 21] },
    { id: 11, x: 29.0, y: 0, z: 14.8, neighbors: [3, 10, 42] },
    // Open olive container WEST portal
    { id: 26, x: -14.8, y: 0, z: 9.8, neighbors: [14, 18, 8] },
    { id: 27, x: 20.0, y: 0, z: -17.5, neighbors: [21, 25, 33, 38] },
    { id: 42, x: 29.0, y: wtDeckY, z: -0.5, neighbors: [11] },

    // West lane, ruined market alley & overhead perch
    { id: 8, x: -20.0, y: 0, z: 15.0, neighbors: [2, 9, 26, 18] },
    { id: 9, x: -30.5, y: 0, z: 22.0, neighbors: [2, 8] },
    { id: 22, x: -29.0, y: 0, z: 2.0, neighbors: [18, 23] },
    { id: 23, x: -30.4, y: 0, z: -3.5, neighbors: [18, 22, 43] },
    { id: 29, x: -16.5, y: 0, z: -17.0, neighbors: [24, 32, 37] },
    { id: 43, x: -30.4, y: perchY, z: -17.0, neighbors: [23, 44] },
    { id: 44, x: -20.5, y: perchY, z: -17.0, neighbors: [43] },
  ];

  // Ensure all nav edges are cleanly bidirectional
  const nodeMap = new Map(navNodes.map((n) => [n.id, n]));
  navNodes.forEach((n) => {
    n.neighbors.forEach((tid) => {
      const target = nodeMap.get(tid);
      if (target && !target.neighbors.includes(n.id)) {
        target.neighbors.push(n.id);
      }
    });
  });

  // ---------------------------------------------------------------------------
  // 10. Enemy Spawn Points (14 safe lane/perimeter spawns away from player spawn)
  // ---------------------------------------------------------------------------
  const spawnPoints = [
    // North Command rear & flanks
    { x: -18.5, y: 0, z: -37.2, lane: 'north' },
    { x: 0.0, y: 0, z: -37.2, lane: 'north' },
    { x: 18.5, y: 0, z: -37.2, lane: 'north' },
    { x: -26.5, y: 0, z: -26.0, lane: 'west' },
    { x: 26.5, y: 0, z: -26.0, lane: 'east' },
    // North Command 2nd-floor overlook
    { x: -6.5, y: 3.8, z: -26.5, lane: 'north_upper' },
    { x: 6.5, y: 3.8, z: -26.5, lane: 'north_upper' },
    // East lane & Watchtower flank
    { x: 35.5, y: 0, z: -14.0, lane: 'east' },
    { x: 36.0, y: 0, z: 6.0, lane: 'east' },
    { x: 24.0, y: 0, z: -13.5, lane: 'east' },
    { x: 29.0, y: wtDeckY, z: -1.2, lane: 'east_upper' },
    // West flank alley & perch
    { x: -37.0, y: 0, z: -8.0, lane: 'west' },
    { x: -37.0, y: 0, z: 12.0, lane: 'west' },
    { x: -21.0, y: 0, z: -21.0, lane: 'west' },
  ];

  // Player starts just outside the open South Hangar mouth with an iconic vista
  // straight down the central lane at the downed helicopter & North Command Building.
  const playerSpawn = { x: 0, y: 0, z: 19.2, yaw: 0 };

  // ---------------------------------------------------------------------------
  // 11. Interactive World Easter Eggs (Zero-Bloat CanvasTexture + Hitboxes)
  // ---------------------------------------------------------------------------
  let incidentSignHits = 0;
  let incidentSignTex = null;
  let incidentSignCanvas = null;
  const incidentSignMeshGroup = new THREE.Group();

  function drawIncidentSign(textLine, subLine, accent = '#f5a623') {
    if (!incidentSignCanvas || !incidentSignTex) return;
    const ctx = incidentSignCanvas.getContext('2d');
    if (!ctx) return;
    const w = incidentSignCanvas.width;
    const h = incidentSignCanvas.height;
    ctx.fillStyle = '#e5dcc8';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#3b2e22';
    ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = '#2d2620';
    ctx.fillRect(22, 22, w - 44, 52);
    ctx.fillStyle = accent;
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('OUTPOST DUSTLINE // 1979', w / 2, 48);
    ctx.fillStyle = '#1f1a16';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(subLine, w / 2, 114);
    ctx.fillStyle = '#c83e2b';
    ctx.font = 'bold 88px monospace';
    ctx.fillText(textLine, w / 2, 190);
    incidentSignTex.needsUpdate = true;
  }

  if (typeof document !== 'undefined') {
    incidentSignCanvas = document.createElement('canvas');
    incidentSignCanvas.width = 512;
    incidentSignCanvas.height = 256;
    incidentSignTex = new THREE.CanvasTexture(incidentSignCanvas);
    incidentSignTex.colorSpace = THREE.SRGBColorSpace;
    drawIncidentSign('000', 'DAYS WITHOUT SIGNAL INCIDENT');

    const signMat = new THREE.MeshStandardMaterial({
      map: incidentSignTex,
      roughness: 0.72,
      metalness: 0.12,
    });
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.4, 0.12), signMat);
    signBoard.position.set(7.4, 2.35, 21.92);
    signBoard.userData.surface = SURFACE_TYPES.METAL;
    signBoard.userData.tag = 'incident_sign';
    signBoard.userData.easterEgg = { type: 'incident_sign' };
    incidentSignMeshGroup.add(signBoard);
    raycastMeshes.push(signBoard);
  }
  mapGroup.add(incidentSignMeshGroup);

  // Forgiving Shootable DTMF 7-9-1-9 Console Keypad + Sticky Note (South Hangar left wall)
  const DTMF_TARGET = ['7', '9', '1', '9'];
  let dtmfBuffer = [];
  const dtmfHitMat = new THREE.MeshBasicMaterial({ visible: false });
  const dtmfConsole = new THREE.Group();
  dtmfConsole.position.set(-7.4, 1.75, 21.92);

  const consoleBody = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 0.18), mats.concrete);
  dtmfConsole.add(consoleBody);

  const keypadDigits = [
    { digit: '1', x: -0.52, y: 0.28 },
    { digit: '7', x: 0.22, y: 0.28 },
    { digit: '9', x: -0.52, y: -0.32 },
    { digit: '0', x: 0.22, y: -0.32 },
  ];

  for (const keyDef of keypadDigits) {
    if (typeof document !== 'undefined') {
      const kc = document.createElement('canvas');
      kc.width = 128;
      kc.height = 128;
      const kctx = kc.getContext('2d');
      if (kctx) {
        kctx.fillStyle = '#36312a';
        kctx.fillRect(0, 0, 128, 128);
        kctx.strokeStyle = '#d9a426';
        kctx.lineWidth = 8;
        kctx.strokeRect(8, 8, 112, 112);
        kctx.fillStyle = '#f5e6c8';
        kctx.font = 'bold 76px monospace';
        kctx.textAlign = 'center';
        kctx.textBaseline = 'middle';
        kctx.fillText(keyDef.digit, 64, 68);
      }
      const ktex = new THREE.CanvasTexture(kc);
      ktex.colorSpace = THREE.SRGBColorSpace;
      const kmesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.42, 0.08),
        new THREE.MeshStandardMaterial({ map: ktex, roughness: 0.5, metalness: 0.2 })
      );
      kmesh.position.set(keyDef.x, keyDef.y, -0.11);
      dtmfConsole.add(kmesh);
    }

    // Generous hitbox (0.56 x 0.56 x 0.22) so firefights feel forgiving
    const hitBox = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.22), dtmfHitMat);
    hitBox.position.set(keyDef.x, keyDef.y, -0.12);
    hitBox.userData.surface = SURFACE_TYPES.METAL;
    hitBox.userData.tag = `dtmf_key_${keyDef.digit}`;
    hitBox.userData.easterEgg = { type: 'dtmf_key', digit: keyDef.digit };
    dtmfConsole.add(hitBox);
    raycastMeshes.push(hitBox);
  }

  if (typeof document !== 'undefined') {
    const nc = document.createElement('canvas');
    nc.width = 256;
    nc.height = 192;
    const nctx = nc.getContext('2d');
    if (nctx) {
      nctx.fillStyle = '#f7e07e';
      nctx.fillRect(0, 0, 256, 192);
      nctx.fillStyle = '#3b2e1e';
      nctx.font = 'bold 30px monospace';
      nctx.textAlign = 'center';
      nctx.textBaseline = 'middle';
      nctx.fillText('LINE CHECK', 128, 56);
      nctx.fillStyle = '#b42318';
      nctx.font = 'bold 46px monospace';
      nctx.fillText('7-9-1-9', 128, 120);
    }
    const ntex = new THREE.CanvasTexture(nc);
    ntex.colorSpace = THREE.SRGBColorSpace;
    const note = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.42),
      new THREE.MeshBasicMaterial({ map: ntex })
    );
    note.rotation.y = Math.PI;
    note.position.set(0.76, 0.34, -0.1);
    dtmfConsole.add(note);
  }
  mapGroup.add(dtmfConsole);

  function handleWorldPropHit(mesh) {
    const ee = mesh?.userData?.easterEgg;
    if (!ee) return null;
    if (ee.type === 'incident_sign') {
      incidentSignHits += 1;
      if (incidentSignHits >= 5) {
        drawIncidentSign('STOP', 'STOP SHOOTING THE SIGN', '#ef4444');
      } else {
        drawIncidentSign(incidentSignHits % 2 === 1 ? '00-1' : '000', 'DAYS WITHOUT SIGNAL INCIDENT');
      }
      return { type: 'incident_sign', hits: incidentSignHits };
    }
    if (ee.type === 'dtmf_key') {
      const digit = String(ee.digit);
      let completed = false;
      if (digit === DTMF_TARGET[dtmfBuffer.length]) {
        dtmfBuffer.push(digit);
        if (dtmfBuffer.length === DTMF_TARGET.length) {
          completed = true;
          dtmfBuffer = [];
        }
      } else {
        // Silent forgiving reset on out-of-order stray shots during firefights
        dtmfBuffer = digit === DTMF_TARGET[0] ? [digit] : [];
      }
      return { type: 'dtmf_key', digit, completed };
    }
    return null;
  }

  function dispose() {
    for (let i = 0; i < clonedTextures.length; i++) {
      if (clonedTextures[i] && typeof clonedTextures[i].dispose === 'function') {
        clonedTextures[i].dispose();
      }
    }
    clonedTextures.length = 0;
  }

  const atmospheres = {
    dustline: {
      id: 'dustline',
      name: 'OUTPOST DUSTLINE',
      bg: 0xdcb486,
      fogColor: 0xd8b184,
      fogDensity: 0.0068,
      zenith: 0x284a70,
      mid: 0xc49567,
      horizon: 0xefc48b,
      sunGlow: 0xfff3d4,
      hemiSky: 0xfce2b8,
      hemiGround: 0x876c4e,
      hemiInt: 1.15,
      sunColor: 0xffe1b5,
      sunInt: 2.4,
      fillColor: 0x95bee6,
      fillInt: 0.68,
      exposure: 1.05,
    },
    night: {
      id: 'night',
      name: 'MIDNIGHT RAID',
      bg: 0x0d1628,
      fogColor: 0x101c33,
      fogDensity: 0.0095,
      zenith: 0x050914,
      mid: 0x10203a,
      horizon: 0x1d3557,
      sunGlow: 0x9ec5fe,
      hemiSky: 0x4c74a8,
      hemiGround: 0x161d29,
      hemiInt: 0.78,
      sunColor: 0x9ec5fe,
      sunInt: 1.15,
      fillColor: 0x38bdf8,
      fillInt: 0.42,
      exposure: 1.18,
    },
    sandstorm: {
      id: 'sandstorm',
      name: 'RED SANDSTORM',
      bg: 0xb96c45,
      fogColor: 0xb8683e,
      fogDensity: 0.0155,
      zenith: 0x5c2e1f,
      mid: 0xa65332,
      horizon: 0xd98a52,
      sunGlow: 0xffb36b,
      hemiSky: 0xf4a261,
      hemiGround: 0x593424,
      hemiInt: 1.05,
      sunColor: 0xff9f5a,
      sunInt: 1.9,
      fillColor: 0xd97746,
      fillInt: 0.5,
      exposure: 1.0,
    },
  };

  function setAtmosphere(envId) {
    const preset = atmospheres[envId] || atmospheres.dustline;
    activeAtmosphere = preset.id;
    scene.background.setHex(preset.bg);
    if (scene.fog) {
      scene.fog.color.setHex(preset.fogColor);
      scene.fog.density = preset.fogDensity;
    }
    const u = skyDome.material?.uniforms;
    if (u) {
      u.uZenithColor.value.setHex(preset.zenith);
      u.uMidColor.value.setHex(preset.mid);
      u.uHorizonColor.value.setHex(preset.horizon);
      u.uSunColor.value.setHex(preset.sunGlow);
    }
    hemiLight.color.setHex(preset.hemiSky);
    hemiLight.groundColor.setHex(preset.hemiGround);
    hemiLight.intensity = preset.hemiInt;
    sunLight.color.setHex(preset.sunColor);
    sunLight.intensity = preset.sunInt;
    fillLight.color.setHex(preset.fillColor);
    fillLight.intensity = preset.fillInt;
    return { id: preset.id, name: preset.name, exposure: preset.exposure };
  }

  return {
    colliders,
    ramps,
    raycastMeshes,
    coverNodes,
    navNodes,
    spawnPoints,
    playerSpawn,
    minimapShapes,
    bounds,
    animatedProps,
    groundZones,
    sunLight,
    staticPointLights,
    setAtmosphere,
    handleWorldPropHit,
    dispose,
  };
}
