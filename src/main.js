import * as THREE from 'three';
import './style.css';

const canvas = document.querySelector('#game');
const mini = document.querySelector('#minimap');
const mapCtx = mini.getContext('2d');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#d7a56e');
scene.fog = new THREE.FogExp2('#d7a56e', 0.0062);
const camera = new THREE.PerspectiveCamera(61, innerWidth / innerHeight, 0.1, 260);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.13;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const mat = (color, roughness = 0.88, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const M = {
  earth: mat('#b78a5a'), earthLight: mat('#c49a68'), road: mat('#8b6749'), wall: mat('#d5a77a'), wallLight: mat('#e0b98d'), pink: mat('#c8795d'), red: mat('#a9523f'), cream: mat('#ecd2a7'), trim: mat('#9f6348'), dark: mat('#372820'), wood: mat('#74513a'), green: mat('#70804a'), leaf: mat('#587343'), leaf2: mat('#78884d'), crop: mat('#80904a'), gold: mat('#d8ad67'), cloth: mat('#b7442e'), blue: mat('#41677a'), skin: mat('#a96845'), pants: mat('#3e4e53'), tire: mat('#201f1d'), metal: mat('#766c5b', .48, { metalness: .35 }), glass: mat('#71908b', .25, { metalness: .05, transparent: true, opacity: .7 }), white: mat('#efe5ce'), flower: mat('#ddb49a')
};
scene.add(new THREE.HemisphereLight('#ffe9c9', '#74553b', 2.05));
const sun = new THREE.DirectionalLight('#fff0d6', 3.15);
sun.position.set(-45, 70, 32); sun.castShadow = true;
sun.shadow.mapSize.set(1536, 1536);
sun.shadow.camera.left = -80; sun.shadow.camera.right = 80; sun.shadow.camera.top = 80; sun.shadow.camera.bottom = -80;
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.035;
scene.add(sun);
const fill = new THREE.DirectionalLight('#f0b887', .72); fill.position.set(45, 22, -50); scene.add(fill);

const worldSize = 190;
function heightAt(x, z) { return 0.25 * Math.sin(x * .055) + .32 * Math.cos(z * .045) + .15 * Math.sin((x + z) * .09); }
const terrainGeo = new THREE.PlaneGeometry(worldSize, worldSize, 100, 100);
terrainGeo.rotateX(-Math.PI / 2);
const posAttr = terrainGeo.attributes.position;
for (let i = 0; i < posAttr.count; i++) posAttr.setY(i, heightAt(posAttr.getX(i), posAttr.getZ(i)));
terrainGeo.computeVertexNormals();
const terrainMat = mat('#c8a06c', 1);
const terrain = new THREE.Mesh(terrainGeo, terrainMat); terrain.receiveShadow = true; scene.add(terrain);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), mat('#b88a5a'));
ground.rotation.x = -Math.PI / 2; ground.position.y = -0.65; ground.receiveShadow = true; scene.add(ground);

function box(parent, x, y, z, sx, sy, sz, material, cast = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
  mesh.position.set(x, y, z); mesh.castShadow = cast; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
function sphere(parent, x, y, z, sx, sy, sz, material, seg = 12) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, seg, Math.max(8, seg >> 1)), material);
  mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
function cylinder(parent, x, y, z, radiusTop, radiusBottom, height, material, segments = 10) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), material);
  mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
function addRoad(points, width, material = M.road) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, heightAt(x, z) + .045, z)));
  const steps = Math.ceil(curve.getLength() / 2.5), verts = [], uvs = [], indices = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, p = curve.getPoint(t), tangent = curve.getTangent(t);
    const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize().multiplyScalar(width / 2);
    verts.push(p.x + side.x, p.y, p.z + side.z, p.x - side.x, p.y, p.z - side.z); uvs.push(0, t * 5, 1, t * 5);
    if (i < steps) { const a = i * 2; indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geo.setIndex(indices); geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material); mesh.receiveShadow = true; scene.add(mesh);
}
addRoad([[0, 94], [0, 45], [0, 0], [1, -45], [0, -94]], 7.5);
addRoad([[-91, -18], [-48, -18], [0, -18], [48, -18], [91, -18]], 6.4);
addRoad([[-82, 44], [-44, 44], [-10, 40], [0, 33]], 5.2);
addRoad([[0, -18], [25, -23], [50, -42], [84, -56]], 5.5);
addRoad([[-77, -68], [-40, -53], [0, -51], [40, -60], [77, -80]], 5.2);

// Village architecture: carved sandstone havelis, courtyards, temple and wells.
const structures = [];
function makeHaveli(x, z, scale = 1, color = M.wall, name = 'Haveli') {
  const g = new THREE.Group(); g.position.set(x, heightAt(x, z), z); g.scale.setScalar(scale); scene.add(g);
  const w = 8.5, d = 7.3, h = 5.3;
  box(g, 0, h / 2, 0, w, h, d, color);
  // Flat roof terrace, parapet and decorative sandstone cornices.
  box(g, 0, h + .13, 0, w + .45, .26, d + .45, M.trim);
  box(g, 0, h + .38, -d / 2 + .08, w + .35, .58, .25, M.wallLight);
  box(g, -w / 2 + .08, h + .38, 0, .24, .58, d, M.wallLight);
  box(g, w / 2 - .08, h + .38, 0, .24, .58, d, M.wallLight);
  box(g, 0, h + .38, d / 2 - .08, w + .35, .58, .25, M.wallLight);
  for (let ix = -1; ix <= 1; ix++) {
    const wx = ix * 2.35;
    box(g, wx, 2.25, d / 2 + .045, .95, 1.5, .12, M.trim);
    box(g, wx, 2.25, d / 2 + .13, .64, 1.15, .12, M.dark);
    box(g, wx, 1.76, d / 2 + .22, .09, .65, .07, M.gold);
    box(g, wx, 2.6, d / 2 + .22, .78, .08, .08, M.gold);
    // upper jharokha window and canopy
    box(g, wx, 4.25, d / 2 + .09, 1.03, 1.0, .16, M.trim);
    box(g, wx, 4.25, d / 2 + .19, .72, .74, .10, M.dark);
    box(g, wx, 4.78, d / 2 + .24, 1.42, .12, .65, M.wallLight);
    box(g, wx, 4.25, d / 2 + .26, .07, .85, .09, M.gold);
  }
  // Entrance arch as a carved portal with a rounded crown.
  box(g, 0, 1.35, d / 2 + .12, 1.5, 2.7, .2, M.wood);
  box(g, 0, 1.28, d / 2 + .24, .84, 2.26, .12, M.dark);
  sphere(g, 0, 2.42, d / 2 + .24, .44, .44, .12, M.dark, 16);
  box(g, -1.02, 1.42, d / 2 + .19, .16, 2.9, .18, M.gold);
  box(g, 1.02, 1.42, d / 2 + .19, .16, 2.9, .18, M.gold);
  // rooftop chhatri kiosks
  for (const [cx, cz] of [[-2.7, -1.8], [2.7, -1.8]]) {
    cylinder(g, cx, h + .82, cz, .75, .9, .5, M.wallLight, 8);
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; cylinder(g, cx + Math.cos(a) * .59, h + 1.28, cz + Math.sin(a) * .59, .055, .065, .95, M.trim, 6); }
    const dome = new THREE.Mesh(new THREE.SphereGeometry(.78, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.red); dome.position.set(cx, h + 1.73, cz); dome.castShadow = true; g.add(dome);
  }
  // side wall ledges, corner pilasters and steps
  for (const sx of [-1, 1]) box(g, sx * (w / 2 - .25), 2.8, -d / 2 - .05, .28, 5.6, .3, M.trim);
  for (let i = 0; i < 3; i++) box(g, 0, .12 + i * .12, d / 2 + .65 + i * .4, 2.6 - i * .35, .24, .65, M.cream);
  structures.push({ x, z, radius: 7.5 * scale, name }); return g;
}
function makeHouse(x, z, scale = 1, color = M.pink, name = 'Courtyard home') {
  const g = new THREE.Group(); g.position.set(x, heightAt(x, z), z); g.scale.setScalar(scale); scene.add(g);
  const w = 7.2, d = 6.2, h = 3.6;
  box(g, 0, h / 2, 0, w, h, d, color);
  box(g, 0, h + .18, 0, w + .35, .36, d + .35, M.trim);
  box(g, 0, h + .48, -d / 2, w + .2, .5, .22, M.cream);
  box(g, -w / 2, h + .48, 0, .2, .5, d, M.cream); box(g, w / 2, h + .48, 0, .2, .5, d, M.cream);
  box(g, 0, 1.05, d / 2 + .08, 1.3, 2.1, .14, M.wood); box(g, 0, 1.05, d / 2 + .17, .85, 1.75, .1, M.dark);
  for (const wx of [-2.15, 2.15]) {
    box(g, wx, 2.35, d / 2 + .09, 1.05, .92, .16, M.trim);
    box(g, wx, 2.35, d / 2 + .18, .72, .65, .1, M.dark);
    box(g, wx, 2.35, d / 2 + .25, .08, .72, .08, M.gold);
    box(g, wx, 2.85, d / 2 + .21, 1.3, .11, .38, M.cream);
  }
  box(g, 0, h + .13, 0, 1.5, .24, 1.5, M.trim);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(.76, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.cream); dome.position.set(0, h + .25, 0); dome.castShadow = true; g.add(dome);
  for (let i = 0; i < 3; i++) box(g, 0, .12 + i * .12, d / 2 + .55 + i * .36, 2.1 - i * .25, .24, .55, M.cream);
  structures.push({ x, z, radius: 5.5 * scale, name }); return g;
}
function makeTemple(x, z) {
  const g = new THREE.Group(); g.position.set(x, heightAt(x, z), z); scene.add(g);
  box(g, 0, 2.7, 0, 11, 5.4, 9, M.cream);
  box(g, 0, 5.55, 0, 11.6, .35, 9.6, M.red);
  box(g, 0, 2.1, 4.56, 2.8, 4.2, .3, M.red); box(g, 0, 2, 4.75, 1.65, 3.8, .16, M.dark);
  sphere(g, 0, 3.5, 4.78, .82, .82, .13, M.dark, 16);
  for (const xoff of [-3.65, 0, 3.65]) { cylinder(g, xoff, 2.8, 4.5, .18, .23, 5.2, M.gold, 10); cylinder(g, xoff, 5.45, 4.5, .4, .4, .18, M.cream, 10); }
  for (const [sx, sz, r, h] of [[0, 8, 2.1, 5.4], [-3.8, 0, 1.5, 3.7], [3.8, 0, 1.5, 3.7]]) {
    cylinder(g, sx, 5.65 + h / 2, sz, r * .42, r, h, M.pink, 10);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r * .63, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.red); dome.position.set(sx, 5.65 + h, sz); dome.castShadow = true; g.add(dome);
    cylinder(g, sx, 5.65 + h + r * .65, sz, .08, .12, .65, M.gold, 8);
  }
  for (let i = 0; i < 5; i++) box(g, 0, .12 + i * .14, 5.3 + i * .38, 4.8 - i * .45, .24, .7, M.cream);
  structures.push({ x, z, radius: 12, name: 'Shri Surya Temple' });
}
makeHaveli(-14, -30, 1.05, M.wall, 'Thakur Haveli');
makeHaveli(16, -33, .85, M.pink, 'Blue Door Haveli');
makeHaveli(-21, 4, .9, M.cream, 'Old Haveli');
makeHaveli(22, 10, .82, M.wall, 'Market Haveli');
makeHouse(-12, 22, 1, M.pink, 'Potter’s home'); makeHouse(14, 26, .92, M.wall, 'Courtyard home');
makeHouse(-25, -50, 1.1, M.cream, 'Farmstead'); makeHouse(21, -54, .9, M.red, 'Shepherd’s home');
makeTemple(38, -14);

// Acacia trees, village wells, crop rows, fences, pots and distant rocks.
function makeTree(x, z, size = 1) {
  const g = new THREE.Group(); g.position.set(x, heightAt(x, z), z); g.scale.setScalar(size); scene.add(g);
  cylinder(g, 0, 1.65, 0, .28, .4, 3.3, M.wood, 8);
  for (const [cx, cy, cz, r] of [[0, 3.2, 0, 1.7], [-.85, 3.1, .1, 1.2], [.9, 3.25, -.15, 1.35], [0, 4, .1, 1.18], [.3, 2.85, .75, .95]]) sphere(g, cx, cy, cz, r, r * .68, r * .82, M.leaf, 12);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .3; cylinder(g, Math.cos(a) * .43, 2.85, Math.sin(a) * .43, .12, .18, 1.65, M.wood, 7).rotation.z = Math.cos(a) * -.5; }
  return g;
}
const treeSpots = [[-39,4],[-37,18],[36,19],[38,27],[-34,-30],[33,-40],[-50,-37],[47,51],[-61,55],[60,-3],[-62,-4],[62,-63],[-59,-72],[5,-68],[-7,63],[76,12],[-82,18],[82,40],[-44,72],[42,72],[5,87],[-22,70],[54,-81],[-71,-46]];
treeSpots.forEach(([x,z],i)=>makeTree(x,z,.8+(i%4)*.13));
function makeWell(x,z) {
  const y=heightAt(x,z), g=new THREE.Group(); g.position.set(x,y,z); scene.add(g);
  cylinder(g,0,.4,0,1.35,1.5,.8,M.trim,12);
  cylinder(g,0,.85,0,1.12,1.22,.12,M.cream,12);
  cylinder(g,0,1.15,0,.9,.98,.5,M.dark,12);
  for(const sx of [-1,1]){box(g,sx*1.35,1.8,0,.2,2.4,.2,M.wood);}
  box(g,0,3,-.08,3.2,.18,.2,M.wood); cylinder(g,0,2.55,-.12,.12,.12,1.1,M.wood,8);
  cylinder(g,0,2.1,0,.07,.07,1.8,M.wood,8);
}
makeWell(-4, 11); makeWell(31, 31);
function makeFarm(x,z,w,d,rows=9) {
  const g=new THREE.Group(); g.position.set(x,heightAt(x,z),z); scene.add(g);
  for(const edge of [-1,1]) box(g,edge*w/2,.12,0,.35,.28,d,M.earthLight,false);
  for(let i=0;i<rows;i++){
    const rx=-w/2+1+i*(w-2)/(rows-1);
    box(g,rx,.12,0,.06,.22,d-.5,M.earth,false);
    for(let j=0;j<Math.floor(d/2);j++){
      const pz=-d/2+1+j*2;
      for(const side of [-.25,.25]){
        const plant=cylinder(g,rx+side,.42,pz,.055,.12,.62,M.crop,5); plant.rotation.z=(side>0?1:-1)*.18;
        sphere(g,rx+side*1.7,.58,pz,.24,.08,.14,M.leaf2,7);
      }
    }
  }
}
makeFarm(-56, -4, 22, 30, 10); makeFarm(62, 18, 23, 28, 10); makeFarm(-45,-81,27,17,11);
function makePot(x,z,color=M.red){const g=new THREE.Group();g.position.set(x,heightAt(x,z),z);scene.add(g);cylinder(g,0,.34,0,.24,.38,.62,color,9);cylinder(g,0,.67,0,.12,.22,.12,M.cream,9);}
[[-10,27],[17,28],[-19,-26],[19,-30],[24,-50],[-27,-48],[1,15]].forEach(([x,z],i)=>makePot(x,z,i%2?M.pink:M.red));
for(const [x,z,len] of [[-30,18,17],[29,24,16],[-28,-40,15],[30,-48,14]]){
  const g=new THREE.Group();g.position.set(x,heightAt(x,z),z);scene.add(g);
  for(let i=0;i<8;i++){const px=-len/2+i*len/7;box(g,px,.52,0,.14,1.04,.14,M.wood);}
  box(g,0,.68,0,len,.12,.13,M.wood);box(g,0,.36,0,len,.1,.13,M.wood);
}
for(let i=0;i<18;i++){
  const a=i/18*Math.PI*2, r=104+(i%3)*8, x=Math.cos(a)*r,z=Math.sin(a)*r;
  const rock=new THREE.Mesh(new THREE.ConeGeometry(8+(i%4)*2,16+(i%5)*3,5),mat(i%2?'#a8784f':'#9e714e'));
  rock.position.set(x,heightAt(x,z)+7,z);rock.scale.set(1.7,.8,1.2);rock.rotation.y=a*.65;rock.castShadow=true;scene.add(rock);
}

// Fully articulated low-poly human: torso, layered clothing, turban, arms and legs.
function makeHuman(isPlayer=false, outfit=M.cloth) {
  const root=new THREE.Group();
  const rig=new THREE.Group();root.add(rig);
  const torso=box(rig,0,1.27,0,.66,.82,.38,outfit);
  box(rig,0,1.79,-.015,.52,.18,.38,M.cream);
  box(rig,0,.82,0,.48,.28,.36,M.pants);
  const head=sphere(rig,0,2.03,0,.245,.31,.23,M.skin,14);
  sphere(rig,0,2.27,0,.285,.15,.27,isPlayer?M.cream:M.gold,12);
  const turbanBand=new THREE.Mesh(new THREE.TorusGeometry(.23,.045,6,16),isPlayer?M.cloth:M.red);turbanBand.position.set(0,2.22,0);turbanBand.rotation.x=Math.PI/2;rig.add(turbanBand);
  sphere(rig,.17,2.09,.12,.06,.035,.025,M.dark,8); sphere(rig,-.17,2.09,.12,.06,.035,.025,M.dark,8);
  const arms=[],legs=[];
  for(const side of [-1,1]){
    const arm=new THREE.Group();arm.position.set(side*.43,1.59,0);rig.add(arm);box(arm,0,-.34,0,.19,.68,.2,outfit);sphere(arm,0,-.72,.02,.13,.14,.13,M.skin,9);arms.push(arm);
    const leg=new THREE.Group();leg.position.set(side*.17,.77,0);rig.add(leg);box(leg,0,-.33,0,.23,.7,.27,M.pants);box(leg,0,-.69,.06,.27,.15,.42,M.wood);legs.push(leg);
  }
  const scarf=new THREE.Group();scarf.position.set(0,1.76,.02);rig.add(scarf);box(scarf,-.27,-.23,.04,.16,.5,.18,M.cream);scarf.rotation.z=-.1;
  root.userData={rig,arms,legs,head,torso,scarf,phase:Math.random()*5,isPlayer};return root;
}
const player=makeHuman(true);scene.add(player);player.position.set(0,heightAt(0,13),13);
const npcs=[];
function makeNpc(x,z,name,phrase,outfit){
  const model=makeHuman(false,outfit);model.position.set(x,heightAt(x,z),z);scene.add(model);
  npcs.push({model,x,z,homeX:x,homeZ:z,name,phrase,phase:Math.random()*8,goal:null,wait:2+Math.random()*6});
}
makeNpc(-4,-8,'Mohan','The morning breeze carries stories from the dunes.',M.blue);
makeNpc(25,4,'Gulabi','The temple bells ring just before the sun gets high.',M.cloth);
makeNpc(-28,25,'Rukma','Fresh bajra roti, straight from the clay oven!',M.gold);
makeNpc(50,30,'Kesar','The old stepwell is quiet at this hour.',M.blue);

// Parked vehicles have proper 3D silhouettes, rolling wheels and driver seat.
function wheel(parent,x,y,z,r=.43,width=.24){
  const w=new THREE.Mesh(new THREE.CylinderGeometry(r,r,width,14),M.tire);w.rotation.z=Math.PI/2;w.position.set(x,y,z);w.castShadow=true;w.receiveShadow=true;parent.add(w);
  const hub=new THREE.Mesh(new THREE.CylinderGeometry(r*.39,r*.39,width+.03,12),M.metal);hub.rotation.z=Math.PI/2;hub.position.copy(w.position);parent.add(hub);return w;
}
function makeJeep(x,z){
  const g=new THREE.Group();g.position.set(x,heightAt(x,z),z);scene.add(g);
  box(g,0,.75,0,2.05,.48,3.7,M.green);box(g,0,1.52,-.22,1.78,1.18,1.85,M.green);
  box(g,0,1.47,.78,1.55,.88,.07,M.glass);box(g,0,1.47,-1.16,1.54,.84,.07,M.glass);
  for(const sx of [-.92,.92])for(const sz of [-.96,.57])box(g,sx,1.47,sz,.08,1.06,.08,M.trim);
  box(g,0,2.15,-.22,1.98,.12,2.2,M.green);box(g,0,.92,1.89,1.72,.44,.12,M.dark);
  for(const sx of [-1,1]){box(g,sx,.68,1.91,.37,.38,.18,M.white);box(g,sx,.53,-1.88,.34,.23,.12,M.red);}
  const wheels=[];for(const sx of [-1.03,1.03])for(const sz of [-1.18,1.2])wheels.push(wheel(g,sx,.48,sz,.49,.28));
  box(g,0,1.21,.06,1.5,.14,.65,M.wood);
  g.userData={type:'JEEP',wheels,seat:new THREE.Vector3(0,0,0),wheelBase:2.4};vehicles.push(g);return g;
}
function makeMotorbike(x,z){
  const g=new THREE.Group();g.position.set(x,heightAt(x,z),z);scene.add(g);
  const wheels=[wheel(g,0,.48,-1.02,.46,.15),wheel(g,0,.48,1.03,.46,.15)];
  box(g,0,.88,0,.42,.55,.72,M.red);sphere(g,0,1.12,.14,.34,.17,.48,M.red,10);
  box(g,0,1.28,-.45,.52,.15,.87,M.dark);box(g,0,.9,-.68,.09,.75,.09,M.metal);
  const handle=box(g,0,1.37,.91,1,.08,.08,M.metal);handle.rotation.z=.08;
  cylinder(g,0,1.08,1.13,.19,.18,.2,M.gold,10);
  for(const sx of [-1,1]){const bar=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,.92,7),M.metal);bar.position.set(sx*.22,.91,.2);bar.rotation.z=sx*.42;g.add(bar);}
  g.userData={type:'MOTORBIKE',wheels,seat:new THREE.Vector3(0,0,0),wheelBase:2.05};vehicles.push(g);return g;
}
function makeTractor(x,z){
  const g=new THREE.Group();g.position.set(x,heightAt(x,z),z);scene.add(g);
  box(g,0,.87,-.15,1.65,.55,2.55,M.red);box(g,0,1.48,-.4,1.55,.12,1.5,M.red);box(g,0,1.68,-.45,1.28,.12,.1,M.metal);
  for(const sx of [-1,1]){box(g,sx*.62,1.35,-.3,.09,.75,.09,M.metal);wheel(g,sx*.8,.52,-.87,.6,.35);wheel(g,sx*.8,.43,1.03,.38,.27);}
  box(g,0,.93,1.25,1.5,.47,.12,M.metal);
  g.userData={type:'TRACTOR',wheels:[],seat:new THREE.Vector3(0,0,0),wheelBase:2.2};vehicles.push(g);return g;
}
const vehicles=[];
makeJeep(8,15);makeMotorbike(-7,17);makeTractor(70,36);

let yaw=Math.PI, pitch=.12, currentVehicle=null, vehicleSpeed=0, jumpVelocity=0, jumpOffset=0, onGround=true;
let started=false, lastTime=performance.now(), elapsed=0, nearest=null, toastTimer=0;
const keys=new Set();
const playerState={x:0,z:13};
const joy={x:0,y:0,active:false};
const clockEl=document.querySelector('#clock');
const speedEl=document.querySelector('#speed-text');
const statusEl=document.querySelector('#status-text');
const toastEl=document.querySelector('#toast');
function showToast(message,duration=2500){toastEl.textContent=message;toastEl.classList.add('show');toastTimer=duration;}
function clamp(v,min,max){return Math.max(min,Math.min(max,v));}
function nearFeature(x,z){
  let best=null, dist=Infinity;
  for(const v of vehicles){const d=Math.hypot(x-v.position.x,z-v.position.z);if(d<dist){dist=d;best={kind:'vehicle',object:v,distance:d};}}
  for(const n of npcs){const d=Math.hypot(x-n.model.position.x,z-n.model.position.z);if(d<dist){dist=d;best={kind:'npc',object:n,distance:d};}}
  for(const s of structures){const d=Math.max(0,Math.hypot(x-s.x,z-s.z)-s.radius);if(d<dist){dist=d;best={kind:'place',object:s,distance:d};}}
  return best;
}
function interact(){
  if(currentVehicle){showToast(`Press E to leave the ${currentVehicle.userData.type.toLowerCase()}.`);exitVehicle();return;}
  const hit=nearFeature(playerState.x,playerState.z);
  if(!hit||hit.distance>4.2){showToast('Nothing nearby to interact with.');return;}
  if(hit.kind==='vehicle'&&hit.distance<3.6){
    currentVehicle=hit.object;vehicleSpeed=0;currentVehicle.rotation.y=yaw;
    const forward=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw));
    playerState.x=currentVehicle.position.x;playerState.z=currentVehicle.position.z;
    showToast(`You climbed onto the ${currentVehicle.userData.type}. W / S to ride, A / D to steer.`);return;
  }
  if(hit.kind==='npc'&&hit.distance<3.8){
    showToast(`${hit.object.name}: “${hit.object.phrase}”`,4800);return;
  }
  if(hit.kind==='place'){showToast(`${hit.object.name} · A story written in sun-baked stone.`,3600);}
}
function exitVehicle(){
  if(!currentVehicle)return;
  const v=currentVehicle, right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
  playerState.x=v.position.x+right.x*2.2;playerState.z=v.position.z+right.z*2.2;
  player.position.set(playerState.x,heightAt(playerState.x,playerState.z),playerState.z);player.visible=true;
  currentVehicle=null;vehicleSpeed=0;showToast('Back on foot. The road is yours.');
}
window.addEventListener('keydown',e=>{
  const key=e.key.toLowerCase();keys.add(key);
  if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(key))e.preventDefault();
  if(key==='e'&&!e.repeat)interact();
  if(key===' '&&!e.repeat&&!currentVehicle&&onGround){jumpVelocity=6.4;jumpOffset=0;onGround=false;}
  if(key==='escape'&&currentVehicle)exitVehicle();
});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
window.addEventListener('blur',()=>keys.clear());

let dragPointer=null,lastPointerX=0,lastPointerY=0;
canvas.addEventListener('pointerdown',e=>{if(!started)return;dragPointer=e.pointerId;lastPointerX=e.clientX;lastPointerY=e.clientY;try{canvas.setPointerCapture(e.pointerId);}catch(_){}});
canvas.addEventListener('pointermove',e=>{if(dragPointer!==e.pointerId)return;const dx=e.clientX-lastPointerX,dy=e.clientY-lastPointerY;lastPointerX=e.clientX;lastPointerY=e.clientY;yaw-=dx*.0042;pitch=clamp(pitch+dy*.003,-.18,.68);});
canvas.addEventListener('pointerup',e=>{if(dragPointer===e.pointerId)dragPointer=null;});
const joyBase=document.querySelector('#joy-base'),joyKnob=document.querySelector('#joy-knob');
joyBase.addEventListener('pointerdown',e=>{e.preventDefault();joy.active=true;try{joyBase.setPointerCapture(e.pointerId);}catch(_){ }updateJoy(e);});
joyBase.addEventListener('pointermove',e=>{if(joy.active)updateJoy(e);});
function updateJoy(e){const r=joyBase.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),limit=r.width*.34,d=Math.hypot(dx,dy),scale=d>limit?limit/d:1;joy.x=dx*scale/limit;joy.y=-dy*scale/limit;joyKnob.style.transform=`translate(${dx*scale}px,${dy*scale}px)`;}
function resetJoy(){joy.active=false;joy.x=joy.y=0;joyKnob.style.transform='translate(0,0)';}
joyBase.addEventListener('pointerup',resetJoy);joyBase.addEventListener('pointercancel',resetJoy);
document.querySelector('#touch-jump').addEventListener('pointerdown',e=>{e.preventDefault();if(!currentVehicle&&onGround){jumpVelocity=6.4;jumpOffset=0;onGround=false;}});
document.querySelector('#touch-action').addEventListener('pointerdown',e=>{e.preventDefault();interact();});
const touchLook=document.querySelector('#touch-look');
let touchLookPointer=null,touchLookX=0,touchLookY=0;
touchLook.addEventListener('pointerdown',e=>{if(!started)return;e.preventDefault();touchLookPointer=e.pointerId;touchLookX=e.clientX;touchLookY=e.clientY;try{touchLook.setPointerCapture(e.pointerId);}catch(_){ }});
touchLook.addEventListener('pointermove',e=>{if(touchLookPointer!==e.pointerId)return;const dx=e.clientX-touchLookX,dy=e.clientY-touchLookY;touchLookX=e.clientX;touchLookY=e.clientY;yaw-=dx*.0042;pitch=clamp(pitch+dy*.003,-.18,.68);});
touchLook.addEventListener('pointerup',e=>{if(touchLookPointer===e.pointerId)touchLookPointer=null;});
touchLook.addEventListener('pointercancel',()=>{touchLookPointer=null;});

// Draw an orientable navigation map of roads, points of interest and the active player.
function drawMap(){
  const c=mapCtx,w=mini.width,h=mini.height;c.clearRect(0,0,w,h);
  c.save();c.beginPath();c.arc(w/2,h/2,w/2-2,0,Math.PI*2);c.clip();
  c.fillStyle='#c2a073';c.fillRect(0,0,w,h);
  const mapX=x=>w/2+x*.72,mapZ=z=>h/2+z*.72;
  c.strokeStyle='#8c6c4d';c.lineCap='round';c.lineJoin='round';
  const roads=[[[0,94],[0,45],[0,0],[1,-45],[0,-94]],[[-91,-18],[-48,-18],[0,-18],[48,-18],[91,-18]],[[-82,44],[-44,44],[-10,40],[0,33]],[[0,-18],[25,-23],[50,-42],[84,-56]],[[-77,-68],[-40,-53],[0,-51],[40,-60],[77,-80]]];
  c.lineWidth=5;c.strokeStyle='#8b6749';for(const road of roads){c.beginPath();road.forEach(([x,z],i)=>i?c.lineTo(mapX(x),mapZ(z)):c.moveTo(mapX(x),mapZ(z)));c.stroke();}
  c.fillStyle='#748154';for(const [x,z] of treeSpots){c.beginPath();c.arc(mapX(x),mapZ(z),2.1,0,Math.PI*2);c.fill();}
  c.fillStyle='#e7d2ab';for(const s of structures){c.beginPath();c.arc(mapX(s.x),mapZ(s.z),s.name.includes('Temple')?5:3.3,0,Math.PI*2);c.fill();}
  c.fillStyle='#8db76f';for(const n of npcs){c.beginPath();c.arc(mapX(n.model.position.x),mapZ(n.model.position.z),2,0,Math.PI*2);c.fill();}
  const px=currentVehicle?currentVehicle.position.x:playerState.x,pz=currentVehicle?currentVehicle.position.z:playerState.z;
  c.save();c.translate(mapX(px),mapZ(pz));c.rotate(-yaw);c.fillStyle='#f6d69d';c.beginPath();c.moveTo(0,-7);c.lineTo(5,5);c.lineTo(0,3);c.lineTo(-5,5);c.closePath();c.fill();c.restore();
  c.restore();
}

function collide(x,z){
  for(const s of structures){const dx=x-s.x,dz=z-s.z,d=Math.hypot(dx,dz),limit=Math.max(2.8,s.radius*.72);if(d<limit)return true;}
  return false;
}
function updateNpc(n,dt){
  n.phase+=dt;
  if(!n.goal){n.wait-=dt;if(n.wait<=0){const a=Math.random()*Math.PI*2,r=2+Math.random()*5;n.goal={x:clamp(n.homeX+Math.cos(a)*r,-85,85),z:clamp(n.homeZ+Math.sin(a)*r,-85,85)};}}
  let moving=false;
  if(n.goal){const dx=n.goal.x-n.model.position.x,dz=n.goal.z-n.model.position.z,d=Math.hypot(dx,dz);if(d<.3){n.goal=null;n.wait=3+Math.random()*8;}else{const step=Math.min(d,dt*.63);n.model.position.x+=dx/d*step;n.model.position.z+=dz/d*step;n.model.rotation.y=Math.atan2(dx,dz);moving=true;}}
  n.model.position.y=heightAt(n.model.position.x,n.model.position.z);
  animateHuman(n.model, moving?Math.sin(n.phase*5):Math.sin(n.phase*1.5)*.05, moving);
}
function animateHuman(model,swing,moving){
  const {arms,legs,rig,scarf}=model.userData;
  const factor=moving?1:.13;
  legs[0].rotation.x=swing*.72*factor;legs[1].rotation.x=-swing*.72*factor;
  arms[0].rotation.x=-swing*.55*factor;arms[1].rotation.x=swing*.55*factor;
  rig.position.y=moving?Math.abs(swing)*.035:0;scarf.rotation.z=-.1+Math.sin(elapsed*1.7+model.userData.phase)*.025;
}

const enterButton=document.querySelector('#enter-game');
enterButton.addEventListener('click',()=>{
  started=true;
  document.querySelector('#intro').classList.add('hidden');
  showToast('Drag to look. Use the road and follow the village bells.',3000);
});

window.addEventListener('resize',()=>{
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
});

function updateFrame(now){
  const dt=Math.min((now-lastTime)/1000,.05);lastTime=now;
  elapsed+=dt;

  if(started){
    if(currentVehicle){
      const throttle=(keys.has('w')||keys.has('arrowup')?1:0)-(keys.has('s')||keys.has('arrowdown')?1:0)+joy.y;
      const steer=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0)-joy.x;
      const maxSpeed=currentVehicle.userData.type==='MOTORBIKE'?15:11;
      if(Math.abs(throttle)>.05)vehicleSpeed+=throttle*dt*(throttle>0?7:5);
      else vehicleSpeed*=Math.pow(.91,dt*9);
      vehicleSpeed=clamp(vehicleSpeed,-maxSpeed*.45,maxSpeed);
      if(Math.abs(vehicleSpeed)>.18)yaw-=steer*dt*.72*(vehicleSpeed>=0?1:-1);
      const forward=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw));
      const nx=currentVehicle.position.x+forward.x*vehicleSpeed*dt;
      const nz=currentVehicle.position.z+forward.z*vehicleSpeed*dt;
      if(!collide(nx,nz)&&Math.abs(nx)<91&&Math.abs(nz)<91){currentVehicle.position.x=nx;currentVehicle.position.z=nz;}
      else vehicleSpeed*=-.18;
      currentVehicle.position.y=heightAt(currentVehicle.position.x,currentVehicle.position.z);
      currentVehicle.rotation.y=yaw;
      playerState.x=currentVehicle.position.x;playerState.z=currentVehicle.position.z;
      player.visible=false;
      for(const w of currentVehicle.userData.wheels||[])w.rotation.x-=vehicleSpeed*dt/w.geometry.parameters.radius;
      statusEl.textContent='DRIVING';speedEl.textContent=`${Math.round(Math.abs(vehicleSpeed)*3.6)} km/h`;
    }else{
      let f=(keys.has('w')||keys.has('arrowup')?1:0)-(keys.has('s')||keys.has('arrowdown')?1:0)+joy.y;
      let r=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0)+joy.x;
      const len=Math.hypot(f,r);if(len>1){f/=len;r/=len;}
      const forward=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw));
      const right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
      const mx=(forward.x*f+right.x*r)*dt*5.1;
      const mz=(forward.z*f+right.z*r)*dt*5.1;
      const nx=clamp(playerState.x+mx,-91,91),nz=clamp(playerState.z+mz,-91,91);
      if(!collide(nx,nz)){playerState.x=nx;playerState.z=nz;}
      if(mx||mz)player.rotation.y=Math.atan2(mx,mz);
      const groundedBase=heightAt(playerState.x,playerState.z);
      if(!onGround){
        jumpOffset+=jumpVelocity*dt;
        jumpVelocity-=15.5*dt;
        if(jumpOffset<=0){jumpOffset=0;jumpVelocity=0;onGround=true;}
      }
      player.position.y=groundedBase+clamp(jumpOffset,0,4);
      player.position.x=playerState.x;player.position.z=playerState.z;
      player.visible=true;
      animateHuman(player,Math.sin(elapsed*10)*(len>.1?1:0),len>.1);
      statusEl.textContent='ON FOOT';speedEl.textContent='0 km/h';
    }

    for(const n of npcs)updateNpc(n,dt);

    const target=currentVehicle?currentVehicle.position:player.position;
    const forward=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw));
    const distance=currentVehicle?8.2:7.2;
    const desired=new THREE.Vector3(target.x-forward.x*distance,target.y+(currentVehicle?2.4:2.1)+pitch*4,target.z-forward.z*distance);
    camera.position.lerp(desired,1-Math.pow(.001,dt));
    const look=new THREE.Vector3(target.x,target.y+(currentVehicle?.9:1.35),target.z);
    camera.lookAt(look);

    nearest=nearFeature(playerState.x,playerState.z);
    if(nearest&&nearest.distance<4.2){
      const label=nearest.kind==='npc'?nearest.object.name:nearest.kind==='vehicle'?`Ride ${nearest.object.userData.type}`:nearest.object.name;
      if(toastTimer<=0)showToast(`${label} — press E`,700);
    }
  }else{
    elapsed+=dt;
    camera.position.set(18+Math.sin(elapsed*.08)*2,12,28);
    camera.lookAt(0,2,-8);
  }

  toastTimer=Math.max(0,toastTimer-dt*1000);if(toastTimer<=0)toastEl.classList.remove('show');

  const hours=8+Math.floor((elapsed/20)%12),minutes=Math.floor((elapsed*3)%60).toString().padStart(2,'0');
  clockEl.textContent=`${hours.toString().padStart(2,'0')}:${minutes}`;
  drawMap();
  window.__gameState={started,x:playerState.x,z:playerState.z,y:player.position.y,yaw,pitch,onGround,jumpOffset,currentVehicle:currentVehicle?currentVehicle.userData.type:null,vehicleSpeed,status:statusEl.textContent,nearest:nearest?{kind:nearest.kind,distance:Number(nearest.distance.toFixed(3)),name:nearest.object.name||nearest.object.userData?.type||null}:null,camera:{x:Number(camera.position.x.toFixed(3)),y:Number(camera.position.y.toFixed(3)),z:Number(camera.position.z.toFixed(3))}};
  renderer.render(scene,camera);
  requestAnimationFrame(updateFrame);
}

requestAnimationFrame(updateFrame);
