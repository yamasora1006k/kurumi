/* 2027 と前周の胡桃。どちらも描画専用で、足場の判定は sim.js に任せる。 */
function RunnerFX(T, S, nut, sun) {
  const { min, max, sin } = Math;
  const ease = x => { x = max(0, min(1, x)); return x * x * (3 - 2 * x); };
  const runner = sun.clone();
  runner.material = sun.material.clone();
  const width = sun.geometry.parameters.width;
  // 落下開始の瞬間、円の足元から左右の端まで波紋を走らせる。
  const ring = new T.Mesh(new T.RingGeometry(.87, 1, 48),
    new T.MeshBasicMaterial({ color:0x141414, transparent:true, depthWrite:false }));
  ring.rotation.x = -Math.PI / 2;

  // 本人の溝テクスチャと球を共有。輪郭も同じシェーダで描き、裏面が透けて二重になるのを防ぐ。
  const body = nut.children[0];
  const opacity = { value:1 };
  const ghost = new T.Mesh(body.geometry, new T.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{ map:body.material.uniforms.map, fade:opacity },
    vertexShader:`
      varying vec2 tc;
      varying vec3 n, eye;
      void main() {
        tc = uv;
        n = mat3(modelMatrix) * normal;
        vec4 w = modelMatrix * vec4(position, 1.);
        eye = cameraPosition - w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader:`
      varying vec2 tc;
      varying vec3 n, eye;
      uniform sampler2D map;
      uniform float fade;
      void main() {
        vec3 N = normalize(n);
        float facing = dot(N, normalize(eye));
        float light = smoothstep(.34, .42, dot(N, normalize(vec3(-.62,.62,.48))));
        vec3 c = mix(vec3(.80,.59,.45), vec3(1.,.91,.79), light);
        float ink = 1. - texture2D(map, tc).r;
        c = mix(c, vec3(.078), ink);
        float edge = 1. - smoothstep(.35, .44, facing);
        c = mix(c, vec3(smoothstep(.1,.22,facing)), edge);
        gl_FragColor = vec4(c, fade * mix(.46 + .18 * ink, .88, edge));
      }`
  }));
  ghost.renderOrder = 1;
  runner.visible = ring.visible = ghost.visible = false;
  S.add(runner, ring, ghost);

  const axis = new T.Vector3(), turn = new T.Quaternion(), view = new T.Vector3();
  let lastGame, lastZ, closeness = 0;
  return (G, cam, active) => {
    const wasGhost = ghost.visible;
    runner.visible = ring.visible = ghost.visible = false;
    if (!active || G.done || G.dead) { lastGame = null; return; }
    const z = G.z, remaining = G.END - z;
    const fresh = lastGame !== G || z < lastZ;
    const dz = fresh ? 0 : z - lastZ;
    lastGame = G;
    lastZ = z;

    const ahead = z + 5.5;
    const pos = ahead < G.END && G.ghostAt && G.ghostAt(ahead);
    if (pos) {
      ghost.visible = true;
      opacity.value = ease((G.END - ahead) / 3);
      if (!wasGhost || fresh) ghost.rotation.set(-2 * ahead, 0, 0);
      else if (dz > 0) {
        const dx = pos.x - ghost.position.x;
        axis.set(-dz, 0, -dx).normalize();
        ghost.quaternion.premultiply(turn.setFromAxisAngle(axis, 2 * Math.hypot(dx, dz)));
      }
      ghost.position.set(pos.x, pos.y + .52, -ahead);
    }
    if (!G.chase) return;

    const target = G.chase === 1 ? .34 : ease(G.streak / 15);
    closeness += (target - closeness) * (fresh ? 1 : 1 - Math.exp(-dz * .52));
    // 崩れる帯の先頭だけを狙う。9行手前で接地し、床が消える6行手前にはもう逃げている。
    let dive = 0, dart = 0, distance = 0;
    for (let r = Math.ceil(z + 1); r < G.END && r <= z + 12; r++) {
      if (G.need(r).hazard !== 'chase' || G.need(r - 1).hazard === 'chase') continue;
      distance = r - z;
      dive = ease((12 - distance) / 3) * ease((distance - 6) / 3);
      dart = ease((9 - distance) / 3) * ease((distance - 1) / 5);
      const pulse = (9 - distance) / 2.7;
      if (pulse > 0 && pulse < 1) {
        ring.visible = true;
        ring.position.set(0, .04, -r - .5);
        ring.scale.setScalar(.4 + 2.5 * pulse);
        ring.material.opacity = .82 * (1 - pulse * pulse);
      }
      break;
    }
    // 12/25 の登場と 12/31 のゴールでは、本来の遠景の円と同じ位置・大きさに戻す。
    const enter = G.chase === 1 ? ease((24 - remaining) / 6) : ease((z - 1.5) / 6);
    const near = enter * ease(remaining / 6);
    const portrait = cam.aspect < .8;
    const lead = 12.8 - 5.2 * closeness;
    const depth = lead + (distance + .5 - lead) * dive + 4 * dart;
    const x = (sin(z * .117) * .74 + G.x * .18) * (1 - dive);
    const y = (portrait ? 2.2 : 1.45) + .12 * sin(z * .37) + .28 * dart;
    const diameter = (portrait ? 2.47 : 2.04) * (1 - .1 * dive);
    runner.visible = true;
    runner.position.set(x, y + (.87 - y) * dive, -z - depth);
    // ジャンプや画角の変化でも、円が上端で切れないようカメラの上方向だけ補正。
    view.copy(runner.position).sub(cam.position).applyQuaternion(turn.copy(cam.quaternion).invert());
    const excess = view.y + diameter * .5 + .95 * view.z / cam.projectionMatrix.elements[5];
    if (excess > 0) runner.position.add(axis.set(0, -excess, 0).applyQuaternion(cam.quaternion));
    runner.position.lerp(sun.position, 1 - near);
    runner.scale.setScalar(1 + (diameter / width - 1) * near);
    runner.quaternion.copy(cam.quaternion);
    runner.rotateZ(near * (.055 * sin(z * .19) - .2 * dart));
  };
}
