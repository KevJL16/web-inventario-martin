import React, { useMemo } from 'react';
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, CartesianGrid
} from 'recharts';
import { TrendingUp } from 'lucide-react';
import {
  ultimosMeses, movimientosPorMes, ventasPorMes, perdidasPorMes, ventasPorCategoria, totalSerie
} from '../../utils/dashboardCharts.js';

// Misma paleta categórica validada del gráfico de pastel (orden fijo, nunca rotado).
// El color sigue a la entidad en todos los gráficos: ventas azul, pérdidas naranja, entradas verde.
const COLORES = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4'];
const COLOR_OTROS = '#a8a7a1';
const SERIE = { ventas: COLORES[0], perdidas: COLORES[1], entradas: COLORES[2] };
const TINTA_EJE = '#64748b';
const GRILLA = '#e2e8f0';
const ALTO_GRAFICO = 170;

const soles = (n) => `S/ ${Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
// Etiquetas del eje en soles, cortas para que no se partan en dos líneas
const solesCorto = (n) => (n >= 1000 ? `${(n / 1000).toLocaleString('es-PE', { maximumFractionDigits: 1 })} mil` : `${Math.round(n)}`);
const unidades = (n) => `${Number(n || 0).toLocaleString('es-PE')} unid.`;

const ejeX = { dataKey: 'mes', tick: { fontSize: 11, fill: TINTA_EJE }, tickLine: false, axisLine: { stroke: GRILLA } };
const ejeY = { tick: { fontSize: 11, fill: TINTA_EJE }, tickLine: false, axisLine: false, width: 52 };
const estiloTooltip = {
  contentStyle: { fontSize: 12, borderRadius: 10, borderColor: GRILLA, padding: '6px 10px' },
  labelStyle: { fontWeight: 700, color: '#0f172a', marginBottom: 2 },
  itemStyle: { padding: 0 }
};

// Tarjeta con título, cifra principal, gráfico y una tabla equivalente para lectores de pantalla
function Tarjeta({ id, titulo, subtitulo, cifra, detalleCifra, leyenda, tabla, children }) {
  return (
    <section aria-labelledby={id} className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex flex-col">
      <h3 id={id} className="text-sm font-bold text-slate-900">{titulo}</h3>
      <p className="text-xs text-slate-500">{subtitulo}</p>
      <p className="mt-2 text-xl font-black text-slate-900 tabular-nums">{cifra}</p>
      <p className="text-xs text-slate-600 mb-3">{detalleCifra}</p>
      {/* El gráfico es visual; la misma información está en la tabla oculta */}
      <div aria-hidden="true" className="mt-auto">{children}</div>
      {leyenda && (
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700" aria-hidden="true">
          {leyenda.map((l) => (
            <li key={l.nombre} className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: l.color }} />
              {l.nombre}
            </li>
          ))}
        </ul>
      )}
      <table className="sr-only">
        <caption>{titulo}</caption>
        <thead><tr>{tabla.columnas.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
        <tbody>{tabla.filas.map((f, i) => <tr key={i}>{f.map((v, j) => <td key={j}>{v}</td>)}</tr>)}</tbody>
      </table>
    </section>
  );
}

/**
 * Gráficos de tendencia de los últimos 6 meses, calculados con los movimientos reales.
 * soloVentas (rol Vendedor): muestra solo los gráficos de ventas, sin costos ni mermas.
 */
export const TendenciasCharts = ({ movimientos, productos, soloVentas }) => {
  const datos = useMemo(() => {
    const meses = ultimosMeses(6);
    return {
      movimientos: movimientosPorMes(movimientos, meses),
      ventas: ventasPorMes(movimientos, meses),
      perdidas: perdidasPorMes(movimientos, meses),
      categorias: ventasPorCategoria(movimientos, productos, meses)
    };
  }, [movimientos, productos]);

  const ventasMesActual = datos.ventas[datos.ventas.length - 1];
  const ventasMesAnterior = datos.ventas[datos.ventas.length - 2];
  const variacion = ventasMesAnterior?.soles > 0
    ? ((ventasMesActual.soles - ventasMesAnterior.soles) / ventasMesAnterior.soles) * 100
    : null;
  const unidadesMovidas = totalSerie(datos.movimientos, 'entradas') + totalSerie(datos.movimientos, 'ventas') + totalSerie(datos.movimientos, 'perdidas');
  const lider = datos.categorias.categorias.find((c) => !c.otras);

  const tarjetaVentasCategoria = (
    <Tarjeta
      key="categorias"
      id="graf-ventas-categoria"
      titulo="Ventas por categoría"
      subtitulo="Importe vendido · últimos 6 meses"
      cifra={soles(datos.categorias.total)}
      detalleCifra={lider ? `${lider.nombre} lidera con ${lider.porcentaje.toFixed(1)}%` : 'Sin ventas en el período'}
      leyenda={datos.categorias.categorias.map((c, i) => ({ nombre: `${c.nombre} (${c.porcentaje.toFixed(0)}%)`, color: c.otras ? COLOR_OTROS : COLORES[i] }))}
      tabla={{ columnas: ['Categoría', 'Importe vendido', 'Porcentaje'], filas: datos.categorias.categorias.map((c) => [c.nombre, soles(c.soles), `${c.porcentaje.toFixed(1)}%`]) }}
    >
      {datos.categorias.total > 0 ? (
        <ResponsiveContainer width="100%" height={ALTO_GRAFICO}>
          <PieChart>
            <Pie data={datos.categorias.categorias} dataKey="soles" nameKey="nombre" innerRadius="58%" outerRadius="92%"
              paddingAngle={1} stroke="#ffffff" strokeWidth={2} isAnimationActive={false}
              rootTabIndex={-1} /* el gráfico está oculto a lectores: no debe recibir foco */>
              {datos.categorias.categorias.map((c, i) => <Cell key={c.nombre} fill={c.otras ? COLOR_OTROS : COLORES[i]} />)}
            </Pie>
            <Tooltip {...estiloTooltip} formatter={(v) => soles(v)} />
          </PieChart>
        </ResponsiveContainer>
      ) : <SinDatos />}
    </Tarjeta>
  );

  const tarjetaVentasMes = (
    <Tarjeta
      key="ventas-mes"
      id="graf-ventas-mes"
      titulo="Ventas mensuales"
      subtitulo="Importe vendido por mes"
      cifra={soles(ventasMesActual.soles)}
      detalleCifra={variacion === null
        ? `Este mes · ${unidades(ventasMesActual.unidades)}`
        : `Este mes · ${variacion >= 0 ? '+' : ''}${variacion.toFixed(1)}% frente a ${ventasMesAnterior.mes}`}
      tabla={{ columnas: ['Mes', 'Importe vendido', 'Unidades'], filas: datos.ventas.map((f) => [f.mes, soles(f.soles), unidades(f.unidades)]) }}
    >
      <ResponsiveContainer width="100%" height={ALTO_GRAFICO}>
        <BarChart data={datos.ventas} margin={{ top: 4, right: 4, left: 0, bottom: 0 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke={GRILLA} />
          <XAxis {...ejeX} />
          <YAxis {...ejeY} tickFormatter={solesCorto} />
          <Tooltip {...estiloTooltip} cursor={{ fill: '#f1f5f9' }} formatter={(v) => [soles(v), 'Ventas']} />
          <Bar dataKey="soles" name="Ventas" fill={SERIE.ventas} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </Tarjeta>
  );

  if (soloVentas) {
    return <Seccion columnas="lg:grid-cols-2">{[tarjetaVentasMes, tarjetaVentasCategoria]}</Seccion>;
  }

  return (
    <Seccion columnas="md:grid-cols-2 xl:grid-cols-4">
      <Tarjeta
        id="graf-movimientos-mes"
        titulo="Movimientos de stock"
        subtitulo="Unidades por mes · últimos 6 meses"
        cifra={unidades(unidadesMovidas)}
        detalleCifra="Entradas, ventas y pérdidas sumadas"
        leyenda={[
          { nombre: 'Ventas', color: SERIE.ventas },
          { nombre: 'Mermas y ajustes (−)', color: SERIE.perdidas },
          { nombre: 'Entradas', color: SERIE.entradas }
        ]}
        tabla={{ columnas: ['Mes', 'Ventas', 'Mermas y ajustes negativos', 'Entradas'], filas: datos.movimientos.map((f) => [f.mes, f.ventas, f.perdidas, f.entradas]) }}
      >
        <ResponsiveContainer width="100%" height={ALTO_GRAFICO}>
          <AreaChart data={datos.movimientos} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={GRILLA} />
            <XAxis {...ejeX} />
            <YAxis {...ejeY} allowDecimals={false} />
            <Tooltip {...estiloTooltip} formatter={(v, nombre) => [unidades(v), nombre]} />
            <Area type="monotone" dataKey="ventas" name="Ventas" stackId="1" stroke={SERIE.ventas} strokeWidth={2} fill={SERIE.ventas} fillOpacity={0.35} isAnimationActive={false} />
            <Area type="monotone" dataKey="perdidas" name="Mermas y ajustes (−)" stackId="1" stroke={SERIE.perdidas} strokeWidth={2} fill={SERIE.perdidas} fillOpacity={0.35} isAnimationActive={false} />
            <Area type="monotone" dataKey="entradas" name="Entradas" stackId="1" stroke={SERIE.entradas} strokeWidth={2} fill={SERIE.entradas} fillOpacity={0.35} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </Tarjeta>

      {tarjetaVentasCategoria}
      {tarjetaVentasMes}

      <Tarjeta
        id="graf-perdidas-mes"
        titulo="Costo de mermas"
        subtitulo="Mermas y ajustes negativos a costo · por mes"
        cifra={soles(totalSerie(datos.perdidas, 'soles'))}
        detalleCifra={`${totalSerie(datos.perdidas, 'registros')} registros · ${unidades(totalSerie(datos.perdidas, 'unidades'))} en 6 meses`}
        tabla={{ columnas: ['Mes', 'Costo', 'Unidades', 'Registros'], filas: datos.perdidas.map((f) => [f.mes, soles(f.soles), unidades(f.unidades), f.registros]) }}
      >
        <ResponsiveContainer width="100%" height={ALTO_GRAFICO}>
          <AreaChart data={datos.perdidas} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={GRILLA} />
            <XAxis {...ejeX} />
            <YAxis {...ejeY} tickFormatter={solesCorto} />
            <Tooltip {...estiloTooltip} formatter={(v) => [soles(v), 'Costo de mermas']} />
            <Area type="monotone" dataKey="soles" name="Costo de mermas" stroke={SERIE.perdidas} strokeWidth={2} fill={SERIE.perdidas} fillOpacity={0.3}
              dot={{ r: 3, strokeWidth: 2, fill: '#ffffff' }} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </Tarjeta>
    </Seccion>
  );
};

function Seccion({ columnas, children }) {
  return (
    <section aria-labelledby="tendencias-titulo" className="space-y-3">
      <div className="flex items-center gap-2">
        <TrendingUp className="w-5 h-5 text-martin-green-600" aria-hidden="true" />
        <h2 id="tendencias-titulo" className="text-base font-bold text-slate-900">Tendencias de los últimos 6 meses</h2>
      </div>
      <div className={`grid grid-cols-1 ${columnas} gap-4`}>{children}</div>
    </section>
  );
}

function SinDatos() {
  return <div className="h-[170px] flex items-center justify-center text-xs text-slate-500">Sin ventas en el período</div>;
}
