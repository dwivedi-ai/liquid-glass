// The clip, reflection and displacement map use the same smooth contact falloff.
// It reaches zero with zero slope, so the unaffected rim keeps its tangent.
function weight(x, y) {
  return Math.max(0, 1 - x * x - y * y) ** 2;
}

export function indentation(contact, x, y) {
  return contact.depth * weight((x - contact.x) / contact.radius, (y - contact.y) / contact.radius);
}

// A transparent-to-neutral tile mixed into the displacement field weakens
// refraction locally. Move one shared image instead of rasterizing on drag.
let tile;
export function pressureTile() {
  if (tile) return tile;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(96, 96);
  for (let y = 0; y < 96; y++) {
    for (let x = 0; x < 96; x++) {
      const alpha = 110 * weight((x + 0.5) / 48 - 1, (y + 0.5) / 48 - 1);
      image.data.set([128, 128, 128, alpha], 4 * (y * 96 + x));
    }
  }
  ctx.putImageData(image, 0, 0);
  tile = canvas.toDataURL();
  return tile;
}

// Walk the rounded rectangle clockwise. Shift the perimeter inward along
// the local normal, leaving the hit area and foreground in layout coordinates.
export function pressedOutline({ width, height, radius }, contact) {
  const points = [];
  const point = (x, y, nx, ny) => {
    const inset = indentation(contact, x, y);
    points.push(`${(x - nx * inset).toFixed(2)}px ${(y - ny * inset).toFixed(2)}px`);
  };
  const corners = [[width - radius, radius], [width - radius, height - radius],
    [radius, height - radius], [radius, radius]];
  const steps = Math.max(6, Math.ceil(Math.sqrt(radius) * 2));
  corners.forEach(([cx, cy], index) => {
    for (let i = 0; i <= steps; i++) {
      const angle = (index - 1 + i / steps) * Math.PI / 2;
      const nx = Math.cos(angle), ny = Math.sin(angle);
      point(cx + radius * nx, cy + radius * ny, nx, ny);
    }
    const [nextX, nextY] = corners[(index + 1) % 4];
    const dx = nextX - cx, dy = nextY - cy;
    const segments = Math.ceil(Math.hypot(dx, dy) / 6);
    const nx = Math.sign(dy), ny = -Math.sign(dx);
    for (let i = 1; i < segments; i++) {
      point(cx + radius * nx + dx * i / segments, cy + radius * ny + dy * i / segments, nx, ny);
    }
  });
  return `polygon(${points.join(',')})`;
}
