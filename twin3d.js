// MineGuard-Node™ Interactive 3D Digital Twin (Three.js + Canvas fallback)
(function () {
  let scene, camera, renderer, rootGroup;
  let parts = {};
  let isExploded = false;
  let explodeProgress = 0;
  let autoRotate = true;
  let syncBeacon = true;
  let manualBeaconLevel = 'safe';
  let currentLevel = 'safe';
  let beaconMesh, beaconLight, ledRing;
  let isDragging = false;
  let prevX = 0, prevY = 0;
  let rotY = 0.55, rotX = 0.28;
  let initialized = false;

  const COLORS = {
    safe: 0x10c969,
    warn: 0xffb300,
    danger: 0xff2a2a
  };

  function initTwin3D() {
    if (initialized) return;
    const container = document.getElementById('twinCanvasWrap');
    if (!container || typeof THREE === 'undefined') return;
    initialized = true;

    const w = container.clientWidth || 720;
    const h = container.clientHeight || 500;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 100);
    camera.position.set(0, 0.45, 5.8);
    camera.lookAt(0, 0.05, 0);

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.insertBefore(renderer.domElement, container.firstChild);

    // Lights
    scene.add(new THREE.AmbientLight(0xd9f2e6, 0.85));
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.15);
    dirLight.position.set(4, 6, 5);
    scene.add(dirLight);
    const rimLight = new THREE.DirectionalLight(0x8cc63f, 0.55);
    rimLight.position.set(-4, -2, -4);
    scene.add(rimLight);

    rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Materials
    const matShellTop = new THREE.MeshStandardMaterial({ color: 0x0f5e39, roughness: 0.42, metalness: 0.15 });
    const matShellBot = new THREE.MeshStandardMaterial({ color: 0x1e2c26, roughness: 0.55, metalness: 0.25 });
    const matAccent = new THREE.MeshStandardMaterial({ color: 0x8cc63f, roughness: 0.35, metalness: 0.1 });
    const matPcb = new THREE.MeshStandardMaterial({ color: 0x0b4f2f, roughness: 0.3, metalness: 0.3 });
    const matChip = new THREE.MeshStandardMaterial({ color: 0x181c20, roughness: 0.4, metalness: 0.6 });
    const matSensor = new THREE.MeshStandardMaterial({ color: 0xc0c9ce, roughness: 0.25, metalness: 0.8 });
    const matBattery = new THREE.MeshStandardMaterial({ color: 0x2a6fb3, roughness: 0.4, metalness: 0.2 });
    const matSos = new THREE.MeshStandardMaterial({ color: 0xd92626, roughness: 0.3, metalness: 0.1 });
    const matBeacon = new THREE.MeshStandardMaterial({
      color: COLORS.safe,
      emissive: COLORS.safe,
      emissiveIntensity: 0.85,
      roughness: 0.15,
      transparent: true,
      opacity: 0.9
    });

    // 1. Bottom Shell + Clip/Magnet Mount
    const botGroup = new THREE.Group();
    const botBox = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.4, 0.28), matShellBot);
    botGroup.add(botBox);
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.3, 0.14), matChip);
    clip.position.set(0, 0.1, -0.2);
    botGroup.add(clip);
    const magnet = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 24), matSensor);
    magnet.rotation.x = Math.PI / 2;
    magnet.position.set(0, -0.7, -0.17);
    botGroup.add(magnet);
    rootGroup.add(botGroup);
    parts.bot = { obj: botGroup, baseZ: -0.24, expZ: -1.15 };

    // 2. Li-Po Battery (2500 mAh)
    const batGroup = new THREE.Group();
    const bat = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.65, 0.18), matBattery);
    bat.position.set(0, -0.1, 0);
    batGroup.add(bat);
    rootGroup.add(batGroup);
    parts.battery = { obj: batGroup, baseZ: -0.05, expZ: -0.45 };

    // 3. Main PCB (ESP32 + LoRa SX1278 + Sensor Array)
    const pcbGroup = new THREE.Group();
    const pcb = new THREE.Mesh(new THREE.BoxGeometry(1.48, 2.15, 0.07), matPcb);
    pcbGroup.add(pcb);
    const esp = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.65, 0.12), matChip);
    esp.position.set(-0.32, -0.45, 0.08);
    pcbGroup.add(esp);
    const lora = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.55, 0.11), matSensor);
    lora.position.set(0.36, -0.45, 0.08);
    pcbGroup.add(lora);

    // 3 Cylindrical Gas Sensors (CH4, CO, H2S)
    [-0.42, 0, 0.42].forEach((x) => {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.24, 24), matSensor);
      s.rotation.x = Math.PI / 2;
      s.position.set(x, 0.55, 0.14);
      pcbGroup.add(s);
    });
    // Buzzer
    const buzz = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.14, 20), matChip);
    buzz.rotation.x = Math.PI / 2;
    buzz.position.set(0, 0.02, 0.1);
    pcbGroup.add(buzz);

    rootGroup.add(pcbGroup);
    parts.pcb = { obj: pcbGroup, baseZ: 0.12, expZ: 0.32 };

    // 4. Top Shell (3D-Printed PETG with Labyrinth Grill + SOS Button + Lime Trim)
    const topGroup = new THREE.Group();
    const topBox = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.4, 0.26), matShellTop);
    topGroup.add(topBox);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.12, 0.28), matAccent);
    trim.position.set(0, -0.95, 0);
    topGroup.add(trim);

    // Labyrinth Air-Intake Grill slats
    for (let i = 0; i < 4; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.06, 0.08), matShellBot);
      slat.position.set(0, 0.78 - i * 0.14, 0.14);
      topGroup.add(slat);
    }

    // OLED Mini Display
    const oled = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.52, 0.05), matChip);
    oled.position.set(0, -0.1, 0.13);
    topGroup.add(oled);

    // SOS Emergency Button
    const sos = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.1, 24), matSos);
    sos.rotation.x = Math.PI / 2;
    sos.position.set(0, -0.62, 0.15);
    topGroup.add(sos);

    // LoRa Stub Antenna
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.65, 16), matShellBot);
    ant.position.set(0.55, 1.48, 0);
    topGroup.add(ant);

    rootGroup.add(topGroup);
    parts.top = { obj: topGroup, baseZ: 0.32, expZ: 1.12 };

    // 5. 360° Status LED Beacon Dome on top
    const beaconGroup = new THREE.Group();
    beaconMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.28, 28), matBeacon);
    beaconMesh.position.set(-0.2, 1.32, 0.05);
    beaconGroup.add(beaconMesh);
    ledRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 12, 32), matShellBot);
    ledRing.rotation.x = Math.PI / 2;
    ledRing.position.set(-0.2, 1.18, 0.05);
    beaconGroup.add(ledRing);
    beaconLight = new THREE.PointLight(COLORS.safe, 1.4, 4);
    beaconLight.position.set(-0.2, 1.5, 0.3);
    beaconGroup.add(beaconLight);
    rootGroup.add(beaconGroup);
    parts.beacon = { obj: beaconGroup, baseZ: 0.22, expZ: 0.88 };

    // Pointer interaction
    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      isDragging = true;
      autoRotate = false;
      document.getElementById('btnRotate')?.classList.remove('active');
      prevX = e.clientX;
      prevY = e.clientY;
    });
    window.addEventListener('pointerup', () => (isDragging = false));
    window.addEventListener('pointermove', (e) => {
      if (!isDragging) return;
      rotY += (e.clientX - prevX) * 0.01;
      rotX = Math.max(-1.0, Math.min(1.0, rotX + (e.clientY - prevY) * 0.01));
      prevX = e.clientX;
      prevY = e.clientY;
    });
    dom.addEventListener('wheel', (e) => {
      e.preventDefault();
      camera.position.z = Math.max(3.2, Math.min(8.5, camera.position.z + e.deltaY * 0.004));
    }, { passive: false });

    window.addEventListener('resize', () => {
      if (!container.clientWidth) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    });

    // Toolbar buttons
    document.getElementById('btnAssembled')?.addEventListener('click', () => {
      isExploded = false;
      document.getElementById('btnAssembled').classList.add('active');
      document.getElementById('btnExploded').classList.remove('active');
    });
    document.getElementById('btnExploded')?.addEventListener('click', () => {
      isExploded = true;
      document.getElementById('btnExploded').classList.add('active');
      document.getElementById('btnAssembled').classList.remove('active');
    });
    document.getElementById('btnRotate')?.addEventListener('click', (e) => {
      autoRotate = !autoRotate;
      e.currentTarget.classList.toggle('active', autoRotate);
    });
    document.getElementById('btnBeaconSync')?.addEventListener('click', (e) => {
      if (syncBeacon) {
        syncBeacon = false;
        manualBeaconLevel = 'warn';
        e.currentTarget.textContent = 'Beacon: Waspada (Tes)';
      } else if (manualBeaconLevel === 'warn') {
        manualBeaconLevel = 'danger';
        e.currentTarget.textContent = 'Beacon: Evakuasi (Tes)';
      } else {
        syncBeacon = true;
        e.currentTarget.textContent = 'Beacon: Sync DSS';
      }
      applyBeaconColor();
    });

    applyBeaconColor();
    animate();
  }

  function applyBeaconColor() {
    if (!beaconMesh) return;
    const lvl = syncBeacon ? currentLevel : manualBeaconLevel;
    const col = COLORS[lvl] || COLORS.safe;
    beaconMesh.material.color.setHex(col);
    beaconMesh.material.emissive.setHex(col);
    if (beaconLight) beaconLight.color.setHex(col);
  }

  function animate() {
    requestAnimationFrame(animate);
    const target = isExploded ? 1 : 0;
    explodeProgress += (target - explodeProgress) * 0.09;

    Object.values(parts).forEach((p) => {
      p.obj.position.z = p.baseZ + (p.expZ - p.baseZ) * explodeProgress;
    });

    if (autoRotate) rotY += 0.006;
    rootGroup.rotation.y = rotY;
    rootGroup.rotation.x = rotX;

    // Pulse beacon when warn/danger
    const lvl = syncBeacon ? currentLevel : manualBeaconLevel;
    if (beaconMesh) {
      const t = performance.now() * (lvl === 'danger' ? 0.012 : lvl === 'warn' ? 0.005 : 0.002);
      beaconMesh.material.emissiveIntensity = lvl === 'safe' ? 0.65 : 0.45 + 0.65 * (0.5 + 0.5 * Math.sin(t));
    }

    renderer.render(scene, camera);
  }

  window.MineGuardTwin = {
    init: initTwin3D,
    setHazardLevel: function (level) {
      currentLevel = level;
      applyBeaconColor();
    },
    resize: function () {
      const container = document.getElementById('twinCanvasWrap');
      if (renderer && camera && container && container.clientWidth > 0) {
        camera.aspect = container.clientWidth / container.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(container.clientWidth, container.clientHeight);
      }
    }
  };
})();
