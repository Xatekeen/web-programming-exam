let _id = 0;
export const genId = () => `el_${Date.now()}_${++_id}`;
export const generateId = genId;

export const createShape = (type, x, y, w, h, options = {}) => {
  const base = {
    id: genId(),
    type,
    name: `${type.charAt(0).toUpperCase() + type.slice(1)} ${_id}`,
    visible: true,
    locked: false,
    fill: options.fill ?? '#6366f1',
    stroke: options.stroke ?? 'none',
    strokeWidth: options.strokeWidth ?? 1,
    opacity: 1,
  };

  if (type === 'rect')    return { ...base, x, y, width: Math.max(1, w), height: Math.max(1, h), rx: 0 };
  if (type === 'circle')  { const r = Math.max(1, Math.sqrt(w*w + h*h)/2); return { ...base, cx: x+w/2, cy: y+h/2, r }; }
  if (type === 'ellipse') return { ...base, cx: x+w/2, cy: y+h/2, rx: Math.max(1, Math.abs(w)/2), ry: Math.max(1, Math.abs(h)/2) };
  if (type === 'line')    return { ...base, x1: x, y1: y, x2: x+w, y2: y+h, fill: 'none', stroke: options.stroke ?? '#6366f1', strokeWidth: 2 };
  if (type === 'text')    return { ...base, x, y, text: options.text ?? 'Text', fontSize: 20, fontFamily: 'sans-serif', fontWeight: 'normal' };
  if (type === 'triangle') {
    const pts = `${x+w/2},${y} ${x},${y+h} ${x+w},${y+h}`;
    return { ...base, type: 'polygon', points: pts, _origX: x, _origY: y, _origW: w, _origH: h };
  }
  if (type === 'star')    return { ...base, type: 'star', cx: x+w/2, cy: y+h/2, r: Math.max(1, Math.min(Math.abs(w), Math.abs(h))/2), points5: 5, _origX: x, _origY: y, _origW: w, _origH: h };
  return base;
};

// Build SVG path d string from point array
export const buildPathD = (points, closed = false) => {
  if (!points || points.length < 1) return '';
  const [first, ...rest] = points;
  const d = `M ${first.x} ${first.y}` + rest.map(p => ` L ${p.x} ${p.y}`).join('');
  return closed ? d + ' Z' : d;
};

export const getBBox = (el) => {
  if (el.type === 'rect')    return { x: el.x, y: el.y, width: el.width, height: el.height };
  if (el.type === 'circle')  return { x: el.cx - el.r, y: el.cy - el.r, width: el.r*2, height: el.r*2 };
  if (el.type === 'ellipse') return { x: el.cx - el.rx, y: el.cy - el.ry, width: el.rx*2, height: el.ry*2 };
  if (el.type === 'line')    return { x: Math.min(el.x1,el.x2), y: Math.min(el.y1,el.y2), width: Math.abs(el.x2-el.x1)||1, height: Math.abs(el.y2-el.y1)||1 };
  if (el.type === 'text')    return { x: el.x, y: el.y-(el.fontSize??20), width: (el.text?.length??4)*(el.fontSize??20)*0.6, height: el.fontSize??20 };
  if (el.type === 'polygon') return { x: el._origX??0, y: el._origY??0, width: el._origW??50, height: el._origH??50 };
  if (el.type === 'star')    return { x: el.cx-el.r, y: el.cy-el.r, width: el.r*2, height: el.r*2 };
  if (el.type === 'path') {
    if (!el.points || el.points.length === 0) return { x: 0, y: 0, width: 1, height: 1 };
    const xs = el.points.map(p => p.x), ys = el.points.map(p => p.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    return { x: minX, y: minY, width: (maxX - minX) || 1, height: (maxY - minY) || 1 };
  }
  return { x: 0, y: 0, width: 0, height: 0 };
};

export const moveElement = (el, dx, dy) => {
  if (el.type === 'rect')    return { ...el, x: el.x+dx, y: el.y+dy };
  if (el.type === 'circle' || el.type === 'ellipse') return { ...el, cx: el.cx+dx, cy: el.cy+dy };
  if (el.type === 'line')    return { ...el, x1: el.x1+dx, y1: el.y1+dy, x2: el.x2+dx, y2: el.y2+dy };
  if (el.type === 'text')    return { ...el, x: el.x+dx, y: el.y+dy };
  if (el.type === 'polygon') {
    const pts = el.points.split(' ').map(p => { const [px,py] = p.split(',').map(Number); return `${px+dx},${py+dy}`; }).join(' ');
    return { ...el, points: pts, _origX: (el._origX??0)+dx, _origY: (el._origY??0)+dy };
  }
  if (el.type === 'star')    return { ...el, cx: el.cx+dx, cy: el.cy+dy };
  if (el.type === 'path')    return { ...el, points: el.points.map(p => ({ ...p, x: p.x+dx, y: p.y+dy })) };
  return el;
};

export const starPoints = (cx, cy, r, n = 5) => {
  const pts = [];
  for (let i = 0; i < n*2; i++) {
    const angle = (i*Math.PI)/n - Math.PI/2;
    const radius = i%2 === 0 ? r : r*0.4;
    pts.push(`${cx + radius*Math.cos(angle)},${cy + radius*Math.sin(angle)}`);
  }
  return pts.join(' ');
};

export const snapToGrid = (val, gridSize = 10) => Math.round(val / gridSize) * gridSize;
