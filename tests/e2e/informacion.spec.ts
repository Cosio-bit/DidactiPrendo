import { expect, test } from '@playwright/test'

test('el pie del inicio avisa la versión de prueba y lleva a las páginas de información', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('DidactiPrendo está en versión de prueba y es gratis.')).toBeVisible()
  const pie = page.getByRole('navigation', { name: 'Información sobre DidactiPrendo' })
  await expect(pie.getByRole('link')).toHaveText(['Quiénes somos', 'Planes', 'Privacidad', 'Términos de uso'])

  for (const enlace of await pie.getByRole('link').all()) {
    const caja = (await enlace.boundingBox())!
    expect(caja.height).toBeGreaterThanOrEqual(48)
  }

  await pie.getByRole('link', { name: 'Privacidad' }).click()
  await expect(page).toHaveURL(/#\/privacidad$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Privacidad' })).toBeFocused()
  await expect(page.getByRole('heading', { name: 'Cuando usas Crear con IA' })).toBeVisible()

  // De una página del pie a otra, el foco va al nuevo título.
  await page.getByRole('navigation', { name: 'Información sobre DidactiPrendo' }).getByRole('link', { name: 'Términos de uso' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Términos de uso' })).toBeFocused()

  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Privacidad' })).toBeVisible()
})

test('los planes muestran los tres precios de referencia y que todavía no se puede pagar', async ({ page }) => {
  await page.goto('/#/planes')
  await expect(page.getByText('Todavía no se puede pagar.')).toBeVisible()
  await expect(page.locator('.plan__nombre')).toHaveText(['Gratis', 'Profe Premium', 'Plan Colegio'])
  await expect(page.locator('.plan__monto')).toHaveText(['$0', '$3.990', '$36.000'])
  await expect(page.getByRole('heading', { name: 'Para colegios' })).toBeVisible()
})

test('las páginas de información caben en 1024×768 sin barra horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  for (const pagina of ['quienes-somos', 'planes', 'privacidad', 'terminos']) {
    await page.goto(`/#/${pagina}`)
    await expect(page.locator('h1')).toBeVisible()
    const ancho = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(ancho).toBeLessThanOrEqual(1024)
  }
})
