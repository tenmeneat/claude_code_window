// A pixel-art lake at the foot of snowy mountains, pines on both shores, and a sun and moon that cross
// the sky with the clock. Plain strings in, one SVG string out. Pure vector, no images, no filters.
// Everything is drawn on a 320 by 180 grid; random-looking detail comes from fixed seeds, so a redraw
// only moves the sun and moon.

const W = 320
const H = 180
const HZ = 116
// How much the middle of the scene is darkened so text stays readable (0 to 1).
const DIM = 0.7

const mixHex = (a: string, b: string, t: number) =>
  '#' +
  [1, 3, 5]
    .map(i =>
      Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')

const px = (x: number, y: number, w: number, h: number, fill: string, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${extra}/>`

const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t

  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// A round blob made of one-pixel rows.
const disc = (cx: number, cy: number, r: number, fill: string) => {
  let out = ''

  for (let dy = -r; dy < r; dy++) {
    const half = Math.floor(Math.sqrt(r * r - (dy + 0.5) ** 2))
    out += px(cx - half, cy + dy, 2 * half, 1, fill)
  }

  return out
}

// 1 in the dark, 0 in daylight, eased through dawn and dusk.
export function darkness(h: number): number {
  const keys = [0, 5, 7.5, 17.5, 20, 24]
  const vals = [1, 1, 0, 0, 1, 1]
  const j = keys.findIndex(k => k > h)

  if (j < 1) {
    return 1
  }

  return vals[j - 1]! + (vals[j]! - vals[j - 1]!) * ((h - keys[j - 1]!) / (keys[j]! - keys[j - 1]!))
}

// One height per column along a polyline, roughened by smooth value noise.
const heights = (pts: [number, number][], amp: number, seed: number, count = W): number[] => {
  const rnd = rng(seed)
  const knots = Array.from({ length: Math.ceil(count / 5) + 2 }, () => (rnd() - 0.5) * 2 * amp)

  return Array.from({ length: count }, (_, x) => {
    const j = pts.findIndex(p => p[0] > x)
    const a = pts[Math.max(0, j - 1)]!
    const b = pts[j === -1 ? pts.length - 1 : j]!
    const base = a[1] + (b[1] - a[1]) * (b[0] === a[0] ? 0 : (x - a[0]) / (b[0] - a[0]))

    return Math.round(base + knots[Math.floor(x / 5)]! * (1 - (x % 5) / 5) + knots[Math.floor(x / 5) + 1]! * ((x % 5) / 5))
  })
}

// A stair-stepped shape: top edge at y(x) for each column from x0, down to `floor`.
const stairs = (y: (x: number) => number, x0: number, x1: number, floor: number, fill: string, extra = '') => {
  let d = `M${x0} ${floor}V${y(x0)}`

  for (let x = x0 + 1; x < x1; x++) {
    if (y(x) !== y(x - 1)) {
      d += `H${x}V${y(x)}`
    }
  }

  return `<path d="${d}H${x1}V${floor}Z" fill="${fill}"${extra}/>`
}

// Snow above `line` on a ridge: lit on the left of a peak, shaded on the right, with a ragged lower edge.
const snow = (h: number[], line: number, lit: string, shade: string, seed: number) => {
  const edge = heights([[0, line], [W, line]], 4, seed)
  const runs: { x: number; w: number; y: number; h: number; fill: string }[] = []

  for (let x = 0; x < W; x++) {
    const bottom = Math.min(edge[x]!, HZ)

    if (h[x]! >= bottom) {
      continue
    }
    const fill = h[Math.min(W - 1, x + 3)]! > h[Math.max(0, x - 3)]! ? shade : lit
    const last = runs[runs.length - 1]

    if (last && last.x + last.w === x && last.y === h[x] && last.h === bottom - h[x]! && last.fill === fill) {
      last.w += 1
    } else {
      runs.push({ x, w: 1, y: h[x]!, h: bottom - h[x]!, fill })
    }
  }

  return runs.map(r => px(r.x, r.y, r.w, r.h, r.fill)).join('')
}

// Half-width of a fir at row r: it widens a few pixels, then snaps back in for the next tier of branches.
const reach = (r: number) => Math.floor(r * 0.28) + 1 + Math.round((r % 5) * 0.8)

const pine = (cx: number, base: number, rows: number, light: string, dark: string, tip: string) => {
  const y0 = base - 3 - rows
  let left = `M${cx} ${y0}`
  let right = `M${cx} ${y0}`
  let specks = ''

  for (let r = 0; r < rows; r++) {
    left += `H${cx - reach(r)}V${y0 + r + 1}`
    right += `H${cx + reach(r) + 1}V${y0 + r + 1}`

    if (r > 0 && r % 5 === 0) {
      specks += px(cx - reach(r), y0 + r, 2, 1, tip)
    }
  }

  return (
    `<path d="${left}H${cx}Z" fill="${light}"/><path d="${right}H${cx}Z" fill="${dark}"/>` +
    specks +
    px(cx - 1, y0 + rows, 2, 3, '#2a1c16')
  )
}

// A shooting star: a bright head with a fading tail, falling down-left every `period` seconds. A negative delay
// starts it mid-cycle, so a redraw never shows a still streak.
const shootingStar = (x: number, y: number, period: number, delay: number) => {
  let tail = ''

  // One-pixel steps with no gaps, so the tail is a solid thin line that fades out.
  for (let i = 0; i < 34; i++) {
    tail += px(i, -Math.round(i * 0.5), 1, 1, '#fff', ` opacity="${((1 - i / 34) ** 1.4).toFixed(2)}"`)
  }

  return `<g transform="translate(${x} ${y})"><g class="ss" opacity="0" style="animation-duration:${period}s;animation-delay:-${delay}s">${tail}</g></g>`
}

// A flock of pixel birds in a loose V, crossing from left to right, flapping between two poses.
const flock = (y: number, count: number, period: number, delay: number, fill: string) => {
  let birds = ''

  for (let i = 0; i < count; i++) {
    const dy = (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * 4
    const up = px(0, 0, 2, 1, fill) + px(2, 1, 2, 1, fill) + px(4, 0, 2, 1, fill)
    const down = px(0, 2, 2, 1, fill) + px(2, 1, 2, 1, fill) + px(4, 2, 2, 1, fill)
    birds += `<g transform="translate(${i * 9} ${dy})"><g class="fa" style="animation-delay:-${(i * 0.2).toFixed(1)}s">${up}</g><g class="fb" style="animation-delay:-${(i * 0.2).toFixed(1)}s">${down}</g></g>`
  }

  return `<g transform="translate(0 ${y})"><g class="fl" style="animation-duration:${period}s;animation-delay:-${delay}s">${birds}</g></g>`
}

export function scene(top: string, bottom: string, hour: number, isCloudy: boolean): string {
  const night = darkness(hour)
  const sunUp = hour >= 6 && hour <= 18
  const moonHour = hour < 6 ? hour + 24 : hour
  const moonUp = moonHour >= 18 && moonHour <= 30

  // Where the sun or moon is on its arc: east (left) to west (right), highest at the middle of its half-day.
  const t = sunUp ? (hour - 6) / 12 : (moonHour - 18) / 12
  const cx = Math.round(28 + 264 * t)
  const cy = Math.round(HZ - (sunUp ? 84 : 76) * Math.sin(Math.PI * t))
  const body = sunUp ? mixHex('#fff1b8', '#ff8a4a', Math.min(1, (1 - Math.sin(Math.PI * t)) * 1.4)) : '#e8eefc'
  const r = sunUp ? 8 : 6
  const isShown = sunUp || moonUp

  const haze = mixHex(bottom, '#101a30', 0.3)
  const farRidge = mixHex(bottom, '#0a1020', 0.6)
  const snowLit = mixHex('#c9d6e8', bottom, 0.4)
  const snowShade = mixHex('#8fa2bf', bottom, 0.5)
  const midRidge = mixHex(bottom, '#070d1a', 0.72)
  const foot = mixHex(bottom, '#050a14', 0.84)
  const light = '#1f4a42'
  const dark = '#133330'
  const tip = '#2c6a5a'
  const grass = '#1d4538'
  const land = '#0d1f22'

  const hazeH = heights([[0, 98], [60, 92], [120, 100], [200, 94], [260, 100], [320, 96]], 2, 11)
  const farH = heights([[0, 104], [22, 94], [40, 98], [64, 84], [84, 92], [100, 78], [124, 94], [160, 54], [184, 74], [200, 90], [228, 80], [250, 96], [280, 84], [300, 92], [320, 100]], 2, 23)
  const midH = heights([[0, 112], [36, 100], [68, 108], [104, 98], [140, 110], [180, 100], [220, 110], [256, 96], [292, 108], [320, 104]], 2, 37)
  const footH = heights([[0, 114], [40, 108], [90, 112], [150, 110], [210, 112], [270, 108], [320, 112]], 1.5, 41)

  let svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges">` +
    `<style>` +
    `.sh{animation:sh 2.6s ease-in-out infinite}` +
    `.rp{animation:rp 5s ease-in-out infinite}` +
    `.tw{animation:tw 3.2s ease-in-out infinite}` +
    `.dr{animation:dr 20s ease-in-out infinite alternate}` +
    `.cl{animation:dr 40s ease-in-out infinite alternate}` +
    `@keyframes sh{0%,100%{opacity:.2}50%{opacity:.7}}` +
    `@keyframes rp{0%,100%{opacity:.04}50%{opacity:.16}}` +
    `@keyframes tw{0%,100%{opacity:.3}50%{opacity:1}}` +
    `@keyframes dr{from{transform:translateX(-8px)}to{transform:translateX(8px)}}` +
    `.ss{animation:ss 12s linear infinite}` +
    `@keyframes ss{0%{opacity:0;transform:translate(0px,0px)}2%{opacity:1}11%{opacity:0;transform:translate(-80px,40px)}100%{opacity:0;transform:translate(-80px,40px)}}` +
    `.fl{animation:fl 50s linear infinite}` +
    `@keyframes fl{from{transform:translateX(-70px)}to{transform:translateX(390px)}}` +
    `.fa{animation:fa .9s steps(1) infinite}` +
    `.fb{animation:fb .9s steps(1) infinite}` +
    `@keyframes fa{0%{opacity:1}50%{opacity:0}}` +
    `@keyframes fb{0%{opacity:0}50%{opacity:1}}` +
    `</style>` +
    `<defs>` +
    `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>` +
    `<linearGradient id="mist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/>` +
    `<stop offset="0.6" stop-color="#fff" stop-opacity="0.16"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>` +
    `<linearGradient id="dim" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0a1020" stop-opacity="0"/>` +
    `<stop offset="0.22" stop-color="#0a1020" stop-opacity="${DIM}"/><stop offset="0.78" stop-color="#0a1020" stop-opacity="${DIM}"/>` +
    `<stop offset="1" stop-color="#0a1020" stop-opacity="0"/></linearGradient>` +
    `</defs>` +
    `<rect width="${W}" height="${H}" fill="url(#sky)"/>`

  const starRnd = rng(5)
  let stars = ''

  for (let i = 0; i < 70; i++) {
    const big = i % 9 === 0
    stars += px(Math.floor(starRnd() * W), Math.floor(starRnd() * (HZ - 50)), big ? 2 : 1, big ? 2 : 1, '#fff', ` class="tw" style="animation-delay:-${(i % 7) * 0.45}s"`)
  }
  svg += `<g opacity="${(night * 0.85).toFixed(2)}">${stars}</g>`

  if (isShown) {
    svg += `<g opacity="0.07">${disc(cx, cy, r + 16, body)}</g><g opacity="0.1">${disc(cx, cy, r + 10, body)}</g><g opacity="0.16">${disc(cx, cy, r + 5, body)}</g>`
    svg += disc(cx, cy, r, body)
    svg += sunUp
      ? disc(cx, cy, r - 3, '#fffbe0')
      : px(cx - 3, cy - 3, 2, 2, '#c3cde6') + px(cx + 1, cy + 1, 3, 2, '#c3cde6') + px(cx - 2, cy + 2, 2, 1, '#c3cde6')
  }

  if (isCloudy) {
    const cloud = (x: number, y: number) =>
      `<g class="cl" style="animation-delay:-20s" opacity="0.32">${px(x + 8, y, 18, 1, '#fff')}${px(x + 3, y + 1, 30, 1, '#fff')}${px(x, y + 2, 36, 1, '#fff')}${px(x + 4, y + 3, 28, 1, '#fff')}${px(x + 6, y + 4, 24, 1, '#b8c4d8')}</g>`
    svg += cloud(36, 28) + cloud(140, 44) + cloud(228, 24)
  }

  svg += stairs(x => hazeH[x]!, 0, W, HZ, haze)
  svg += stairs(x => farH[x]!, 0, W, HZ, farRidge)
  svg += snow(farH, 82, snowLit, snowShade, 7)
  svg += stairs(x => midH[x]!, 0, W, HZ, midRidge)
  svg += stairs(x => footH[x]!, 0, W, HZ, foot)

  for (let i = 0; i < 32; i++) {
    svg += px(0, HZ + 2 * i, W, 2, mixHex(bottom, '#0b1424', 0.25 + (0.55 * i) / 31))
  }

  // The mountains, upside down in the water.
  svg += `<g opacity="0.32">${stairs(x => 2 * HZ - farH[x]!, 0, W, HZ, farRidge)}${stairs(x => 2 * HZ - midH[x]!, 0, W, HZ, midRidge)}</g>`

  const rippleRnd = rng(3)

  for (let i = 0; i < 46; i++) {
    svg += px(Math.floor(rippleRnd() * (W - 24)), HZ + 5 + Math.floor(rippleRnd() * (H - HZ - 10)), 6 + Math.floor(rippleRnd() * 18), 1, '#fff', ` class="rp" opacity="0.1" style="animation-delay:-${(i % 6) * 0.8}s"`)
  }

  if (isShown) {
    const glintRnd = rng(9)

    for (let k = 0; k < 11; k++) {
      const w = Math.max(3, Math.round(24 - k * 2.1))
      svg += px(cx - Math.floor(w / 2) + Math.floor(glintRnd() * 5) - 2, HZ + 3 + k * 5, w, 1, body, ` class="sh" opacity="0.45" style="animation-delay:-${(k * 0.35).toFixed(2)}s"`)
    }
  }

  svg += `<rect class="dr" style="animation-delay:-10s" x="-12" y="${HZ - 10}" width="${W + 24}" height="14" fill="url(#mist)"/>`

  // Dims the middle, where the words sit, and leaves the shores bright.
  svg += `<rect width="${W}" height="${H}" fill="url(#dim)"/>`

  // Drawn after the dimming so they stay visible across the middle: shooting stars at night, birds by day.
  if (night > 0.5) {
    svg += `<g opacity="${night.toFixed(2)}">${shootingStar(250, 16, 13, 4)}${shootingStar(130, 34, 19, 11)}${shootingStar(300, 30, 27, 20)}</g>`
  }

  if (night < 0.5) {
    svg += `<g opacity="${((1 - night) * 0.8).toFixed(2)}">${flock(38, 5, 50, 14, '#cfd9e8')}${flock(66, 3, 72, 45, '#cfd9e8')}</g>`
  }

  // Banks that fall into the lake, mirrored left and right.
  const noise = heights([[0, 0], [96, 0]], 1.5, 17, 96)
  const curve = noise.map((n, x) => Math.min(H - 1, 122 + Math.round((x / 96) ** 2 * 58) + n))
  const groundL = (x: number) => curve[x]!
  const groundR = (x: number) => curve[W - 1 - x]!

  svg += stairs(groundL, 0, 96, H, grass) + stairs(x => Math.min(H, groundL(x) + 2), 0, 96, H, land)
  svg += stairs(groundR, W - 96, W, H, grass) + stairs(x => Math.min(H, groundR(x) + 2), W - 96, W, H, land)

  const gr = rng(21)

  for (let i = 0; i < 40; i++) {
    const x = Math.floor(gr() * 80)
    const side = i % 2 === 0
    const gx = side ? x : W - 1 - x
    svg += px(gx, (side ? groundL(x) : groundR(gx)) + 3 + Math.floor(gr() * 10), 2, 1, grass)
  }

  // Trees, far ones first so near ones overlap them: [x from the edge, rows, side].
  const trees: [number, number, boolean][] = [
    [8, 40, true], [22, 34, true], [37, 28, true], [52, 22, true], [66, 17, true], [80, 13, true],
    [10, 42, false], [26, 36, false], [41, 29, false], [55, 23, false], [70, 18, false], [84, 13, false],
  ]
  const rooted = trees
    .map(([x, rows, isLeft]) => ({ x: isLeft ? x : W - 1 - x, rows, base: (isLeft ? groundL(x) : groundR(W - 1 - x)) + 2, far: x > 45 }))
    .sort((a, b) => a.base - b.base)

  for (const { x, rows, base, far } of rooted) {
    svg += far ? pine(x, base, rows, mixHex(light, bottom, 0.12), mixHex(dark, bottom, 0.12), mixHex(tip, bottom, 0.12)) : pine(x, base, rows, light, dark, tip)
  }

  svg += `<polygon points="60,0 128,0 80,180 12,180" fill="#fff" opacity="0.04"/><polygon points="144,0 164,0 116,180 96,180" fill="#fff" opacity="0.03"/>`

  return svg + `</svg>`
}
