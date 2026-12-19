import { claveComparacion, type Linea } from './lineas.ts'
import { advertencia, conContenido, ignoradas, recortarBordes, repetidos, t, type Resultado } from './comun.ts'
import { leerPareja } from './parejas.ts'
import { letrasDeSopa } from './sopa.ts'
import type { PalabraCrucigrama } from './tipos.ts'

/** Con una letra no hay palabra que cruzar. */
export const MINIMO_LETRAS_CRUCIGRAMA = 2
/** Más largas no caben con letra grande en el proyector. */
export const MAXIMO_LETRAS_CRUCIGRAMA = 15
/** Con más palabras, la cuadrícula queda con letra muy chica en el proyector. */
export const MAXIMO_CRUCIGRAMA = 12

/** Títulos de columna de una tabla ("Palabra | Pista"): no son una palabra del crucigrama. */
const TITULO_DE_COLUMNA =
  /^(?:palabras?|respuestas?|pistas?|definici[oó]n(?:es)?|conceptos?|t[eé]rminos?|preguntas?|horizontales?|verticales?)$/i

function palabras(texto: string) {
  return texto.trim().split(/\s+/).length
}

/**
 * Cuál lado es la respuesta: el más corto en palabras ("abeja = insecto que hace miel" y
 * "Insecto que hace miel: abeja" dan lo mismo). Si empatan, la de la izquierda, como en el ejemplo.
 */
function leerLinea(linea: Linea): PalabraCrucigrama | null {
  const pareja = linea.titulo ? null : leerPareja(linea)
  if (!pareja) return null
  const alReves = palabras(pareja.b) < palabras(pareja.a)
  const palabra = alReves ? pareja.b : pareja.a
  const pista = alReves ? pareja.a : pareja.b
  return { palabra, pista, letras: letrasDeSopa(palabra) }
}

function esFilaDeTitulos(linea: Linea) {
  const pareja = leerPareja(linea)
  return pareja !== null && TITULO_DE_COLUMNA.test(pareja.a) && TITULO_DE_COLUMNA.test(pareja.b)
}

/** La pista nombra la respuesta: el curso la lee en vez de pensarla. */
function pistaConRespuesta(p: PalabraCrucigrama) {
  const respuesta = claveComparacion(p.palabra)
  if (respuesta.length < 3) return false
  return new RegExp(`(?:^|[^\\p{L}])${respuesta.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[^\\p{L}])`, 'u').test(
    claveComparacion(p.pista),
  )
}

/** Una palabra por línea con su pista: "abeja = insecto que hace miel" (también |, :, o una tabla de dos columnas). */
export function leerCrucigrama(lineas: Linea[], hayTexto: boolean): Resultado<PalabraCrucigrama> {
  const { contenido, descartadas } = recortarBordes(
    conContenido(lineas),
    (l) => (l.titulo && !leerPareja(l)) || esFilaDeTitulos(l),
  )
  const leidas: PalabraCrucigrama[] = []
  for (const linea of contenido) {
    const leida = leerLinea(linea)
    if (leida) leidas.push(leida)
    else descartadas.push(linea)
  }
  const advertencias = ignoradas(descartadas, t.lineasSinPista)

  const cortas = leidas.filter((p) => p.letras.length < MINIMO_LETRAS_CRUCIGRAMA)
  const largas = leidas.filter((p) => p.letras.length > MAXIMO_LETRAS_CRUCIGRAMA)
  const caben = leidas.filter(
    (p) => p.letras.length >= MINIMO_LETRAS_CRUCIGRAMA && p.letras.length <= MAXIMO_LETRAS_CRUCIGRAMA,
  )
  if (cortas.length > 0) {
    advertencias.push(advertencia('palabras-cortas', t.crucigramaCortas(cortas.map((p) => p.palabra), MINIMO_LETRAS_CRUCIGRAMA)))
  }
  if (largas.length > 0) {
    advertencias.push(advertencia('palabras-largas', t.crucigramaLargas(largas.map((p) => p.palabra), MAXIMO_LETRAS_CRUCIGRAMA)))
  }

  // La misma palabra dos veces no puede ir en el crucigrama: queda la primera.
  const repetidas = repetidos(caben, (p) => p.letras)
  if (repetidas.length > 0) advertencias.push(advertencia('repetidos', t.repetidos(repetidas.map((p) => p.palabra))))
  const elementos = caben.filter((p, i) => caben.findIndex((q) => q.letras === p.letras) === i)

  if (elementos.length === 0) {
    if (hayTexto) advertencias.push(advertencia('sin-palabras', t.sinPalabrasCrucigrama))
    return { elementos, advertencias }
  }

  if (elementos.length > 1) {
    const sueltas = elementos.filter(
      (p) => !elementos.some((otra) => otra !== p && [...p.letras].some((letra) => otra.letras.includes(letra))),
    )
    if (sueltas.length > 0) advertencias.push(advertencia('sin-cruce', t.sinCruce(sueltas.map((p) => p.palabra))))
  }
  const delatoras = elementos.filter(pistaConRespuesta)
  if (delatoras.length > 0) {
    advertencias.push(advertencia('pista-con-respuesta', t.pistaConRespuesta(delatoras.map((p) => p.palabra))))
  }
  if (elementos.length > MAXIMO_CRUCIGRAMA) {
    advertencias.push(advertencia('demasiadas-palabras', t.demasiadasPalabrasCrucigrama(elementos.length, MAXIMO_CRUCIGRAMA)))
  }
  return { elementos, advertencias }
}
