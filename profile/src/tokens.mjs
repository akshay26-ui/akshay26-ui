export const dims = {
  full: 1280,
  half: 640,
  third: 1280 / 3,
  quarter: 320,
  gutter: 20,
  gap: 2,
  radius: 3,
  cardRadius: 14,
  tileRadius: 10
};

export const type = {
  floor: 32,
  caption: 28,
  heading: 34,
  symbol: 136,
  role: 32,
  loc: 30
};

export const motion = {
  ease: "cubic-bezier(0.23,1,0.32,1)",
  headerLoop: 14,
  headerIntro: 1.8,
  stops: {
    faceEnd: 28.6,
    t1End: 37.9,
    l1End: 49.3,
    t2End: 58.6,
    l2End: 70.0,
    t3End: 79.3,
    l3End: 90.7
  }
};

export const reactLight = "#087EA4";

export const palette = {
  dark: {
    card: "#0D1117",
    tile: "#13191F",
    tileBorder: "#22301C",
    border: "#1F3300",
    text: "#F0F6FC",
    muted: "#8B949E",
    empty: "#161B22",
    greens: ["#1F3D00", "#3A7000", "#5CB800", "#7FFF00"],
    squares: ["#161B22", "#1F3D00", "#3A7000", "#5CB800", "#7FFF00"],
    portrait: ["#161B22", "#1A2E08", "#2B4D0A", "#3F700E", "#569614", "#6CCF1F", "#94FF2E"],
    sheen: "#D6FFAD",
    award: "#E3B341"
  },
  light: {
    card: "#FFFFFF",
    tile: "#F6F8FA",
    tileBorder: "#DCE2E8",
    border: "#D0D7DE",
    text: "#1F2328",
    muted: "#59636E",
    empty: "#EBEDF0",
    greens: ["#D4F2B8", "#9EDB6A", "#4FA81C", "#2E7D00"],
    squares: ["#EBEDF0", "#D4F2B8", "#9EDB6A", "#4FA81C", "#2E7D00"],
    portrait: ["#EBEDF0", "#C5EB9E", "#9AD66B", "#6DB53B", "#468F1B", "#2D6B0B", "#184200"],
    sheen: "#77C93B",
    award: "#9A6700"
  }
};
