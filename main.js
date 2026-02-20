import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js'

// ---------------- 1. DATA & STATE ----------------
const elements = {
  Carbon: { p: 6, n: 6, s: "C" },
  Oxygen: { p: 8, n: 8, s: "O" },
  Gold: { p: 79, n: 118, s: "Au" },
  Uranium: { p: 92, n: 146, s: "U" }
};

let currentElementData = elements.Carbon;
let currentElementName = "Carbon";
let currentScaleState = -1;
let forceHudUpdate = true;

// New Feature States
let timeScale = 1.0;
let globalTime = 0;
let lastTime = performance.now();
let isQuantum = false;
let isDiving = false;

// Audio States
let audioCtx, atomicGain, quarkGain, stringGain;

// ---------------- 2. SCENE SETUP ----------------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000105);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.01, 3000);
camera.position.set(50, 60, 120);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ReinhardToneMapping;
document.body.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(window.innerWidth, window.innerHeight);
labelRenderer.domElement.style.position = 'absolute';
labelRenderer.domElement.style.top = '0px';
labelRenderer.domElement.style.pointerEvents = 'none';
document.body.appendChild(labelRenderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.minDistance = 0.05;

// ---------------- 3. CINEMATIC STARFIELD ----------------
function createSpace() {
    const geo = new THREE.BufferGeometry();
    const pos = [];
    for (let i = 0; i < 8000; i++) pos.push((Math.random() - 0.5) * 2000, (Math.random() - 0.5) * 2000, (Math.random() - 0.5) * 2000);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.8, transparent: true, opacity: 0.8 })));
}
createSpace();

const nucleusGroup = new THREE.Group();
const electronGroup = new THREE.Group();
const orbitGroup = new THREE.Group();
const cloudGroup = new THREE.Group(); // New: Quantum Probability Clouds
scene.add(nucleusGroup, electronGroup, orbitGroup, cloudGroup);

scene.add(new THREE.AmbientLight(0xffffff, 0.3));
const sunLight = new THREE.DirectionalLight(0xffffff, 2);
sunLight.position.set(20, 20, 20);
scene.add(sunLight);

// ---------------- 4. UI COMPONENTS ----------------

// HUD (Top Left)
const hud = document.createElement('div');
hud.style.cssText = 'position:fixed; top:20px; left:20px; padding:20px; background:rgba(0,5,15,0.85); border:1px solid #00ffff; color:#00ffff; font-family:monospace; border-radius:8px; box-shadow:0 0 20px rgba(0,255,255,0.15); min-width:280px; z-index:100; pointer-events:none; transition: all 0.3s ease; backdrop-filter: blur(5px);';
document.body.appendChild(hud);

// Dropdown (Top Right)
const select = document.createElement('select');
select.style.cssText = 'position:fixed; top:20px; right:20px; padding:12px; background:rgba(0,0,0,0.8); color:#00ffff; border:1px solid #00ffff; border-radius:5px; z-index:100; font-family:monospace; cursor:pointer; outline:none; font-weight:bold;';
Object.keys(elements).forEach(el => { const opt = document.createElement('option'); opt.value = el; opt.text = el; select.appendChild(opt); });
document.body.appendChild(select);

// Control Panel (Bottom Left) - New Features
const controlPanel = document.createElement('div');
controlPanel.style.cssText = 'position:fixed; bottom:20px; left:20px; z-index:100; display:flex; flex-direction:column; gap:12px; background:rgba(0,0,0,0.85); padding:15px; border:1px solid #00ffff; border-radius:8px; font-family:monospace; backdrop-filter: blur(5px); box-shadow: 0 0 15px rgba(0,255,255,0.2);';
controlPanel.innerHTML = `
    <button id="btn-audio" style="padding:10px; background:#222; color:#fff; border:1px solid #aaa; border-radius:4px; cursor:pointer; font-weight:bold;">🔊 INITIALIZE AUDIO</button>
    <button id="btn-quantum" style="padding:10px; background:#00ffff; color:#000; border:none; border-radius:4px; cursor:pointer; font-weight:bold;">⚛️ SWITCH TO QUANTUM CLOUD</button>
    <button id="btn-dive" style="padding:10px; background:#ff0055; color:#fff; border:none; border-radius:4px; cursor:pointer; font-weight:bold; box-shadow: 0 0 10px #ff0055;">🚀 INITIATE DEEP DIVE</button>
    <div style="color:#00ffff; display:flex; flex-direction:column; gap:5px; margin-top:5px;">
        <label>Time Dilation: <span id="time-val">1.0</span>x</label>
        <input type="range" id="time-slider" min="0.01" max="2.0" step="0.01" value="1.0" style="cursor:pointer;">
    </div>
`;
document.body.appendChild(controlPanel);

// ---------------- 5. AUDIO SYNTHESIS (Web Audio API) ----------------
function initAudio() {
    if(audioCtx) return;
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();

    // 1. Atomic Hum
    const humOsc = audioCtx.createOscillator();
    humOsc.type = 'sine'; humOsc.frequency.value = 55;
    atomicGain = audioCtx.createGain(); atomicGain.gain.value = 0;
    humOsc.connect(atomicGain).connect(audioCtx.destination);
    humOsc.start();

    // 2. Quark Crackle
    const bufferSize = audioCtx.sampleRate * 2;
    const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) output[i] = Math.random() * 2 - 1;
    const noiseSrc = audioCtx.createBufferSource();
    noiseSrc.buffer = noiseBuffer; noiseSrc.loop = true;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 1500;
    quarkGain = audioCtx.createGain(); quarkGain.gain.value = 0;
    noiseSrc.connect(filter).connect(quarkGain).connect(audioCtx.destination);
    noiseSrc.start();

    // 3. String Resonance
    const strOsc1 = audioCtx.createOscillator(); strOsc1.type = 'sine'; strOsc1.frequency.value = 880;
    const strOsc2 = audioCtx.createOscillator(); strOsc2.type = 'triangle'; strOsc2.frequency.value = 1320;
    stringGain = audioCtx.createGain(); stringGain.gain.value = 0;
    strOsc1.connect(stringGain).connect(audioCtx.destination);
    strOsc2.connect(stringGain).connect(audioCtx.destination);
    strOsc1.start(); strOsc2.start();

    document.getElementById('btn-audio').textContent = "🔊 AUDIO ACTIVE";
    document.getElementById('btn-audio').style.background = "#33ff33";
    document.getElementById('btn-audio').style.color = "#000";
}

// ---------------- 6. BUILDERS & GEOMETRY ----------------
function createLabel(text, color, className = 'atom-label') {
    const div = document.createElement('div');
    div.className = className;
    div.textContent = text;
    div.style.cssText = `color:${color}; font-size:12px; font-family:monospace; padding:3px 8px; background:rgba(0,0,0,0.95); border:1.5px solid ${color}; border-radius:4px; font-weight:bold; box-shadow: 0 0 10px ${color};`;
    return new CSS2DObject(div);
}

function createFundamentalString(colorHex) {
    const pts = [];
    for (let i = 0; i <= 250; i++) pts.push(new THREE.Vector3(0, 0, 0));
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const glowColor = new THREE.Color(colorHex).multiplyScalar(3.5);
    const mat = new THREE.LineBasicMaterial({ color: glowColor, transparent: true, opacity: 0, blending: THREE.AdditiveBlending });
    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false;
    return line;
}

function createSubAtomic(isProton) {
    const group = new THREE.Group();
    const colors = isProton ? [0xff3333, 0x33ff33, 0xffffff] : [0xff3333, 0xffffff, 0xffffff];
    for(let i=0; i<3; i++) {
        const qCont = new THREE.Group();
        const qMesh = new THREE.Mesh(new THREE.SphereGeometry(0.35, 32, 32), new THREE.MeshStandardMaterial({ color: colors[i], emissive: colors[i], emissiveIntensity: 5 }));
        const sMesh = createFundamentalString(colors[i]);
        
        qCont.add(qMesh, sMesh, createLabel("QUARK", (colors[i] === 0xffffff ? "#ffffff" : "#33ff33"), 'quark-label'), createLabel("FUNDAMENTAL STRING", "#ffffff", 'string-label'));
        qCont.children[2].position.set(0, 0.6, 0); 
        qCont.children[3].position.set(0, -0.6, 0); 
        qCont.userData = { phase: i * (Math.PI * 2 / 3) };
        group.add(qCont);
    }
    return group;
}

function buildAtom(name) {
    currentElementName = name; currentElementData = elements[name]; forceHudUpdate = true;
    nucleusGroup.clear(); electronGroup.clear(); orbitGroup.clear(); cloudGroup.clear();
    document.querySelectorAll('.atom-label, .quark-label, .string-label').forEach(l => l.remove());

    // 1. Nucleus
    const total = currentElementData.p + (currentElementData.n || currentElementData.p);
    for(let i=0; i<total; i++) {
        const isP = i < currentElementData.p;
        const nGroup = new THREE.Group();
        const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(2.2, 5), new THREE.MeshPhysicalMaterial({ color: isP ? 0xcc0000 : 0x0022cc, metalness: 0.9, roughness: 0.1, clearcoat: 1.0, transparent: true }));
        shell.add(createLabel(isP ? 'P+' : 'N', isP ? '#ff6666' : '#6666ff'));
        nGroup.add(shell, createSubAtomic(isP));
        
        const phi = Math.acos(1 - 2 * (i + 0.5) / total);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        nGroup.position.set(5.0 * Math.cos(theta) * Math.sin(phi), 5.0 * Math.sin(theta) * Math.sin(phi), 5.0 * Math.cos(phi));
        nucleusGroup.add(nGroup);
    }

    // 2. Electron Orbits (Bohr) & Probability Clouds (Quantum)
    let rem = currentElementData.p;
    [35, 65, 95].forEach((r, idx) => {
        if (rem <= 0) return;
        const count = Math.min([2, 8, 18][idx], rem);
        
        // Bohr Orbit
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.2, 16, 100), new THREE.MeshStandardMaterial({color: 0x00ffff, transparent: true, opacity: 0.15}));
        ring.rotation.x = Math.PI / 2; orbitGroup.add(ring);

        for(let j=0; j<count; j++) {
            const eGroup = new THREE.Group();
            eGroup.add(new THREE.Mesh(new THREE.SphereGeometry(1.2, 32, 32), new THREE.MeshStandardMaterial({color: 0x00ffff, emissive: 0x00ffff, emissiveIntensity: 6})), createLabel('e-', '#00ffff'), new THREE.PointLight(0x00ffff, 20, 25));
            eGroup.userData = { r: r, angle: (j/count)*Math.PI*2, speed: 0.012 / (idx+1) };
            electronGroup.add(eGroup);
        }

        // Quantum Cloud
        const cloudGeo = new THREE.BufferGeometry();
        const cloudPts = [];
        for(let k=0; k < count * 2000; k++) {
            const t = Math.random() * Math.PI * 2;
            const p = Math.acos(2 * Math.random() - 1);
            const spread = (Math.random() - 0.5) * 15; // Cloud fuzziness
            const actualR = r + spread;
            cloudPts.push(actualR * Math.sin(p) * Math.cos(t), actualR * Math.sin(p) * Math.sin(t), actualR * Math.cos(p));
        }
        cloudGeo.setAttribute('position', new THREE.Float32BufferAttribute(cloudPts, 3));
        const cloudMat = new THREE.PointsMaterial({color: 0x00ffff, size: 0.3, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending});
        cloudGroup.add(new THREE.Points(cloudGeo, cloudMat));

        rem -= count;
    });

    // Apply Toggle State
    orbitGroup.visible = !isQuantum;
    electronGroup.visible = !isQuantum;
    cloudGroup.visible = isQuantum;
}

// ---------------- 7. HUD UPDATE ----------------
function updateHUD(scaleLevel) {
    let scaleTitle = "", magnitude = "", physicsInfo = "", highlightColor = "";
    if (scaleLevel === 0) {
        scaleTitle = "ATOMIC ORBITAL SCALE"; magnitude = "10⁻¹⁰ Meters (Angstrom)";
        physicsInfo = "Electromagnetic Force dominant. Electrons occupy specific energy shells (Bohr) or probability clouds (Quantum).";
        highlightColor = "#00ffff";
    } else if (scaleLevel === 1) {
        scaleTitle = "SUBATOMIC SCALE"; magnitude = "10⁻¹⁵ Meters (Femtometer)";
        physicsInfo = "Strong Nuclear Force active. Gluon fields bind Quarks together to form Protons and Neutrons.";
        highlightColor = "#33ff33";
    } else {
        scaleTitle = "PLANCK SCALE (STRING THEORY)"; magnitude = "10⁻³⁵ Meters (Planck Length)";
        physicsInfo = "Point particles dissolve into 1D Energy Filaments. Resonant frequencies dictate particle mass and charge.";
        highlightColor = "#ff33ff";
    }

    hud.innerHTML = `
        <div style="font-size:1.6em; border-bottom:1px solid ${highlightColor}; margin-bottom:12px; padding-bottom:6px; font-weight:bold; letter-spacing:2px; color:#fff;">
            ${currentElementName.toUpperCase()} [${currentElementData.s}]
        </div>
        <div style="color:#ddd; margin-bottom:4px; font-size:1.1em;">Atomic Number: <span style="color:${highlightColor}; font-weight:bold;">${currentElementData.p}</span></div>
        <div style="color:#ddd; margin-bottom:16px; font-size:1.1em;">Atomic Mass: <span style="color:${highlightColor}; font-weight:bold;">${currentElementData.p + (currentElementData.n || currentElementData.p)} u</span></div>
        <div style="font-size:1.0em; color:#888; margin-top:15px; text-transform:uppercase;">Current Observation Level:</div>
        <div style="font-size:1.3em; font-weight:bold; text-shadow:0 0 8px ${highlightColor}; color:${highlightColor}; margin:5px 0;">${scaleTitle}</div>
        <div style="color:#fff; background:rgba(255,255,255,0.1); padding:4px 8px; border-radius:4px; display:inline-block; margin-bottom:12px;">${magnitude}</div>
        <div style="font-size:0.95em; color:#ccc; line-height:1.5; border-left:3px solid ${highlightColor}; padding-left:10px;">
            <i style="color:${highlightColor}; font-style:normal;">[DATA]</i> ${physicsInfo}
        </div>
    `;
    hud.style.borderColor = highlightColor;
    hud.style.boxShadow = `0 0 20px ${highlightColor}33`;
}

// ---------------- 8. EVENT LISTENERS ----------------
select.addEventListener('change', (e) => buildAtom(e.target.value));
document.getElementById('btn-audio').onclick = initAudio;
document.getElementById('btn-dive').onclick = () => { isDiving = true; controls.enabled = false; };
document.getElementById('time-slider').oninput = (e) => { 
    timeScale = parseFloat(e.target.value); 
    document.getElementById('time-val').textContent = timeScale.toFixed(2); 
};
document.getElementById('btn-quantum').onclick = () => {
    isQuantum = !isQuantum;
    orbitGroup.visible = !isQuantum;
    electronGroup.visible = !isQuantum;
    cloudGroup.visible = isQuantum;
    document.getElementById('btn-quantum').textContent = isQuantum ? "🪐 SWITCH TO BOHR MODEL" : "⚛️ SWITCH TO QUANTUM CLOUD";
};

// ---------------- 9. ANIMATION ----------------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 2.5, 0.4, 0.85));

function animate() {
    requestAnimationFrame(animate);
    
    // Time Dilation Logic
    const now = performance.now();
    const delta = (now - lastTime) * 0.001;
    lastTime = now;
    globalTime += delta * timeScale;
    const time = globalTime; 

    // Cinematic Auto-Dive
    if (isDiving) {
        camera.position.lerp(new THREE.Vector3(0.5, 0.5, 2.8), 0.015);
        if (camera.position.length() < 3.2) { isDiving = false; controls.enabled = true; }
    }

    const dist = camera.position.length();

    // Scale State & Audio Updates
    let newScaleState = (dist >= 20) ? 0 : (dist >= 6) ? 1 : 2;
    if (newScaleState !== currentScaleState || forceHudUpdate) {
        updateHUD(newScaleState);
        currentScaleState = newScaleState;
        forceHudUpdate = false;
    }

    if (audioCtx) {
        const aNow = audioCtx.currentTime;
        if (currentScaleState === 0) {
            atomicGain.gain.setTargetAtTime(0.4, aNow, 0.1);
            quarkGain.gain.setTargetAtTime(0, aNow, 0.1);
            stringGain.gain.setTargetAtTime(0, aNow, 0.1);
        } else if (currentScaleState === 1) {
            atomicGain.gain.setTargetAtTime(0.1, aNow, 0.1);
            quarkGain.gain.setTargetAtTime(0.15, aNow, 0.1);
            stringGain.gain.setTargetAtTime(0, aNow, 0.1);
        } else {
            atomicGain.gain.setTargetAtTime(0, aNow, 0.1);
            quarkGain.gain.setTargetAtTime(0.05, aNow, 0.1);
            stringGain.gain.setTargetAtTime(0.15, aNow, 0.1);
        }
    }

    nucleusGroup.children.forEach(nGroup => {
        const shell = nGroup.children[0];
        const internals = nGroup.children[1];
        
        if (dist >= 20) {
            shell.material.opacity = 1.0; shell.children[0].element.style.opacity = "1";
            internals.visible = false;
        } else {
            shell.material.opacity = THREE.MathUtils.lerp(shell.material.opacity, 0.05, 0.1);
            shell.children[0].element.style.opacity = "0.05";
            internals.visible = true;

            internals.children.forEach(qc => {
                const a = time * 2 + qc.userData.phase;
                qc.position.set(Math.cos(a)*1.2, Math.sin(a)*1.2, Math.cos(a*0.5)*0.7);

                const qMesh = qc.children[0], sMesh = qc.children[1];
                const qLabel = qc.children[2].element, sLabel = qc.children[3].element;

                if (dist < 6) {
                    qMesh.material.opacity = THREE.MathUtils.lerp(qMesh.material.opacity, 0, 0.1);
                    qLabel.style.opacity = "0";
                    sMesh.material.opacity = THREE.MathUtils.lerp(sMesh.material.opacity, 1, 0.1);
                    sLabel.style.opacity = "1";

                    const positions = sMesh.geometry.attributes.position.array;
                    let ptIdx = 0; const numPts = 250;
                    for (let k = 0; k <= numPts; k++) {
                        const t = (k / numPts) * Math.PI * 2;
                        const rBase = 0.4 + 0.1 * Math.sin(3 * t + time * 5);
                        let x = rBase * Math.cos(2 * t);
                        let y = rBase * Math.sin(2 * t);
                        let z = 0.2 * Math.sin(3 * t);
                        const waveX = Math.sin(t * 12 + time * 25) * 0.06;
                        const waveY = Math.cos(t * 15 - time * 30) * 0.06;
                        const waveZ = Math.sin(t * 18 + time * 35) * 0.06;
                        const micro = Math.sin(t * 50 - time * 60) * 0.015;
                        positions[ptIdx++] = x + waveX + (Math.cos(t) * micro);
                        positions[ptIdx++] = y + waveY + (Math.sin(t) * micro);
                        positions[ptIdx++] = z + waveZ + micro;
                    }
                    sMesh.geometry.attributes.position.needsUpdate = true;
                } else {
                    qMesh.material.opacity = 1; qLabel.style.opacity = "1";
                    sMesh.material.opacity = 0; sLabel.style.opacity = "0";
                }
            });
        }
    });

    electronGroup.children.forEach(e => {
        const d = e.userData; const a = time * d.speed * 60 + d.angle;
        e.position.set(Math.cos(a) * d.r, 0, Math.sin(a) * d.r);
    });
    if (isQuantum) cloudGroup.rotation.y += delta * 0.1;

    nucleusGroup.rotation.y += delta * 3;
    if(controls.enabled) controls.update();
    composer.render(); labelRenderer.render(scene, camera);
}

buildAtom("Carbon");
animate();