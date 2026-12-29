import * as T from "three";
import { board, draw } from "./art";
import { ac, impact, score } from "./sound";
const el = (s: string) => document.querySelector<HTMLElement>(s)!;
const main = el("main"),
  title = el("#title"),
  hint = el("#hint"),
  sub = el("#sub"),
  lowButton = el("#low");
let low = matchMedia("(prefers-reduced-motion: reduce)").matches;
function label() {
  lowButton.textContent = "弱闪 · " + (low ? "开" : "关");
}
label();
lowButton.onclick = () => {
  low = !low;
  label();
  lowButton.blur();
};
let display = (u: number) => {};
const screen = document.createElement("canvas");
if (screen.getContext("webgl2")) {
  const renderer = new T.WebGLRenderer({ canvas: screen });
  renderer.setSize(1600, 900, false);
  main.append(screen);
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2),
    map = new T.CanvasTexture(board);
  map.generateMipmaps = false;
  map.minFilter = T.LinearFilter;
  const uniforms = {
    tex: { value: map },
    age: { value: 0 },
    power: { value: 0 },
  };
  scene.add(
    new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms,
        vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader: `
varying vec2 v;uniform sampler2D tex;uniform float age,power;
void main(){
vec2 q=v-.5; vec2 p=(v-vec2(.5,.4))*vec2(1.778,1.);
float r=length(p);float a=max(age,0.);
vec2 uv=v+p/(r+.01)*exp(-abs(r-a*1.9)*38.)*.046*power;
uv.x+=sign(p.y-.18*p.x)*power*.035;
vec3 col=texture2D(tex,uv).rgb;
col.r=texture2D(tex,uv+p*.035*power).r;
col*=1.1-.99*dot(q,q);
col+=.046*(fract(sin(dot(gl_FragCoord.xy,vec2(42.89,78.23)))*41111.)-.5);
col+=power*vec3(1.,.46,.18)*.13/(r+.045);
if(power>.81)col=mix(vec3(.02,.01,.038),vec3(1.,.96,.8),step(.47,col.g));
gl_FragColor=vec4(col,1.);}`,
      }),
    ),
  );
  display = (u) => {
    map.needsUpdate = true;
    uniforms.age.value = u;
    uniforms.power.value = u < 0 || low ? 0 : Math.exp(-u * 5);
    renderer.render(scene, camera);
  };
} else main.append(board);
let start = -1,
  auto = false,
  hit = Infinity,
  ok = false,
  done = false,
  pressed = false;
function run(demo = false) {
  if (start >= 0 && !done) return;
  ac.resume();
  start = ac.currentTime + 0.075;
  auto = demo;
  hit = Infinity;
  ok = done = pressed = false;
  score(start);
  title.hidden = true;
  el("#demo").hidden = true;
}
el("#demo").onclick = () => run(true);
function now() {
  return ac.currentTime - start - (ac.outputLatency || 0);
}
function judge(t: number) {
  pressed = true;
  ok = Math.abs(t - 3.8) <= 0.16;
  hit = t;
  impact(ok, Math.max(0, 3.8 - t));
}
function input() {
  if (start < 0 || done) return run();
  let t = now();
  if (!auto && !pressed && t > 1.9 && t <= 3.96) judge(t);
}
document.onkeydown = (e) => {
  if (e.code === "Space" && !e.repeat) {
    e.preventDefault();
    input();
  }
};
main.onpointerdown = (e) => {
  if (!(e.target instanceof HTMLButtonElement)) input();
};
let last = "";
function frame(ms: number) {
  const t = start < 0 ? -1 : now();
  if (start >= 0) {
    if (!pressed && auto && t >= 3.8) judge(3.8);
    if (!pressed && t > 3.96) {
      impact(false);
      hit = t;
      pressed = true;
    }
    done = t >= 9.5;
    const state = done
      ? "end"
      : t > 4.6
        ? "result"
        : t >= 3.8
          ? "strike"
          : String(Math.floor((t - 2) / 0.6));
    if (last !== state) {
      last = state;
      if (done || t > 4.6) {
        hint.textContent = auto
          ? "一闪 · 观演"
          : ok
            ? Math.abs(hit - 3.8) < 0.065
              ? "一闪 · 完美"
              : "弹反成功"
            : hit > 3.96
              ? "未出刀"
              : "出刀过早";
        sub.textContent = done
          ? "空格或轻触　·　再战"
          : auto
            ? ""
            : hit > 3.96
              ? "在第四拍出刀"
              : (hit < 3.8 ? "早了 " : "晚了 ") +
                Math.round(Math.abs(hit - 3.8) * 1000) +
                " ms";
        if (done) el("#demo").hidden = false;
      } else {
        hint.innerHTML = [2, 2.6, 3.2, 3.8]
          .map((x) => '<i class="' + (t >= x - 0.01 ? "on" : "") + '"></i>')
          .join("");
        sub.textContent = auto ? "观 演" : "听三声刀鸣　·　第四拍弹反";
      }
    }
  }
  const contact = Number.isFinite(hit) ? Math.max(hit, 3.8) : 100;
  draw(t, ms / 1000, ok, low, contact);
  display(t - contact);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
