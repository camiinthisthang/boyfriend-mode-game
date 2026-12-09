// GTA-style map blips: one flat vector icon per mission type, drawn on canvas so every device renders them the same.
const RULES = [
  ['coffee', /coffee|starbucks|latte|caf[eé]|espresso|matcha|dunkin|cappuccino/i],
  ['boba', /boba|bubble ?tea|milk ?tea|\btea\b|smoothie|juice/i],
  ['flower', /flower|florist|rose|bouquet|tulip/i],
  ['taco', /taco|burrito|mexican|food|burger|pizza|sushi|dinner|lunch|breakfast|brunch|restaurant|eat|snack/i],
  ['sweet', /cookie|crumbl|dessert|bakery|cake|ice ?cream|donut|candy|chocolate|sweet|gelato|cupcake/i],
  ['bag', /bag|mall|shop|sephora|ulta|target|store|boutique|nails?|makeup|groceries|grocery/i],
  ['camera', /photo|pic|picture|camera|golden hour|sunset|selfie/i],
  ['game', /controller|gta|game|phone|xbox|playstation/i],
  ['gift', /gift|present|surprise|jewel/i],
];
const PRESET_ICON = { coffee: 'coffee', boba: 'boba', flowers: 'flower', tacos: 'taco', sweets: 'sweet', bags: 'bag', sunset: 'camera', nophone: 'game' };

export function iconFor(presetId, ...texts) {
  if (PRESET_ICON[presetId]) return PRESET_ICON[presetId];
  const t = texts.filter(Boolean).join(' ');
  return (RULES.find(([, r]) => r.test(t)) || ['heart'])[0];
}

// Draws the icon centred at (x, y), about 2*s wide, in fg; bg is used for cut-outs.
export function drawIcon(c, kind, x, y, s, fg = '#fff', bg = '#ff5c9a') {
  c.save(); c.translate(x, y); c.scale(s / 10, s / 10); c.fillStyle = fg; c.strokeStyle = fg; c.lineCap = c.lineJoin = 'round';
  const dot = (px, py, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(px, py, r, 0, 7); c.fill(); c.fillStyle = fg; };
  c.beginPath();
  if (kind === 'coffee') {
    c.moveTo(-7, -3); c.lineTo(5, -3); c.lineTo(3.5, 8); c.lineTo(-5.5, 8); c.closePath(); c.fill();
    c.lineWidth = 2; c.beginPath(); c.arc(5.2, 1.5, 3, -1.4, 1.4); c.stroke();
    c.lineWidth = 1.6; for (const sx of [-3.5, 0.5]) { c.beginPath(); c.moveTo(sx, -5.5); c.quadraticCurveTo(sx + 2, -7.5, sx, -9.5); c.stroke(); }
  } else if (kind === 'boba') {
    c.moveTo(-6, -4); c.lineTo(6, -4); c.lineTo(4.5, 9); c.lineTo(-4.5, 9); c.closePath(); c.fill();
    c.fillRect(-7, -6, 14, 2.4); c.lineWidth = 2.2; c.beginPath(); c.moveTo(1.5, -5); c.lineTo(4, -10); c.stroke();
    for (const [px, py] of [[-2.5, 6], [0.5, 6.5], [3, 5.6], [-1, 3.4], [2, 3]]) dot(px, py, 1.15, bg);
  } else if (kind === 'flower') {
    for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.57; c.beginPath(); c.arc(Math.cos(a) * 4.6, Math.sin(a) * 4.6 - 1, 3.6, 0, 7); c.fill(); }
    dot(0, -1, 2.4, bg); c.lineWidth = 2; c.beginPath(); c.moveTo(0, 5); c.lineTo(0, 10); c.stroke();
  } else if (kind === 'taco') {
    c.arc(0, 4, 9, Math.PI, 0); c.closePath(); c.fill();
    for (const [px, py] of [[-4.5, 0], [0, -2], [4.5, 0]]) dot(px, py, 1.5, bg);
  } else if (kind === 'sweet') {
    c.arc(0, 0, 8.5, 0, 7); c.fill(); for (const [px, py] of [[-3, -3], [3, -2], [-1, 3], [4, 4], [-4.5, 2.5]]) dot(px, py, 1.4, bg);
  } else if (kind === 'bag') {
    c.roundRect(-7, -3, 14, 12, 2); c.fill(); c.lineWidth = 2.2; c.beginPath(); c.arc(0, -3, 4, Math.PI, 0); c.stroke();
  } else if (kind === 'camera') {
    c.roundRect(-9, -5, 18, 13, 2.5); c.fill(); c.fillRect(-4, -8, 8, 4); dot(0, 1.5, 4, bg); dot(0, 1.5, 2.2, fg);
  } else if (kind === 'game') {
    c.roundRect(-9, -5, 18, 9, 4.5); c.fill(); c.beginPath(); c.arc(-5.5, 3, 3.6, 0, 7); c.arc(5.5, 3, 3.6, 0, 7); c.fill();
    c.fillStyle = bg; c.fillRect(-7.2, -1.5, 4.6, 1.4); c.fillRect(-5.6, -3.1, 1.4, 4.6); c.fillStyle = fg; dot(4, -1.5, 1.1, bg); dot(6.3, 0.4, 1.1, bg);
  } else if (kind === 'gift') {
    c.fillRect(-8, -3, 16, 11); c.fillRect(-9, -6, 18, 4); c.fillStyle = bg; c.fillRect(-1, -6, 2, 14); c.fillStyle = fg;
    c.lineWidth = 2; c.beginPath(); c.ellipse(-3, -8, 3, 2, 0.5, 0, 7); c.ellipse(3, -8, 3, 2, -0.5, 0, 7); c.stroke();
  } else {
    c.moveTo(0, 8.5); c.bezierCurveTo(-11, 1, -8, -9, 0, -3.5); c.bezierCurveTo(8, -9, 11, 1, 0, 8.5); c.fill();
  }
  c.restore();
}
