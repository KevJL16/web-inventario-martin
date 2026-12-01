// ============================================================================
// DATOS DE LOS GRÁFICOS DE TENDENCIA DEL DASHBOARD
// Funciones puras: reciben los movimientos y productos que ya carga la app
// (GET /api/movimientos y /api/productos) y devuelven las series de cada gráfico.
// Solo usan datos que el sistema guarda: no hay cifras estimadas ni inventadas.
// ============================================================================

// Tipos de movimiento que suman o restan stock
export const TIPOS_ENTRADA = Object.freeze(['ENTRADA_COMPRA', 'AJUSTE_POSITIVO']);
export const TIPOS_PERDIDA = Object.freeze(['MERMA', 'AJUSTE_NEGATIVO']);
export const TIPO_VENTA = 'SALIDA_VENTA';

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MAX_CATEGORIAS = 5;

const claveMes = (fecha) => `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}`;
const aNumero = (valor) => Number(valor) || 0;
const redondear2 = (n) => Math.round(n * 100) / 100;

/** Fecha válida del movimiento o null (las fechas vienen como texto ISO desde la API). */
function fechaDe(movimiento) {
  if (!movimiento?.fecha) return null;
  const fecha = new Date(movimiento.fecha);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

/**
 * Los últimos `cantidad` meses calendario, del más antiguo al actual.
 * Cada mes: { clave: '2026-11', etiqueta: 'nov 26' }.
 */
export function ultimosMeses(cantidad = 6, hoy = new Date()) {
  const meses = [];
  for (let i = cantidad - 1; i >= 0; i--) {
    const fecha = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
    meses.push({ clave: claveMes(fecha), etiqueta: `${MESES_CORTOS[fecha.getMonth()]} ${String(fecha.getFullYear()).slice(2)}` });
  }
  return meses;
}

// Recorre los movimientos que caen en los meses indicados y acumula con `sumar`
function acumularPorMes(movimientos, meses, inicial, sumar) {
  const porClave = new Map(meses.map((m) => [m.clave, { mes: m.etiqueta, clave: m.clave, ...inicial }]));
  for (const mov of movimientos || []) {
    const fecha = fechaDe(mov);
    const fila = fecha && porClave.get(claveMes(fecha));
    if (fila) sumar(fila, mov);
  }
  return meses.map((m) => porClave.get(m.clave));
}

/** Unidades que entraron, se vendieron y se perdieron (mermas y ajustes negativos) por mes. */
export function movimientosPorMes(movimientos, meses = ultimosMeses()) {
  return acumularPorMes(movimientos, meses, { entradas: 0, ventas: 0, perdidas: 0 }, (fila, mov) => {
    const cantidad = aNumero(mov.cantidad);
    if (TIPOS_ENTRADA.includes(mov.tipo)) fila.entradas += cantidad;
    else if (mov.tipo === TIPO_VENTA) fila.ventas += cantidad;
    else if (TIPOS_PERDIDA.includes(mov.tipo)) fila.perdidas += cantidad;
  });
}

/** Importe vendido (S/) y unidades vendidas por mes. */
export function ventasPorMes(movimientos, meses = ultimosMeses()) {
  return acumularPorMes(movimientos, meses, { soles: 0, unidades: 0 }, (fila, mov) => {
    if (mov.tipo !== TIPO_VENTA) return;
    fila.soles = redondear2(fila.soles + aNumero(mov.total));
    fila.unidades += aNumero(mov.cantidad);
  });
}

/** Costo (S/) y unidades perdidas por mermas y ajustes negativos, por mes. */
export function perdidasPorMes(movimientos, meses = ultimosMeses()) {
  return acumularPorMes(movimientos, meses, { soles: 0, unidades: 0, registros: 0 }, (fila, mov) => {
    if (!TIPOS_PERDIDA.includes(mov.tipo)) return;
    fila.soles = redondear2(fila.soles + aNumero(mov.total));
    fila.unidades += aNumero(mov.cantidad);
    fila.registros += 1;
  });
}

/**
 * Importe vendido por categoría de producto dentro de los meses indicados.
 * Devuelve las 5 categorías con más ventas y el resto agrupado en «Otras».
 */
export function ventasPorCategoria(movimientos, productos, meses = ultimosMeses()) {
  const claves = new Set(meses.map((m) => m.clave));
  const categoriaDe = new Map((productos || []).map((p) => [p.id, p.categoriaNombre || 'Sin categoría']));
  const porCategoria = new Map();

  for (const mov of movimientos || []) {
    if (mov.tipo !== TIPO_VENTA) continue;
    const fecha = fechaDe(mov);
    if (!fecha || !claves.has(claveMes(fecha))) continue;
    const nombre = categoriaDe.get(mov.productoId) || 'Sin categoría';
    porCategoria.set(nombre, redondear2((porCategoria.get(nombre) || 0) + aNumero(mov.total)));
  }

  const ordenadas = [...porCategoria.entries()]
    .map(([nombre, soles]) => ({ nombre, soles }))
    .filter((c) => c.soles > 0)
    .sort((a, b) => b.soles - a.soles || a.nombre.localeCompare(b.nombre, 'es'));

  const principales = ordenadas.slice(0, MAX_CATEGORIAS);
  const resto = ordenadas.slice(MAX_CATEGORIAS);
  if (resto.length > 0) {
    principales.push({ nombre: `Otras (${resto.length})`, soles: redondear2(resto.reduce((s, c) => s + c.soles, 0)), otras: true });
  }
  const total = redondear2(principales.reduce((s, c) => s + c.soles, 0));
  return { categorias: principales.map((c) => ({ ...c, porcentaje: total > 0 ? (c.soles / total) * 100 : 0 })), total };
}

/** Suma de una propiedad numérica en una serie mensual. */
export const totalSerie = (serie, propiedad) => redondear2((serie || []).reduce((s, fila) => s + aNumero(fila[propiedad]), 0));
