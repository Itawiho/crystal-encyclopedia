/**
 * Interactive Three.js 3D Crystal Viewer
 * Supports mouse drag rotation with inertia, touch drag, scroll zoom,
 * wireframe crystal lattice toggle, aura particles, and 8 procedural crystal geometries.
 */
class CrystalViewer3D {
  constructor(container) {
    this.container = container;
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.crystalGroup = null;
    this.auraPoints = null;
    this.accentLight = null;
    this.rimLight = null;

    // Interaction state
    this.isDragging = false;
    this.prevPointer = { x: 0, y: 0 };
    this.rotVel = { x: 0, y: 0 };
    this.targetRot = { x: 0.22, y: 0.4 };
    this.currentRot = { x: 0.22, y: 0.4 };
    this.targetZoom = 5.4;
    this.currentZoom = 5.4;

    // Toggles
    this.autoRotate = true;
    this.wireframe = false;
    this.showAura = true;
    this.shaderMaterials = [];

    this.clock = new THREE.Clock();
    this.animId = null;

    this.init();
    this.bindEvents();
    this.animate();
  }

  init() {
    const w = this.container.clientWidth || 520;
    const h = this.container.clientHeight || 520;

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
    this.camera.position.set(0, 0.2, this.currentZoom);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance"
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;

    this.container.innerHTML = "";
    this.container.appendChild(this.renderer.domElement);

    // Studio 3-point lighting
    const ambient = new THREE.AmbientLight(0xd8d2ec, 0.62);
    this.scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff6e5, 1.35);
    keyLight.position.set(4.5, 6.5, 5.5);
    this.scene.add(keyLight);

    this.rimLight = new THREE.DirectionalLight(0xa8c8ff, 0.95);
    this.rimLight.position.set(-5.0, 2.5, -4.5);
    this.scene.add(this.rimLight);

    this.accentLight = new THREE.PointLight(0xa86bff, 1.8, 14);
    this.accentLight.position.set(0, -2.2, 2.8);
    this.scene.add(this.accentLight);

    const topSpot = new THREE.PointLight(0xffffff, 0.8, 12);
    topSpot.position.set(0, 5, 1.5);
    this.scene.add(topSpot);

    this.crystalGroup = new THREE.Group();
    this.scene.add(this.crystalGroup);

    this.createAuraParticles(0xa86bff);
  }

  bindEvents() {
    const el = this.renderer.domElement;

    const onDown = (x, y) => {
      this.isDragging = true;
      this.prevPointer = { x, y };
      this.rotVel = { x: 0, y: 0 };
    };

    const onMove = (x, y) => {
      if (!this.isDragging) return;
      const dx = x - this.prevPointer.x;
      const dy = y - this.prevPointer.y;
      this.prevPointer = { x, y };

      this.targetRot.y += dx * 0.011;
      this.targetRot.x += dy * 0.011;
      this.targetRot.x = Math.max(-1.45, Math.min(1.45, this.targetRot.x));

      this.rotVel.x = dy * 0.004;
      this.rotVel.y = dx * 0.004;
    };

    const onUp = () => {
      this.isDragging = false;
    };

    el.addEventListener("mousedown", (e) => onDown(e.clientX, e.clientY));
    window.addEventListener("mousemove", (e) => onMove(e.clientX, e.clientY));
    window.addEventListener("mouseup", onUp);

    el.addEventListener("touchstart", (e) => {
      if (e.touches.length === 1) {
        onDown(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: true });

    el.addEventListener("touchmove", (e) => {
      if (e.touches.length === 1) {
        onMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: true });

    el.addEventListener("touchend", onUp);

    el.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.targetZoom += e.deltaY * 0.0045;
      this.targetZoom = Math.max(3.1, Math.min(8.5, this.targetZoom));
    }, { passive: false });

    el.addEventListener("dblclick", () => this.resetView());

    window.addEventListener("resize", () => this.resize());
  }

  resize() {
    if (!this.container || !this.renderer || !this.camera) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w === 0 || h === 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  resetView() {
    this.targetRot = { x: 0.22, y: 0.4 };
    this.targetZoom = 5.4;
    this.rotVel = { x: 0, y: 0 };
  }

  setAutoRotate(val) {
    this.autoRotate = val;
  }

  setWireframe(val) {
    this.wireframe = val;
    this.crystalGroup.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => { m.wireframe = val; });
        } else {
          obj.material.wireframe = val;
        }
      }
    });
  }

  setShowAura(val) {
    this.showAura = val;
    if (this.auraPoints) {
      this.auraPoints.visible = val;
    }
  }

  clearCrystal() {
    this.shaderMaterials = [];
    while (this.crystalGroup.children.length > 0) {
      const child = this.crystalGroup.children[0];
      this.crystalGroup.remove(child);
      child.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    }
  }

  createAuraParticles(hexColor) {
    if (this.auraPoints) {
      this.scene.remove(this.auraPoints);
      this.auraPoints.geometry.dispose();
      this.auraPoints.material.dispose();
    }

    const count = 90;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 1.9 + Math.random() * 1.9;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) * 0.9;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      color: new THREE.Color(hexColor),
      size: 0.055,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.auraPoints = new THREE.Points(geo, mat);
    this.auraPoints.visible = this.showAura;
    this.scene.add(this.auraPoints);
  }

  /**
   * Helper: Creates a single terminated hexagonal quartz-style crystal point
   * with optional vertex color gradient from baseColor to tipColor.
   */
  createHexPointGeometry(radius, shaftHeight, tipHeight, baseHex, tipHex, doubleTerminated = false) {
    const radialSegs = 6;
    const vertices = [];
    const colors = [];

    const cBase = new THREE.Color(baseHex);
    const cMid = new THREE.Color(baseHex).lerp(new THREE.Color(tipHex), 0.55);
    const cTip = new THREE.Color(tipHex);

    const ringBot = [];
    const ringTop = [];
    for (let i = 0; i < radialSegs; i++) {
      const ang = (i / radialSegs) * Math.PI * 2;
      // Slight natural asymmetry for organic crystal look
      const rJitter = radius * (0.93 + ((i % 2) * 0.12));
      const x = Math.cos(ang) * rJitter;
      const z = Math.sin(ang) * rJitter;
      ringBot.push(new THREE.Vector3(x * 1.04, 0, z * 1.04));
      ringTop.push(new THREE.Vector3(x * 0.96, shaftHeight, z * 0.96));
    }

    const apex = new THREE.Vector3(0, shaftHeight + tipHeight, 0);
    const bottomCenter = new THREE.Vector3(0, doubleTerminated ? -tipHeight * 0.85 : 0, 0);

    const pushTri = (a, b, c, ca, cb, cc) => {
      vertices.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      colors.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
    };

    for (let i = 0; i < radialSegs; i++) {
      const next = (i + 1) % radialSegs;
      const b0 = ringBot[i];
      const b1 = ringBot[next];
      const t0 = ringTop[i];
      const t1 = ringTop[next];

      // Shaft quad (2 triangles)
      pushTri(b0, b1, t1, cBase, cBase, cMid);
      pushTri(b0, t1, t0, cBase, cMid, cMid);

      // Top pyramidal termination
      pushTri(t0, t1, apex, cMid, cMid, cTip);

      // Bottom cap or second termination
      pushTri(b1, b0, bottomCenter, cBase, cBase, doubleTerminated ? cTip : cBase);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }

  /**
   * Load specific crystal model by type
   */
  loadCrystal(crystal) {
    this.clearCrystal();
    this.resetView();

    const accent = new THREE.Color(crystal.accentColor);
    this.accentLight.color.copy(accent);
    this.createAuraParticles(crystal.accentColor);

    switch (crystal.modelType) {
      case "amethyst":
        this.buildAmethyst();
        break;
      case "rose-quartz":
        this.buildRoseQuartz();
        break;
      case "clear-quartz":
        this.buildClearQuartz();
        break;
      case "citrine":
        this.buildCitrine();
        break;
      case "labradorite":
        this.buildLabradorite();
        break;
      case "black-tourmaline":
        this.buildBlackTourmaline();
        break;
      case "lapis-lazuli":
        this.buildLapisLazuli();
        break;
      case "fluorite":
        this.buildFluorite();
        break;
      default:
        this.buildClearQuartz();
    }

    if (this.wireframe) {
      this.setWireframe(true);
    }
  }

  // 1. Amethyst: Royal violet hexagonal crystal cluster on dark matrix
  buildAmethyst() {
    const baseGeo = new THREE.DodecahedronGeometry(1.08, 1);
    baseGeo.scale(1.25, 0.48, 1.1);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x241c33,
      roughness: 0.88,
      metalness: 0.1,
      flatShading: true
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.92;
    this.crystalGroup.add(baseMesh);

    const crystalMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.12,
      metalness: 0.05,
      transmission: 0.32,
      transparent: true,
      opacity: 0.92,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      flatShading: true
    });

    const specs = [
      { r: 0.42, sh: 1.35, th: 0.62, pos: [0, -0.82, 0], rot: [0.05, 0.2, -0.04] },
      { r: 0.34, sh: 1.15, th: 0.52, pos: [-0.46, -0.86, 0.16], rot: [0.18, 0.8, 0.34] },
      { r: 0.32, sh: 1.08, th: 0.48, pos: [0.48, -0.84, 0.14], rot: [0.15, -0.5, -0.32] },
      { r: 0.28, sh: 0.92, th: 0.42, pos: [0.18, -0.88, -0.44], rot: [-0.34, 0.3, -0.14] },
      { r: 0.27, sh: 0.88, th: 0.40, pos: [-0.28, -0.88, -0.38], rot: [-0.28, 1.2, 0.26] },
      { r: 0.24, sh: 0.78, th: 0.35, pos: [0.1, -0.9, 0.48], rot: [0.42, 0.1, -0.08] },
      { r: 0.21, sh: 0.66, th: 0.30, pos: [-0.68, -0.92, -0.16], rot: [-0.1, 0.5, 0.62] },
      { r: 0.20, sh: 0.62, th: 0.28, pos: [0.70, -0.92, -0.15], rot: [-0.12, -0.4, -0.58] }
    ];

    specs.forEach((s) => {
      const geo = this.createHexPointGeometry(s.r, s.sh, s.th, 0xd8c6f7, 0x5c1cb8);
      const mesh = new THREE.Mesh(geo, crystalMat);
      mesh.position.set(...s.pos);
      mesh.rotation.set(...s.rot);
      this.crystalGroup.add(mesh);
    });
  }

  // 2. Rose Quartz: Translucent sculpted raw rose crystal with glowing pink inner core
  buildRoseQuartz() {
    const outerGeo = new THREE.IcosahedronGeometry(1.28, 1);
    const posAttr = outerGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const z = posAttr.getZ(i);
      const n = 1 + 0.16 * Math.sin(x * 2.4 + y * 1.9) + 0.12 * Math.cos(z * 2.7 - x * 1.5);
      posAttr.setXYZ(i, x * n * 0.94, y * n * 1.15, z * n * 0.86);
    }
    outerGeo.computeVertexNormals();

    const outerMat = new THREE.MeshPhysicalMaterial({
      color: 0xffb3ca,
      emissive: 0x4a1228,
      emissiveIntensity: 0.32,
      roughness: 0.22,
      metalness: 0.02,
      transparent: true,
      opacity: 0.84,
      clearcoat: 0.85,
      clearcoatRoughness: 0.16,
      flatShading: true
    });
    this.crystalGroup.add(new THREE.Mesh(outerGeo, outerMat));

    // Warm glowing heart core inside
    const coreGeo = new THREE.OctahedronGeometry(0.76, 1);
    coreGeo.scale(0.9, 1.1, 0.85);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xff7da8,
      transparent: true,
      opacity: 0.42
    });
    this.crystalGroup.add(new THREE.Mesh(coreGeo, coreMat));

    // Secondary smaller raw rose crystal attached on side
    const sideGeo = new THREE.DodecahedronGeometry(0.68, 0);
    sideGeo.scale(0.9, 1.1, 0.85);
    const sideMesh = new THREE.Mesh(sideGeo, outerMat);
    sideMesh.position.set(0.72, -0.45, 0.34);
    sideMesh.rotation.set(0.4, 0.6, -0.3);
    this.crystalGroup.add(sideMesh);
  }

  // 3. Clear Quartz: Crisp transparent hexagonal points with inner refraction core
  buildClearQuartz() {
    const outerMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.05,
      metalness: 0.08,
      transparent: true,
      opacity: 0.78,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 1.0,
      flatShading: true
    });

    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xeaf6ff,
      transparent: true,
      opacity: 0.22,
      wireframe: false
    });

    const specs = [
      { r: 0.44, sh: 1.75, th: 0.68, pos: [0, -1.08, 0], rot: [0.04, 0.15, -0.05], dt: false },
      { r: 0.28, sh: 1.18, th: 0.48, pos: [-0.44, -0.96, 0.22], rot: [0.22, 0.6, 0.42], dt: false },
      { r: 0.25, sh: 1.05, th: 0.42, pos: [0.46, -0.98, 0.14], rot: [0.16, -0.4, -0.48], dt: false },
      { r: 0.22, sh: 0.90, th: 0.36, pos: [0.14, -1.0, -0.38], rot: [-0.42, 0.2, -0.18], dt: false },
      { r: 0.19, sh: 0.72, th: 0.30, pos: [-0.24, -1.0, -0.32], rot: [-0.36, 1.1, 0.38], dt: false },
      { r: 0.17, sh: 0.60, th: 0.26, pos: [0.02, -0.95, 0.44], rot: [0.55, 0.3, 0.1], dt: false }
    ];

    specs.forEach((s) => {
      const geo = this.createHexPointGeometry(s.r, s.sh, s.th, 0xc7e4ff, 0xffffff, s.dt);
      const mesh = new THREE.Mesh(geo, outerMat);
      mesh.position.set(...s.pos);
      mesh.rotation.set(...s.rot);
      this.crystalGroup.add(mesh);

      const coreGeo = this.createHexPointGeometry(s.r * 0.56, s.sh * 0.85, s.th * 0.8, 0xffffff, 0xbde4ff, s.dt);
      const coreMesh = new THREE.Mesh(coreGeo, innerMat);
      coreMesh.position.set(...s.pos);
      coreMesh.rotation.set(...s.rot);
      this.crystalGroup.add(coreMesh);
    });
  }

  // 4. Citrine: Sunlit honey-gold & amber hexagonal crystal cluster
  buildCitrine() {
    const citrineMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      emissive: 0x3a1c00,
      emissiveIntensity: 0.38,
      roughness: 0.1,
      metalness: 0.04,
      transparent: true,
      opacity: 0.9,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      flatShading: true
    });

    const specs = [
      { r: 0.46, sh: 1.55, th: 0.66, pos: [0, -1.0, 0], rot: [0.04, 0.2, -0.04] },
      { r: 0.32, sh: 1.12, th: 0.48, pos: [-0.46, -0.96, 0.18], rot: [0.22, 0.7, 0.36] },
      { r: 0.30, sh: 1.02, th: 0.44, pos: [0.46, -0.96, 0.14], rot: [0.14, -0.5, -0.38] },
      { r: 0.24, sh: 0.84, th: 0.36, pos: [0.16, -0.98, -0.40], rot: [-0.36, 0.3, -0.15] },
      { r: 0.22, sh: 0.76, th: 0.32, pos: [-0.28, -0.98, -0.32], rot: [-0.3, 1.0, 0.3] },
      { r: 0.19, sh: 0.62, th: 0.28, pos: [0.05, -0.96, 0.45], rot: [0.46, 0.2, -0.1] }
    ];

    specs.forEach((s) => {
      const geo = this.createHexPointGeometry(s.r, s.sh, s.th, 0xfff0b8, 0xe88a00);
      const mesh = new THREE.Mesh(geo, citrineMat);
      mesh.position.set(...s.pos);
      mesh.rotation.set(...s.rot);
      this.crystalGroup.add(mesh);
    });
  }

  // 5. Labradorite: Polished freeform stone with dynamic GLSL Labradorescence shader!
  buildLabradorite() {
    const geo = new THREE.IcosahedronGeometry(1.32, 2);
    const posAttr = geo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const z = posAttr.getZ(i);
      // Freeform polished palm-stone / slab silhouette
      const sx = x * 0.96 + 0.08 * Math.sin(y * 2.1);
      const sy = y * 1.24;
      const sz = z * 0.56 + 0.06 * Math.cos(x * 2.5);
      posAttr.setXYZ(i, sx, sy, sz);
    }
    geo.computeVertexNormals();

    const labShaderMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uLightDir: { value: new THREE.Vector3(0.6, 0.8, 0.7).normalize() }
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = position;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPos.xyz;
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uLightDir;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying vec3 vLocalPos;

        void main() {
          vec3 N = normalize(vNormal);
          vec3 V = normalize(vViewPos);
          vec3 L = normalize(uLightDir);
          vec3 H = normalize(L + V);

          float ndotv = clamp(dot(N, V), 0.0, 1.0);
          float ndotl = max(dot(N, L), 0.0);
          float spec = pow(max(dot(N, H), 0.0), 48.0);

          // Base dark smoky labradorite grey-charcoal
          vec3 baseColor = vec3(0.10, 0.11, 0.14) + vec3(0.06, 0.07, 0.09) * ndotl;

          // Subtle internal mineral banding pattern
          float band = sin(vLocalPos.y * 5.5 + vLocalPos.x * 3.2 + sin(vLocalPos.z * 4.0)) * 0.5 + 0.5;
          float flashAngle = pow(ndotv, 1.4) * (0.45 + 0.55 * sin(ndotv * 6.0 + band * 3.1));

          // Iridescent aurora spectrum: deep blue -> electric cyan -> emerald -> gold hint
          vec3 colBlue = vec3(0.08, 0.38, 0.95);
          vec3 colCyan = vec3(0.10, 0.88, 0.92);
          vec3 colGold = vec3(0.92, 0.78, 0.25);

          vec3 aurora = mix(colBlue, colCyan, smoothstep(0.25, 0.72, band));
          aurora = mix(aurora, colGold, smoothstep(0.78, 0.98, band) * 0.65);

          // Angle-dependent labradorescence shimmer
          float shimmer = smoothstep(0.28, 0.82, dot(N, normalize(V + vec3(0.25, 0.15, 0.0))));
          vec3 finalColor = baseColor + aurora * shimmer * (0.55 + 0.45 * flashAngle) * 1.15;
          finalColor += vec3(0.85, 0.95, 1.0) * spec * 0.7;

          // Rim glow
          float rim = pow(1.0 - ndotv, 3.0);
          finalColor += vec3(0.2, 0.7, 0.9) * rim * 0.35;

          gl_FragColor = vec4(finalColor, 1.0);
        }
      `
    });

    this.shaderMaterials.push(labShaderMat);
    const mesh = new THREE.Mesh(geo, labShaderMat);
    this.crystalGroup.add(mesh);
  }

  // 6. Black Tourmaline: Glossy jet-black fluted columnar prisms with vertical striations
  buildBlackTourmaline() {
    const createStriatedColumn = (radius, height) => {
      const radialSegs = 24;
      const geo = new THREE.CylinderGeometry(radius * 0.94, radius * 1.02, height, radialSegs, 6);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const ang = Math.atan2(z, x);
        // Rounded triangular tourmaline cross-section + deep vertical striations
        const triMod = 1.0 + 0.11 * Math.cos(3 * ang);
        const striation = 1.0 + 0.065 * Math.cos(12 * ang);
        pos.setXYZ(i, x * triMod * striation, y, z * triMod * striation);
      }
      geo.computeVertexNormals();
      return geo;
    };

    const tourmalineMat = new THREE.MeshPhysicalMaterial({
      color: 0x111218,
      roughness: 0.16,
      metalness: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
      flatShading: true
    });

    const columns = [
      { r: 0.56, h: 2.35, pos: [0, 0, 0], rot: [0.02, 0.2, -0.03] },
      { r: 0.36, h: 1.85, pos: [-0.46, -0.18, 0.18], rot: [0.05, 0.8, 0.1] },
      { r: 0.34, h: 1.72, pos: [0.46, -0.22, 0.14], rot: [-0.04, 1.4, -0.08] },
      { r: 0.30, h: 1.55, pos: [0.16, -0.26, -0.40], rot: [-0.08, 0.5, -0.04] },
      { r: 0.26, h: 1.32, pos: [-0.28, -0.35, -0.34], rot: [0.06, 2.0, 0.12] }
    ];

    columns.forEach((c) => {
      const mesh = new THREE.Mesh(createStriatedColumn(c.r, c.h), tourmalineMat);
      mesh.position.set(...c.pos);
      mesh.rotation.set(...c.rot);
      this.crystalGroup.add(mesh);
    });
  }

  // 7. Lapis Lazuli: Deep ultramarine faceted stone studded with golden metallic pyrite specks
  buildLapisLazuli() {
    const stoneGeo = new THREE.DodecahedronGeometry(1.26, 1);
    const pos = stoneGeo.attributes.position;
    const colors = [];
    const cDeep = new THREE.Color(0x0c2478);
    const cRoyal = new THREE.Color(0x1f4bd9);
    const cCalcite = new THREE.Color(0xcbd6f0);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const n = 1 + 0.1 * Math.sin(x * 3.0 + z * 2.2);
      pos.setXYZ(i, x * n * 1.05, y * n * 1.08, z * n * 0.88);

      // Subtle royal blue variation + delicate white calcite vein
      const vein = Math.abs(Math.sin(x * 2.8 + y * 2.1 - z * 1.7));
      const c = cDeep.clone().lerp(cRoyal, 0.45 + 0.55 * Math.sin(y * 2.5 + x));
      if (vein > 0.94) {
        c.lerp(cCalcite, 0.55);
      }
      colors.push(c.r, c.g, c.b);
    }
    stoneGeo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    stoneGeo.computeVertexNormals();

    const lapisMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.26,
      metalness: 0.08,
      clearcoat: 0.72,
      clearcoatRoughness: 0.18,
      flatShading: true
    });
    this.crystalGroup.add(new THREE.Mesh(stoneGeo, lapisMat));

    // Embedded sparkling gold pyrite flecks on the stone surface
    const pyriteMat = new THREE.MeshStandardMaterial({
      color: 0xffd35c,
      emissive: 0x5c3e00,
      emissiveIntensity: 0.3,
      roughness: 0.18,
      metalness: 0.95
    });

    const fleckGeo = new THREE.BoxGeometry(0.085, 0.085, 0.085);
    // Deterministic pseudo-random placement on surface
    for (let i = 0; i < 42; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / 42);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const r = 1.21 + (i % 3) * 0.025;
      const fleck = new THREE.Mesh(fleckGeo, pyriteMat);
      fleck.position.set(
        r * Math.sin(phi) * Math.cos(theta) * 1.04,
        r * Math.cos(phi) * 1.07,
        r * Math.sin(phi) * Math.sin(theta) * 0.87
      );
      fleck.rotation.set(i * 0.7, i * 1.1, i * 0.4);
      const s = 0.5 + (i % 4) * 0.28;
      fleck.scale.set(s, s, s);
      this.crystalGroup.add(fleck);
    }
  }

  // 8. Fluorite: Isometric octahedron + intergrown cubes with violet-teal-emerald color zoning
  buildFluorite() {
    const applyZoningColors = (geo) => {
      const pos = geo.attributes.position;
      const colors = [];
      const cPurple = new THREE.Color(0x7c3aed);
      const cTeal = new THREE.Color(0x14b8a6);
      const cEmerald = new THREE.Color(0x34d399);

      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const t = THREE.MathUtils.clamp((y + 1.1) / 2.2, 0, 1);
        let c;
        if (t < 0.45) {
          c = cPurple.clone().lerp(cTeal, t / 0.45);
        } else {
          c = cTeal.clone().lerp(cEmerald, (t - 0.45) / 0.55);
        }
        colors.push(c.r, c.g, c.b);
      }
      geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
      return geo;
    };

    const fluoriteMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.08,
      metalness: 0.04,
      transparent: true,
      opacity: 0.84,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      flatShading: true
    });

    // Primary isometric octahedron
    const octGeo = applyZoningColors(new THREE.OctahedronGeometry(1.18, 0));
    const octMesh = new THREE.Mesh(octGeo, fluoriteMat);
    octMesh.rotation.set(0.15, 0.35, 0.08);
    this.crystalGroup.add(octMesh);

    // Intergrown cubic fluorite twins
    const cube1 = new THREE.Mesh(applyZoningColors(new THREE.BoxGeometry(0.95, 0.95, 0.95)), fluoriteMat);
    cube1.position.set(0.68, -0.34, 0.32);
    cube1.rotation.set(0.45, 0.55, 0.2);
    this.crystalGroup.add(cube1);

    const cube2 = new THREE.Mesh(applyZoningColors(new THREE.BoxGeometry(0.76, 0.76, 0.76)), fluoriteMat);
    cube2.position.set(-0.68, -0.28, -0.22);
    cube2.rotation.set(-0.35, 0.7, 0.42);
    this.crystalGroup.add(cube2);
  }

  animate() {
    this.animId = requestAnimationFrame(() => this.animate());
    const elapsed = this.clock.getElapsedTime();

    if (!this.isDragging) {
      if (this.autoRotate) {
        this.targetRot.y += 0.0055;
      }
      // Apply gentle inertia
      this.targetRot.x += this.rotVel.x;
      this.targetRot.y += this.rotVel.y;
      this.targetRot.x = Math.max(-1.45, Math.min(1.45, this.targetRot.x));
      this.rotVel.x *= 0.93;
      this.rotVel.y *= 0.93;
    }

    this.currentRot.x += (this.targetRot.x - this.currentRot.x) * 0.12;
    this.currentRot.y += (this.targetRot.y - this.currentRot.y) * 0.12;
    this.currentZoom += (this.targetZoom - this.currentZoom) * 0.12;

    if (this.crystalGroup) {
      this.crystalGroup.rotation.x = this.currentRot.x;
      this.crystalGroup.rotation.y = this.currentRot.y;
      // Subtle mystical levitation breathing
      this.crystalGroup.position.y = Math.sin(elapsed * 1.4) * 0.06;
    }

    if (this.auraPoints) {
      this.auraPoints.rotation.y = elapsed * 0.09;
      this.auraPoints.rotation.x = Math.sin(elapsed * 0.35) * 0.12;
    }

    this.shaderMaterials.forEach((m) => {
      if (m.uniforms && m.uniforms.uTime) {
        m.uniforms.uTime.value = elapsed;
      }
    });

    this.camera.position.z = this.currentZoom;
    this.renderer.render(this.scene, this.camera);
  }
}
