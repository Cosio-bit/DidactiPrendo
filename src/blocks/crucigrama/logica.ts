// El crucigrama sin interfaz: armar la cuadrícula con las palabras cruzadas, numerarla y revelar palabras.
import type { PalabraCrucigrama } from '../../parser/tipos.ts'
import { generador, semillaDe } from '../sopa/logica.ts'

export type DificultadCrucigrama = 'normal' | 'facil' | 'escribir'

export const DIFICULTADES_CRUCIGRAMA: DificultadCrucigrama[] = ['normal', 'facil', 'escribir']

export interface ConfigCrucigrama {
  /**
   * Normal: casillas vacías. Fácil: la primera letra de cada palabra está a la vista.
   * Escribir: se escriben las letras en las casillas, en cualquier orden, y la app revisa la palabra.
   */
  dificultad: DificultadCrucigrama
}

export const CONFIG_CRUCIGRAMA_INICIAL: ConfigCrucigrama = { dificultad: 'normal' }

export function leerConfigCrucigrama(config: unknown): ConfigCrucigrama {
  const c = (typeof config === 'object' && config !== null ? config : {}) as Record<string, unknown>
  return {
    dificultad: DIFICULTADES_CRUCIGRAMA.includes(c.dificultad as DificultadCrucigrama)
      ? (c.dificultad as DificultadCrucigrama)
      : CONFIG_CRUCIGRAMA_INICIAL.dificultad,
  }
}

export function esListaDePalabrasCrucigrama(items: unknown): items is PalabraCrucigrama[] {
  return (
    Array.isArray(items) &&
    items.every(
      (p) =>
        typeof p === 'object' &&
        p !== null &&
        typeof p.palabra === 'string' &&
        typeof p.pista === 'string' &&
        typeof p.letras === 'string' &&
        p.letras.length >= 2,
    )
  )
}

/** La semilla del primer crucigrama: las mismas palabras dan siempre el mismo (en la proyección y en el papel). */
export function semillaCrucigrama(palabras: PalabraCrucigrama[]): number {
  return semillaDe(`crucigrama|${palabras.map((p) => p.letras).join('|')}`)
}

// ---------- La cuadrícula ----------

export type Direccion = 'horizontal' | 'vertical'

export interface Colocada {
  fila: number
  columna: number
  direccion: Direccion
  /** El número que lleva en la cuadrícula y en su pista. */
  numero: number
  /** Cruza con otra palabra; si no comparte letras con ninguna, queda aparte. */
  cruza: boolean
}

export interface Crucigrama {
  filas: number
  columnas: number
  /** Una fila por elemento; null donde no hay casilla. */
  letras: (string | null)[][]
  /** Dónde quedó cada palabra, en el mismo orden de la lista. */
  colocadas: Colocada[]
}

interface Casilla {
  letra: string
  horizontal: boolean
  vertical: boolean
}

type Tablero = Map<string, Casilla>

const clave = (fila: number, columna: number) => `${fila},${columna}`

const PASO: Record<Direccion, readonly [number, number]> = { horizontal: [0, 1], vertical: [1, 0] }

interface Caja {
  minF: number
  maxF: number
  minC: number
  maxC: number
}

/** Tamaño de la cuadrícula: lo que manda es el lado más largo (de eso depende el tamaño de la letra proyectada). */
function medida(caja: Caja) {
  const filas = caja.maxF - caja.minF + 1
  const columnas = caja.maxC - caja.minC + 1
  return { lado: Math.max(filas, columnas), area: filas * columnas }
}

function ampliar(caja: Caja | null, fila: number, columna: number, largo: number, direccion: Direccion): Caja {
  const [df, dc] = PASO[direccion]
  const finF = fila + df * (largo - 1)
  const finC = columna + dc * (largo - 1)
  if (!caja) return { minF: fila, maxF: finF, minC: columna, maxC: finC }
  return {
    minF: Math.min(caja.minF, fila),
    maxF: Math.max(caja.maxF, finF),
    minC: Math.min(caja.minC, columna),
    maxC: Math.max(caja.maxC, finC),
  }
}

/**
 * ¿Puede ir la palabra aquí? Devuelve cuántas letras cruza, o -1 si no puede.
 * Reglas de un crucigrama: solo se cruza donde comparten la letra, nunca dos palabras pegadas
 * lado a lado y nada justo antes ni justo después de la palabra.
 * Con `cruzar`, tiene que cruzar al menos una; sin él, va aparte, sin tocar ninguna casilla.
 */
function cruces(tablero: Tablero, letras: string, fila: number, columna: number, direccion: Direccion, cruzar: boolean): number {
  const [df, dc] = PASO[direccion]
  const largo = letras.length
  if (tablero.has(clave(fila - df, columna - dc)) || tablero.has(clave(fila + df * largo, columna + dc * largo))) return -1
  let n = 0
  for (let i = 0; i < largo; i++) {
    const f = fila + df * i
    const c = columna + dc * i
    const casilla = tablero.get(clave(f, c))
    if (casilla) {
      if (casilla.letra !== letras[i] || casilla[direccion]) return -1
      n++
    } else if (tablero.has(clave(f + dc, c + df)) || tablero.has(clave(f - dc, c - df))) {
      // Una casilla nueva no puede tener otra al lado: formaría letras pegadas que no son palabra.
      return -1
    }
    if (!cruzar) {
      // Aparte: ni siquiera en diagonal toca otra palabra.
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (tablero.has(clave(f + a, c + b))) return -1
    }
  }
  if (cruzar && n === 0) return -1
  return n
}

function poner(tablero: Tablero, letras: string, fila: number, columna: number, direccion: Direccion) {
  const [df, dc] = PASO[direccion]
  for (let i = 0; i < letras.length; i++) {
    const k = clave(fila + df * i, columna + dc * i)
    const casilla = tablero.get(k) ?? { letra: letras[i], horizontal: false, vertical: false }
    casilla[direccion] = true
    tablero.set(k, casilla)
  }
}

interface Lugar {
  fila: number
  columna: number
  direccion: Direccion
  cruza: boolean
}

interface Armado {
  lugares: (Lugar | null)[]
  caja: Caja
  cruces: number
}

/** Los lugares donde la palabra cruza alguna letra que ya está en la cuadrícula. */
function lugaresQueCruzan(tablero: Tablero, letras: string) {
  const lugares: { fila: number; columna: number; direccion: Direccion; cruces: number }[] = []
  const vistos = new Set<string>()
  for (const [k, casilla] of tablero) {
    const [f, c] = k.split(',').map(Number)
    for (let i = 0; i < letras.length; i++) {
      if (letras[i] !== casilla.letra) continue
      for (const direccion of ['horizontal', 'vertical'] as const) {
        if (casilla[direccion]) continue
        const [df, dc] = PASO[direccion]
        const fila = f - df * i
        const columna = c - dc * i
        const id = `${fila},${columna},${direccion}`
        if (vistos.has(id)) continue
        vistos.add(id)
        const n = cruces(tablero, letras, fila, columna, direccion, true)
        if (n > 0) lugares.push({ fila, columna, direccion, cruces: n })
      }
    }
  }
  return lugares
}

/** Una vuelta de armado, poniendo las palabras en el orden dado y eligiendo el mejor lugar para cada una. */
function armarUnaVez(palabras: string[], orden: number[], elegir: (n: number) => number): Armado {
  const tablero: Tablero = new Map()
  const lugares: (Lugar | null)[] = palabras.map(() => null)
  let caja: Caja | null = null
  let total = 0

  const primera = orden[0]
  const dirPrimera: Direccion = elegir(4) === 0 ? 'vertical' : 'horizontal'
  poner(tablero, palabras[primera], 0, 0, dirPrimera)
  lugares[primera] = { fila: 0, columna: 0, direccion: dirPrimera, cruza: true }
  caja = ampliar(caja, 0, 0, palabras[primera].length, dirPrimera)

  // Las que no cruzan a la primera se vuelven a probar: quizás cruzan con una que llegó después.
  let pendientes = orden.slice(1)
  for (let vuelta = 0; vuelta < 3 && pendientes.length > 0; vuelta++) {
    const quedan: number[] = []
    for (const i of pendientes) {
      const letras = palabras[i]
      let mejor: { fila: number; columna: number; direccion: Direccion; cruces: number; puntaje: number } | null = null
      for (const lugar of lugaresQueCruzan(tablero, letras)) {
        const { lado, area } = medida(ampliar(caja, lugar.fila, lugar.columna, letras.length, lugar.direccion))
        // Más cruces y una cuadrícula más chica y pareja; un poco de azar para que "Otro orden" cambie.
        const puntaje = lugar.cruces * 4 - lado * 3 - area * 0.08 + elegir(1000) / 400
        if (!mejor || puntaje > mejor.puntaje) mejor = { ...lugar, puntaje }
      }
      if (!mejor) {
        quedan.push(i)
        continue
      }
      poner(tablero, letras, mejor.fila, mejor.columna, mejor.direccion)
      lugares[i] = { fila: mejor.fila, columna: mejor.columna, direccion: mejor.direccion, cruza: true }
      caja = ampliar(caja, mejor.fila, mejor.columna, letras.length, mejor.direccion)
      total += mejor.cruces
    }
    if (quedan.length === pendientes.length) break
    pendientes = quedan
  }

  // Las que no comparten letras (o no encontraron dónde cruzar) van aparte, cerca, sin tocar a ninguna.
  for (const i of pendientes) {
    if (lugares[i]) continue
    const letras = palabras[i]
    const actual: Caja = caja!
    let mejor: { fila: number; columna: number; direccion: Direccion; puntaje: number } | null = null
    for (const direccion of ['horizontal', 'vertical'] as const) {
      for (let f = actual.minF - letras.length - 1; f <= actual.maxF + 2; f++) {
        for (let c = actual.minC - letras.length - 1; c <= actual.maxC + 2; c++) {
          if (cruces(tablero, letras, f, c, direccion, false) !== 0) continue
          const { lado, area } = medida(ampliar(actual, f, c, letras.length, direccion))
          const puntaje = -lado * 3 - area * 0.08
          if (!mejor || puntaje > mejor.puntaje) mejor = { fila: f, columna: c, direccion, puntaje }
        }
      }
    }
    // Siempre hay lugar: fuera de la caja, con una casilla de aire, la búsqueda nunca queda vacía.
    const lugar = mejor!
    poner(tablero, letras, lugar.fila, lugar.columna, lugar.direccion)
    lugares[i] = { fila: lugar.fila, columna: lugar.columna, direccion: lugar.direccion, cruza: false }
    caja = ampliar(caja, lugar.fila, lugar.columna, letras.length, lugar.direccion)
  }

  return { lugares, caja: caja!, cruces: total }
}

/** Mejor armado: primero el que deja menos palabras aparte, después el de letra más grande, después el más cruzado. */
function mejorQue(a: Armado, b: Armado) {
  const sueltasA = a.lugares.filter((l) => l && !l.cruza).length
  const sueltasB = b.lugares.filter((l) => l && !l.cruza).length
  if (sueltasA !== sueltasB) return sueltasA < sueltasB
  const ma = medida(a.caja)
  const mb = medida(b.caja)
  if (ma.lado !== mb.lado) return ma.lado < mb.lado
  if (a.cruces !== b.cruces) return a.cruces > b.cruces
  return ma.area < mb.area
}

const INTENTOS = 40

/**
 * Arma el crucigrama: cada palabra cruza a otra donde comparten una letra; las que no pueden, quedan aparte.
 * Prueba varios órdenes y se queda con la cuadrícula de letra más grande. Siempre da el mismo con la misma semilla.
 */
export function armarCrucigrama(palabras: string[], semilla: number): Crucigrama {
  const elegir = generador(semilla)
  const porLargo = palabras.map((_, i) => i).sort((a, b) => palabras[b].length - palabras[a].length || a - b)
  let mejor: Armado | null = null
  for (let intento = 0; intento < INTENTOS; intento++) {
    // Casi siempre de la más larga a la más corta (cruzan más), pero con algo de desorden.
    const ruido = porLargo.map((i) => ({ i, peso: palabras[i].length + elegir(intento === 0 ? 1 : 4) }))
    const orden = ruido.sort((a, b) => b.peso - a.peso).map((x) => x.i)
    const armado = armarUnaVez(palabras, orden, elegir)
    if (!mejor || mejorQue(armado, mejor)) mejor = armado
  }
  return numerar(palabras, mejor!)
}

/** Corre la cuadrícula para que empiece en 0,0 y numera las palabras de izquierda a derecha y de arriba abajo. */
function numerar(palabras: string[], { lugares, caja }: Armado): Crucigrama {
  const filas = caja.maxF - caja.minF + 1
  const columnas = caja.maxC - caja.minC + 1
  const letras: (string | null)[][] = Array.from({ length: filas }, () => Array<string | null>(columnas).fill(null))
  const corridas = lugares.map((l) => ({ ...l!, fila: l!.fila - caja.minF, columna: l!.columna - caja.minC }))
  corridas.forEach((l, i) => {
    const [df, dc] = PASO[l.direccion]
    for (let j = 0; j < palabras[i].length; j++) letras[l.fila + df * j][l.columna + dc * j] = palabras[i][j]
  })
  const inicios = [...new Set(corridas.map((l) => l.fila * columnas + l.columna))].sort((a, b) => a - b)
  const colocadas = corridas.map((l) => ({
    fila: l.fila,
    columna: l.columna,
    direccion: l.direccion,
    cruza: l.cruza,
    numero: inicios.indexOf(l.fila * columnas + l.columna) + 1,
  }))
  return { filas, columnas, letras, colocadas }
}

export interface Celda {
  fila: number
  columna: number
}

/** Las casillas de una palabra, de la primera a la última letra. */
export function celdasDe(colocada: Colocada, largo: number): Celda[] {
  const [df, dc] = PASO[colocada.direccion]
  return Array.from({ length: largo }, (_, i) => ({ fila: colocada.fila + df * i, columna: colocada.columna + dc * i }))
}

/** El orden de las pistas: primero las horizontales y después las verticales, cada grupo por número. */
export function ordenDePistas(crucigrama: Crucigrama): { horizontales: number[]; verticales: number[]; todas: number[] } {
  const de = (direccion: Direccion) =>
    crucigrama.colocadas
      .map((c, i) => ({ c, i }))
      .filter(({ c }) => c.direccion === direccion)
      .sort((a, b) => a.c.numero - b.c.numero)
      .map(({ i }) => i)
  const horizontales = de('horizontal')
  const verticales = de('vertical')
  return { horizontales, verticales, todas: [...horizontales, ...verticales] }
}

/** El número que va en la esquina de cada casilla donde empieza una palabra. */
export function numerosDeCasillas(crucigrama: Crucigrama): Map<string, number> {
  return new Map(crucigrama.colocadas.map((c) => [clave(c.fila, c.columna), c.numero]))
}

// ---------- Jugar: elegir una pista y revelar su palabra ----------

export interface JuegoCrucigrama {
  reveladas: boolean[]
  /** Lo revelado, de a un paso (una palabra, o todas con "Mostrar todo"), para poder deshacer. */
  historial: number[][]
  /** La pista que el profe eligió para que el curso la responda. */
  elegida: number | null
}

export function nuevoJuego(total: number): JuegoCrucigrama {
  return { reveladas: Array(total).fill(false), historial: [], elegida: null }
}

export function elegir(juego: JuegoCrucigrama, indice: number): JuegoCrucigrama {
  if (indice < 0 || indice >= juego.reveladas.length || juego.reveladas[indice]) return juego
  return { ...juego, elegida: indice }
}

export function revelar(juego: JuegoCrucigrama, indice: number | null = juego.elegida): JuegoCrucigrama {
  if (indice === null || indice < 0 || indice >= juego.reveladas.length || juego.reveladas[indice]) return juego
  return {
    reveladas: juego.reveladas.map((r, i) => r || i === indice),
    historial: [...juego.historial, [indice]],
    elegida: null,
  }
}

export function revelarTodo(juego: JuegoCrucigrama): JuegoCrucigrama {
  const faltan = juego.reveladas.flatMap((r, i) => (r ? [] : [i]))
  if (faltan.length === 0) return juego
  return { reveladas: juego.reveladas.map(() => true), historial: [...juego.historial, faltan], elegida: null }
}

/** Espacio o la flecha: si hay una pista elegida, la revela; si no, elige la siguiente que falta. */
export function avanzar(juego: JuegoCrucigrama, orden: number[]): JuegoCrucigrama {
  if (juego.elegida !== null) return revelar(juego)
  const siguiente = orden.find((i) => !juego.reveladas[i])
  return siguiente === undefined ? juego : elegir(juego, siguiente)
}

/** Primero suelta la pista elegida; si no hay, vuelve a tapar lo último revelado. */
export function deshacer(juego: JuegoCrucigrama): JuegoCrucigrama {
  if (juego.elegida !== null) return { ...juego, elegida: null }
  const ultimo = juego.historial[juego.historial.length - 1]
  if (!ultimo) return juego
  return {
    reveladas: juego.reveladas.map((r, i) => r && !ultimo.includes(i)),
    historial: juego.historial.slice(0, -1),
    elegida: null,
  }
}

export function contar(juego: JuegoCrucigrama) {
  const reveladas = juego.reveladas.filter(Boolean).length
  return { reveladas, total: juego.reveladas.length, terminado: reveladas === juego.reveladas.length }
}

// ---------- Escribir las letras en las casillas ----------

/** Lo que se escribió, por casilla ("fila,columna" → letra). En un cruce, la letra sirve a las dos palabras. */
export type Escritas = Record<string, string>

export const claveCelda = (c: Celda) => `${c.fila},${c.columna}`

export function escribirLetra(escritas: Escritas, celda: Celda, letra: string): Escritas {
  return { ...escritas, [claveCelda(celda)]: letra }
}

export function borrarLetra(escritas: Escritas, celda: Celda): Escritas {
  const k = claveCelda(celda)
  if (!(k in escritas)) return escritas
  const { [k]: _borrada, ...resto } = escritas
  return resto
}

/** La casilla de al lado dentro de la palabra (paso +1 o -1); en los extremos se queda donde está. */
export function moverEnPalabra(colocada: Colocada, largo: number, celda: Celda, paso: 1 | -1): Celda {
  const celdas = celdasDe(colocada, largo)
  const i = celdas.findIndex((c) => c.fila === celda.fila && c.columna === celda.columna)
  if (i === -1) return celdas[0]
  return celdas[Math.min(largo - 1, Math.max(0, i + paso))]
}

export type EstadoPalabra = 'incompleta' | 'correcta' | 'incorrecta'

/**
 * ¿Cómo va la palabra? Las casillas ya reveladas (por una palabra que la cruza) cuentan como bien escritas.
 * Si está completa y no calza, dice cuáles letras están malas.
 */
export function revisarPalabra(
  crucigrama: Crucigrama,
  letras: string,
  indice: number,
  escritas: Escritas,
  visibles: Set<string> = new Set(),
): { estado: EstadoPalabra; malas: Celda[] } {
  const celdas = celdasDe(crucigrama.colocadas[indice], letras.length)
  const puestas = celdas.map((c) => (visibles.has(claveCelda(c)) ? letras[celdas.indexOf(c)] : escritas[claveCelda(c)]))
  if (puestas.some((l) => !l)) return { estado: 'incompleta', malas: [] }
  const malas = celdas.filter((_, i) => puestas[i] !== letras[i])
  return { estado: malas.length === 0 ? 'correcta' : 'incorrecta', malas }
}

/** Las casillas que se ven con su letra: las de las palabras reveladas. */
export function casillasVisibles(crucigrama: Crucigrama, palabras: string[], reveladas: boolean[]): Set<string> {
  const visibles = new Set<string>()
  crucigrama.colocadas.forEach((c, i) => {
    if (reveladas[i]) celdasDe(c, palabras[i].length).forEach((x) => visibles.add(claveCelda(x)))
  })
  return visibles
}
