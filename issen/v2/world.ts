import * as T from "three";
export const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(37, 1, 0.06, 130),
  renderer = new T.WebGLRenderer({
    canvas: document.querySelector("canvas")!,
    antialias: true,
  });
export const { sin, cos, PI } = Math,
  V = T.Vector3;
export function rand(i: number) {
  const a = sin(i * 125.724 + 71.71) * 43758.5;
  return a - Math.floor(a);
}
const sky = document.createElement("canvas");
sky.width = 2048;
sky.height = 1024;
const c = sky.getContext("2d")!;
let g = c.createRadialGradient(1024, 211, 30, 1024, 211, 830);
["#e6faff", "#6d9bc0", "#1f4364", "#08172e", "#030716"].forEach((s, i) =>
  g.addColorStop(i / 4, s),
);
c.fillStyle = g;
c.fillRect(0, 0, 2048, 1024);
c.fillStyle = "#ecfaff";
c.beginPath();
c.arc(1024, 207, 133, 0, 7);
c.fill();
for (let j = 0; j < 4; j++) {
  c.fillStyle = ["#7196ada6", "#426785bb", "#1c3955", "#08182c"][j];
  c.beginPath();
  c.moveTo(0, 720);
  for (let x = 0; x <= 2048; x += 2) {
    const h = Math.abs(x - 1024) / 1024;
    c.lineTo(
      x,
      292 +
        j * 36 -
        h *
          (148 +
            74 * sin(x * 0.009 + j) +
            38 * cos(x * 0.021 + j) +
            14 * sin(x * 0.06) +
            10 * rand(x)) +
        19 * sin(x * 0.012 + j),
    );
  }
  c.lineTo(2048, 720);
  c.fill();
  for (let k = 0; k < 200; k++) {
    c.fillStyle = "#e2faff08";
    c.fillRect(
      2048 * rand(k + 5),
      290 + j * 35 + rand(k) * 48,
      rand(k + 7) * 430,
      rand(k + 1) * 5,
    );
  }
}
const bg = new T.CanvasTexture(sky);
bg.colorSpace = T.SRGBColorSpace;
scene.background = bg;
export function resize() {
  const w = innerWidth,
    h = innerHeight;
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65, 2200 / w));
  renderer.setSize(w, h);
  bg.repeat.set(Math.min(1, cam.aspect / 2), Math.min(1, 2 / cam.aspect));
  bg.offset.set((1 - bg.repeat.x) / 2, 1 - bg.repeat.y);
}
resize();
onresize = resize;
const sun = new T.DirectionalLight(0xd2edff, 2.4);
sun.position.set(-4, 7, 2);
scene.add(sun, new T.HemisphereLight(0xc4dfff, 0x465782, 1.3));
const rim = new T.DirectionalLight(0x94ceff, 3);
rim.position.set(0, 3, -7);
scene.add(rim);
export const uniforms = {
  hit: { value: new T.Vector2() },
  origin: { value: new T.Vector2() },
  other: { value: new T.Vector2() },
  depth: { value: 0 },
  clock: { value: 0 },
  burst: { value: 0 },
  rings: { value: 0 },
  dark: { value: 0 },
  paper: { value: 0 },
  focus: { value: 0 },
};
const lake = new T.Mesh(
  new T.PlaneGeometry(220, 130),
  new T.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `
varying vec3 p; uniform vec2 origin,other,hit;uniform float clock,burst,rings,dark,focus,depth,paper;
float hash(vec2 q){return fract(sin(dot(q,vec2(18.43,92.63)))*42571.3);}
float noise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
void main(){
vec2 q=p.xz+origin;float t=clock;
float n=noise(q*vec2(2.,27.)+vec2(t*.6,t))-0.5;
float l=noise(q*vec2(.6,6.)-t*.48)-.5;
float z=max(0.,-q.y);float d=length(p.xz-hit)+.03*n;
float stripe=exp(-abs(q.x+n*1.4+l*1.8)/(0.4+z*.17));
vec3 col=vec3(.017,.052,.102)+vec3(.12,.27,.39)*(.54+n*.54+l*.6)*(.5+smoothstep(0.,15.,z));
col+=vec3(.63,.83,1.)*stripe*(.17+smoothstep(.09,.42,n+l*.48))*(.52+smoothstep(1.,11.,z));
// Broken gilt rings under the surface give travelling shots a fixed landmark.
float R=length(q)+n*.027;
float a=atan(q.y,q.x);
float line=abs(fract(R/3.4+.5)-.5);
float tick=step(.935,cos(a*72.))*step(line,.036);
float gold=max(tick*.58,1.-smoothstep(.001,.006+fwidth(R)*.24,line));
col+=vec3(.38,.25,.11)*gold*(.36+l*.37+n*.34)*(1.-smoothstep(10.,15.,R));
float r=min(length(p.xz-vec2(focus,depth)),length(p.xz-other))+.03*n;
float wave=pow(.5+.5*cos(r*33.-t*4.),13.)*exp(-r*1.75);
col+=vec3(.31,.56,.8)*(wave+smoothstep(.97,1.,cos(d*10.-rings*9.))*exp(-abs(d-rings*5.))*burst);
col+=vec3(.92,.61,.24)*burst*exp(-abs(d-rings*4.)*3.);
col=mix(col,vec3(.18,.33,.46),smoothstep(9.,25.,z)*.52);
gl_FragColor=vec4(mix(col*(1.-dark),vec3(.94,.87,.75)+.055*l+.032*n,paper),1.);}`,
  }),
);
lake.rotation.x = -PI / 2;
lake.position.z = 25;
scene.add(lake);
