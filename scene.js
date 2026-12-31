const canvas = document.querySelector('#sculpture');
const context = canvas.getContext('2d');

if (context) {
  const turns = 96;
  const sides = 14;
  const tau = Math.PI * 2;
  const vertices = [];
  const faces = [];
  const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
  const subtract = (a, b) => a.map((value, axis) => value - b[axis]);
  const unit = (vector) => {
    const length = Math.hypot(...vector);
    return vector.map((value) => value / length);
  };

  function center(t) {
    const radius = 1.18 + 0.43 * Math.cos(3 * t);
    return [radius * Math.cos(2 * t), radius * Math.sin(2 * t), 0.49 * Math.sin(3 * t)];
  }

  for (let index = 0; index < turns; index++) {
    const t = tau * index / turns;
    const point = center(t);
    const tangent = unit(subtract(center(t + 0.001), center(t - 0.001)));
    const normal = unit(cross(tangent, [0, 0, 1]));
    const binormal = cross(tangent, normal);

    for (let side = 0; side < sides; side++) {
      const angle = tau * side / sides;
      vertices.push(point.map((value, axis) => value + 0.25 * (
        normal[axis] * Math.cos(angle) + binormal[axis] * Math.sin(angle)
      )));
      const next = (index + 1) % turns;
      const adjacent = (side + 1) % sides;
      faces.push([index * sides + side, index * sides + adjacent, next * sides + adjacent, next * sides + side]);
    }
  }

  let tiltX = -0.48;
  let tiltY = 0.27;
  let pending;

  function draw() {
    pending = undefined;
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    const bitmapWidth = Math.round(width * pixelRatio);
    const bitmapHeight = Math.round(height * pixelRatio);
    if (canvas.width !== bitmapWidth || canvas.height !== bitmapHeight) {
      canvas.width = bitmapWidth;
      canvas.height = bitmapHeight;
    }
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.clearRect(0, 0, width, height);

    const scale = Math.min(width, height) * 0.215;
    const cosX = Math.cos(tiltX);
    const sinX = Math.sin(tiltX);
    const cosY = Math.cos(tiltY);
    const sinY = Math.sin(tiltY);
    const rotated = vertices.map(([x, y, z]) => {
      const offset = y * sinX + z * cosX;
      return [x * cosY + offset * sinY, y * cosX - z * sinX, offset * cosY - x * sinY];
    });

    const polygons = faces.map((face) => {
      const points = face.map((index) => rotated[index]);
      const normal = unit(cross(subtract(points[1], points[0]), subtract(points[3], points[0])));
      return { points, normal, depth: points.reduce((sum, point) => sum + point[2], 0) / 4 };
    }).sort((a, b) => a.depth - b.depth);

    for (const { points, normal: [nx, ny, nz], depth } of polygons) {
      const light = Math.max(0, -nx * 0.46 - ny * 0.54 + nz * 0.7);
      context.fillStyle = `hsl(${250 + depth * 20} 80% ${32 + light * 49 + Math.max(0, depth) * 4}%)`;
      context.strokeStyle = context.fillStyle;
      context.lineWidth = 0.65;
      context.beginPath();
      for (const [x, y, z] of points) {
        const perspective = 7 / (7 - z);
        context.lineTo(width / 2 + x * scale * perspective, height / 2 + y * scale * perspective);
      }
      context.closePath();
      context.fill();
      context.stroke();
    }
  }

  function scheduleDraw() {
    if (pending === undefined) pending = requestAnimationFrame(draw);
  }

  new ResizeObserver(scheduleDraw).observe(canvas);
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  canvas.addEventListener('pointermove', (event) => {
    if (motion.matches || event.pointerType !== 'mouse') return;
    const rect = canvas.getBoundingClientRect();
    tiltX = -0.48 + 0.9 * ((event.clientY - rect.top) / rect.height - 0.5);
    tiltY = 0.27 + 1.15 * ((event.clientX - rect.left) / rect.width - 0.5);
    scheduleDraw();
  });
  function resetView() {
    tiltX = -0.48;
    tiltY = 0.27;
    scheduleDraw();
  }
  canvas.addEventListener('pointerleave', resetView);
  motion.addEventListener('change', resetView);
}
