import { useEffect, useRef, type RefObject } from 'react'
import { textos } from '../i18n/es-CL.ts'
import type { PaginaInformacion } from '../navegacion.ts'

/** Forma común de Privacidad, Términos de uso y Quiénes somos. */
interface PaginaDeTexto {
  readonly titulo: string
  readonly introduccion: string
  readonly actualizado: string
  readonly secciones: readonly {
    readonly titulo: string
    readonly parrafos: readonly string[]
    readonly lista: readonly string[]
  }[]
}

interface PaginaDePlanes {
  readonly titulo: string
  readonly introduccion: string
  readonly aviso: string
  readonly planes: readonly {
    readonly nombre: string
    readonly precio: string
    readonly periodo: string
    readonly incluye: readonly string[]
  }[]
  readonly colegios: { readonly titulo: string; readonly parrafos: readonly string[] }
}

/** Páginas que se abren desde el pie: quiénes somos, planes, privacidad y términos de uso. */
export function Informacion({ pagina }: { pagina: PaginaInformacion }) {
  const titulo = useRef<HTMLHeadingElement>(null)

  // Al pasar de una página del pie a otra, el foco va al nuevo título (la app solo lo hace al cambiar de pantalla).
  const paginaAnterior = useRef(pagina)
  useEffect(() => {
    if (paginaAnterior.current === pagina) return
    paginaAnterior.current = pagina
    titulo.current?.focus()
  }, [pagina])

  if (pagina === 'planes') return <Planes titulo={titulo} />

  const contenido: PaginaDeTexto = textos.informacion.paginas[pagina]
  return (
    <article className="informacion">
      <h1 ref={titulo} tabIndex={-1}>
        {contenido.titulo}
      </h1>
      <p className="informacion__introduccion">{contenido.introduccion}</p>
      {contenido.secciones.map((seccion) => (
        <section key={seccion.titulo} className="informacion__seccion">
          <h2>{seccion.titulo}</h2>
          {seccion.parrafos.map((parrafo) => (
            <p key={parrafo}>{parrafo}</p>
          ))}
          {seccion.lista.length > 0 && (
            <ul className="informacion__lista">
              {seccion.lista.map((elemento) => (
                <li key={elemento}>{elemento}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
      <p className="informacion__fecha">{textos.informacion.actualizado(contenido.actualizado)}</p>
    </article>
  )
}

function Planes({ titulo }: { titulo: RefObject<HTMLHeadingElement | null> }) {
  const contenido: PaginaDePlanes = textos.informacion.planes
  return (
    <article className="informacion">
      <h1 ref={titulo} tabIndex={-1}>
        {contenido.titulo}
      </h1>
      <p className="informacion__introduccion">{contenido.introduccion}</p>
      <p className="informacion__aviso">{contenido.aviso}</p>
      <ul className="planes">
        {contenido.planes.map((plan) => (
          <li key={plan.nombre} className="plan">
            <h2 className="plan__nombre">{plan.nombre}</h2>
            <p className="plan__precio">
              <span className="plan__monto">{plan.precio}</span> <span className="plan__periodo">{plan.periodo}</span>
            </p>
            <ul className="plan__incluye">
              {plan.incluye.map((elemento) => (
                <li key={elemento}>{elemento}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <section className="informacion__seccion">
        <h2>{contenido.colegios.titulo}</h2>
        {contenido.colegios.parrafos.map((parrafo) => (
          <p key={parrafo}>{parrafo}</p>
        ))}
      </section>
    </article>
  )
}
