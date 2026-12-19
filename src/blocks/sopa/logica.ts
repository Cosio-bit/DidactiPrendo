// La sopa de letras sin interfaz: armar la cuadrícula, reconocer una palabra marcada y avanzar.
import type { PalabraSopa } from '../../parser/tipos.ts'

export type Dificultad = 'facil' | 'media' | 'dificil'

export const DIFICULTADES: Dificultad[] = ['facil', 'media', 'dificil']

export interface ConfigSopa {
  /** Fácil: hacia la derecha y hacia abajo. Media: también en diagonal. Difícil: también al revés. */
  dificultad: Dificultad
}

export const CONFIG_SOPA_INICIAL: ConfigSopa = { dificultad: 'media' }

export function leerConfigSopa(config: unknown): ConfigSopa {
  const c = (typeof config === 'object' && config !== null ? config : {}) as Record<string, unknown>
  return {
    dificultad: DIFICULTADES.includes(c.dificultad as Dificultad)
      ? (c.dificultad as Dificultad)
      : CONFIG_SOPA_INICIAL.dificultad,
  }
}

export function esListaDePalabras(items: unknown): items is PalabraSopa[] {
  return (
    Array.isArray(items) &&
    items.every(
      (p) => typeof p === 'object' && p !== null && typeof p.texto === 'string' && typeof p.letras === 'string' && p.letras !== '',
    )
  )
}

// ---------- Azar con semilla: la misma sopa en la proyección y en el papel ----------

/** Número a partir de un texto (FNV-1a). Las mismas palabras dan siempre la misma sopa. */
export function semillaDe(texto: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Generador de azar con semilla (mulberry32): entrega enteros entre 0 y n - 1. */
export function generador(semilla: number): (n: number) => number {
  let a = semilla >>> 0
  return (n: number) => {
    a = (a + 0x6d2b79f5) >>> 0
    let x = a
    x = Math.imul(x ^ (x >>> 15), x | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    const valor = ((x ^ (x >>> 14)) >>> 0) / 2 ** 32
    return Math.floor(valor * n)
  }
}

/** La semilla de la primera sopa: depende de las palabras y de la dificultad. */
export function semillaInicial(palabras: PalabraSopa[], dificultad: Dificultad): number {
  return semillaDe(`${dificultad}|${palabras.map((p) => p.letras).join('|')}`)
}

// ---------- La cuadrícula ----------

export interface Celda {
  fila: number
  columna: number
}

/** De la primera a la última letra de una palabra (en línea recta). */
export interface Segmento {
  desde: Celda
  hasta: Celda
}

export interface Sopa {
  tamano: number
  /** Una fila por elemento; cada fila tiene `tamano` letras. */
  filas: string[][]
  /** Dónde quedó cada palabra, en el mismo orden de la lista. */
  ubicaciones: Segmento[]
}

type Direccion = readonly [number, number]

const DERECHA: Direccion = [0, 1]
const ABAJO: Direccion = [1, 0]
const DIAGONAL_BAJA: Direccion = [1, 1]
const DIAGONAL_SUBE: Direccion = [-1, 1]

export const DIRECCIONES: Record<Dificultad, readonly Direccion[]> = {
  facil: [DERECHA, ABAJO],
  media: [DERECHA, ABAJO, DIAGONAL_BAJA, DIAGONAL_SUBE],
  dificil: [DERECHA, ABAJO, DIAGONAL_BAJA, DIAGONAL_SUBE, [0, -1], [-1, 0], [-1, -1], [1, -1]],
}

const TODAS: readonly Direccion[] = DIRECCIONES.dificil

/** Letras de relleno, más o menos con la frecuencia del español: la sopa no delata las palabras. */
const RELLENO = 'AAAAAAAAAAAAEEEEEEEEEEEEEOOOOOOOOOIIIIIIUUUUSSSSSSSRRRRRRNNNNNNLLLLLDDDDDTTTTCCCCMMMPPBBGGVYQHFZJÑXK'

/** La cuadrícula más chica que se usa, aunque haya pocas palabras. */
export const TAMANO_MINIMO = 8
/** Más grande no se lee proyectada. */
export const TAMANO_MAXIMO = 20

function vacia(tamano: number): string[][] {
  return Array.from({ length: tamano }, () => Array<string>(tamano).fill(''))
}

/** ¿Cabe la palabra aquí? Solo puede cruzarse con otra donde comparten la misma letra. */
function cabe(filas: string[][], letras: string, fila: number, columna: number, [df, dc]: Direccion) {
  const tamano = filas.length
  const finF = fila + df * (letras.length - 1)
  const finC = columna + dc * (letras.length - 1)
  if (finF < 0 || finF >= tamano || finC < 0 || finC >= tamano) return false
  for (let i = 0; i < letras.length; i++) {
    const actual = filas[fila + df * i][columna + dc * i]
    if (actual !== '' && actual !== letras[i]) return false
  }
  return true
}

function colocar(filas: string[][], letras: string, fila: number, columna: number, [df, dc]: Direccion) {
  for (let i = 0; i < letras.length; i++) filas[fila + df * i][columna + dc * i] = letras[i]
}

/** Intenta poner todas las palabras (de la más larga a la más corta); null si alguna no cupo. */
function ubicarTodas(palabras: string[], tamano: number, direcciones: readonly Direccion[], elegir: (n: number) => number) {
  const filas = vacia(tamano)
  const ubicaciones: Segmento[] = Array(palabras.length)
  const orden = palabras.map((_, i) => i).sort((a, b) => palabras[b].length - palabras[a].length)
  for (const i of orden) {
    const letras = palabras[i]
    // Primero la dirección y después el lugar: así las direcciones salen parejas,
    // aunque en una cuadrícula justa quepan menos palabras en diagonal que derechas.
    const porDireccion = direcciones
      .map((d) => {
        const lugares: [number, number][] = []
        for (let f = 0; f < tamano; f++) for (let c = 0; c < tamano; c++) if (cabe(filas, letras, f, c, d)) lugares.push([f, c])
        return { d, lugares }
      })
      .filter((x) => x.lugares.length > 0)
    if (porDireccion.length === 0) return null
    const { d, lugares } = porDireccion[elegir(porDireccion.length)]
    const [f, c] = lugares[elegir(lugares.length)]
    colocar(filas, letras, f, c, d)
    ubicaciones[i] = {
      desde: { fila: f, columna: c },
      hasta: { fila: f + d[0] * (letras.length - 1), columna: c + d[1] * (letras.length - 1) },
    }
  }
  return { filas, ubicaciones }
}

/** Cuántas veces aparece la palabra en la cuadrícula, en cualquier dirección (un palíndromo cuenta una vez). */
export function vecesQueAparece(filas: string[][], letras: string): number {
  const tamano = filas.length
  const vistas = new Set<string>()
  for (let f = 0; f < tamano; f++) {
    for (let c = 0; c < tamano; c++) {
      for (const [df, dc] of TODAS) {
        if (!cabe(filas, letras, f, c, [df, dc])) continue
        // En una cuadrícula llena, "cabe" es lo mismo que "está escrita aquí".
        if (filas[f][c] === '') continue
        const fin = `${f + df * (letras.length - 1)},${c + dc * (letras.length - 1)}`
        const inicio = `${f},${c}`
        vistas.add([inicio, fin].sort().join('-'))
      }
    }
  }
  return vistas.size
}

/** El tamaño con que se empieza a probar: lo justo para la palabra más larga y con aire para cruzarlas. */
export function tamanoInicial(palabras: string[], dificultad: Dificultad): number {
  const largo = Math.max(0, ...palabras.map((p) => p.length))
  const letras = palabras.reduce((suma, p) => suma + p.length, 0)
  // En fácil hay solo dos direcciones: necesita más espacio para que todo quepa.
  const aire = dificultad === 'facil' ? 2.6 : 2.2
  return Math.min(TAMANO_MAXIMO, Math.max(TAMANO_MINIMO, largo, Math.ceil(Math.sqrt(letras * aire))))
}

/**
 * Arma la sopa: cada palabra en línea recta en una de las direcciones de la dificultad,
 * y el resto con letras al azar. Siempre da la misma sopa con la misma semilla.
 * Si las palabras no caben, agranda la cuadrícula. Evita que el relleno forme otra vez una palabra de la lista.
 */
export function armarSopa(palabras: string[], dificultad: Dificultad, semilla: number): Sopa {
  const elegir = generador(semilla)
  const direcciones = DIRECCIONES[dificultad]
  for (let tamano = tamanoInicial(palabras, dificultad); ; tamano++) {
    const intentos = tamano >= TAMANO_MAXIMO ? 200 : 25
    for (let intento = 0; intento < intentos; intento++) {
      const ubicadas = ubicarTodas(palabras, tamano, direcciones, elegir)
      if (!ubicadas) continue
      let mejor: string[][] | null = null
      for (let relleno = 0; relleno < 20 && !mejor; relleno++) {
        const filas = ubicadas.filas.map((fila) => fila.map((l) => l || RELLENO[elegir(RELLENO.length)]))
        // Una palabra dentro de otra (SOL en GIRASOL) siempre aparece dos veces: ahí no hay nada que hacer.
        const repetida = palabras.some(
          (p) => vecesQueAparece(filas, p) > 1 && !palabras.some((otra) => otra !== p && otra.includes(p)),
        )
        if (!repetida || relleno === 19) mejor = filas
      }
      return { tamano, filas: mejor!, ubicaciones: ubicadas.ubicaciones }
    }
    if (tamano > TAMANO_MAXIMO + 10) throw new Error('No se pudo armar la sopa')
  }
}

// ---------- Marcar palabras ----------

/** Las celdas de la primera a la última letra; vacío si no van en línea recta (ni horizontal, ni vertical, ni diagonal). */
export function celdasDe({ desde, hasta }: Segmento): Celda[] {
  const df = hasta.fila - desde.fila
  const dc = hasta.columna - desde.columna
  if (df !== 0 && dc !== 0 && Math.abs(df) !== Math.abs(dc)) return []
  const largo = Math.max(Math.abs(df), Math.abs(dc)) + 1
  return Array.from({ length: largo }, (_, i) => ({
    fila: desde.fila + Math.sign(df) * i,
    columna: desde.columna + Math.sign(dc) * i,
  }))
}

/** Las letras que hay entre dos celdas, o '' si no van en línea recta. */
export function letrasEntre(sopa: Sopa, segmento: Segmento): string {
  return celdasDe(segmento)
    .map((c) => sopa.filas[c.fila]?.[c.columna] ?? '')
    .join('')
}

export type Intento =
  | { resultado: 'encontrada'; indice: number }
  | { resultado: 'ya-encontrada'; indice: number }
  | { resultado: 'no-esta' }

/**
 * ¿Lo marcado es una palabra de la lista? Vale leída en cualquier sentido, y también si
 * el curso la encontró en otro lugar donde aparece por casualidad.
 */
export function buscar(sopa: Sopa, palabras: PalabraSopa[], encontradas: (Segmento | null)[], segmento: Segmento): Intento {
  const leidas = letrasEntre(sopa, segmento)
  if (leidas.length < 2) return { resultado: 'no-esta' }
  const alReves = [...leidas].reverse().join('')
  const coinciden = palabras.flatMap((p, i) => (p.letras === leidas || p.letras === alReves ? [i] : []))
  const pendiente = coinciden.find((i) => !encontradas[i])
  if (pendiente !== undefined) return { resultado: 'encontrada', indice: pendiente }
  if (coinciden.length > 0) return { resultado: 'ya-encontrada', indice: coinciden[0] }
  return { resultado: 'no-esta' }
}

export interface JuegoSopa {
  /** Dónde se marcó cada palabra; null si falta encontrarla. */
  encontradas: (Segmento | null)[]
  /** Las palabras en el orden en que se marcaron, para poder deshacer. */
  historial: number[]
  /** Las que mostró el profe (no las encontró el curso). */
  mostradas: boolean[]
}

export function nuevoJuego(total: number): JuegoSopa {
  return { encontradas: Array(total).fill(null), historial: [], mostradas: Array(total).fill(false) }
}

export function marcar(juego: JuegoSopa, indice: number, segmento: Segmento, mostrada = false): JuegoSopa {
  if (indice < 0 || indice >= juego.encontradas.length || juego.encontradas[indice]) return juego
  return {
    encontradas: juego.encontradas.map((s, i) => (i === indice ? segmento : s)),
    historial: [...juego.historial, indice],
    mostradas: juego.mostradas.map((m, i) => (i === indice ? mostrada : m)),
  }
}

/** El profe muestra dónde está una palabra (la que sigue en la lista, si no dice cuál). */
export function mostrar(juego: JuegoSopa, sopa: Sopa, indice?: number): JuegoSopa {
  const i = indice ?? juego.encontradas.findIndex((s) => s === null)
  if (i === -1 || !sopa.ubicaciones[i]) return juego
  return marcar(juego, i, sopa.ubicaciones[i], true)
}

export function deshacer(juego: JuegoSopa): JuegoSopa {
  const ultima = juego.historial[juego.historial.length - 1]
  if (ultima === undefined) return juego
  return {
    encontradas: juego.encontradas.map((s, i) => (i === ultima ? null : s)),
    historial: juego.historial.slice(0, -1),
    mostradas: juego.mostradas.map((m, i) => (i === ultima ? false : m)),
  }
}

export function contar(juego: JuegoSopa) {
  const encontradas = juego.encontradas.filter(Boolean).length
  return { encontradas, total: juego.encontradas.length, terminado: encontradas === juego.encontradas.length }
}

export function mismaCelda(a: Celda | null, b: Celda | null) {
  return a !== null && b !== null && a.fila === b.fila && a.columna === b.columna
}
