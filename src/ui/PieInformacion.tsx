import type { MouseEvent } from 'react'
import { textos } from '../i18n/es-CL.ts'
import { PAGINAS_INFORMACION, hashDe, irA, type PaginaInformacion } from '../navegacion.ts'

/** Al final del inicio y de las páginas de información: aviso de versión de prueba y enlaces a las páginas de información. */
export function PieInformacion() {
  const abrir = (pagina: PaginaInformacion) => (evento: MouseEvent<HTMLAnchorElement>) => {
    evento.preventDefault()
    irA({ pantalla: 'informacion', pagina })
  }
  return (
    <div className="pie-informacion">
      <p className="pie-informacion__prueba">{textos.informacion.pie.versionPrueba}</p>
      <nav aria-label={textos.informacion.pie.navegacion}>
        <ul className="pie-informacion__enlaces">
          {PAGINAS_INFORMACION.map((pagina) => (
            <li key={pagina}>
              <a
                className="pie-informacion__enlace"
                href={hashDe({ pantalla: 'informacion', pagina })}
                onClick={abrir(pagina)}
              >
                {textos.informacion.pie.enlaces[pagina]}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
