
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

  titleFontSize: "16px",
  titleY: -10,
  titleColor: "#fffcf5",
  titleStrokeThickness: 3,

  subFontSize: "12px",
  subY: 12,
  subColor: "#ffd979",

  bgColor: 0x1d1411,
  bgAlpha: 0.94,
  strokeColor: 0xd8a63c,
  strokeAlpha: 1,

  accentColor: 0x8b0d26,
  accentWidth: 5,
  accentAlpha: 1,

  barColor: 0xffd979,
  barAlpha: 1,
};

export const OTHER_PRESET: NotificationPreset = {
  bannerY: 163,
  bannerHeight: 46,
  bannerMinWidth: 220,
  bannerAlpha: 0.85,

  titleFontSize: "14px",
  titleY: -8,
  titleColor: "#fff7e8",
  titleStrokeThickness: 2,

  subFontSize: "12px",
  subY: 9,
  subColor: "#f5dec0",

  bgColor: 0x1d1411,
  bgAlpha: 0.84,
  strokeColor: 0x8b0d26,
  strokeAlpha: 0.9,

  accentColor: 0x8b0d26,
  accentWidth: 4,
  accentAlpha: 0.9,

  barColor: 0xd8a63c,
  barAlpha: 0.85,
};
