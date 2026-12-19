import { describe, expect, it } from 'vitest'
import { PAGINAS_INFORMACION, hashDe, leerRuta } from '../../src/navegacion.ts'

describe('páginas de información', () => {
  it.each(PAGINAS_INFORMACION)('#/%s abre su página y vuelve al mismo enlace', (pagina) => {
    const ruta = leerRuta(`#/${pagina}`)
    expect(ruta).toEqual({ pantalla: 'informacion', pagina })
    expect(hashDe(ruta)).toBe(`#/${pagina}`)
  })

  it('una página que no existe lleva al inicio', () => {
    expect(leerRuta('#/condiciones')).toEqual({ pantalla: 'inicio' })
  })
})
