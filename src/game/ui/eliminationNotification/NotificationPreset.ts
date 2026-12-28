
export interface NotificationPreset {
  bannerY: number;
  bannerHeight: number;
  bannerMinWidth: number;
  bannerAlpha: number;

  titleFontSize: string;
  titleY: number;
  titleColor: string;
  titleStrokeThickness: number;

  subFontSize: string;
  subY: number;
  subColor: string;

  bgColor: number;
  bgAlpha: number;
  strokeColor: number;
  strokeAlpha: number;

  accentColor: number;
  accentWidth: number;
  accentAlpha: number;

  barColor: number;
  barAlpha: number;
}

export const LOCAL_PRESET: NotificationPreset = {
  bannerY: 170,
  bannerHeight: 58,
  bannerMinWidth: 280,
  bannerAlpha: 0.96,

  titleFontSize: "17px",
  titleY: -10,
  titleColor: "#fdf2f3",
  titleStrokeThickness: 3,

  subFontSize: "12px",
  subY: 12,
  subColor: "#efc2c7",

  bgColor: 0x1c0d10,
  bgAlpha: 0.88,
  strokeColor: 0xc95560,
  strokeAlpha: 0.9,

  accentColor: 0xa83844,
  accentWidth: 4,
  accentAlpha: 0.95,

  barColor: 0xc95560,
  barAlpha: 0.95,
};

export const OTHER_PRESET: NotificationPreset = {
  bannerY: 163,
  bannerHeight: 44,
  bannerMinWidth: 220,
  bannerAlpha: 0.72,

  titleFontSize: "14px",
  titleY: -8,
  titleColor: "#f5d7da",
  titleStrokeThickness: 2,

  subFontSize: "11px",
  subY: 9,
  subColor: "#dca8ae",

  bgColor: 0x1c0d10,
  bgAlpha: 0.64,
  strokeColor: 0xc96b74,
  strokeAlpha: 0.48,

  accentColor: 0xa84650,
  accentWidth: 3,
  accentAlpha: 0.55,

  barColor: 0xc96b74,
  barAlpha: 0.6,
};
