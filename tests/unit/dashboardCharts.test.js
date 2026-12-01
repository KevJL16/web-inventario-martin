import { describe, it, expect } from 'vitest';
import {
  ultimosMeses, movimientosPorMes, ventasPorMes, perdidasPorMes, ventasPorCategoria, totalSerie
} from '../../src/utils/dashboardCharts.js';

// Fecha fija: 15 de noviembre de 2026, hora local
const HOY = new Date(2026, 10, 15, 12, 0, 0);
const MESES = ultimosMeses(6, HOY);
const fecha = (anio, mes, dia = 10) => new Date(anio, mes - 1, dia, 10, 0, 0).toISOString();

const productos = [
  { id: 1, categoriaNombre: 'Melamina' },
  { id: 2, categoriaNombre: 'Drywall' },
  { id: 3, categoriaNombre: 'Pisos' }
];

const movimientos = [
  { productoId: 1, tipo: 'SALIDA_VENTA', cantidad: 2, total: 300, fecha: fecha(2026, 11) },
  { productoId: 2, tipo: 'SALIDA_VENTA', cantidad: 5, total: 100.55, fecha: fecha(2026, 11) },
  { productoId: 1, tipo: 'SALIDA_VENTA', cantidad: 1, total: 150, fecha: fecha(2026, 9) },
  { productoId: 1, tipo: 'ENTRADA_COMPRA', cantidad: 20, total: 2000, fecha: fecha(2026, 10) },
  { productoId: 3, tipo: 'AJUSTE_POSITIVO', cantidad: 3, total: 90, fecha: fecha(2026, 10) },
  { productoId: 2, tipo: 'MERMA', cantidad: 4, total: 60.1, fecha: fecha(2026, 11) },
  { productoId: 3, tipo: 'AJUSTE_NEGATIVO', cantidad: 1, total: 30, fecha: fecha(2026, 8) },
  { productoId: 1, tipo: 'TRASLADO', cantidad: 9, total: 900, fecha: fecha(2026, 11) },
  // Fuera de rango: abril de 2026 y fecha inválida
  { productoId: 1, tipo: 'SALIDA_VENTA', cantidad: 50, total: 5000, fecha: fecha(2026, 4) },
  { productoId: 1, tipo: 'SALIDA_VENTA', cantidad: 50, total: 5000, fecha: 'no es fecha' }
];

describe('Gráficos del dashboard: meses', () => {
  it('devuelve los últimos 6 meses en orden, terminando en el mes actual', () => {
    expect(MESES.map((m) => m.clave)).toEqual(['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']);
    expect(MESES[5].etiqueta).toBe('nov 26');
  });

  it('cruza el cambio de año', () => {
    const meses = ultimosMeses(3, new Date(2027, 0, 5));
    expect(meses.map((m) => m.clave)).toEqual(['2026-11', '2026-12', '2027-01']);
  });
});

describe('Gráficos del dashboard: series mensuales', () => {
  it('clasifica entradas, ventas y pérdidas por mes e ignora traslados y fechas fuera de rango', () => {
    const serie = movimientosPorMes(movimientos, MESES);
    const nov = serie.find((f) => f.clave === '2026-11');
    const oct = serie.find((f) => f.clave === '2026-10');
    const ago = serie.find((f) => f.clave === '2026-08');
    expect(nov).toMatchObject({ entradas: 0, ventas: 7, perdidas: 4 });
    expect(oct).toMatchObject({ entradas: 23, ventas: 0, perdidas: 0 });
    expect(ago).toMatchObject({ perdidas: 1 });
    expect(serie).toHaveLength(6);
  });

  it('suma el importe vendido por mes con dos decimales', () => {
    const serie = ventasPorMes(movimientos, MESES);
    expect(serie.find((f) => f.clave === '2026-11')).toMatchObject({ soles: 400.55, unidades: 7 });
    expect(serie.find((f) => f.clave === '2026-09')).toMatchObject({ soles: 150, unidades: 1 });
    expect(totalSerie(serie, 'soles')).toBe(550.55);
  });

  it('suma el costo de mermas y ajustes negativos por mes', () => {
    const serie = perdidasPorMes(movimientos, MESES);
    expect(serie.find((f) => f.clave === '2026-11')).toMatchObject({ soles: 60.1, unidades: 4, registros: 1 });
    expect(serie.find((f) => f.clave === '2026-08')).toMatchObject({ soles: 30, registros: 1 });
    expect(totalSerie(serie, 'registros')).toBe(2);
  });

  it('devuelve meses en cero cuando no hay movimientos', () => {
    expect(ventasPorMes([], MESES).every((f) => f.soles === 0)).toBe(true);
    expect(movimientosPorMes(undefined, MESES)).toHaveLength(6);
  });
});

describe('Gráficos del dashboard: ventas por categoría', () => {
  it('agrupa el importe vendido por categoría y calcula porcentajes', () => {
    const { categorias, total } = ventasPorCategoria(movimientos, productos, MESES);
    expect(total).toBe(550.55);
    expect(categorias.map((c) => c.nombre)).toEqual(['Melamina', 'Drywall']);
    expect(categorias[0].soles).toBe(450);
    expect(categorias.reduce((s, c) => s + c.porcentaje, 0)).toBeCloseTo(100);
  });

  it('agrupa desde la sexta categoría en «Otras»', () => {
    const muchos = Array.from({ length: 7 }, (_, i) => ({ id: i + 10, categoriaNombre: `Cat ${i}` }));
    const ventas = muchos.map((p, i) => ({ productoId: p.id, tipo: 'SALIDA_VENTA', cantidad: 1, total: 100 - i, fecha: fecha(2026, 11) }));
    const { categorias } = ventasPorCategoria(ventas, muchos, MESES);
    expect(categorias).toHaveLength(6);
    expect(categorias[5]).toMatchObject({ nombre: 'Otras (2)', soles: 189, otras: true });
  });

  it('usa «Sin categoría» si el producto no está en el catálogo', () => {
    const { categorias } = ventasPorCategoria([{ productoId: 99, tipo: 'SALIDA_VENTA', total: 10, fecha: fecha(2026, 11) }], productos, MESES);
    expect(categorias[0].nombre).toBe('Sin categoría');
  });
});
