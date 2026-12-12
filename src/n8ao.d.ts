declare module "n8ao" {
  import { Camera, Scene } from "three";
  import { Pass } from "three/addons/postprocessing/Pass.js";
  export class N8AOPass extends Pass {
    constructor(scene: Scene, camera: Camera);
    autoDetectTransparency: boolean;
    configuration: {
      intensity: number;
      aoRadius: number;
      aoSamples: number;
      halfRes: boolean;
      denoiseSamples: number;
      denoiseRadius: number;
      distanceFalloff: number;
      gammaCorrection: boolean;
    };
  }
}
