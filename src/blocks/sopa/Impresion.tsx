import { textos } from '../../i18n/es-CL.ts'
import type { PalabraSopa } from '../../parser/tipos.ts'
import { celdasDe, type Dificultad, type Sopa } from './logica.ts'

const t = textos.imprimir

function Tabla({ sopa, resaltadas }: { sopa: Sopa; resaltadas?: Set<string> }) {
  return (
    <table className="hoja__sopa" style={{ ['--sopa-tamano' as string]: sopa.tamano }}>
      <tbody>
        {sopa.filas.map((fila, f) => (
          <tr key={f}>
            {fila.map((letra, c) => (
              <td key={c} className={resaltadas?.has(`${f},${c}`) ? 'hoja__sopa-letra--pauta' : undefined}>
                {letra}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** La sopa para resolver en papel y, en una hoja aparte, la pauta con las palabras marcadas. */
export function SopaEnPapel({
  titulo,
  palabras,
  sopa,
  dificultad,
}: {
  titulo: string
  palabras: PalabraSopa[]
  sopa: Sopa
  dificultad: Dificultad
}) {
  const resaltadas = new Set(sopa.ubicaciones.flatMap((u) => celdasDe(u).map((c) => `${c.fila},${c.columna}`)))
  return (
    <>
      <div className="hoja hoja--texto hoja--sopa">
        <h2 className="hoja__titulo">{titulo}</h2>
        <p className="hoja__datos">{t.nombreYCurso}</p>
        <p className="hoja__instruccion">{t.instruccionSopa[dificultad]}</p>
        <Tabla sopa={sopa} />
        <ul className="hoja__palabras">
          {palabras.map((p, i) => (
            <li key={i}>{p.texto}</li>
          ))}
        </ul>
      </div>
      <div className="hoja hoja--texto hoja--pauta hoja--sopa">
        <h2 className="hoja__titulo">{t.pauta(titulo)}</h2>
        <Tabla sopa={sopa} resaltadas={resaltadas} />
      </div>
    </>
  )
}
