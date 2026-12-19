import { describe, expect, it } from 'vitest'
import { TIPOS as TIPOS_IA } from '../../api/crear-con-ia.ts'
import { leerRespuesta } from '../../src/ai-bridge/crearConIA.ts'
import { sePuedeImprimir, sePuedeProyectar, TIPOS_CON_TEXTO } from '../../src/blocks/catalogo.ts'
import * as cr from '../../src/blocks/crucigrama/logica.ts'
import { MAXIMO_CRUCIGRAMA } from '../../src/parser/crucigrama.ts'
import { parseText } from '../../src/parser/parseText.ts'
import { codificar, decodificar } from '../../src/storage/intercambio.ts'

function leer(texto: string) {
  const lectura = parseText(texto, 'crucigrama')
  if (lectura.tipo !== 'crucigrama') throw new Error('se esperaba un crucigrama')
  return lectura
}

describe('lector del crucigrama', () => {
  it('palabra = pista, una por línea; en la cuadrícula van en mayúsculas, sin tildes ni espacios y con Ñ', () => {
    const lectura = leer('- raíz = Absorbe el agua del suelo\n2. Ñandú | Ave corredora de la Patagonia\nsistema solar: El Sol y sus planetas')
    expect(lectura.elementos).toEqual([
      { palabra: 'raíz', pista: 'Absorbe el agua del suelo', letras: 'RAIZ' },
      { palabra: 'Ñandú', pista: 'Ave corredora de la Patagonia', letras: 'ÑANDU' },
      { palabra: 'sistema solar', pista: 'El Sol y sus planetas', letras: 'SISTEMASOLAR' },
    ])
    expect(lectura.advertencias).toEqual([])
  })

  it('la respuesta es el lado más corto: "Pista: palabra" también sirve', () => {
    const lectura = leer('Insecto que hace miel = abeja\nAve nacional de Chile: cóndor')
    expect(lectura.elementos.map((p) => p.palabra)).toEqual(['abeja', 'cóndor'])
    expect(lectura.elementos[1].pista).toBe('Ave nacional de Chile')
  })

  it('una tabla de dos columnas, sin su fila de títulos', () => {
    const lectura = leer('Palabra\tPista\nraíz\tAbsorbe el agua\ntallo\tSostiene la planta')
    expect(lectura.elementos.map((p) => p.letras)).toEqual(['RAIZ', 'TALLO'])
  })

  it('explica las líneas sin pista, las palabras que no cruzan y las pistas que dicen la respuesta', () => {
    const lectura = leer('raíz = Absorbe el agua\ntallo\nxwy = Letras del final\nhoja = La hoja de la planta')
    expect(lectura.elementos.map((p) => p.letras)).toEqual(['RAIZ', 'XWY', 'HOJA'])
    expect(lectura.advertencias.map((a) => a.codigo)).toEqual(['lineas-ignoradas', 'sin-cruce', 'pista-con-respuesta'])
    expect(lectura.advertencias[1].mensaje).toContain('«xwy»')
    expect(lectura.advertencias[2].mensaje).toContain('«hoja»')
  })

  it('deja fuera las palabras muy largas y las repetidas, y avisa si son demasiadas', () => {
    const largas = leer('electrodomésticos = Aparatos de la casa\nmar = Agua salada\nMar = Océano')
    expect(largas.elementos.map((p) => p.letras)).toEqual(['MAR'])
    expect(largas.advertencias.map((a) => a.codigo)).toContain('palabras-largas')
    expect(largas.advertencias.map((a) => a.codigo)).toContain('repetidos')
    const muchas = leer(Array.from({ length: 13 }, (_, i) => `pala${'abcdefghijklm'[i]}bra = pista ${i}`).join('\n'))
    expect(muchas.advertencias.map((a) => a.codigo)).toContain('demasiadas-palabras')
    expect(muchas.advertencias.at(-1)!.mensaje).toContain(`${MAXIMO_CRUCIGRAMA} como máximo`)
  })

  it('sin pistas no hay crucigrama y lo dice; el lector nunca lo sugiere solo', () => {
    const lectura = leer('perro\ngato')
    expect(lectura.elementos).toEqual([])
    expect(lectura.advertencias.map((a) => a.codigo)).toContain('sin-palabras')
    expect(parseText('raíz = Absorbe el agua\ntallo = Sostiene la planta').tipo).not.toBe('crucigrama')
  })
})

const PLANTAS = ['CLOROFILA', 'RAIZ', 'TALLO', 'HOJA', 'FOTOSINTESIS', 'SEMILLA', 'FLOR', 'FRUTO', 'POLEN', 'SAVIA']

/** Revisa que la cuadrícula sea un crucigrama de verdad: cada palabra en su lugar y nada pegado que no sea palabra. */
function revisar(palabras: string[], c: cr.Crucigrama) {
  const ocupadas = new Set<string>()
  c.colocadas.forEach((col, i) => {
    const celdas = cr.celdasDe(col, palabras[i].length)
    expect(celdas.map((x) => c.letras[x.fila][x.columna]).join('')).toBe(palabras[i])
    celdas.forEach((x) => ocupadas.add(`${x.fila},${x.columna}`))
  })
  // Cada casilla es de alguna palabra.
  const casillas = c.letras.flatMap((fila, f) => fila.flatMap((l, k) => (l === null ? [] : [`${f},${k}`])))
  expect(new Set(casillas)).toEqual(ocupadas)
  // Toda corrida de dos o más casillas seguidas (horizontal o vertical) es una palabra de la lista.
  const corridas: string[] = []
  const leerCorridas = (lineas: (string | null)[][]) =>
    lineas.forEach((linea) => linea.map((l) => l ?? ' ').join('').split(' ').filter((x) => x.length > 1).forEach((x) => corridas.push(x)))
  leerCorridas(c.letras)
  leerCorridas(c.letras[0].map((_, k) => c.letras.map((fila) => fila[k])))
  for (const corrida of corridas) expect(palabras).toContain(corrida)
}

describe('armar el crucigrama', () => {
  it('cruza todas las palabras que comparten letras, en un crucigrama válido', () => {
    const c = cr.armarCrucigrama(PLANTAS, 123)
    revisar(PLANTAS, c)
    expect(c.colocadas.every((x) => x.cruza)).toBe(true)
    expect(c.colocadas.some((x) => x.direccion === 'horizontal')).toBe(true)
    expect(c.colocadas.some((x) => x.direccion === 'vertical')).toBe(true)
    // La cuadrícula queda chica: el lado más largo no pasa de 15 casillas con estas palabras.
    expect(Math.max(c.filas, c.columnas)).toBeLessThanOrEqual(15)
  })

  it('las mismas palabras y la misma semilla dan el mismo crucigrama; otra semilla, puede cambiar', () => {
    const a = cr.armarCrucigrama(PLANTAS, 7)
    expect(cr.armarCrucigrama(PLANTAS, 7)).toEqual(a)
    const otros = [1, 2, 3, 4, 5].map((s) => JSON.stringify(cr.armarCrucigrama(PLANTAS, s).letras))
    expect(new Set(otros).size).toBeGreaterThan(1)
  })

  it('una palabra sin letras en común queda aparte, sin tocar a las demás', () => {
    const palabras = ['PERRO', 'GATO', 'XYZ']
    const c = cr.armarCrucigrama(palabras, 1)
    revisar(palabras, c)
    expect(c.colocadas[2].cruza).toBe(false)
    expect(c.colocadas[0].cruza && c.colocadas[1].cruza).toBe(true)
  })

  it('numera de izquierda a derecha y de arriba abajo; dos palabras que empiezan en la misma casilla comparten número', () => {
    for (const semilla of [1, 2, 3, 4, 5, 6]) {
      const c = cr.armarCrucigrama(PLANTAS, semilla)
      const inicios = [...new Set(c.colocadas.map((x) => x.fila * c.columnas + x.columna))].sort((a, b) => a - b)
      for (const x of c.colocadas) expect(x.numero).toBe(inicios.indexOf(x.fila * c.columnas + x.columna) + 1)
      const orden = cr.ordenDePistas(c)
      expect([...orden.todas].sort()).toEqual(PLANTAS.map((_, i) => i).sort())
      expect(orden.horizontales.map((i) => c.colocadas[i].numero)).toEqual(
        [...orden.horizontales.map((i) => c.colocadas[i].numero)].sort((a, b) => a - b),
      )
    }
  })

  it('con muchas palabras sigue armándose rápido y válido', () => {
    const muchas = [...PLANTAS, 'ESTOMAS', 'AGUA', 'NUTRIENTES', 'SOL', 'OXIGENO']
    const inicio = performance.now()
    const c = cr.armarCrucigrama(muchas, 99)
    expect(performance.now() - inicio).toBeLessThan(2000)
    revisar(muchas, c)
  })
})

describe('jugar al crucigrama', () => {
  it('elegir una pista, revelarla, deshacer y mostrar todo', () => {
    let j = cr.nuevoJuego(3)
    j = cr.elegir(j, 1)
    expect(j.elegida).toBe(1)
    j = cr.revelar(j)
    expect(j.reveladas).toEqual([false, true, false])
    expect(j.elegida).toBeNull()
    // Una revelada ya no se puede elegir.
    expect(cr.elegir(j, 1)).toBe(j)
    j = cr.revelarTodo(j)
    expect(cr.contar(j)).toEqual({ reveladas: 3, total: 3, terminado: true })
    // Deshacer "mostrar todo" tapa todo lo que se mostró de una vez.
    j = cr.deshacer(j)
    expect(j.reveladas).toEqual([false, true, false])
  })

  it('Espacio elige la siguiente pista y, con otro Espacio, la revela; ← primero suelta la elegida', () => {
    let j = cr.nuevoJuego(3)
    const orden = [2, 0, 1]
    j = cr.avanzar(j, orden)
    expect(j.elegida).toBe(2)
    j = cr.deshacer(j)
    expect(j.elegida).toBeNull()
    j = cr.avanzar(cr.avanzar(j, orden), orden)
    expect(j.reveladas).toEqual([false, false, true])
    j = cr.avanzar(j, orden)
    expect(j.elegida).toBe(0)
    j = cr.revelarTodo(j)
    expect(cr.avanzar(j, orden)).toBe(j)
  })

  it('para escribir: las letras se ponen en cualquier orden y la palabra se revisa al completarla', () => {
    const palabras = ['PERRO', 'GATO']
    const c = cr.armarCrucigrama(palabras, 1)
    const perro = cr.celdasDe(c.colocadas[0], 5)
    let e: cr.Escritas = {}
    // Primero la última letra, después las otras.
    e = cr.escribirLetra(e, perro[4], 'O')
    expect(cr.revisarPalabra(c, 'PERRO', 0, e).estado).toBe('incompleta')
    for (const [i, l] of [...'PERR'].entries()) e = cr.escribirLetra(e, perro[i], l)
    expect(cr.revisarPalabra(c, 'PERRO', 0, e)).toEqual({ estado: 'correcta', malas: [] })
    e = cr.escribirLetra(e, perro[1], 'A')
    expect(cr.revisarPalabra(c, 'PERRO', 0, e)).toEqual({ estado: 'incorrecta', malas: [perro[1]] })
    e = cr.borrarLetra(e, perro[1])
    expect(cr.revisarPalabra(c, 'PERRO', 0, e).estado).toBe('incompleta')
    expect(cr.borrarLetra(e, perro[1])).toBe(e)
  })

  it('para escribir: en el cruce la letra sirve a las dos palabras y lo revelado cuenta como escrito', () => {
    const palabras = ['PERRO', 'GATO']
    const c = cr.armarCrucigrama(palabras, 1)
    const visibles = cr.casillasVisibles(c, palabras, [true, false])
    const gato = cr.celdasDe(c.colocadas[1], 4)
    let e: cr.Escritas = {}
    for (const [i, l] of [...'GATO'].entries()) if (!visibles.has(cr.claveCelda(gato[i]))) e = cr.escribirLetra(e, gato[i], l)
    expect(cr.revisarPalabra(c, 'GATO', 1, e, visibles).estado).toBe('correcta')
  })

  it('el cursor se mueve dentro de la palabra y se queda en los extremos', () => {
    const c = cr.armarCrucigrama(['PERRO', 'GATO'], 1)
    const celdas = cr.celdasDe(c.colocadas[0], 5)
    expect(cr.moverEnPalabra(c.colocadas[0], 5, celdas[0], 1)).toEqual(celdas[1])
    expect(cr.moverEnPalabra(c.colocadas[0], 5, celdas[0], -1)).toEqual(celdas[0])
    expect(cr.moverEnPalabra(c.colocadas[0], 5, celdas[4], 1)).toEqual(celdas[4])
  })

  it('la dificultad parte en normal y lee lo guardado', () => {
    expect(cr.leerConfigCrucigrama(undefined)).toEqual({ dificultad: 'normal' })
    expect(cr.leerConfigCrucigrama({ dificultad: 'facil' })).toEqual({ dificultad: 'facil' })
    expect(cr.leerConfigCrucigrama({ dificultad: 'escribir' })).toEqual({ dificultad: 'escribir' })
    expect(cr.leerConfigCrucigrama({ dificultad: 'otra' })).toEqual({ dificultad: 'normal' })
  })
})

describe('el crucigrama en la app', () => {
  it('es una actividad con texto, que se proyecta con dos palabras y se imprime', () => {
    expect(TIPOS_CON_TEXTO).toContain('crucigrama')
    expect(sePuedeImprimir('crucigrama')).toBe(true)
    const dos = leer('raíz = Absorbe el agua\ntallo = Sostiene la planta').elementos
    expect(sePuedeProyectar('crucigrama', dos)).toBe(true)
    expect(sePuedeProyectar('crucigrama', dos.slice(0, 1))).toBe(false)
    expect(cr.esListaDePalabrasCrucigrama(dos)).toBe(true)
  })

  it('el enlace lleva el crucigrama con su dificultad', async () => {
    const enlace = await codificar({ type: 'crucigrama', title: 'Plantas', texto: 'raíz = Absorbe el agua', config: { dificultad: 'facil' } })
    const leida = await decodificar(enlace)
    expect(leida).toMatchObject({ ok: true, actividad: { type: 'crucigrama', config: { dificultad: 'facil' } } })
  })

  it('la IA puede proponer un crucigrama y se lee con el mismo lector', () => {
    expect(TIPOS_IA).toContain('crucigrama')
    const r = leerRespuesta({
      entendido: '',
      mensaje: '',
      actividades: [
        {
          tipo: 'crucigrama',
          nombre: 'Partes de la planta',
          motivo: 'Repaso',
          texto: 'raíz = Absorbe el agua del suelo\ntallo = Sostiene a la planta\nhoja = Donde ocurre la fotosíntesis',
        },
      ],
    })
    expect(r.ok && r.actividades[0].usable).toBe(true)
    expect(r.ok && r.actividades[0].lectura.elementos).toHaveLength(3)
  })
})
