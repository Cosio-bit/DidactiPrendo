import { textos } from '../../i18n/es-CL.ts'
import type { PalabraCrucigrama } from '../../parser/tipos.ts'
import { celdasDe, numerosDeCasillas, ordenDePistas, type Crucigrama, type DificultadCrucigrama } from './logica.ts'

const t = textos.imprimir

function Tabla({ crucigrama, mostrar }: { crucigrama: Crucigrama; mostrar: Set<string> | 'todo' }) {
  const numeros = numerosDeCasillas(crucigrama)
  return (
    <table
      className="hoja__crucigrama"
      style={{ ['--crucigrama-tamano' as string]: Math.max(crucigrama.filas, crucigrama.columnas) }}
    >
      <tbody>
        {crucigrama.letras.map((fila, f) => (
          <tr key={f}>
            {fila.map((letra, c) => {
              if (letra === null) return <td key={c} className="hoja__crucigrama-vacia" />
              const k = `${f},${c}`
              const numero = numeros.get(k)
              return (
                <td key={c} className="hoja__crucigrama-casilla">
                  {numero !== undefined && <span className="hoja__crucigrama-numero">{numero}</span>}
                  {(mostrar === 'todo' || mostrar.has(k)) && letra}
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** El crucigrama para resolver en papel y, en una hoja aparte, la pauta con las palabras. */
export function CrucigramaEnPapel({
  titulo,
  palabras,
  crucigrama,
  dificultad,
}: {
  titulo: string
  palabras: PalabraCrucigrama[]
  crucigrama: Crucigrama
  dificultad: DificultadCrucigrama
}) {
  const orden = ordenDePistas(crucigrama)
  const primeras = new Set(
    dificultad === 'facil'
      ? crucigrama.colocadas.map((c, i) => {
          const [primera] = celdasDe(c, palabras[i].letras.length)
          return `${primera.fila},${primera.columna}`
        })
      : [],
  )
  const grupos = [
    { titulo: textos.proyeccion.horizontales, indices: orden.horizontales },
    { titulo: textos.proyeccion.verticales, indices: orden.verticales },
  ].filter((g) => g.indices.length > 0)

  return (
    <>
      <div className="hoja hoja--texto hoja--crucigrama">
        <h2 className="hoja__titulo">{titulo}</h2>
        <p className="hoja__datos">{t.nombreYCurso}</p>
        <p className="hoja__instruccion">{t.instruccionCrucigrama[dificultad]}</p>
        <Tabla crucigrama={crucigrama} mostrar={primeras} />
        <div className="hoja__pistas">
          {grupos.map((g) => (
            <section key={g.titulo}>
              <h3 className="hoja__pistas-titulo">{g.titulo}</h3>
              <ol className="hoja__pistas-lista">
                {g.indices.map((i) => (
                  <li key={i}>
                    <strong>{crucigrama.colocadas[i].numero}.</strong> {palabras[i].pista}
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      </div>
      <div className="hoja hoja--texto hoja--pauta hoja--crucigrama">
        <h2 className="hoja__titulo">{t.pauta(titulo)}</h2>
        <Tabla crucigrama={crucigrama} mostrar="todo" />
        <div className="hoja__pistas">
          {grupos.map((g) => (
            <section key={g.titulo}>
              <h3 className="hoja__pistas-titulo">{g.titulo}</h3>
              <ol className="hoja__pistas-lista">
                {g.indices.map((i) => (
                  <li key={i}>
                    <strong>{crucigrama.colocadas[i].numero}.</strong> {palabras[i].palabra}
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      </div>
    </>
  )
}
