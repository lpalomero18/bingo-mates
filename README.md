# 🎱 Bingo de Mates

Bingo para clase de Matemáticas, todo en el navegador (sin servidor ni instalación).

- **Banco de problemas** en JSON (uno por tema/nivel). Fórmulas en LaTeX con KaTeX incluido en local (funciona sin internet).
- **Generador de cartones**: tamaño configurable (filas × columnas), nº de cartones, 1/2/4 por hoja A4, con hueco bajo cada solución para que el alumno anote el nº del problema. Imprimir o guardar PDF desde el navegador.
- **Bombo virtual**: saca los problemas al azar **sin repetir**, con solución oculta/visible y deshacer.
- **Bombo animado en ventana nueva** (`bombo.html`, botón «Abrir bombo animado» en la pestaña Bombo): pantalla completa, bombo girando con redoble de tambores, la bola sale por el tubo y el problema aparece en grande; al sacar otro, el anterior viaja al registro. Teclas: espacio = sacar, R = solución, U = deshacer, M = sonido, F = pantalla completa, +/− = tamaño. Si el navegador bloquea ventanas emergentes, permítelas para el sitio.
- **Números de bola**: cada problema tiene un número fijo en la partida (su posición en el banco seleccionado) y las bolas salen con esos números en orden aleatorio, como en un bingo real. El alumno anota en el hueco de su cartón el número de la bola del problema que ha resuelto.
- **Comprobador**: introduces el nº de cartón y dice si hay línea o bingo, enseñando el nº con que salió cada solución.
- **Hoja del profesor** con la clave completa en el orden del bombo. La partida se guarda sola en el navegador y se puede exportar/importar.

## Uso
Abre `index.html` (doble clic) o publica el repositorio con GitHub Pages. Flujo: 1 Banco → 2 Cartones → imprimir → 3 Bombo → 4 Comprobar.

## Formato del banco (`banks/*.json`)
```json
{
  "nombre": "Derivadas — CCSS II",
  "descripcion": "texto opcional",
  "problemas": [
    { "tema": "Derivadas", "subtema": "Regla de la cadena", "nivel": 2,
      "enunciado": "Deriva $f(x)=(3x+1)^5$.", "solucion": "$15(3x+1)^4$" }
  ]
}
```
- Las fórmulas van entre `$...$` (LaTeX). `nivel` es un número (1, 2, 3…); `subtema` y `nivel` sirven de filtro.
- **Las soluciones deben ser todas distintas** dentro del banco (la app avisa si no).
- Tras añadir o editar un JSON en `banks/`, ejecuta `node build-banks.mjs` (genera `banks/banks.js`, que es lo que lee la app al abrirla con doble clic). También puedes cargar cualquier JSON al vuelo desde la pestaña «Banco».

## Banco incluido
`banks/derivadas.json`: 55 problemas de derivadas (reglas básicas, cadena, producto y cociente, derivada en un punto), nivel 1–3. Se genera y **verifica con sympy** (derivada y unicidad de soluciones) con `python3 tools/gen_derivadas.py`.

KaTeX 0.16 (MIT) en `vendor/katex`.
