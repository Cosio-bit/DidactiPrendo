import { sinTildes, type Linea } from './lineas.ts'
import { advertencia, repetidos, t, type Resultado } from './comun.ts'
import { leerElementos } from './lista.ts'
import type { PalabraSopa } from './tipos.ts'

/** Con menos letras, la palabra aparece por casualidad en cualquier parte de la sopa. */
export const MINIMO_LETRAS = 3
/** Más largas no caben en una sopa que se lea desde el fondo de la sala. */
export const MAXIMO_LETRAS = 15
/** Con más palabras, la cuadrícula queda con letra muy chica en el proyector. */
export const MAXIMO_SOPA = 15

/**
 * Las letras de la palabra tal como van en la cuadrícula: en mayúsculas, sin tildes,
 * sin espacios ni signos. La Ñ sigue siendo Ñ ("Sistema solar" → "SISTEMASOLAR", "Ñandú" → "ÑANDU").
 */
export function letrasDeSopa(palabra: string): string {
  return [...palabra]
    .map((c) => (c === 'ñ' || c === 'Ñ' ? 'Ñ' : sinTildes(c).toUpperCase()))
    .filter((c) => /^[A-ZÑ]$/.test(c))
    .join('')
}

/** Una palabra por línea (o todas en una línea, separadas por comas). */
export function leerSopa(lineas: Linea[], hayTexto: boolean): Resultado<PalabraSopa> {
  const { elementos: textos, advertencias } = leerElementos(lineas, hayTexto)
  const leidas = textos.map((texto) => ({ texto, letras: letrasDeSopa(texto) }))

  const cortas = leidas.filter((p) => p.letras.length < MINIMO_LETRAS)
  const largas = leidas.filter((p) => p.letras.length > MAXIMO_LETRAS)
  const caben = leidas.filter((p) => p.letras.length >= MINIMO_LETRAS && p.letras.length <= MAXIMO_LETRAS)
  if (cortas.length > 0) {
    advertencias.push(advertencia('palabras-cortas', t.palabrasCortas(cortas.map((p) => p.texto), MINIMO_LETRAS)))
  }
  if (largas.length > 0) {
    advertencias.push(advertencia('palabras-largas', t.palabrasLargas(largas.map((p) => p.texto), MAXIMO_LETRAS)))
  }

  // Dos veces la misma palabra en la sopa no se pueden distinguir: queda una.
  const repetidas = repetidos(caben, (p) => p.letras)
  if (repetidas.length > 0) advertencias.push(advertencia('repetidos', t.repetidos(repetidas.map((p) => p.texto))))
  const elementos = caben.filter((p, i) => caben.findIndex((q) => q.letras === p.letras) === i)

  if (elementos.length === 0) {
    // Sin nada escrito, leerElementos ya lo explicó; con palabras que no sirven, se explica por qué.
    if (hayTexto && textos.length > 0) advertencias.push(advertencia('sin-palabras', t.sinPalabras))
    return { elementos, advertencias }
  }
  if (elementos.length > MAXIMO_SOPA) {
    advertencias.push(advertencia('demasiadas-palabras', t.demasiadasPalabras(elementos.length, MAXIMO_SOPA)))
  }
  return { elementos, advertencias }
}
