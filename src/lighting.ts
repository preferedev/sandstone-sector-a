import * as T from "three";
import { N8AOPass } from "n8ao";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { FXAAShader } from "three/addons/shaders/FXAAShader.js";

function occlusion(scene: T.Scene, camera: T.Camera, radius: number) {
  const pass = new N8AOPass(scene, camera);
  pass.autoDetectTransparency = false;
  const config = pass.configuration;
  config.gammaCorrection = false;
  config.halfRes = true;
  config.aoSamples = 8;
  config.denoiseSamples = 4;
  config.denoiseRadius = 7;
  config.aoRadius = radius;
  config.distanceFalloff = 0.63;
  config.intensity = 2.55;
  return pass;
}

// Split tone curve sampled after ACES and before conversion to display sRGB.
function grade() {
  const data = new Uint8Array(256 * 4);
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    const value = t + 0.115 * t * (1 - t) * (2 * t - 1);
    const cool = (1 - t) ** 5 * 0.32;
    const warm = t * (1 - t);
    data.set(
      [
        value * 255 + warm * 6,
        value * 255 + cool * 2,
        value * 255 + cool * 5 - warm * 6,
        255,
      ],
      i * 4,
    );
  }
  const lut = new T.DataTexture(data, 256, 1);
  lut.minFilter = lut.magFilter = T.LinearFilter;
  lut.needsUpdate = true;
  const output = new OutputPass();
  output.material.uniforms.curves = { value: lut };
  output.material.fragmentShader = output.material.fragmentShader
    .replace(
      "uniform sampler2D tDiffuse;",
      "uniform sampler2D tDiffuse, curves;",
    )
    .replace(
      "#ifdef SRGB_TRANSFER",
      `
      vec3 c=gl_FragColor.rgb;
      c=mix(c,vec3(dot(c,vec3(.2126,.7152,.0722))),.112);
      gl_FragColor.rgb=vec3(texture2D(curves,vec2(c.r,.5)).r,
                            texture2D(curves,vec2(c.g,.5)).g,
                            texture2D(curves,vec2(c.b,.5)).b);
      #ifdef SRGB_TRANSFER
    `,
    );
  return output;
}

export function lighting(
  renderer: T.WebGLRenderer,
  world: T.Scene,
  camera: T.Camera,
  view: T.Scene,
  first: T.Camera,
) {
  const composer = new EffectComposer(renderer);
  composer.addPass(occlusion(world, camera, 0.56));
  // Preserve world color while using a fresh depth buffer for near-field AO.
  // Fade near-field occlusion before the far plane. N8AO treats untouched
  // depth as fully occluded when upsampling its half-resolution target.
  view.fog = new T.Fog(0, 2, 3);
  const close = occlusion(view, first, 0.028);
  composer.addPass(close);
  composer.addPass(
    new UnrealBloomPass(
      new T.Vector2(innerWidth, innerHeight),
      0.165,
      0.34,
      0.96,
    ),
  );
  composer.addPass(grade());
  const aa = new ShaderPass(FXAAShader);
  composer.addPass(aa);
  return {
    resize() {
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(innerWidth, innerHeight);
      const size = renderer.getDrawingBufferSize(new T.Vector2());
      aa.uniforms.resolution.value.set(1 / size.x, 1 / size.y);
    },
    draw(hands: boolean) {
      close.enabled = hands;
      view.background = composer.writeBuffer.texture;
      composer.render();
    },
  };
}

export function archDust(world: T.Scene) {
  const time = { value: 0 };
  const positions = new Float32Array(520 * 3);
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] = Math.random() * 5.8;
    positions[i + 1] = Math.random() * 4.5;
    positions[i + 2] = Math.random() * 4 + 6;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(positions, 3));
  const dust = new T.Points(
    geo,
    new T.ShaderMaterial({
      uniforms: { time },
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      vertexShader: `
      uniform float time;
      varying float fade;
      void main(){
        vec3 p=position;
        p.x+=.35*sin(time*.6+p.z*2.);
        p.y=mod(position.y+time*.114,4.5);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        fade=.34*smoothstep(0.,1.,p.y)*smoothstep(.15,1.5,-eye.z);
        gl_PointSize=clamp(10./max(.1,-eye.z),1.,3.);
        gl_Position=projectionMatrix*eye;
      }`,
      fragmentShader: `
      varying float fade;
      void main(){gl_FragColor=vec4(1.,.81,.55,fade*(1.-smoothstep(.05,.5,length(gl_PointCoord-.5))));}`,
    }),
  );
  world.add(dust);
  const shafts = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 local;
      void main(){
        local=uv;
        vec3 p=position+vec3(-.68,0.,.59)*position.y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec2 local;
      void main(){
        float x=local.x;
        float opacity=sin(local.y*3.14159)*sin(x*3.14159);
        opacity*=.008+.011*pow(.5+.5*sin(x*18.+.5*sin(x*42.)),3.);
        gl_FragColor=vec4(1.,.76,.47,opacity);
      }`,
  });
  const sheet = new T.PlaneGeometry(4.2, 5.2);
  for (let i = 0; i < 4; i++) {
    const beam = new T.Mesh(sheet, shafts);
    beam.position.set(3.1 + i * 0.17, 2.6, 6.6 + i * 0.57);
    world.add(beam);
  }
  return (dt: number) => {
    time.value += dt;
  };
}
