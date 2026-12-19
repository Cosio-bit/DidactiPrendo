import { memo, useMemo, useRef, useState, type PointerEvent } from 'react'
import { textos } from '../../i18n/es-CL.ts'
import type { PalabraSopa } from '../../parser/tipos.ts'
import { AyudaTeclas } from '../../projection/AyudaTeclas.tsx'
import { useAtajos } from '../../projection/useAtajos.ts'
import { usePantallaCompleta } from '../../projection/usePantallaCompleta.ts'
import { useTextoAjustado } from '../../projection/useTextoAjustado.ts'
import { Boton } from '../../ui/Boton.tsx'
import { azar } from '../azar.ts'
import {
  armarSopa,
  buscar,
  contar,
  deshacer,
  marcar,
  mismaCelda,
  mostrar,
  nuevoJuego,
  semillaInicial,
  type Celda,
  type ConfigSopa,
  type JuegoSopa,
  type Segmento,
  type Sopa,
} from './logica.ts'

const t = textos.proyeccion

/** Cada palabra encontrada se marca con un color distinto; se repiten si hay más. */
export const COLORES_SOPA = 8

interface PropsCuadricula {
  sopa: Sopa
  encontradas: (Segmento | null)[]
  elegida: Celda | null
  /** La línea que se está dibujando al arrastrar. */
  borrador: Segmento | null
  onBajar: (celda: Celda) => void
  onMover: (celda: Celda | null) => void
  onSoltar: (celda: Celda | null) => void
}

/** La celda bajo el puntero (al arrastrar con el dedo, el evento sigue llegando a la celda donde empezó). */
function celdaEn(x: number, y: number): Celda | null {
  const elemento = document.elementFromPoint(x, y)
  const celda = elemento instanceof Element ? elemento.closest('[data-fila]') : null
  if (!celda) return null
  return { fila: Number(celda.getAttribute('data-fila')), columna: Number(celda.getAttribute('data-columna')) }
}

/** La sopa: las letras en su cuadrícula y, encima, una franja de color por cada palabra encontrada. */
const Cuadricula = memo(function Cuadricula({ sopa, encontradas, elegida, borrador, onBajar, onMover, onSoltar }: PropsCuadricula) {
  const { tamano, filas } = sopa
  const centro = (c: Celda) => ({ x: c.columna + 0.5, y: c.fila + 0.5 })
  const franja = (s: Segmento) => {
    const a = centro(s.desde)
    const b = centro(s.hasta)
    return { x1: a.x, y1: a.y, x2: b.x, y2: b.y }
  }

  return (
    <svg
      className="sopa"
      viewBox={`-0.1 -0.1 ${tamano + 0.2} ${tamano + 0.2}`}
      role="group"
      aria-label={t.sopaDe(tamano)}
      onPointerDown={(e: PointerEvent<SVGSVGElement>) => {
        const celda = celdaEn(e.clientX, e.clientY)
        if (!celda) return
        e.preventDefault()
        onBajar(celda)
      }}
      onPointerMove={(e) => onMover(celdaEn(e.clientX, e.clientY))}
      onPointerUp={(e) => onSoltar(celdaEn(e.clientX, e.clientY))}
      onPointerCancel={() => onSoltar(null)}
    >
      <rect className="sopa__fondo" x="0" y="0" width={tamano} height={tamano} rx="0.2" />
      {filas.map((fila, f) =>
        fila.map((letra, c) => (
          <rect
            key={`${f}-${c}`}
            // Con el mouse o el dedo se toca la letra; con el teclado, la sopa se juega con Espacio y los números.
            role="button"
            aria-label={t.letraDeSopa(letra, f + 1, c + 1)}
            aria-pressed={mismaCelda(elegida, { fila: f, columna: c })}
            className={mismaCelda(elegida, { fila: f, columna: c }) ? 'sopa__celda sopa__celda--elegida' : 'sopa__celda'}
            data-fila={f}
            data-columna={c}
            x={c}
            y={f}
            width="1"
            height="1"
          />
        )),
      )}
      <g className="sopa__marcas">
        {encontradas.map((s, i) =>
          s ? <line key={i} className={`sopa__marca sopa__marca--${i % COLORES_SOPA}`} {...franja(s)} /> : null,
        )}
        {borrador && <line className="sopa__marca sopa__marca--borrador" {...franja(borrador)} />}
      </g>
      <g className="sopa__letras">
        {filas.map((fila, f) =>
          fila.map((letra, c) => (
            <text key={`${f}-${c}`} x={c + 0.5} y={f + 0.5} dy="0.35em" textAnchor="middle" fontSize="0.62">
              {letra}
            </text>
          )),
        )}
      </g>
    </svg>
  )
})

interface Props {
  palabras: PalabraSopa[]
  config: ConfigSopa
  onSalir: () => void
  /** "Volver a Mis actividades" o "Volver a editar", según de dónde se llegó. */
  textoVolver: string
}

type Aviso = { tipo: 'bien' | 'mal'; texto: string } | null

export function ProyeccionSopa({ palabras, config, onSalir, textoVolver }: Props) {
  const [semilla, setSemilla] = useState(() => semillaInicial(palabras, config.dificultad))
  const sopa = useMemo(
    () => armarSopa(palabras.map((p) => p.letras), config.dificultad, semilla),
    [palabras, config.dificultad, semilla],
  )
  const [juego, setJuego] = useState<JuegoSopa>(() => nuevoJuego(palabras.length))
  const [elegida, setElegida] = useState<Celda | null>(null)
  const [borrador, setBorrador] = useState<Segmento | null>(null)
  const [aviso, setAviso] = useState<Aviso>(null)
  /** Dónde empezó a arrastrar: al soltar en otra celda, se marca de una a otra. */
  const arrastre = useRef<Celda | null>(null)
  const pantallaCompleta = usePantallaCompleta()
  const { encontradas, total, terminado } = contar(juego)

  function intentar(segmento: Segmento) {
    setElegida(null)
    setBorrador(null)
    const intento = buscar(sopa, palabras, juego.encontradas, segmento)
    if (intento.resultado === 'encontrada') {
      setJuego((j) => marcar(j, intento.indice, segmento))
      setAviso({ tipo: 'bien', texto: t.palabraEncontrada(palabras[intento.indice].texto) })
    } else if (intento.resultado === 'ya-encontrada') {
      setAviso({ tipo: 'mal', texto: t.palabraYaEncontrada(palabras[intento.indice].texto) })
    } else {
      setAviso({ tipo: 'mal', texto: t.noEsPalabra })
    }
  }

  function bajar(celda: Celda) {
    if (terminado) return
    if (elegida && !mismaCelda(elegida, celda)) {
      // Segundo toque: de la primera letra a esta.
      intentar({ desde: elegida, hasta: celda })
      return
    }
    if (mismaCelda(elegida, celda)) {
      setElegida(null)
      return
    }
    setElegida(celda)
    setAviso(null)
    arrastre.current = celda
  }

  function mover(celda: Celda | null) {
    const inicio = arrastre.current
    if (!inicio || !celda) return
    setBorrador(mismaCelda(inicio, celda) ? null : { desde: inicio, hasta: celda })
  }

  function soltar(celda: Celda | null) {
    const inicio = arrastre.current
    arrastre.current = null
    setBorrador(null)
    // Soltar en la misma celda deja la primera letra elegida, para tocar la última.
    if (inicio && celda && !mismaCelda(inicio, celda)) intentar({ desde: inicio, hasta: celda })
  }

  const mostrarUna = (indice?: number) => {
    setElegida(null)
    setAviso(null)
    setJuego((j) => mostrar(j, sopa, indice))
  }
  const deshacerUna = () => {
    setElegida(null)
    setAviso(null)
    setJuego(deshacer)
  }
  const empezar = (otra: boolean) => {
    if (otra) setSemilla(azar(2 ** 32))
    setJuego(nuevoJuego(palabras.length))
    setElegida(null)
    setAviso(null)
  }

  const numeros: Record<string, () => void> = {}
  for (let n = 1; n <= Math.min(9, palabras.length); n++) numeros[String(n)] = () => mostrarUna(n - 1)
  useAtajos({
    avanzar: () => mostrarUna(),
    retroceder: deshacerUna,
    salir: onSalir,
    pantallaCompleta: pantallaCompleta.alternar,
    otras: numeros,
  })

  // La lista ocupa siempre lo mismo (tachar no cambia el largo): la letra se calcula una vez por sopa.
  const lista = useTextoAjustado<HTMLOListElement>(`${palabras.length}-${terminado}`, 44)

  return (
    <div className="proyeccion proyeccion-sopa">
      <Cuadricula
        sopa={sopa}
        encontradas={juego.encontradas}
        elegida={elegida}
        borrador={borrador}
        onBajar={bajar}
        onMover={mover}
        onSoltar={soltar}
      />

      <div className="proyeccion-sopa__panel">
        <div className="proyeccion-preguntas__barra">
          <p className="proyeccion-sopa__cuenta" aria-live="polite">
            {t.palabrasEncontradas(encontradas, total)}
          </p>
          <div className="proyeccion__secundarios">
            <Boton variante="navegacion" onClick={onSalir}>{textoVolver}</Boton>
            {pantallaCompleta.disponible && (
              <Boton variante="herramienta" onClick={pantallaCompleta.alternar}>
                {pantallaCompleta.activa ? t.salirPantallaCompleta : t.pantallaCompleta}
              </Boton>
            )}
          </div>
        </div>

        <ol ref={lista} className="proyeccion-sopa__lista" aria-label={t.palabrasParaBuscar}>
          {palabras.map((p, i) => {
            const encontrada = juego.encontradas[i] !== null
            return (
              <li
                key={i}
                className={
                  encontrada
                    ? `sopa-palabra sopa-palabra--encontrada sopa-palabra--${i % COLORES_SOPA}`
                    : 'sopa-palabra'
                }
              >
                <span className="sopa-palabra__numero">{i + 1}</span>
                <span className="sopa-palabra__texto">{p.texto}</span>
                {encontrada && <span className="solo-lector"> ({juego.mostradas[i] ? t.palabraMostrada : t.palabraLista})</span>}
              </li>
            )
          })}
        </ol>

        <p
          className={[
            'proyeccion-sopa__aviso',
            aviso ? `proyeccion-sopa__aviso--${aviso.tipo}` : '',
          ].join(' ')}
          role="status"
        >
          {terminado ? t.sopaTerminada : aviso ? aviso.texto : elegida ? t.tocaLaUltima : t.tocaLaPrimera}
        </p>

        {terminado ? (
          // Con su propia clave: el foco no queda en "Volver a empezar" y un Enter no borra lo jugado.
          <div key="cierre" className="proyeccion-sopa__controles">
            <Boton variante="navegacion" onClick={deshacerUna}>{t.deshacerPaso}</Boton>
            <Boton variante="herramienta" onClick={() => empezar(false)}>{t.volverAEmpezar}</Boton>
            <Boton variante="principal" className="proyeccion-sopa__ancho" onClick={() => empezar(true)}>
              {t.otraSopa}
            </Boton>
          </div>
        ) : (
          // Siempre los mismos botones: así la lista nunca cambia de tamaño.
          <div key="juego" className="proyeccion-sopa__controles">
            <Boton variante="navegacion" onClick={deshacerUna} disabled={juego.historial.length === 0}>
              {t.deshacerPaso}
            </Boton>
            <Boton variante="principal" onClick={() => mostrarUna()}>
              {t.mostrarUnaPalabra}
            </Boton>
          </div>
        )}
      </div>
      <AyudaTeclas>{t.teclasSopa}</AyudaTeclas>
    </div>
  )
}
