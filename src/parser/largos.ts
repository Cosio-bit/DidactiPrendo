// Textos tan largos que en la sala se verán con letra chica.
import { textoDeFrase } from './completar.ts'
import type { Lectura } from './tipos.ts'

/** Largos (en letras) desde los que un texto ya no se lee cómodo proyectado. */
const LARGO_MAXIMO = {
  elemento: 60,
  enunciado: 220,
  alternativa: 90,
  afirmacion: 160,
  carta: 60,
  termino: 40,
  definicion: 140,
  clasificar: 30,
  tarjeta: 160,
  frase: 220,
  definicionRosco: 160,
  palabra: 30,
  pista: 120,
  pistaCrucigrama: 90,
}

/** Los textos de la lectura que son demasiado largos para leerse bien desde el fondo de la sala. */
export function textosLargos(lectura: Lectura): string[] {
  const largo = (texto: string, maximo: number) => (texto.length > maximo ? [texto] : [])
  switch (lectura.tipo) {
    case 'ruleta':
    case 'ordenar':
      return lectura.elementos.flatMap((e) => largo(e, LARGO_MAXIMO.elemento))
    case 'preguntas':
      return lectura.elementos.flatMap((p) => [
        ...largo(p.enunciado, LARGO_MAXIMO.enunciado),
        ...p.alternativas.flatMap((a) => largo(a.texto, LARGO_MAXIMO.alternativa)),
      ])
    case 'verdadero-falso':
      return lectura.elementos.flatMap((a) => largo(a.texto, LARGO_MAXIMO.afirmacion))
    case 'parejas':
      return lectura.elementos.flatMap((p) => [...largo(p.a, LARGO_MAXIMO.carta), ...largo(p.b, LARGO_MAXIMO.carta)])
    case 'terminos-pareados':
      return lectura.elementos.flatMap((p) => [
        ...largo(p.a, LARGO_MAXIMO.termino),
        ...largo(p.b, LARGO_MAXIMO.definicion),
      ])
    case 'clasificar':
      return lectura.elementos.flatMap((c) => [
        ...largo(c.nombre, LARGO_MAXIMO.clasificar),
        ...c.elementos.flatMap((e) => largo(e, LARGO_MAXIMO.clasificar)),
      ])
    case 'tarjetas':
      return lectura.elementos.flatMap((p) => [...largo(p.a, LARGO_MAXIMO.tarjeta), ...largo(p.b, LARGO_MAXIMO.tarjeta)])
    case 'completar':
      return lectura.elementos.flatMap((f) => largo(textoDeFrase(f), LARGO_MAXIMO.frase))
    case 'rosco':
      return lectura.elementos.flatMap((d) => [
        ...largo(d.definicion, LARGO_MAXIMO.definicionRosco),
        ...largo(d.respuesta, LARGO_MAXIMO.palabra),
      ])
    case 'quien-soy':
      return lectura.elementos.flatMap((a) => a.pistas.flatMap((p) => largo(p, LARGO_MAXIMO.pista)))
    case 'sopa':
      // El lector ya deja fuera las palabras que no caben en la cuadrícula.
      return []
    case 'crucigrama':
      return lectura.elementos.flatMap((p) => largo(p.pista, LARGO_MAXIMO.pistaCrucigrama))
  }
}
