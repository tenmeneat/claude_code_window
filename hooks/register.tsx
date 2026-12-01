import type { Register, ThemeSetArgs } from 'claude-code'

import { scene } from './scene.js'

const REFRESH_MS = 10 * 60_000
// How far the sky is pulled toward night so the app's light-on-dark text stays readable.
const DIM = 0.55
const NIGHT: RGB = [11, 16, 38]

type RGB = [number, number, number]

const rgb = (s: string): RGB => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)) as RGB
const hex = (c: RGB) => ('#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')) as `#${string}`
const lerp = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => v + (b[i]! - v) * t) as RGB

// Position of x between sorted keys: [index of the key below, 0..1 toward the next]. Clamps at both ends.
function ramp(keys: number[], x: number): [number, number] {
  const j = keys.findIndex(k => k > x)
  if (j === -1) return [keys.length - 1, 0]
  if (j === 0) return [0, 0]
  return [j - 1, (x - keys[j - 1]!) / (keys[j]! - keys[j - 1]!)]
}

const mix = (keys: number[], colors: RGB[], x: number): RGB => {
  const [i, t] = ramp(keys, x)
  return lerp(colors[i]!, colors[Math.min(i + 1, colors.length - 1)]!, t)
}

// Sky by local hour: top and bottom of the gradient.
const HOURS = [0, 5, 6.5, 9, 13, 17, 19, 21, 24]
const TOP = ['#0b1026', '#1b2447', '#5b6aa8', '#6fa8dc', '#4a90d9', '#5a86c0', '#4a3f78', '#1b2447', '#0b1026'].map(rgb)
const BOTTOM = ['#1b2447', '#3a3a6b', '#f2a46b', '#cfe6f5', '#bfe0f7', '#f2c48a', '#e0825f', '#2b2f5c', '#1b2447'].map(rgb)

// Temperature tint by °C: cold blue to hot red, blended lightly into the sky.
const DEGREES = [-10, 5, 15, 25, 35]
const TINT = ['#4f8fd9', '#3fa7b0', '#5aa05a', '#d9902f', '#d9503a'].map(rgb)

export type Weather = { hour: number; celsius: number; code: number }

// Only the chat backdrop: no `colors`, no color scheme, so the rest of the app keeps the person's own theme.
export function look({ hour, celsius, code }: Weather): ThemeSetArgs {
  const tint = mix(DEGREES, TINT, celsius)
  // Anything past partly cloudy (fog, rain, snow, storm) washes the sky out.
  const wash = code >= 3 ? 0.5 : 0
  const sky = (c: RGB) => {
    const warm = lerp(c, tint, 0.15)
    const gray = (warm[0] + warm[1] + warm[2]) / 3

    return hex(lerp(lerp(warm, [gray, gray, gray], wash), NIGHT, DIM))
  }

  // The scene's name carries everything it draws from (`sky-<top>-<bottom>-<minute of day>-<cloudy>`),
  // so a new minute is a new scene and redraws.
  const name = [sky(mix(HOURS, TOP, hour)), sky(mix(HOURS, BOTTOM, hour))].map(c => c.slice(1)).join('-')
  const minute = Math.floor(hour * 60) % 1440

  // A scene, not a still gradient, because only a scene can make the app's panels (the strip around the prompt box) see-through.
  return { backdrop: { scene: `sky-${name}-${minute}-${code >= 3 ? 1 : 0}`, glass: { blur: 0, opacity: 0.1, tint: '#161616' } } }
}

export const register: Register = (on, options) => {
  // Where the temperature and weather come from: the plugin's `latitude` and `longitude` options (default Seoul).
  const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)
  const LAT = num(options.latitude, 37.5665)
  const LON = num(options.longitude, 126.978)

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)
    const [, top, bottom, minute, cloudy] = String(e.props.scene).split('-')

    return (
      <Svg
        source={scene(`#${top}`, `#${bottom}`, Number(minute) / 60, cloudy === '1')}
        alt="A pixel-art lake with pines and snowy mountains; the sun and moon cross the sky with the clock"
      />
    )
  })

  on('session.start', async ($, e, next) => {
    let celsius = 15
    let code = 0

    const fetchWeather = async () => {
      try {
        const r = await $.http.fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&current=temperature_2m,weather_code`,
        )
        const c = JSON.parse(r.text).current
        celsius = c.temperature_2m
        code = c.weather_code
      } catch (error) {
        $.ui.log(`sky-theme: weather unavailable, using the clock only (${String(error)})`)
      }
    }

    // Redrawn every minute from the computer's clock, so the sun and moon creep across.
    const paint = async () => {
      const now = new Date()
      const set = await $.theme.set(look({ hour: now.getHours() + now.getMinutes() / 60, celsius, code }))

      if (!set.isDrawn) {
        $.ui.status(set.reason)
      }
    }

    await fetchWeather()
    await paint()
    $.clock.every(REFRESH_MS, fetchWeather)
    $.clock.every(60_000, paint)

    return next(e)
  })
}
