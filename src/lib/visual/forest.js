// Caipora's forest in low resolution: three layers drawn once, then panned as the card passes.
const ROWS = 130;
const LAYERS = [
  { color: "#3a140a", speed: 0.18, gap: 17, thick: 1, seed: 3 },
  { color: "#260d07", speed: 0.4, gap: 31, thick: 3, seed: 7 },
  { color: "#0d0605", speed: 0.8, gap: 74, thick: 7, seed: 29 },
];

const seeded = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function growLayer({ color, speed, gap, thick, seed }, columns) {
  const layer = document.createElement("canvas");
  layer.width = Math.ceil(columns * (1 + speed * 2.6));
  layer.height = ROWS;
  const ink = layer.getContext("2d");
  const random = seeded(seed * 7919);
  ink.fillStyle = color;
  for (let x = -4; x < layer.width; x += gap * (0.5 + random())) {
    const width = Math.max(1, Math.round(thick * (0.6 + random() * 0.9)));
    let trunk = Math.round(x);
    for (let y = ROWS; y > 0; y -= 4) {
      if (random() < 0.22) trunk += random() < 0.5 ? -1 : 1;
      ink.fillRect(trunk, y - 4, width + (y > ROWS - 8 ? 2 : 0), 4);
      if (y >= ROWS * 0.72 || random() >= 0.11) continue;
      const side = random() < 0.5 ? -1 : 1;
      const length = 4 + Math.round(random() * thick * 4);
      let branch = y;
      for (let step = 0; step < length; step += 1) {
        if (step % 2) branch -= 1;
        ink.fillRect(trunk + (side > 0 ? width : 0) + side * step, branch, 1, step < length / 2 && thick > 2 ? 2 : 1);
      }
    }
  }
  return layer;
}

export function createForest(canvas) {
  const ink = canvas.getContext("2d");
  let layers = [];
  return {
    grow() {
      const columns = Math.ceil(canvas.offsetWidth / (canvas.offsetHeight / ROWS));
      if (!Number.isFinite(columns) || (layers.length && canvas.width === columns)) return;
      canvas.width = columns;
      canvas.height = ROWS;
      layers = LAYERS.map((layer) => growLayer(layer, columns));
    },
    draw(progress) {
      ink.clearRect(0, 0, canvas.width, canvas.height);
      for (const layer of layers) ink.drawImage(layer, -Math.round(progress * (layer.width - canvas.width)), 0);
    },
  };
}
