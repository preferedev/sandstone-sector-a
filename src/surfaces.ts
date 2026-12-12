import * as T from "three";

// Rasterize proximity once. The shader only needs a single filtered lookup,
// regardless of the number of walls and props on the map.
function driftMask(walls: T.Box3[]) {
  const size = 512;
  const pixels = new Uint8Array(size * size);
  const footprints = walls.filter((b) => b.min.y < 2.1 || b.min.y === 3.4);
  for (const x of [-8.34, 8.34]) {
    footprints.push(
      new T.Box3(
        new T.Vector3(x - 0.17, 0, 9.9),
        new T.Vector3(x + 0.17, 0.12, 19.4),
      ),
    );
  }
  for (const { min, max } of footprints) {
    const texel = (v: number) =>
      T.MathUtils.clamp(Math.floor(((v + 24) * size) / 48), 0, size - 1);
    for (let j = texel(min.z - 2); j <= texel(max.z + 2); j++) {
      const z = ((j + 0.5) * 48) / size - 24;
      for (let i = texel(min.x - 2); i <= texel(max.x + 2); i++) {
        const x = ((i + 0.5) * 48) / size - 24;
        const dx = Math.max(min.x - x, 0, x - max.x);
        const dz = Math.max(min.z - z, 0, z - max.z);
        const edge = Math.max(0, 1 - Math.sqrt(dx * dx + dz * dz) / 2);
        const index = j * size + i;
        pixels[index] = Math.max(pixels[index], 255 * edge * edge);
      }
    }
  }
  const texture = new T.DataTexture(pixels, size, size, T.RedFormat);
  texture.minFilter = texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const noise = `
  float hash(vec2 p) {
    vec3 q=fract(p.xyx * vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float noise2D(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
`;
const surface = `
  vec2 site=vSite.xz;
  vec2 st=site+vSite.y*vec2(.71,.92);
  float grit=noise2D(st*.74)*.52+noise2D(st*2.23)*.28+noise2D(st*11.)*.2;
  float driftAmount=texture2D(drift,(site+.36*(grit-.5))/48.+.5).r;
  float groundY=site.y < -9.99 && abs(site.x)<10. ? 2. :
    site.x>10. && site.y<4. && site.y>-2. ? -.72 : 0.;
  float skirt=1.-smoothstep(.01,.62+grit*.18,vSite.y-groundY+.28*(grit-.5));
  diffuseColor.rgb *= (.71+grit*.49);
  #ifndef COURT_PAVING
    diffuseColor.rgb *= (1.-skirt*(.16+.47*grit));
  #endif
  #ifdef COURT_PAVING
    vec2 duneUv=mat2(.84,.54,-.54,.84)*site*.44;
    vec3 sand=texture2D(grains,duneUv).rgb*vec3(1.94,1.66,1.38);
    float dunes=noise2D(vec2(site.x*.33+site.y*.14,site.y*.79));
    float sandWeight=smoothstep(.38,.82,driftAmount*.85+grit*.7+dunes*.49-.09);
    float oil=min(length((site-vec2(7.35,2.76))*vec2(.85,1.35)),
                  length((site-vec2(6.41,11.33))*vec2(1.45,1.1)));
    float slick=1.-smoothstep(.65,.91,oil+.86*(grit-.4));
    diffuseColor.rgb=mix(diffuseColor.rgb,sand,sandWeight)* (1.-slick*.68);
  #endif
`;

export async function courtyardMaterials(walls: T.Box3[]) {
  const loader = new T.TextureLoader();
  const [grains, grainNormal, grainRough, cracks] = await Promise.all(
    [
      "coast_sand_02_base",
      "coast_sand_02_normal",
      "coast_sand_02_rough",
      "worn_cracked_plaster_normal",
    ].map(async (name) => {
      const tex = await loader.loadAsync("/assets/textures/" + name + ".jpg");
      tex.wrapS = tex.wrapT = T.RepeatWrapping;
      tex.anisotropy = 4;
      return tex;
    }),
  );
  grains.colorSpace = T.SRGBColorSpace;
  const drift = driftMask(walls);
  return (mat: T.MeshStandardMaterial) => {
    const paving = mat.name === "sand";
    if (/^(cedar|timber|jade|rust)$/.test(mat.name)) {
      mat.normalScale.set(1.32, -1.32);
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <roughnessmap_fragment>",
          `
          #include <roughnessmap_fragment>
          roughnessFactor=clamp(roughnessFactor*1.46-.22,.27,.97);
        `,
        );
      };
      return;
    }
    if (!paving && !/^(stone|ochre|lime|clay|curb)$/.test(mat.name)) return;
    mat.customProgramCacheKey = () => (paving ? "paving" : "masonry");
    mat.normalScale.set(1.12, -1.12);
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        drift: { value: drift },
        grains: { value: grains },
        grainNormal: { value: grainNormal },
        grainRough: { value: grainRough },
        cracks: { value: cracks },
      });
      shader.vertexShader =
        "varying vec3 vSite;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `
        #include <begin_vertex>
        vSite=(modelMatrix*vec4(transformed,1.)).xyz;
      `,
        );
      shader.fragmentShader =
        (paving ? "#define COURT_PAVING\n" : "") +
        "varying vec3 vSite;\nuniform sampler2D drift, grains, grainNormal, grainRough, cracks;\n" +
        noise +
        shader.fragmentShader
          .replace(
            "#include <map_fragment>",
            "#include <map_fragment>\n" + surface,
          )
          .replace(
            "#include <roughnessmap_fragment>",
            `
          #include <roughnessmap_fragment>
          roughnessFactor=clamp(roughnessFactor*1.38-.22,.34,.98);
          #ifdef COURT_PAVING
            roughnessFactor=mix(roughnessFactor,texture2D(grainRough,duneUv).g,sandWeight)*(1.-.58*slick);
          #endif
        `,
          )
          .replace(
            "#include <normal_fragment_maps>",
            `
          #include <normal_fragment_maps>
          #ifdef COURT_PAVING
            vec3 micro=texture2D(grainNormal,duneUv).xyz*2.-1.;
            normal=normalize(mix(normal,tbn*micro,sandWeight*.92));
          #else
            vec3 micro=texture2D(cracks,st*.32).xyz*2.-1.;
            normal=normalize(normal+tbn*vec3(micro.xy*.51,0.));
          #endif
        `,
          );
    };
  };
}

export function costumeMaterial(mat: T.MeshStandardMaterial, avatar: boolean) {
  if (/^(hide|binding|ballistic|glove|weave|canvas|navy)$/.test(mat.name)) {
    mat.normalScale.set(1.55, -1.55);
    mat.roughness = 0.94;
  }
  if (
    avatar &&
    /^(canvas|navy|weave|olive|twill|glove|rubber|glass)$/.test(mat.name)
  ) {
    // A diffuse sky fill keeps the silhouette legible in the recessed doorways.
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <lights_fragment_end>",
        `
        #include <lights_fragment_end>
        vec3 skyDir = inverseTransformDirection(normal, viewMatrix);
        float skyLight = .43 + .23 * skyDir.y;
        reflectedLight.indirectDiffuse += skyLight * diffuseColor.rgb * vec3(.91,.97,1.);
        `,
      );
      if (!/^(canvas|navy)$/.test(mat.name)) return;
      // Keep the print attached to each moving section of the character.
      shader.vertexShader =
        "varying vec3 vCloth;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvCloth=position;",
        );
      shader.fragmentShader =
        "varying vec3 vCloth;\n" +
        noise +
        shader.fragmentShader.replace(
          "#include <map_fragment>",
          `
        #include <map_fragment>
        vec2 cloth = (vCloth.xy + vCloth.z * vec2(.73,-.57)) * vec2(15.,24.);
        float mottling = noise2D(cloth)*.55 + noise2D(cloth*2.8)*.26
                       + noise2D(cloth*7.)*.12 + noise2D(cloth*21.)*.07;
        vec3 printColor=mix(vec3(.42,.47,.43),vec3(1.25),smoothstep(.39,.43,mottling));
        printColor=mix(printColor,vec3(2.2,1.78,1.44),smoothstep(.57,.61,mottling));
        diffuseColor.rgb *= printColor;
        `,
        );
    };
    mat.customProgramCacheKey = () =>
      /^(canvas|navy)$/.test(mat.name) ? "printed" : "plain";
    if (mat.name === "glass") mat.envMapIntensity = 2;
  }
  if (!/^(steel|alloy)$/.test(mat.name)) return;
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `
      #include <roughnessmap_fragment>
      #ifdef USE_COLOR_ALPHA
        float wear=(1.-vColor.a)*smoothstep(.19,.75,texture2D(roughnessMap,vRoughnessMapUv*2.7).r);
        roughnessFactor=mix(clamp(roughnessFactor,.42,.87),.27,wear);
        diffuseColor.rgb+=vec3(.088,.082,.073)*wear;
      #endif
    `,
    );
  };
}
