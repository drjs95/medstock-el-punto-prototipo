# MedStock El Punto · Prototipo navegable

Prototipo navegable y funcional de las 7 pantallas (mockups) del software de almacenamiento e inventario interno para la empresa **El Punto**, desarrollado por **Grupo GB** para la asignatura Metodología de desarrollo ágil.

**Abrir el prototipo:** https://drjs95.github.io/medstock-el-punto-prototipo/

## Pantallas

| N° | Pantalla | Plataforma | Requisitos |
|---|---|---|---|
| 1 | Panel general | Web (Jefe de Bodega) | RF1, RF4, RF6, RNF2 |
| 2 | Mapa 2D de bodega | Web | RF5 |
| 3 | Registro de insumo | Web | RF3, integridad de datos |
| 4 | Inicio | App móvil (Operario) | RNF2, RNF3, usabilidad |
| 5 | Escaneo | App móvil | RF6, RNF1 |
| 6 | Salida FIFO | App móvil | RF1, RF2 |
| 7 | Escaneo duplicado | App móvil | Integridad de datos |

## Cómo probarlo

1. **Registro de insumo (web):** completa los 6 datos obligatorios y guarda. El lote queda pendiente de entrada.
2. **Escaneo (app):** escanea o escribe la etiqueta `código|lote` (por ejemplo `7801234500219|L-2026-035`) y presiona *Confirmar entrada*: se suma al stock.
3. **Escaneo duplicado (app):** vuelve a escanear la misma etiqueta: aparece la alerta visual y sonora y no se suma al stock.
4. **Salida FIFO (app):** elige el producto y las unidades; escanea los lotes en el orden indicado. Un lote fuera de orden o vencido es rechazado.
5. **Mapa 2D (web):** haz clic en un estante para ver sus niveles; la búsqueda superior ubica un producto en el mapa.

Los datos se guardan en el navegador (localStorage) y se respaldan automáticamente cada 1 hora. *Reiniciar datos de demostración* vuelve al estado inicial.

## Tecnología

HTML, CSS y JavaScript sin dependencias. Prueba de reglas de negocio: `node test/logica.test.js`.
