import { Display, Game, Renderer } from 'phaser';

const HIT_FLASH_FRAG = `
precision mediump float;

uniform sampler2D uMainSampler;
uniform vec3 uFlashColor;
uniform float uIntensity;
varying vec2 outTexCoord;

void main() {
  vec4 tex = texture2D(uMainSampler, outTexCoord);
  vec3 mixed = mix(tex.rgb, uFlashColor, clamp(uIntensity, 0.0, 1.0));
  gl_FragColor = vec4(mixed, tex.a);
}
`;

// Lấy class gốc ở runtime nếu có, tránh phụ thuộc chặt vào namespace type
type PostFXConstructor = new (config: { game: Game; fragShader: string }) => {
  set3f(name: string, x: number, y: number, z: number): void;
  set1f(name: string, x: number): void;
};

const PostFXBase = (
  Renderer.WebGL as unknown as {
    Pipelines?: { PostFXPipeline?: PostFXConstructor };
  }
).Pipelines?.PostFXPipeline;

export function createHitFlashFX() {
  if (!PostFXBase) return null;

  return class HitFlashFX extends PostFXBase {
    flashColor = new Display.Color(255, 255, 255);
    intensity = 0;

    constructor(game: Game) {
      super({ game, fragShader: HIT_FLASH_FRAG });
    }

    onPreRender() {
      this.set3f(
        'uFlashColor',
        this.flashColor.red / 255,
        this.flashColor.green / 255,
        this.flashColor.blue / 255
      );
      this.set1f('uIntensity', this.intensity);
    }
  };
}