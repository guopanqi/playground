// Times relative to the fourth beat, in seconds.
export function ramp(x: number, a: number, b: number) {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
}
export function motion(d: number, attacker: boolean) {
  const r = (a: number, b: number) => ramp(d, a, b);
  const delay = attacker ? 0 : 0.034;
  const load = r(-0.6 + delay, -0.19 + delay);
  const push = r(-0.181 + delay, -0.012);
  const turn = r(-0.107 + delay, 0);
  const cut = r(-0.081 + delay, 0);
  const release = r(0.083 + delay, 0.228 + delay);
  const run = r(0.092 + delay, 0.28 + delay);
  const brace = r(0.28 + delay, 0.415 + delay);
  const recover = r(0.43 + delay, 0.97);
  const twist = load - turn;
  const recoil = r(0.08, 0.132) - r(0.136, 0.225);
  const slip = r(0.1 + delay, 0.25 + delay);
  const brake = r(0.255 + delay, 0.41 + delay) - recover;
  const stride = attacker ? 1.31 : 1.38;
  const x =
    -2.8 -
    0.14 * load +
    (2.94 - stride) * push +
    (stride + 2.51) * run +
    0.22 * brace;
  const z = 0.63 - 0.36 * push + 0.28 * slip + 0.15 * brace;
  return {
    load,
    push,
    turn,
    cut,
    release,
    run,
    recover,
    twist,
    recoil,
    brake,
    x,
    z,
    delay,
  };
}
