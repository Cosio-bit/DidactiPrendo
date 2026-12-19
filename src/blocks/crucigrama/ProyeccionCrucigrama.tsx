import { memo, useMemo, useState, type CSSProperties } from 'react'
import { textos } from '../../i18n/es-CL.ts'
import type { PalabraCrucigrama } from '../../parser/tipos.ts'
import { AyudaTeclas } from '../../projection/AyudaTeclas.tsx'
import { useAtajos } from '../../projection/useAtajos.ts'
import { usePantallaCompleta } from '../../projection/usePantallaCompleta.ts'
import { useTextoAjustado } from '../../projection/useTextoAjustado.ts'
import { Boton } from '../../ui/Boton.tsx'
import { azar } from '../azar.ts'
import {
  armarCrucigrama,
  avanzar,
  celdasDe,
  contar,
  deshacer,
  elegir,
  numerosDeCasillas,
  nuevoJuego,
  ordenDePistas,
  revelar,
  revelarTodo,
  semillaCrucigrama,
  type ConfigCrucigrama,
  type Crucigrama,
  type JuegoCrucigrama,
} from './logica.ts'

const t = textos.proyeccion

interface PropsCuadricula {
  crucigrama: Crucigrama
  palabras: PalabraCrucigrama[]
  juego: JuegoCrucigrama
  /** En fácil, la primera letra de cada palabra está a la vista. */
  primerasLetras: boolean
  onTocar: (fila: number, columna: number) => void
}

/** Las casillas numeradas; cada palabra muestra sus letras cuando se revela. */
const Cuadricula = memo(function Cuadricula({ crucigrama, palabras, juego, primerasLetras, onTocar }: PropsCuadricula) {
  const { filas, columnas, letras, colocadas } = crucigrama
  const numeros = numerosDeCasillas(crucigrama)

  // Qué casillas se ven (reveladas o primera letra) y cuáles son de la pista elegida.
  const visibles = new Set<string>()
  const pistas = new Set<string>()
  const elegidas = new Set<string>()
  colocadas.forEach((c, i) => {
    const celdas = celdasDe(c, palabras[i].letras.length)
    if (juego.reveladas[i]) celdas.forEach((x) => visibles.add(`${x.fila},${x.columna}`))
    else if (primerasLetras) pistas.add(`${celdas[0].fila},${celdas[0].columna}`)
    if (juego.elegida === i) celdas.forEach((x) => elegidas.add(`${x.fila},${x.columna}`))
  })

  return (
    <svg
      className="crucigrama"
      style={{ '--crucigrama-proporcion': columnas / filas } as CSSProperties}
      viewBox={`-0.1 -0.1 ${columnas + 0.2} ${filas + 0.2}`}
      role="img"
      aria-label={t.crucigramaDe(filas, columnas)}
    >
      {letras.map((fila, f) =>
        fila.map((letra, c) => {
          if (letra === null) return null
          const k = `${f},${c}`
          const numero = numeros.get(k)
          const vista = visibles.has(k)
          return (
            <g key={k} className="crucigrama__casilla" data-fila={f} data-columna={c} onClick={() => onTocar(f, c)}>
              <rect
                className={elegidas.has(k) ? 'crucigrama__cuadro crucigrama__cuadro--elegido' : 'crucigrama__cuadro'}
                x={c}
                y={f}
                width="1"
                height="1"
              />
              {numero !== undefined && (
                <text className="crucigrama__numero" x={c + 0.06} y={f + 0.06} dy="0.8em" fontSize="0.3">
                  {numero}
                </text>
              )}
              {(vista || pistas.has(k)) && (
                <text
                  className={vista ? 'crucigrama__letra' : 'crucigrama__letra crucigrama__letra--ayuda'}
                  x={c + 0.5}
                  y={f + 0.58}
                  dy="0.35em"
                  textAnchor="middle"
                  fontSize="0.6"
                >
                  {letra}
                </text>
              )}
            </g>
          )
        }),
      )}
    </svg>
  )
})

interface Props {
  palabras: PalabraCrucigrama[]
  config: ConfigCrucigrama
  onSalir: () => void
  /** "Volver a Mis actividades" o "Volver a editar", según de dónde se llegó. */
  textoVolver: string
}

export function ProyeccionCrucigrama({ palabras, config, onSalir, textoVolver }: Props) {
  const [semilla, setSemilla] = useState(() => semillaCrucigrama(palabras))
  const crucigrama = useMemo(() => armarCrucigrama(palabras.map((p) => p.letras), semilla), [palabras, semilla])
  const orden = useMemo(() => ordenDePistas(crucigrama), [crucigrama])
  const [juego, setJuego] = useState<JuegoCrucigrama>(() => nuevoJuego(palabras.length))
  const pantallaCompleta = usePantallaCompleta()
  const { reveladas, total, terminado } = contar(juego)

  const nombre = (i: number) => {
    const c = crucigrama.colocadas[i]
    return t.pistaCrucigrama(c.numero, c.direccion)
  }

  /** Tocar una pista la elige; tocarla de nuevo (ya leída en voz alta) revela su palabra. */
  function tocarPista(i: number) {
    setJuego((j) => (j.elegida === i ? revelar(j, i) : elegir(j, i)))
  }

  /**
   * Tocar una casilla elige su palabra y tocarla otra vez la revela.
   * Donde se cruzan dos palabras, el segundo toque elige la otra.
   */
  function tocarCasilla(fila: number, columna: number) {
    const empiezaAqui = (i: number) => crucigrama.colocadas[i].fila === fila && crucigrama.colocadas[i].columna === columna
    const aqui = crucigrama.colocadas.flatMap((c, i) =>
      !juego.reveladas[i] && celdasDe(c, palabras[i].letras.length).some((x) => x.fila === fila && x.columna === columna)
        ? [i]
        : [],
    )
    if (aqui.length === 0) return
    // En una casilla con número, primero la palabra que empieza ahí (la del número que se ve).
    aqui.sort((a, b) => Number(empiezaAqui(b)) - Number(empiezaAqui(a)))
    if (aqui.length === 1 && juego.elegida === aqui[0]) {
      setJuego((j) => revelar(j, aqui[0]))
      return
    }
    const actual = juego.elegida === null ? -1 : aqui.indexOf(juego.elegida)
    setJuego((j) => elegir(j, aqui[(actual + 1) % aqui.length]))
  }

  const deshacerUno = () => setJuego(deshacer)
  const empezar = (otro: boolean) => {
    if (otro) setSemilla(azar(2 ** 32))
    setJuego(nuevoJuego(palabras.length))
  }

  useAtajos({
    avanzar: () => setJuego((j) => avanzar(j, orden.todas)),
    retroceder: deshacerUno,
    salir: onSalir,
    pantallaCompleta: pantallaCompleta.alternar,
  })

  const grupos = [
    { titulo: t.horizontales, indices: orden.horizontales },
    { titulo: t.verticales, indices: orden.verticales },
  ].filter((g) => g.indices.length > 0)

  // Las pistas ocupan siempre lo mismo (revelar no cambia el largo): la letra se calcula una vez por crucigrama.
  const listas = useTextoAjustado<HTMLDivElement>(`${semilla}-${palabras.length}`, 30)
  const elegida = juego.elegida
  const destacada = useTextoAjustado<HTMLParagraphElement>(`${elegida}-${terminado}`, 40)

  return (
    <div className="proyeccion proyeccion-crucigrama">
      <Cuadricula
        crucigrama={crucigrama}
        palabras={palabras}
        juego={juego}
        primerasLetras={config.dificultad === 'facil'}
        onTocar={tocarCasilla}
      />

      <div className="proyeccion-crucigrama__panel">
        <div className="proyeccion-preguntas__barra">
          <p className="proyeccion-sopa__cuenta" aria-live="polite">
            {t.palabrasReveladas(reveladas, total)}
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

        <div
          ref={listas}
          className="proyeccion-crucigrama__pistas"
          style={{ gridTemplateColumns: `repeat(${grupos.length}, minmax(0, 1fr))` }}
        >
          {grupos.map((g) => (
            <section key={g.titulo} className="crucigrama-grupo" aria-label={g.titulo}>
              <h2 className="crucigrama-grupo__titulo">{g.titulo}</h2>
              <ul className="crucigrama-grupo__lista">
                {g.indices.map((i) => {
                  const revelada = juego.reveladas[i]
                  // Lista de consulta, con letra que se achica para que quepan todas; se juega tocando
                  // las casillas (o la pista misma) y con Espacio, y la pista elegida se lee en grande abajo.
                  return (
                    <li
                      key={i}
                      className={[
                        'crucigrama-pista',
                        revelada ? 'crucigrama-pista--revelada' : '',
                        elegida === i ? 'crucigrama-pista--elegida' : '',
                      ].join(' ')}
                      onClick={revelada ? undefined : () => tocarPista(i)}
                    >
                      <span className="crucigrama-pista__numero">{crucigrama.colocadas[i].numero}</span>
                      <span className="crucigrama-pista__texto">
                        {palabras[i].pista}
                        {revelada && <span className="solo-lector"> ({palabras[i].palabra})</span>}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>

        <p ref={destacada} className="proyeccion-crucigrama__destacada" role="status">
          {terminado ? (
            t.crucigramaTerminado
          ) : elegida !== null ? (
            <>
              <span className="proyeccion-crucigrama__cual">
                {nombre(elegida)} · {t.letras(palabras[elegida].letras.length)}
              </span>{' '}
              {palabras[elegida].pista}
            </>
          ) : (
            t.eligePista
          )}
        </p>

        {terminado ? (
          // Con su propia clave: el foco no queda en "Volver a empezar" y un Enter no borra lo jugado.
          <div key="cierre" className="proyeccion-sopa__controles">
            <Boton variante="navegacion" onClick={deshacerUno}>{t.deshacerPaso}</Boton>
            <Boton variante="herramienta" onClick={() => empezar(false)}>{t.volverAEmpezar}</Boton>
            <Boton variante="principal" className="proyeccion-sopa__ancho" onClick={() => empezar(true)}>
              {t.otroCrucigrama}
            </Boton>
          </div>
        ) : (
          // Siempre los mismos botones: así las pistas nunca cambian de tamaño.
          <div key="juego" className="proyeccion-sopa__controles">
            <Boton
              variante="navegacion"
              onClick={deshacerUno}
              disabled={juego.historial.length === 0 && elegida === null}
            >
              {t.deshacerPaso}
            </Boton>
            {elegida !== null ? (
              <Boton variante="principal" onClick={() => setJuego((j) => revelar(j))}>
                {t.revelarPalabra}
              </Boton>
            ) : (
              <Boton variante="principal" onClick={() => setJuego((j) => avanzar(j, orden.todas))}>
                {t.siguientePista}
              </Boton>
            )}
            <Boton variante="herramienta" className="proyeccion-sopa__ancho" onClick={() => setJuego(revelarTodo)}>
              {t.mostrarTodoCrucigrama}
            </Boton>
          </div>
        )}
      </div>
      <AyudaTeclas>{t.teclasCrucigrama}</AyudaTeclas>
    </div>
  )
}
