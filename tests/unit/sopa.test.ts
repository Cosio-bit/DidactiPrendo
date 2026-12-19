import { describe, expect, it } from 'vitest'
import { TIPOS as TIPOS_IA } from '../../api/crear-con-ia.ts'
import { leerRespuesta } from '../../src/ai-bridge/crearConIA.ts'
import { sePuedeImprimir, sePuedeProyectar, TIPOS_CON_TEXTO } from '../../src/blocks/catalogo.ts'
import * as sopa from '../../src/blocks/sopa/logica.ts'
import { nombreAutomatico } from '../../src/pantallas/nombreVisible.ts'
import { parseText } from '../../src/parser/parseText.ts'
import { letrasDeSopa, MAXIMO_LETRAS, MAXIMO_SOPA } from '../../src/parser/sopa.ts'
import type { PalabraSopa } from '../../src/parser/tipos.ts'
import { codificar, decodificar } from '../../src/storage/intercambio.ts'

function leer(texto: string) {
  const lectura = parseText(texto, 'sopa')
  if (lectura.tipo !== 'sopa') throw new Error('se esperaba una sopa')
  return lectura
}

const palabras = (...textos: string[]): PalabraSopa[] => textos.map((texto) => ({ texto, letras: letrasDeSopa(texto) }))

describe('lector de la sopa de letras', () => {
  it('una palabra por línea, sin viñetas; en la cuadrícula van en mayúsculas, sin tildes ni espacios y con Ñ', () => {
    const lectura = leer('- fotosíntesis\n- Ñandú\n3. sistema solar\n\nraíz')
    expect(lectura.elementos).toEqual([
      { texto: 'fotosíntesis', letras: 'FOTOSINTESIS' },
      { texto: 'Ñandú', letras: 'ÑANDU' },
      { texto: 'sistema solar', letras: 'SISTEMASOLAR' },
      { texto: 'raíz', letras: 'RAIZ' },
    ])
    expect(lectura.advertencias).toEqual([])
  })

  it('también todas en una línea, separadas por comas', () => {
    expect(leer('perro, gato, ratón').elementos.map((p) => p.letras)).toEqual(['PERRO', 'GATO', 'RATON'])
  })

  it('deja fuera las palabras muy cortas o muy largas y lo explica', () => {
    const lectura = leer('sí\nmar\nelectrodomésticos de cocina')
    expect(lectura.elementos.map((p) => p.texto)).toEqual(['mar'])
    expect(lectura.advertencias.map((a) => a.codigo)).toEqual(['palabras-cortas', 'palabras-largas'])
    expect(lectura.advertencias[1].mensaje).toContain(`más de ${MAXIMO_LETRAS} letras`)
  })

  it('una palabra repetida (aunque cambie la tilde) queda una sola vez', () => {
    const lectura = leer('raíz\nraiz\ntallo')
    expect(lectura.elementos.map((p) => p.texto)).toEqual(['raíz', 'tallo'])
    expect(lectura.advertencias.map((a) => a.codigo)).toEqual(['repetidos'])
  })

  it('avisa si son demasiadas para leerse en la sala', () => {
    const muchas = Array.from({ length: MAXIMO_SOPA + 1 }, (_, i) => `palabra${'abcdefghijklmnopq'[i]}`).join('\n')
    expect(leer(muchas).advertencias.map((a) => a.codigo)).toContain('demasiadas-palabras')
  })

  it('sin palabras que sirvan, lo explica', () => {
    expect(leer('a\nb').advertencias.map((a) => a.codigo)).toContain('sin-palabras')
    expect(leer('').advertencias).toEqual([])
  })

  it('nunca se sugiere: una lista de palabras sigue siendo para la ruleta', () => {
    expect(parseText('fotosíntesis\nclorofila\nraíz').tipoSugerido).toBe('ruleta')
  })
})

describe('catálogo', () => {
  it('la sopa es una actividad más: se ofrece, se proyecta con 2 palabras y se imprime', () => {
    expect(TIPOS_CON_TEXTO).toContain('sopa')
    expect(sePuedeProyectar('sopa', palabras('sol'))).toBe(false)
    expect(sePuedeProyectar('sopa', palabras('sol', 'mar'))).toBe(true)
    expect(sePuedeImprimir('sopa')).toBe(true)
  })

  it('el nombre automático son las primeras palabras, como se escribieron', () => {
    expect(nombreAutomatico({ type: 'sopa', items: palabras('raíz', 'tallo') })).toBe('raíz, tallo')
  })
})

describe('armar la sopa', () => {
  const lista = ['FOTOSINTESIS', 'CLOROFILA', 'RAIZ', 'TALLO', 'SEMILLA', 'HOJA']

  for (const dificultad of sopa.DIFICULTADES) {
    it(`${dificultad}: cada palabra queda escrita en una dirección permitida y la cuadrícula está llena`, () => {
      for (let semilla = 1; semilla <= 20; semilla++) {
        const s = sopa.armarSopa(lista, dificultad, semilla)
        expect(s.filas).toHaveLength(s.tamano)
        for (const fila of s.filas) {
          expect(fila).toHaveLength(s.tamano)
          for (const letra of fila) expect(letra).toMatch(/^[A-ZÑ]$/)
        }
        const permitidas = sopa.DIRECCIONES[dificultad].map(([df, dc]) => `${df},${dc}`)
        lista.forEach((palabra, i) => {
          const u = s.ubicaciones[i]
          expect(sopa.letrasEntre(s, u)).toBe(palabra)
          const df = Math.sign(u.hasta.fila - u.desde.fila)
          const dc = Math.sign(u.hasta.columna - u.desde.columna)
          expect(permitidas).toContain(`${df},${dc}`)
        })
      }
    })
  }

  it('las mismas palabras y semilla dan la misma sopa (la proyección y el papel coinciden)', () => {
    const semilla = sopa.semillaInicial(
      lista.map((letras) => ({ texto: letras, letras })),
      'media',
    )
    expect(sopa.armarSopa(lista, 'media', semilla)).toEqual(sopa.armarSopa(lista, 'media', semilla))
    expect(sopa.armarSopa(lista, 'media', semilla + 1)).not.toEqual(sopa.armarSopa(lista, 'media', semilla))
  })

  it('el relleno no vuelve a formar una palabra de la lista', () => {
    for (let semilla = 1; semilla <= 30; semilla++) {
      const s = sopa.armarSopa(lista, 'dificil', semilla)
      for (const palabra of lista) expect(sopa.vecesQueAparece(s.filas, palabra)).toBe(1)
    }
  })

  it('al menos de 8 por 8, y crece hasta que caben palabras largas', () => {
    expect(sopa.armarSopa(['SOL', 'MAR'], 'facil', 1).tamano).toBe(sopa.TAMANO_MINIMO)
    const largas = ['ELECTRICIDADES', 'MANTENIMIENTO', 'CONSTITUCIONAL', 'INDEPENDENCIA', 'ADMINISTRACION']
    const s = sopa.armarSopa(largas, 'facil', 7)
    expect(s.tamano).toBeGreaterThanOrEqual(14)
    largas.forEach((p, i) => expect(sopa.letrasEntre(s, s.ubicaciones[i])).toBe(p))
  })
})

describe('jugar', () => {
  const lista = palabras('sol', 'luna', 'marte')
  const s = sopa.armarSopa(
    lista.map((p) => p.letras),
    'dificil',
    3,
  )

  it('marcar de la primera a la última letra encuentra la palabra, en cualquier sentido', () => {
    const juego = sopa.nuevoJuego(3)
    const u = s.ubicaciones[1]
    expect(sopa.buscar(s, lista, juego.encontradas, u)).toEqual({ resultado: 'encontrada', indice: 1 })
    expect(sopa.buscar(s, lista, juego.encontradas, { desde: u.hasta, hasta: u.desde })).toEqual({
      resultado: 'encontrada',
      indice: 1,
    })
    const conLuna = sopa.marcar(juego, 1, u)
    expect(sopa.buscar(s, lista, conLuna.encontradas, u)).toEqual({ resultado: 'ya-encontrada', indice: 1 })
  })

  it('un trazo que no va en línea recta o no es una palabra no encuentra nada', () => {
    const juego = sopa.nuevoJuego(3)
    expect(sopa.celdasDe({ desde: { fila: 0, columna: 0 }, hasta: { fila: 1, columna: 2 } })).toEqual([])
    expect(sopa.buscar(s, lista, juego.encontradas, { desde: { fila: 0, columna: 0 }, hasta: { fila: 1, columna: 2 } })).toEqual({
      resultado: 'no-esta',
    })
    const u = s.ubicaciones[2]
    const corto = { desde: u.desde, hasta: { fila: u.desde.fila, columna: u.desde.columna } }
    expect(sopa.buscar(s, lista, juego.encontradas, corto).resultado).toBe('no-esta')
  })

  it('el profe muestra la que sigue (o una por su número), deshace y al final termina', () => {
    let juego = sopa.nuevoJuego(3)
    juego = sopa.mostrar(juego, s)
    expect(juego.encontradas[0]).toEqual(s.ubicaciones[0])
    expect(juego.mostradas).toEqual([true, false, false])
    juego = sopa.mostrar(juego, s, 2)
    expect(sopa.contar(juego)).toEqual({ encontradas: 2, total: 3, terminado: false })
    juego = sopa.deshacer(juego)
    expect(juego.encontradas[2]).toBeNull()
    juego = sopa.mostrar(sopa.mostrar(juego, s), s)
    expect(sopa.contar(juego).terminado).toBe(true)
    // Mostrar con todo encontrado no cambia nada.
    expect(sopa.mostrar(juego, s)).toBe(juego)
  })

  it('la dificultad parte en media y lee lo guardado', () => {
    expect(sopa.leerConfigSopa(undefined)).toEqual({ dificultad: 'media' })
    expect(sopa.leerConfigSopa({ dificultad: 'dificil', otra: 1 })).toEqual({ dificultad: 'dificil' })
    expect(sopa.leerConfigSopa({ dificultad: 'imposible' })).toEqual({ dificultad: 'media' })
  })
})

describe('compartir y crear con IA', () => {
  it('el enlace lleva la sopa con su dificultad', async () => {
    const enlace = await codificar({ type: 'sopa', title: 'Plantas', texto: 'raíz\ntallo', config: { dificultad: 'facil' } })
    const leida = await decodificar(enlace)
    expect(leida).toMatchObject({ ok: true, actividad: { type: 'sopa', texto: 'raíz\ntallo', config: { dificultad: 'facil' } } })
  })

  it('la IA puede proponer una sopa y se lee con el mismo lector', () => {
    expect(TIPOS_IA).toContain('sopa')
    const r = leerRespuesta({
      entendido: '',
      mensaje: '',
      actividades: [{ tipo: 'sopa', nombre: 'Partes de la planta', motivo: 'Vocabulario', texto: 'raíz\ntallo\nhoja\nflor' }],
    })
    expect(r.ok && r.actividades[0].usable).toBe(true)
    expect(r.ok && r.actividades[0].lectura.elementos).toHaveLength(4)
  })
})
