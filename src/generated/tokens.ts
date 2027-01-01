/* Generated from docs/design-tokens.json. Do not edit. */
export const tokens = {
  "color": {
    "canvas": "#0C0D0F",
    "surface": "#15171A",
    "surfaceRaised": "#1D2024",
    "text": "#F2F0EA",
    "textMuted": "#AAA9A4",
    "textUnlit": "#686A71",
    "line": "#34363B",
    "accent": "#E65B2F",
    "accentStrong": "#FF7448",
    "onAccent": "#0C0D0F"
  },
  "type": {
    "family": {
      "display": "Archivo, \"Helvetica Neue\", Arial, sans-serif",
      "body": "Archivo, \"Helvetica Neue\", Arial, sans-serif"
    },
    "width": {
      "folded": 62,
      "text": 100,
      "open": 125
    },
    "size": {
      "statement": "clamp(2.9rem, 10.6vw, 13rem)",
      "title": "clamp(3rem, 9.6vw, 11.5rem)",
      "body": "1.0625rem"
    },
    "lineHeight": {
      "display": 0.92,
      "body": 1.5
    },
    "tracking": {
      "display": "-0.05em"
    }
  },
  "space": {
    "gutter": "max(clamp(1rem, 2.3vw, 2.75rem), env(safe-area-inset-left, 0px))",
    "section": "clamp(7rem, 15vw, 15rem)",
    "column": "1.5rem"
  },
  "layout": {
    "gridColumns": 12,
    "breakpointStacked": "767px"
  },
  "shape": {
    "radius": "0px",
    "rule": "1px",
    "focus": "2px"
  },
  "motion": {
    "duration": {
      "fast": "200ms",
      "medium": "500ms",
      "slow": "1100ms"
    },
    "easing": {
      "settle": "cubic-bezier(0.16, 1, 0.3, 1)"
    }
  },
  "layer": {
    "nav": 40,
    "grain": 50,
    "skip": 60
  }
} as const;
