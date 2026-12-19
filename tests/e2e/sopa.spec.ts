import { expect, test, type Page } from '@playwright/test'

/** Pega las palabras, elige Sopa de letras y espera a que quede guardado. */
async function crearSopa(page: Page, texto: string) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Crear actividad' }).click()
  await page.getByLabel('Pega tu texto aquí').fill(texto)
  await page.getByRole('radio', { name: /^Sopa de letras/ }).check()
  await expect(page.getByRole('status')).toHaveText('Guardado')
}

/** Dónde quedó la palabra en la cuadrícula proyectada: la primera y la última celda. */
async function ubicar(page: Page, palabra: string) {
  return page.evaluate((buscada) => {
    const letras = [...document.querySelectorAll('.sopa__letras text')].map((t) => t.textContent ?? '')
    const n = Math.round(Math.sqrt(letras.length))
    const en = (f: number, c: number) => (f >= 0 && f < n && c >= 0 && c < n ? letras[f * n + c] : '')
    for (let f = 0; f < n; f++)
      for (let c = 0; c < n; c++)
        for (const [df, dc] of [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]]) {
          const leida = [...buscada].map((_, i) => en(f + df * i, c + dc * i)).join('')
          if (leida === buscada) return { desde: [f, c], hasta: [f + df * (buscada.length - 1), c + dc * (buscada.length - 1)] }
        }
    return null
  }, palabra)
}

const celda = (page: Page, [f, c]: number[]) => page.locator(`.sopa__celda[data-fila="${f}"][data-columna="${c}"]`)

test('sopa de letras: se elige a mano, se encuentra tocando la primera y la última letra, y el profe puede mostrar', async ({ page }) => {
  await crearSopa(page, 'fotosíntesis\nraíz\ntallo')
  await expect(page.getByText('3 palabras', { exact: true })).toBeVisible()
  await expect(page.getByText('FOTOSINTESIS')).toBeVisible()
  await page.getByRole('button', { name: 'Proyectar', exact: true }).click()
  await expect(page.locator('.proyeccion-sopa')).toBeVisible()
  await expect(page.getByText('0 de 3 palabras')).toBeVisible()

  const raiz = (await ubicar(page, 'RAIZ'))!
  expect(raiz).not.toBeNull()
  await celda(page, raiz.desde).click()
  await expect(page.locator('.sopa__celda--elegida')).toHaveCount(1)
  await celda(page, raiz.hasta).click()
  await expect(page.getByText('¡Encontraron «raíz»!')).toBeVisible()
  await expect(page.getByText('1 de 3 palabras')).toBeVisible()
  await expect(page.locator('.sopa__marca')).toHaveCount(1)

  // Una línea que no es palabra no marca nada.
  await celda(page, [0, 0]).click()
  await celda(page, [1, 2]).click()
  await expect(page.getByText('Ahí no hay una palabra de la lista.')).toBeVisible()

  await page.keyboard.press('Space')
  await expect(page.getByText('2 de 3 palabras')).toBeVisible()
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByText('1 de 3 palabras')).toBeVisible()
  await page.keyboard.press('3')
  await page.keyboard.press('Space')
  await expect(page.getByText('¡Encontraron todas las palabras!')).toBeVisible()
  await page.getByRole('button', { name: 'Jugar con otra sopa' }).click()
  await expect(page.getByText('0 de 3 palabras')).toBeVisible()
})

test('sopa de letras: también se marca arrastrando de la primera a la última letra', async ({ page }) => {
  await crearSopa(page, 'tallo\nhoja')
  await page.getByRole('button', { name: 'Proyectar', exact: true }).click()
  const tallo = (await ubicar(page, 'TALLO'))!
  const a = (await celda(page, tallo.desde).boundingBox())!
  const b = (await celda(page, tallo.hasta).boundingBox())!
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 5 })
  await page.mouse.up()
  await expect(page.getByText('¡Encontraron «tallo»!')).toBeVisible()
})

test('sopa de letras: la dificultad se elige en el editor y se imprime con su pauta', async ({ page }) => {
  await crearSopa(page, 'raíz\ntallo\nhoja')
  await page.getByLabel('Dificultad').selectOption('dificil')
  await expect(page.getByRole('status')).toHaveText('Guardado')
  await page.getByRole('button', { name: 'Imprimir' }).click()
  await expect(page.locator('.hoja__sopa')).toHaveCount(2)
  await expect(page.getByText('Pueden estar en cualquier dirección, también al revés.')).toBeVisible()
  await expect(page.locator('.hoja__palabras li')).toHaveText(['raíz', 'tallo', 'hoja'])
  // Las 13 letras de las tres palabras (menos si dos se cruzan).
  expect(await page.locator('.hoja__sopa-letra--pauta').count()).toBeGreaterThanOrEqual(9)
})
