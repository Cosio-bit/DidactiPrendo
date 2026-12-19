import { memo, useMemo, useRef, useState, type ChangeEvent, type CSSProperties, type KeyboardEvent } from 'react'
import { textos } from '../../i18n/es-CL.ts'
import { letrasDeSopa } from '../../parser/sopa.ts'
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
  borrarLetra,
  casillasVisibles,
  celdasDe,
  claveCelda,
  contar,
  deshacer,
  elegir,
  escribirLetra,
  moverEnPalabra,
  numerosDeCasillas,
  nuevoJuego,
  ordenDePistas,
  revelar,
  revelarTodo,
  revisarPalabra,
  semillaCrucigrama,
  type Celda,
  type ConfigCrucigrama,
  type Crucigrama,
  type Escritas,
  type JuegoCrucigrama,
} from './logica.ts'

const t = textos.proyeccion

/** El cuadro de texto escondido guarda siempre este carácter: así borrar también llega desde el teclado del celular. */
const SENTINELA = ' '

interface PropsCuadricula {
  crucigrama: Crucigrama
  palabras: PalabraCrucigrama[]
  juego: JuegoCrucigrama
  /** En fácil, la primera letra de cada palabra está a la vista. */
  primerasLetras: boolean
  /** En "para escribir": lo que se escribió, dónde está el cursor y qué letras no calzan. */
  escritas: Escritas
  cursor: Celda | null
  malas: Set<string>
  onTocar: (fila: number, columna: number) => void
}

/** Las casillas numeradas; cada palabra muestra sus letras cuando se revela. */
const Cuadricula = memo(function Cuadricula({
  crucigrama,
  palabras,
  juego,
  primerasLetras,
  escritas,
  cursor,
  malas,
  onTocar,
}: PropsCuadricula) {
  const { filas, columnas, letras, colocadas } = crucigrama
  const numeros = numerosDeCasillas(crucigrama)
  const visibles = casillasVisibles(
    crucigrama,
    palabras.map((p) => p.letras),
    juego.reveladas,
  )

  // Qué casillas muestran la primera letra (fácil) y cuáles son de la pista elegida.
  const ayudas = new Set<string>()
  const elegidas = new Set<string>()
  colocadas.forEach((c, i) => {
    const celdas = celdasDe(c, palabras[i].letras.length)
    if (!juego.reveladas[i] && primerasLetras) ayudas.add(claveCelda(celdas[0]))
    if (juego.elegida === i) celdas.forEach((x) => elegidas.add(claveCelda(x)))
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
          const escrita = !vista ? escritas[k] : undefined
          const enCursor = cursor !== null && cursor.fila === f && cursor.columna === c
          const clases = ['crucigrama__cuadro']
          if (elegidas.has(k)) clases.push('crucigrama__cuadro--elegido')
          if (enCursor) clases.push('crucigrama__cuadro--cursor')
          return (
            <g key={k} className="crucigrama__casilla" data-fila={f} data-columna={c} onClick={() => onTocar(f, c)}>
              <rect className={clases.join(' ')} x={c} y={f} width="1" height="1" />
              {numero !== undefined && (
                <text className="crucigrama__numero" x={c + 0.06} y={f + 0.06} dy="0.8em" fontSize="0.3">
                  {numero}
                </text>
              )}
              {(vista || escrita || ayudas.has(k)) && (
                <text
                  className={[
                    'crucigrama__letra',
                    escrita ? 'crucigrama__letra--escrita' : '',
                    escrita && malas.has(k) ? 'crucigrama__letra--mala' : '',
                    !vista && !escrita ? 'crucigrama__letra--ayuda' : '',
                  ].join(' ')}
                  x={c + 0.5}
                  y={f + 0.58}
                  dy="0.35em"
                  textAnchor="middle"
                  fontSize="0.6"
                >
                  {vista ? letra : (escrita ?? letra)}
                </text>
              )}
              {/* Letra mala: además del color, una raya diagonal (por el daltonismo). */}
              {escrita && malas.has(k) && (
                <line className="crucigrama__raya" x1={c + 0.15} y1={f + 0.85} x2={c + 0.85} y2={f + 0.15} />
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

type Aviso = { tipo: 'bien'; texto: string } | null

export function ProyeccionCrucigrama({ palabras, config, onSalir, textoVolver }: Props) {
  const [semilla, setSemilla] = useState(() => semillaCrucigrama(palabras))
  const crucigrama = useMemo(() => armarCrucigrama(palabras.map((p) => p.letras), semilla), [palabras, semilla])
  const orden = useMemo(() => ordenDePistas(crucigrama), [crucigrama])
  const [juego, setJuego] = useState<JuegoCrucigrama>(() => nuevoJuego(palabras.length))
  const [escritas, setEscritas] = useState<Escritas>({})
  const [cursor, setCursor] = useState<Celda | null>(null)
  const [aviso, setAviso] = useState<Aviso>(null)
  const entrada = useRef<HTMLInputElement>(null)
  const pantallaCompleta = usePantallaCompleta()
  const { reveladas, total, terminado } = contar(juego)
  const paraEscribir = config.dificultad === 'escribir'
  const letrasDe = (i: number) => palabras[i].letras

  const visibles = useMemo(
    () => casillasVisibles(crucigrama, palabras.map((p) => p.letras), juego.reveladas),
    [crucigrama, palabras, juego.reveladas],
  )

  // Las letras que no calzan, en las palabras ya completas que todavía no se revelan.
  const malas = useMemo(() => {
    const set = new Set<string>()
    if (!paraEscribir) return set
    crucigrama.colocadas.forEach((_, i) => {
      if (juego.reveladas[i]) return
      revisarPalabra(crucigrama, palabras[i].letras, i, escritas, visibles).malas.forEach((c) => set.add(claveCelda(c)))
    })
    return set
  }, [paraEscribir, crucigrama, palabras, juego.reveladas, escritas, visibles])

  const nombre = (i: number) => {
    const c = crucigrama.colocadas[i]
    return t.pistaCrucigrama(c.numero, c.direccion)
  }

  /** Las palabras que pasan por esta casilla y faltan por revelar; primero la que empieza ahí. */
  function palabrasEn(celda: Celda) {
    const empiezaAqui = (i: number) =>
      crucigrama.colocadas[i].fila === celda.fila && crucigrama.colocadas[i].columna === celda.columna
    return crucigrama.colocadas
      .flatMap((c, i) =>
        !juego.reveladas[i] &&
        celdasDe(c, letrasDe(i).length).some((x) => x.fila === celda.fila && x.columna === celda.columna)
          ? [i]
          : [],
      )
      .sort((a, b) => Number(empiezaAqui(b)) - Number(empiezaAqui(a)))
  }

  /** Para escribir: el cursor va a la primera casilla vacía de la palabra y se abre el teclado. */
  function empezarAEscribir(i: number, celda?: Celda) {
    const celdas = celdasDe(crucigrama.colocadas[i], letrasDe(i).length)
    const vacia = celdas.find((c) => !visibles.has(claveCelda(c)) && !escritas[claveCelda(c)])
    setCursor(celda ?? vacia ?? celdas[0])
    entrada.current?.focus({ preventScroll: true })
  }

  function dejarDeEscribir() {
    setCursor(null)
    entrada.current?.blur()
  }

  function elegirPalabra(i: number, celda?: Celda) {
    setAviso(null)
    setJuego((j) => elegir(j, i))
    if (paraEscribir) empezarAEscribir(i, celda)
  }

  function revelarPalabra(i: number | null = juego.elegida) {
    setJuego((j) => revelar(j, i))
    dejarDeEscribir()
  }

  /** Tocar una pista la elige; tocarla de nuevo (ya leída en voz alta) revela su palabra (o, para escribir, vuelve al teclado). */
  function tocarPista(i: number) {
    if (juego.elegida === i && !paraEscribir) revelarPalabra(i)
    else elegirPalabra(i)
  }

  /**
   * Tocar una casilla elige su palabra y tocarla otra vez la revela. Donde se cruzan dos palabras,
   * el segundo toque elige la otra. Para escribir, tocar una casilla de la palabra elegida pone ahí el cursor.
   */
  function tocarCasilla(fila: number, columna: number) {
    const celda = { fila, columna }
    const aqui = palabrasEn(celda)
    if (aqui.length === 0) return
    const elegida = juego.elegida
    const yaEnCursor = cursor !== null && cursor.fila === fila && cursor.columna === columna
    if (paraEscribir && elegida !== null && aqui.includes(elegida) && !(yaEnCursor && aqui.length > 1)) {
      setCursor(celda)
      entrada.current?.focus({ preventScroll: true })
      return
    }
    if (!paraEscribir && aqui.length === 1 && elegida === aqui[0]) {
      revelarPalabra(aqui[0])
      return
    }
    const actual = elegida === null ? -1 : aqui.indexOf(elegida)
    elegirPalabra(aqui[(actual + 1) % aqui.length], celda)
  }

  /** Escribe las letras desde el cursor, saltando las casillas que ya se ven, y revisa las palabras que se completan. */
  function escribir(letras: string) {
    const i = juego.elegida
    if (i === null || cursor === null || letras === '') return
    const colocada = crucigrama.colocadas[i]
    const largo = letrasDe(i).length
    let nuevas = escritas
    let celda = cursor
    for (const letra of letras) {
      while (visibles.has(claveCelda(celda))) {
        const siguiente = moverEnPalabra(colocada, largo, celda, 1)
        if (claveCelda(siguiente) === claveCelda(celda)) break
        celda = siguiente
      }
      if (visibles.has(claveCelda(celda))) break
      nuevas = escribirLetra(nuevas, celda, letra)
      celda = moverEnPalabra(colocada, largo, celda, 1)
    }
    setEscritas(nuevas)
    setCursor(celda)

    // Las palabras completas y bien escritas (la elegida o una que la cruza) quedan reveladas.
    const correctas = crucigrama.colocadas.flatMap((_, k) =>
      !juego.reveladas[k] && revisarPalabra(crucigrama, letrasDe(k), k, nuevas, visibles).estado === 'correcta' ? [k] : [],
    )
    if (correctas.length > 0) {
      // Si se completó una que la cruza, la elegida sigue elegida para terminar de escribirla.
      setJuego((j) => {
        const revelado = correctas.reduce((acc, k) => revelar({ ...acc, elegida: null }, k), j)
        return correctas.includes(i) ? revelado : { ...revelado, elegida: i }
      })
      setAviso({ tipo: 'bien', texto: t.palabraCorrecta(palabras[correctas.includes(i) ? i : correctas[0]].palabra) })
      if (correctas.includes(i)) dejarDeEscribir()
    }
  }

  /** Borra la letra del cursor; si está vacía, la de atrás. */
  function borrar() {
    const i = juego.elegida
    if (i === null || cursor === null) return
    if (escritas[claveCelda(cursor)]) {
      setEscritas((e) => borrarLetra(e, cursor))
      return
    }
    const atras = moverEnPalabra(crucigrama.colocadas[i], letrasDe(i).length, cursor, -1)
    setCursor(atras)
    if (!visibles.has(claveCelda(atras))) setEscritas((e) => borrarLetra(e, atras))
  }

  function mover(paso: 1 | -1) {
    const i = juego.elegida
    if (i === null || cursor === null) return
    setCursor(moverEnPalabra(crucigrama.colocadas[i], letrasDe(i).length, cursor, paso))
  }

  function alEscribir(evento: ChangeEvent<HTMLInputElement>) {
    const valor = evento.target.value
    // Se borró el carácter guardado: el teclado del celular pidió borrar.
    if (valor === '') borrar()
    else escribir(letrasDeSopa(valor))
  }

  function alTeclear(evento: KeyboardEvent<HTMLInputElement>) {
    const acciones: Record<string, () => void> = {
      Backspace: borrar,
      Delete: () => cursor && setEscritas((e) => borrarLetra(e, cursor)),
      ArrowLeft: () => mover(-1),
      ArrowUp: () => mover(-1),
      ArrowRight: () => mover(1),
      ArrowDown: () => mover(1),
      Escape: dejarDeEscribir,
      Enter: dejarDeEscribir,
      // El espacio no hace nada mientras se escribe: así no se revela la palabra sin querer.
      ' ': () => {},
    }
    const accion = acciones[evento.key]
    if (!accion) return
    evento.preventDefault()
    accion()
  }

  const deshacerUno = () => {
    dejarDeEscribir()
    setAviso(null)
    setJuego(deshacer)
  }
  const empezar = (otro: boolean) => {
    if (otro) setSemilla(azar(2 ** 32))
    setJuego(nuevoJuego(palabras.length))
    setEscritas({})
    setAviso(null)
    dejarDeEscribir()
  }

  useAtajos({
    avanzar: () => {
      setAviso(null)
      if (juego.elegida !== null) {
        revelarPalabra()
        return
      }
      const siguiente = orden.todas.find((i) => !juego.reveladas[i])
      if (siguiente === undefined) return
      if (paraEscribir) elegirPalabra(siguiente)
      else setJuego((j) => avanzar(j, orden.todas))
    },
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
  const estadoElegida =
    paraEscribir && elegida !== null ? revisarPalabra(crucigrama, letrasDe(elegida), elegida, escritas, visibles).estado : null
  const destacada = useTextoAjustado<HTMLParagraphElement>(`${elegida}-${terminado}-${aviso?.texto}-${estadoElegida}`, 40)

  return (
    <div className="proyeccion proyeccion-crucigrama">
      <Cuadricula
        crucigrama={crucigrama}
        palabras={palabras}
        juego={juego}
        primerasLetras={config.dificultad === 'facil'}
        escritas={escritas}
        cursor={paraEscribir ? cursor : null}
        malas={malas}
        onTocar={tocarCasilla}
      />
      {paraEscribir && (
        // Escondido: recibe lo que se escribe (y en una pantalla táctil abre su teclado).
        <input
          ref={entrada}
          className="crucigrama__entrada"
          value={SENTINELA}
          onChange={alEscribir}
          onKeyDown={alTeclear}
          onBlur={() => setCursor(null)}
          aria-label={t.escribirLetras}
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
        />
      )}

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
              <span
                className={
                  estadoElegida === 'incorrecta'
                    ? 'proyeccion-crucigrama__cual proyeccion-crucigrama__cual--mal'
                    : 'proyeccion-crucigrama__cual'
                }
              >
                {estadoElegida === 'incorrecta'
                  ? t.letrasMalas
                  : `${nombre(elegida)} · ${t.letras(letrasDe(elegida).length)}${paraEscribir ? ` · ${t.escribanLaPalabra}` : ''}`}
              </span>{' '}
              {palabras[elegida].pista}
            </>
          ) : aviso ? (
            <span className="proyeccion-crucigrama__bien">{aviso.texto}</span>
          ) : paraEscribir ? (
            t.eligePistaEscribir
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
              <Boton variante="principal" onClick={() => revelarPalabra()}>
                {t.revelarPalabra}
              </Boton>
            ) : (
              <Boton
                variante="principal"
                onClick={() => {
                  const siguiente = orden.todas.find((i) => !juego.reveladas[i])
                  if (siguiente !== undefined) elegirPalabra(siguiente)
                }}
              >
                {t.siguientePista}
              </Boton>
            )}
            <Boton
              variante="herramienta"
              className="proyeccion-sopa__ancho"
              onClick={() => {
                dejarDeEscribir()
                setJuego(revelarTodo)
              }}
            >
              {t.mostrarTodoCrucigrama}
            </Boton>
          </div>
        )}
      </div>
      <AyudaTeclas>{paraEscribir ? t.teclasCrucigramaEscribir : t.teclasCrucigrama}</AyudaTeclas>
    </div>
  )
}
