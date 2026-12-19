import { expect, test, type Page } from '@playwright/test'

/** Pega las palabras con sus pistas, elige Crucigrama y espera a que quede guardado. */
async function crearCrucigrama(page: Page, texto: string) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Crear actividad' }).click()
  await page.getByLabel('Pega tu texto aquí').fill(texto)
  await page.getByRole('radio', { name: /^Crucigrama/ }).check()
  await expect(page.getByRole('status')).toHaveText('Guardado')
}

const PLANTA = 'raíz = Absorbe el agua del suelo\ntallo = Sostiene a la planta\nhoja = Donde ocurre la fotosíntesis'

test('crucigrama: se elige a mano, se toca una pista para leerla en grande y otra vez para ver la palabra', async ({ page }) => {
  await crearCrucigrama(page, PLANTA)
  await expect(page.getByText('3 palabras', { exact: true })).toBeVisible()
  await expect(page.getByText('→ RAIZ')).toBeVisible()
  await page.getByRole('button', { name: 'Proyectar', exact: true }).click()
  await expect(page.locator('.proyeccion-crucigrama')).toBeVisible()
  await expect(page.getByText('0 de 3 palabras')).toBeVisible()
  // Sin revelar, las casillas están vacías.
  await expect(page.locator('.crucigrama__letra')).toHaveCount(0)

  const pista = page.locator('.crucigrama-pista', { hasText: 'Absorbe el agua del suelo' })
  await pista.click()
  await expect(page.locator('.proyeccion-crucigrama__destacada')).toContainText('4 letras')
  await expect(page.locator('.crucigrama__cuadro--elegido')).toHaveCount(4)
  await pista.click()
  await expect(page.getByText('1 de 3 palabras')).toBeVisible()
  await expect(pista).toHaveClass(/crucigrama-pista--revelada/)
  await expect(page.locator('.crucigrama__letra')).toHaveCount(4)

  // Espacio elige la siguiente y, otra vez, la muestra; ← deshace.
  await page.keyboard.press('Space')
  await page.keyboard.press('Space')
  await expect(page.getByText('2 de 3 palabras')).toBeVisible()
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByText('1 de 3 palabras')).toBeVisible()
  await page.getByRole('button', { name: 'Mostrar todo el crucigrama' }).click()
  await expect(page.getByText('¡Crucigrama completo!')).toBeVisible()
  await page.getByRole('button', { name: 'Jugar con otro orden' }).click()
  await expect(page.getByText('0 de 3 palabras')).toBeVisible()
})

test('crucigrama: tocar una casilla elige su palabra y tocarla otra vez la revela', async ({ page }) => {
  await crearCrucigrama(page, PLANTA)
  await page.getByRole('button', { name: 'Proyectar', exact: true }).click()
  // La última casilla de la cuadrícula es de una sola palabra (nunca está en un cruce al final de ambas).
  const casilla = page.locator('.crucigrama__casilla').last()
  await casilla.click()
  await expect(page.locator('.crucigrama-pista--elegida')).toHaveCount(1)
  await casilla.click()
  await expect(page.getByText('1 de 3 palabras')).toBeVisible()
})

test('crucigrama: en fácil se ve la primera letra y se imprime con su pauta', async ({ page }) => {
  await crearCrucigrama(page, PLANTA)
  await page.getByLabel('Dificultad').selectOption('facil')
  await expect(page.getByRole('status')).toHaveText('Guardado')
  await page.getByRole('button', { name: 'Imprimir' }).click()
  await expect(page.locator('.hoja__crucigrama')).toHaveCount(2)
  await expect(page.getByText('La primera letra de cada palabra ya está escrita.')).toBeVisible()
  await expect(page.getByText('Sostiene a la planta')).toBeVisible()
  await expect(page.locator('.hoja--pauta').getByText('tallo')).toBeVisible()
})

test('crucigrama para escribir: se escriben las letras en cualquier orden y se revisa la palabra', async ({ page }) => {
  await crearCrucigrama(page, PLANTA)
  await page.getByLabel('Dificultad').selectOption('escribir')
  await expect(page.getByRole('status')).toHaveText('Guardado')
  await page.getByRole('button', { name: 'Proyectar', exact: true }).click()

  await page.locator('.crucigrama-pista', { hasText: 'Sostiene a la planta' }).click()
  await expect(page.locator('.crucigrama__cuadro--cursor')).toHaveCount(1)
  // Una letra mal: al completar la palabra, se avisa.
  await page.keyboard.type('TALLA')
  await expect(page.getByText('Hay letras que no corresponden.', { exact: false })).toBeVisible()
  await expect(page.locator('.crucigrama__letra--mala')).toHaveCount(1)
  // Se corrige solo esa letra: la palabra queda bien.
  await page.keyboard.press('Backspace')
  await page.keyboard.type('O')
  await expect(page.getByText('¡Bien! «tallo» está correcta.')).toBeVisible()
  await expect(page.getByText('1 de 3 palabras')).toBeVisible()
})
