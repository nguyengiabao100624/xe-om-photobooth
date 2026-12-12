export type ArCategoryId =
  | 'all'
  | 'livefx'
  | 'xeom'
  | 'glasses'
  | 'ears'
  | 'hats'
  | 'crowns'
  | 'makeup'
  | 'anime'
  | 'festive'
  | 'checkin';

export type LiveAtmosphereFxId =
  | 'none'
  | 'fx-sakura-fall'
  | 'fx-hearts-float'
  | 'fx-stardust'
  | 'fx-snowfall'
  | 'fx-bubbles'
  | 'fx-butterflies'
  | 'fx-confetti'
  | 'fx-rainbow-prism'
  | 'fx-gold-bokeh'
  | 'fx-fire-aura'
  | 'fx-cyber-lightning'
  | 'fx-saigon-rain'
  | 'fx-autumn-leaves'
  | 'fx-fireflies';

export type ArFacePropId = string;

export interface DetectedFaceAnchors {
  /** Normalized [0..1] eye midpoint */
  eyeCenterX: number;
  eyeCenterY: number;
  /** Individual screen-left & screen-right eye centers */
  leftEyeX: number;
  leftEyeY: number;
  rightEyeX: number;
  rightEyeY: number;
  eyeDistNorm: number;
  /** Nose bridge (glasses rest) & nose tip (animal noses / bandages) */
  noseBridgeX: number;
  noseBridgeY: number;
  noseTipX: number;
  noseTipY: number;
  /** Mouth center, width, and live open ratio (triggers expressive AR like puppy tongue!) */
  mouthCenterX: number;
  mouthCenterY: number;
  mouthWidthNorm: number;
  mouthOpenNorm: number;
  /** Forehead top & chin bottom */
  foreheadX: number;
  foreheadY: number;
  chinX: number;
  chinY: number;
  /** Left & right cheeks */
  leftCheekX: number;
  leftCheekY: number;
  rightCheekX: number;
  rightCheekY: number;
  /** Left & right outer face edges / temples */
  leftTempleX: number;
  leftTempleY: number;
  rightTempleX: number;
  rightTempleY: number;
  /** Normalized face width relative to frame width */
  faceWidthNorm: number;
  /** Normalized face height relative to frame height */
  faceHeightNorm: number;
  /** Head tilt angle in radians (clockwise positive in screen pixel space) */
  rollRad: number;
  /** Approximate horizontal yaw in [-1, 1] (negative = turned left, positive = turned right) */
  yawApprox: number;
  /** True when powered by real 478-point MediaPipe AI landmarks */
  isAiLandmark: boolean;
}

export type ArRenderStyle =
  | 'helmet'
  | 'nonla'
  | 'goggles'
  | 'khanran'
  | 'cap'
  | 'bluetooth'
  | 'cafe-aura'
  | 'saigon-neon'
  | 'glasses'
  | 'ears'
  | 'animal-hood'
  | 'hat'
  | 'crown'
  | 'flower-crown'
  | 'halo'
  | 'horns'
  | 'headband'
  | 'makeup'
  | 'anime-eyes'
  | 'anime-mood'
  | 'festive'
  | 'checkin-hud'
  | 'livefx';

export interface ArEffectSpec {
  id: ArFacePropId;
  category: Exclude<ArCategoryId, 'all'>;
  labelVi: string;
  labelEn: string;
  style: ArRenderStyle;
  variant: string;
  primary: string;
  secondary: string;
  accent: string;
  /** Optional Live Atmosphere FX bundled automatically with this effect */
  pairedLiveFx?: LiveAtmosphereFxId;
  /** True when this effect is purely a Live Atmosphere FX (works even with 0 faces!) */
  isLiveFxOnly?: boolean;
  /** Legacy compatibility for StudioEditorView static sticker autofit */
  stickerId?: string;
}

export interface ArCategoryMeta {
  id: ArCategoryId;
  labelVi: string;
  labelEn: string;
}

export type FaceEngineStatus = 'idle' | 'loading' | 'ready' | 'error';
