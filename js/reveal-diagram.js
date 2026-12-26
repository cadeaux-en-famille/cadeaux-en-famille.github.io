// « La ronde des cadeaux »: the picture of a revealed Christmas (who gave to whom).
// Shared by scripts/christmas-reveal.mjs (SVG text, turned into the PNG of the email)
// and the Historique screen (SVG elements), so the email and the page always match.
//
// Following giver -> receiver from anybody always comes back to them: the draw is made of
// one or several loops. Each loop is drawn as a circle, the names on it in giving order,
// an arrow along the circle from each Santa to the person they spoiled. A declared draw
// may be incomplete: a chain that does not close has a dashed gap marked « ? », and the
// participants without any known pair are listed underneath.
//
// No dependency, no DOM at load time, no French text (the caller passes the texts).

const SVG_NS = "http://www.w3.org/2000/svg";
const COLORS = ["#8f1d2c", "#1f6b4a", "#b5651d", "#2f5d8a", "#7a3e8e", "#3f7f7a"];
const INK = "#2b1d1d";
const MUTED = "#6b5b55";
const PAPER = "#fbf6ee";
const PILL = "#fffaf3";
const FONT = "Inter, 'DejaVu Sans', Arial, sans-serif";
const TITLE_FONT = "Georgia, 'DejaVu Serif', serif";
const NAME_SIZE = 22;
const PER_ROW = 2;

/**
 * Splits the pairs into loops (closed), chains (open: incomplete declared draw) and
 * participants with no known pair. pairs: [{ giver_id, giver_name, receiver_id, receiver_name }],
 * receiver_id null for a participant without a pair, as private.reveal_pairs() gives them.
 * Returns { loops: [[name...]], chains: [[name...]], alone: [name...] }, biggest first.
 */
export function revealGroups(pairs) {
  const name = new Map();
  const next = new Map();
  const receivers = new Set();
  for (const p of pairs) {
    name.set(p.giver_id, p.giver_name);
    if (p.receiver_id) {
      name.set(p.receiver_id, p.receiver_name);
      next.set(p.giver_id, p.receiver_id);
      receivers.add(p.receiver_id);
    }
  }
  const seen = new Set();
  const walk = (start) => {
    const path = [];
    let id = start;
    while (id && !seen.has(id)) {
      seen.add(id);
      path.push(id);
      id = next.get(id);
    }
    return { path, closed: id === start };
  };
  const chains = [];
  const loops = [];
  // Open chains start with somebody nobody gives to.
  for (const id of [...name.keys()].sort()) {
    if (!receivers.has(id) && next.has(id)) chains.push(walk(id).path);
  }
  for (const id of [...name.keys()].sort()) {
    if (seen.has(id) || !next.has(id)) continue;
    const { path } = walk(id);
    loops.push(path);
  }
  const alone = [...name.keys()].filter((id) => !seen.has(id)).map((id) => name.get(id));
  const names = (list) => list.map((path) => path.map((id) => name.get(id))).sort((a, b) => b.length - a.length);
  return { loops: names(loops), chains: names(chains), alone: alone.sort((a, b) => a.localeCompare(b, "fr")) };
}

const pillWidth = (text) => Math.round(32 + text.length * NAME_SIZE * 0.62);
const ringRadius = (names) => Math.max(140, Math.round(names.reduce((s, n) => s + pillWidth(n) + 75, 0) / (2 * Math.PI)));
const fixed = (n) => Number(n.toFixed(1));

function ring(names, closed, cx, cy, color, unknown) {
  const R = ringRadius(names);
  const n = names.length;
  const nodes = [
    { tag: "circle", attrs: { cx, cy, r: R, fill: "none", stroke: color, "stroke-opacity": 0.12, "stroke-width": 26 } },
  ];
  const at = names.map((text, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return { text, a, x: cx + R * Math.cos(a), y: cy + R * Math.sin(a), w: pillWidth(text) };
  });
  const point = (a) => [fixed(cx + R * Math.cos(a)), fixed(cy + R * Math.sin(a))];
  for (let i = 0; i < n; i += 1) {
    const from = at[i];
    const to = at[(i + 1) % n];
    if (n === 1) break;
    const end = to.a > from.a ? to.a : to.a + 2 * Math.PI;
    const a1 = from.a + ((from.w / 2 + 12) / R) * 0.8;
    const a2 = end - ((to.w / 2 + 12) / R) * 0.8;
    if (a2 <= a1) continue;
    const [x1, y1] = point(a1);
    const [x2, y2] = point(a2);
    const large = a2 - a1 > Math.PI ? 1 : 0;
    const last = i === n - 1;
    if (last && !closed) {
      // Incomplete declared draw: nobody known closes the chain.
      nodes.push({ tag: "path", attrs: { d: `M${x1},${y1} A${R},${R} 0 ${large} 1 ${x2},${y2}`, fill: "none",
        stroke: color, "stroke-width": 3, "stroke-dasharray": "6 8", "stroke-opacity": 0.6 } });
      const [qx, qy] = point((a1 + a2) / 2);
      nodes.push({ tag: "text", attrs: { x: qx, y: qy + 8, "text-anchor": "middle", "font-size": 24, "font-weight": 700,
        fill: color }, text: unknown });
      continue;
    }
    nodes.push({ tag: "path", attrs: { d: `M${x1},${y1} A${R},${R} 0 ${large} 1 ${x2},${y2}`, fill: "none",
      stroke: color, "stroke-width": 4, "marker-end": `url(#head-${color.slice(1)})` } });
  }
  for (const p of at) {
    nodes.push({ tag: "rect", attrs: { x: fixed(p.x - p.w / 2), y: fixed(p.y - 22), width: p.w, height: 44, rx: 22,
      fill: PILL, stroke: color, "stroke-width": 3 } });
    nodes.push({ tag: "text", attrs: { x: fixed(p.x), y: fixed(p.y + 8), "text-anchor": "middle", "font-size": NAME_SIZE,
      "font-weight": 600, fill: INK }, text: p.text });
  }
  return nodes;
}

/**
 * The drawing, as a tree of { tag, attrs, text?, children? } for svgString() or svgElement().
 * texts: { title, subtitle, footer, unknown, alone } (French, from fr.js). Without title, no title
 * nor subtitle (a page with its own heading); alone may be null.
 */
export function revealDrawing(pairs, texts) {
  const { loops, chains, alone } = revealGroups(pairs);
  const groups = [...loops.map((names) => ({ names, closed: true })), ...chains.map((names) => ({ names, closed: false }))];
  const rows = [];
  for (let i = 0; i < groups.length; i += PER_ROW) rows.push(groups.slice(i, i + PER_ROW));
  const rowWidth = (row) => row.reduce((s, g) => s + 2 * ringRadius(g.names) + 180, 0);
  // Without a title (Historique has its own heading), the picture is only as wide as its
  // circles, so the names stay readable on a phone.
  const titled = Boolean(texts.title);
  const width = Math.max(titled ? 720 : 0, ...rows.map(rowWidth));

  const children = [];
  const markers = [];
  let y = titled ? 130 : 10;
  let colorIndex = 0;
  for (const row of rows) {
    const height = Math.max(...row.map((g) => 2 * ringRadius(g.names))) + 80;
    let x = (width - rowWidth(row)) / 2;
    for (const group of row) {
      const R = ringRadius(group.names);
      const color = COLORS[colorIndex % COLORS.length];
      colorIndex += 1;
      markers.push({ tag: "marker", attrs: { id: `head-${color.slice(1)}`, viewBox: "0 0 10 10", refX: 8, refY: 5,
        markerWidth: 5, markerHeight: 5, orient: "auto" },
        children: [{ tag: "path", attrs: { d: "M0,0 L10,5 L0,10 z", fill: color } }] });
      children.push(...ring(group.names, group.closed, x + R + 90, y + height / 2, color, texts.unknown));
      x += 2 * R + 180;
    }
    y += height;
  }
  if (alone.length > 0 && texts.alone) {
    y += 20;
    children.push({ tag: "text", attrs: { x: width / 2, y, "text-anchor": "middle", "font-size": 20, fill: MUTED },
      text: `${texts.alone} ${alone.join(", ")}` });
    y += 30;
  }
  const height = y + 70;
  return {
    tag: "svg",
    attrs: { xmlns: SVG_NS, width, height, viewBox: `0 0 ${width} ${height}`, "font-family": FONT, role: "img" },
    children: [
      { tag: "defs", children: markers },
      { tag: "rect", attrs: { width: "100%", height: "100%", fill: PAPER, rx: 0 } },
      ...(titled ? [
        { tag: "title", text: texts.title },
        { tag: "text", attrs: { x: width / 2, y: 62, "text-anchor": "middle", "font-size": 31, "font-weight": 700,
          fill: COLORS[0], "font-family": TITLE_FONT }, text: texts.title },
        { tag: "text", attrs: { x: width / 2, y: 96, "text-anchor": "middle", "font-size": 19, fill: MUTED },
          text: texts.subtitle },
      ] : []),
      ...children,
      { tag: "text", attrs: { x: width / 2, y: height - 30, "text-anchor": "middle", "font-size": 18, fill: "#8a7a72" },
        text: texts.footer },
    ],
  };
}

const escapeXml = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);

/** The drawing as SVG text (the script turns it into a PNG). */
export function svgString(node) {
  const attrs = Object.entries(node.attrs ?? {}).map(([k, v]) => ` ${k}="${escapeXml(v)}"`).join("");
  const inner = (node.text !== undefined ? escapeXml(node.text) : "") + (node.children ?? []).map(svgString).join("");
  return `<${node.tag}${attrs}>${inner}</${node.tag}>`;
}

/** The drawing as SVG elements, for a page (no innerHTML). */
export function svgElement(node, doc = document) {
  const element = doc.createElementNS(SVG_NS, node.tag);
  for (const [k, v] of Object.entries(node.attrs ?? {})) {
    if (k !== "xmlns") element.setAttribute(k, String(v));
  }
  if (node.text !== undefined) element.textContent = node.text;
  for (const child of node.children ?? []) element.append(svgElement(child, doc));
  return element;
}

/** The footer key in fr.js reveal: footerOne, footerMany ({count}) or footerIncomplete. */
export function revealFooter(pairs) {
  const { loops, chains, alone } = revealGroups(pairs);
  if (chains.length > 0 || alone.length > 0) return { key: "footerIncomplete", count: loops.length };
  return { key: loops.length > 1 ? "footerMany" : "footerOne", count: loops.length };
}

/** "Alice → Chloé" lines, in giving order loop by loop (the text beside the picture). */
export function revealLines(pairs, unknown) {
  const { loops, chains, alone } = revealGroups(pairs);
  const lines = [];
  for (const loop of loops) loop.forEach((n, i) => lines.push(`${n} → ${loop[(i + 1) % loop.length]}`));
  for (const chain of chains) chain.forEach((n, i) => lines.push(`${n} → ${chain[i + 1] ?? unknown}`));
  for (const n of alone) lines.push(`${n} → ${unknown}`);
  return lines;
}
