# Bloques didácticos — contexto del proyecto

Este archivo lo lee Claude Code al comenzar cada sesión. Resume qué se construye, para quién y con qué reglas.

## Qué es

Aplicación web para que profesores chilenos creen **bloques didácticos vacíos** (ruleta, selección múltiple, parejas, términos pareados, verdadero o falso, ordenar, clasificar, tarjetas, completar la frase, rosco de letras, ¿quién soy?, sopa de letras y crucigrama) y los **proyecten en la sala** con un data o una pizarra interactiva. El marcador por equipos y el temporizador acompañan a cualquier bloque.

- La aplicación **no entrega contenido**: el profesor pone el suyo.
- La forma principal de crear un bloque es **pegar texto plano** (una lista, preguntas copiadas de Word o de ChatGPT) y que el bloque se arme solo.

## Para quién

- Docentes de 5° a 8° básico en Chile (unos 86 mil), con foco en quienes **no se llevan bien con la tecnología**.
- Edad promedio de 43 años. Solo 6,5% tiene formación en inglés.
- Muchos usan notebooks antiguos, proyectores de baja resolución y salas sin buen wifi.
- El profesor paga de su bolsillo. Si una pantalla necesita explicación, está mal diseñada.

## Reglas no negociables

1. **Todo en español de Chile.** Nada de inglés ni "spanglish" en la interfaz, mensajes de error, nombres de botones o archivos que vea el usuario.
   - Usar vocabulario escolar chileno: "curso", "asignatura", "OA" (Objetivo de Aprendizaje), "profe".
   - Todos los textos visibles viven en `src/i18n/es-CL.ts`; nunca escribirlos directo en los componentes.
2. **Funciona sin internet.** La aplicación es una PWA (Progressive Web App, aplicación web progresiva): después de abrirse una vez queda guardada en el navegador y sigue funcionando sin conexión.
3. **Los datos viven en el computador del profesor.**
   - Se guardan en IndexedDB, la base de datos interna del navegador.
   - No hay servidor propio en el piloto.
   - **Nunca** enviar a ningún servidor nombres de estudiantes ni el contenido de los bloques.
4. **Pensada para proyectar.**
   - Letra grande y alto contraste; debe leerse desde el fondo de una sala con un proyector de baja luz.
   - Debe verse bien en 1024×768 píxeles y en formato 4:3 y 16:9.
   - Botones de al menos 48×48 píxeles, para pizarra táctil.
   - No depender de pasar el mouse por encima (hover) ni del clic derecho.
   - En el celular (hasta 600 px de ancho o 500 px de alto) nada se desplaza hacia el lado y el editor se divide en pasos (texto, actividad, proyectar).
   - Ningún cuadro tiene su propia barra de desplazamiento: todo se lee de una vez (a lo más se desplaza la página).
5. **Control con teclado.** En modo proyección:
   - Flechas y barra espaciadora para avanzar, compatibles con controles de presentación inalámbricos.
   - Esc para salir.
   - F o el botón de pantalla completa.
6. **A prueba de errores.**
   - Guardado automático.
   - Deshacer siempre visible.
   - Confirmar antes de borrar.
   - Nunca perder el trabajo del profesor.
7. **Sin cuenta para empezar.** Abrir, crear y proyectar sin registrarse.
8. **Sin animaciones decorativas.** La evidencia muestra que distraen y reducen el aprendizaje. Solo animaciones funcionales, como el giro de la ruleta o voltear una tarjeta.
9. **Liviana.** Debe abrir rápido en un notebook viejo con Chrome desactualizado. Evitar dependencias pesadas.

## Tecnología

| Pieza | Elección | Para qué |
| --- | --- | --- |
| Lenguaje | TypeScript | JavaScript con tipos; detecta errores antes de ejecutar |
| Interfaz | React | Biblioteca para construir la interfaz por componentes |
| Empaquetador | Vite | Prepara el código para el navegador; genera un sitio estático |
| Modo sin internet | `vite-plugin-pwa` | Genera el *service worker*, el programa que guarda la app en el navegador |
| Almacenamiento | Dexie (sobre IndexedDB) | Guardar bloques en el computador del profesor |
| Estilos | CSS con variables (sin framework pesado) | Control total de tamaños y contraste para proyectar |
| Pruebas unitarias | Vitest | Probar funciones aisladas, sobre todo el lector de texto |
| Pruebas de punta a punta | Playwright | Simular a un profesor usando la app con clics reales |
| Publicación | Vercel | Publica el sitio desde GitHub; cada cambio genera un enlace de prueba |

Se eligió Vite en vez de Next.js porque la app es un sitio estático que funciona sin servidor. Así el modo sin internet es más simple.

## Estructura de carpetas

```
src/
  i18n/es-CL.ts        textos visibles en español
  parser/              lector de texto pegado -> bloque
  blocks/
    ruleta/            editor + vista de proyección
    preguntas/         selección múltiple (y verdadero o falso, que reutiliza su proyección)
    parejas/           memorice
    pareados/          términos pareados: unir cada concepto con su definición
    ordenar/
    clasificar/
    tarjetas/          una tarjeta a la vez, se voltea
    completar/         completar la frase
    rosco/             el rosco de letras
    quien-soy/         pistas de a una
    sopa/              sopa de letras: la cuadrícula, marcar palabras y la hoja para imprimir
    crucigrama/        crucigrama: cruzar las palabras, numerarlas, revelar y la hoja para imprimir
    marcador/
    temporizador/
  storage/             Dexie: guardar, listar, exportar, importar
  projection/          modo pantalla completa y atajos de teclado
  ai-bridge/           crear con IA: lee la guía que sube el profe, pide actividades y lee la respuesta
  ui/                  componentes comunes (botones, diálogos, deshacer)
tests/
  unit/                Vitest
  e2e/                 Playwright
```

## Modelo de datos

```ts
type BlockType =
  | "ruleta" | "preguntas" | "parejas" | "terminos-pareados" | "verdadero-falso" | "ordenar" | "clasificar"
  | "tarjetas" | "completar" | "rosco" | "quien-soy" | "sopa" | "crucigrama"
  | "marcador" | "temporizador";

interface Block {
  id: string;            // identificador único
  type: BlockType;
  title: string;         // ej. "Fracciones 6°B"
  items: unknown;        // contenido según el tipo (ver parser)
  config: unknown;       // opciones según el tipo (ej. eliminar al salir)
  texto?: string;        // texto tal como lo pegó el profe; de aquí salen los items
  course?: string;       // "6° básico"
  subject?: string;      // "Matemática"
  oa?: string;           // "OA 5"
  createdAt: number;
  updatedAt: number;
  schemaVersion: 1;      // para migrar datos si el formato cambia
}
```

El marcador y el temporizador no son bloques: acompañan a cualquier proyección. Sus equipos, puntos y la última duración del temporizador se guardan en la tabla `ajustes` de IndexedDB (clave → valor), no dentro de una actividad.

Para pasar actividades entre computadores (`src/storage/intercambio.ts`):
- **Archivo** `.json` con `{ aplicacion: "DidactiPrendo", formato: 1, actividades: Block[] }`. Importar nunca reemplaza: lo igual no se repite y lo distinto entra como copia.
- **Enlace** `#/recibir/<datos>`: tipo, nombre, texto y opciones, comprimidos y en base64url (los items se vuelven a leer del texto). Va después del `#`, así que nunca llega a un servidor.

## Formato de texto que entiende el lector

- **Lista simple** (ruleta, sorteo): una línea = un elemento. Se ignoran líneas vacías, viñetas (`-`, `•`, `1.`) y espacios sobrantes.
- **Preguntas**:
  ```
  ¿Cuánto es 1/2 + 1/4?
  a) 2/6
  *b) 3/4
  c) 1/8
  ```
  - La pregunta termina en `?` o es la línea que viene antes de las alternativas.
  - La alternativa correcta lleva `*` al inicio.
  - Las preguntas se separan con una línea vacía.
- **Parejas** (memorice): `palabra = definición`, una pareja por línea. También sirven `|`, `→`, `:` o dos columnas de Word o Excel.
- **Términos pareados**: el mismo formato que Parejas (`concepto | definición`, `=` o una tabla de dos columnas de Docs, Word, Excel o ChatGPT). Se proyecta distinto: conceptos numerados a la izquierda, definiciones desordenadas a la derecha, y se une cada concepto con la suya. La fila de títulos ("Concepto | Definición") se ignora. Si las definiciones son frases (5 palabras o más en promedio), el lector sugiere Términos pareados en vez de Parejas.
- **Verdadero o falso**: una afirmación por línea con `(V)` o `(F)` al final (también `V)` al inicio, o una línea `Respuesta: F` debajo).
- **Ordenar**: un elemento por línea, **en el orden correcto**; la app los desordena al proyectar. Si vienen numerados, se respeta el número.
- **Clasificar**: cada categoría termina en dos puntos y lleva sus elementos, en la misma línea separados por comas o debajo:
  ```
  Mamíferos: perro, ballena, murciélago
  Aves:
  - cóndor
  - pingüino
  ```
  También sirve una tabla con una columna por categoría.
- **Tarjetas**: igual que parejas, `lo de adelante = lo de atrás`, una por línea.
- **Completar la frase**: una frase (o párrafo) por línea, con las palabras que faltan entre corchetes:
  `La [fotosíntesis] ocurre en las [hojas].`
- **Rosco de letras**: una letra por línea, `A: definición = palabra`.
  - También `Con la A:`, `Contiene la X:`, `… Respuesta: palabra` o una tabla `Letra | Definición | Palabra`.
  - Sin letra, la saca de la palabra (el lado más corto). El rosco queda en orden alfabético, con la Ñ después de la N.
- **¿Quién soy?**: la respuesta en la primera línea y debajo las pistas, de la más difícil a la más fácil; una línea vacía entre adivinanzas. También sirve una línea `Respuesta: …` (como lo escribe ChatGPT).
- **Sopa de letras**: una palabra por línea (o separadas por comas). En la cuadrícula van en mayúsculas, sin tildes ni espacios ("sistema solar" → SISTEMASOLAR); la Ñ se mantiene. De 3 a 15 letras; avisa sobre 15 palabras.
  - Dificultad en las opciones: fácil (hacia el lado y hacia abajo), media (también en diagonal, la inicial) y difícil (también al revés).
  - La cuadrícula sale de una semilla calculada con las palabras y la dificultad: la proyección y la hoja impresa muestran la misma sopa.
- **Crucigrama**: `palabra = pista`, una por línea (también `|`, `:` o una tabla de dos columnas; la fila de títulos "Palabra | Pista" se ignora). La respuesta es el lado más corto, así que `Pista: palabra` también sirve. Las letras van como en la sopa (mayúsculas, sin tildes ni espacios, con Ñ); de 2 a 15 letras; avisa sobre 12 palabras, si una palabra no comparte letras con las demás (queda aparte, sin cruzarse) o si la pista dice la respuesta.
  - La app cruza las palabras sola: prueba varios órdenes con una semilla calculada con las palabras y se queda con la cuadrícula de letra más grande. La proyección (al abrirla) y la hoja impresa muestran el mismo crucigrama; "Jugar con otro orden" arma otro.
  - Dificultad en las opciones: normal (casillas vacías), fácil (con la primera letra de cada palabra) o para escribir: se toca una casilla y se escriben las letras con el teclado (un cuadro de texto escondido, para que la pantalla táctil abra el suyo), en cualquier orden; al completar la palabra se marca bien o se muestran las letras que no calzan.
- El lector **nunca sugiere Ordenar, Tarjetas, Sopa de letras ni Crucigrama** (se ven igual que una lista para la ruleta o que las parejas): el profe los elige.
- Debe tolerar texto copiado de Word, Google Docs, Excel (tabulaciones) y ChatGPT (negritas `**`, numeración, títulos).
- Ante una duda, el lector **sugiere** un tipo de bloque y muestra una vista previa; nunca falla en silencio.

## Comandos

```
npm run dev        servidor local de desarrollo
npm run build      genera el sitio estático
npm run test       pruebas unitarias (Vitest)
npm run test:e2e   pruebas de punta a punta (Playwright)
```

## Cómo trabajar en este repo

- Cada fase del `PLAN.md` termina con pruebas que pasan y un despliegue de prueba en Vercel.
- Antes de dar algo por terminado, revisarlo con la ventana del navegador en 1024×768 y solo con teclado.
- Cambios pequeños, un commit por tarea.
- Si una decisión choca con las reglas no negociables, preguntar antes de seguir.

## Estado del ramo para el widget del celular

Este proyecto es del ramo **Dirección de Empresas**. Su avance se publica en `estado-direccion-de-empresas.md` (raíz del repo) para un widget del celular.

- **Cuándo actualizarlo:** cada vez que cambie el avance (se termina un paso de una entrega, aparece una fecha o una evaluación nueva). Después de actualizarlo, subirlo a Google Drive con el conector de Google Drive (no con rclone):
  1. Buscar la carpeta "Estado ramos" en Mi unidad. Si no existe, crearla ahí. Si hay más de una, usar la más antigua (hoy, id `1_wBuTB2s4m9NBA6N2pd1DoCwUymjhOOE`).
  2. Buscar `estado-direccion-de-empresas.md` en la carpeta (sin contar la papelera; hoy, id `1NWwqueDDCQmVI4xMSx6S3n7T_QrHLQ5E`). El conector no puede cambiar el contenido de un archivo (`update_file` solo cambia metadatos y no hay `upload_file_revision`). Por eso: crear el nuevo con `create_file` (`parentId` de la carpeta, `contentMimeType: text/markdown`, `disableConversionToGoogleType: true`) y después mandar el viejo a la papelera con `trash_file`. El id cambia; anotar el nuevo aquí.
  3. Nunca dejar dos archivos con el mismo nombre: buscar antes de crear y comprobar después que queda uno solo y que su `fileSize` es igual a `wc -c` del archivo local.
- **Contenido:** SOLO un bloque ```json con esta forma:
  ```json
  {
    "ramo": "máx. 28 caracteres",
    "actualizado": "AAAA-MM-DDTHH:MM:SS-03:00",
    "avance": 0,
    "falta": "lo más importante que falta, máx. 60 caracteres",
    "evaluaciones": [
      {
        "nombre": "máx. 30 caracteres",
        "tipo": "prueba | control | lab | tarea | proyecto | examen",
        "fecha": "AAAA-MM-DD o null",
        "rendida": false,
        "avance": 0,
        "pasos": [{"paso": "…", "listo": true}],
        "falta": "máx. 50 caracteres"
      }
    ]
  }
  ```
- **Reglas:**
  - Todas las evaluaciones del semestre, ordenadas por fecha (las `null` al final). Las rendidas van con `"rendida": true` y `"avance": 100`.
  - Avance de una evaluación = pasos listos / pasos totales × 100, redondeado. Pasos = entregables reales de su preparación (máx. 6).
  - La app no es una evaluación aparte: va implícita en cada entrega (mercado 30%, técnico 30%, legal y financiero 40%). Las fases de `PLAN.md` no se cuentan como evaluación.
  - Avance del ramo = promedio del avance de sus evaluaciones.
  - Solo datos que estén en el repo o en el calendario: no inventar fechas ni evaluaciones; si no se sabe, `null`.
  - Nada de notas, contraseñas, datos de compañeros ni nada privado: solo avance de estudio.
