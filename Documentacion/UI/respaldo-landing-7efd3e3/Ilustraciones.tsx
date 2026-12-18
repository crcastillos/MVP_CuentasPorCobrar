import { useId, type ReactNode } from 'react'
import type { VistaModulo } from '../layout/navegacion'

/*
 * Vistas ilustrativas del producto, dibujadas en SVG. Todos los nombres, documentos
 * y montos son inventados; no hay capturas ni datos del sistema.
 */

const c = {
  tinta: '#0b1020', texto: '#141a2c', gris: '#535b70', linea: '#e2e6ef', fondo: '#f4f6fa',
  azul: '#0b2fa6', azulSuave: '#e6ebfb', lima: '#c8f031',
  verde: '#1d6b45', verdeSuave: '#e4f3ea', ambar: '#7d5300', ambarSuave: '#fbefcc',
  rojo: '#b42318', rojoSuave: '#fde7e4',
}

function T({ x, y, children, s = 12, w = 400, color = c.texto, fin, medio }: {
  x: number; y: number; children: ReactNode; s?: number; w?: number; color?: string; fin?: boolean; medio?: boolean
}) {
  return (
    <text x={x} y={y} fontSize={s} fontWeight={w} fill={color} textAnchor={fin ? 'end' : medio ? 'middle' : 'start'}
      style={{ fontVariantNumeric: 'tabular-nums' }}>
      {children}
    </text>
  )
}

const R = ({ x, y, w, h, r = 8, fill = '#fff', stroke }: {
  x: number; y: number; w: number; h: number; r?: number; fill?: string; stroke?: string
}) => <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} stroke={stroke} />

const tonos = {
  ok: [c.verdeSuave, c.verde], aviso: [c.ambarSuave, c.ambar], mal: [c.rojoSuave, c.rojo],
  info: [c.azulSuave, c.azul], marca: [c.azulSuave, c.azul],
} as const

function Pildora({ x, y, w, tono, children }: { x: number; y: number; w: number; tono: keyof typeof tonos; children: string }) {
  const [fondo, color] = tonos[tono]
  return (
    <g>
      <R x={x} y={y} w={w} h={20} r={10} fill={fondo} />
      <T x={x + w / 2} y={y + 14} s={10.5} w={600} color={color} medio>{children}</T>
    </g>
  )
}

const Visto = ({ cx, cy, r = 16, color = c.azul }: { cx: number; cy: number; r?: number; color?: string }) => (
  <g>
    <circle cx={cx} cy={cy} r={r} fill={color} />
    <path d={`M${cx - r * 0.42} ${cy + r * 0.02}l${r * 0.3} ${r * 0.3} ${r * 0.56}-${r * 0.6}`}
      fill="none" stroke="#fff" strokeWidth={r * 0.18} strokeLinecap="round" strokeLinejoin="round" />
  </g>
)

/** Panel elevado. `flota` le da un vaivén leve cuando se admite movimiento. */
function Panel({ x, y, w, h, sombra, flota, children }: {
  x: number; y: number; w: number; h: number; sombra: string; flota?: string; children: ReactNode
}) {
  return (
    <g className={flota}>
      <rect x={x} y={y} width={w} height={h} rx="14" fill="#fff" stroke={c.linea} filter={sombra} />
      {children}
    </g>
  )
}

function Lienzo({ alto = 440, children }: { alto?: number; children: (sombra: string, id: string) => ReactNode }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  return (
    <svg viewBox={`0 0 600 ${alto}`} className="h-auto w-full overflow-visible" aria-hidden="true" focusable="false">
      <defs>
        <filter id={id + 's'} x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="14" stdDeviation="16" floodColor="#0b1020" floodOpacity="0.2" />
        </filter>
      </defs>
      {children(`url(#${id}s)`, id)}
    </svg>
  )
}

/** Encabezado: ventana de la aplicación con los módulos activos en su barra lateral. */
export function IlustracionHero({ modulos }: { modulos: string[] }) {
  return (
    <Lienzo alto={456}>
      {(sombra, id) => (
        <>
          <defs>
            <linearGradient id={id + 'a'} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={c.azul} stopOpacity="0.28" />
              <stop offset="1" stopColor={c.azul} stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect x="16" y="20" width="568" height="378" rx="18" fill="#fff" filter={sombra} />
          <path d="M16 38a18 18 0 0 1 18-18h532a18 18 0 0 1 18 18v16H16z" fill={c.fondo} />
          {[36, 52, 68].map(x => <circle key={x} cx={x} cy="37" r="4.5" fill="#ccd2de" />)}
          <R x={200} y={29} w={200} h={17} r={8} />
          <path d="M16 54h568" stroke={c.linea} />
          <path d="M16 54h128v344H34a18 18 0 0 1-18-18z" fill={c.tinta} />
          <R x={30} y={70} w={24} h={24} r={7} fill={c.lima} />
          <T x={62} y={87} s={12} w={700} color="#fff">Finanzas</T>
          {['Inicio', ...modulos].slice(0, 6).map((nombre, i) => (
            <g key={nombre}>
              {i === 0 && <R x={26} y={112} w={108} h={28} fill="rgba(255,255,255,0.12)" />}
              <circle cx="38" cy={126 + i * 34} r="3.5" fill={i === 0 ? c.lima : '#8991a8'} />
              <T x={49} y={130 + i * 34} s={nombre.length > 14 ? 9 : 11.5} w={i === 0 ? 600 : 500}
                color={i === 0 ? '#fff' : '#c6cbdb'}>{nombre}</T>
            </g>
          ))}
          <rect x="144" y="54" width="440" height="330" fill={c.fondo} />
          <path d="M144 384h440a18 18 0 0 1-18 14H144z" fill={c.fondo} />
          <T x={162} y={83} s={15} w={700} color={c.tinta}>Resumen de cobros</T>
          <Pildora x={496} y={68} w={72} tono="marca">Este mes</Pildora>
          {([['Por cobrar', '$24,850.00', c.tinta], ['Cobrado', '$18,320.00', c.verde], ['Vencido', '$3,140.00', c.rojo]] as const)
            .map(([nombre, monto, color], i) => (
              <g key={nombre}>
                <R x={162 + i * 137} y={98} w={132} h={62} r={10} stroke={c.linea} />
                <T x={174 + i * 137} y={120} s={10.5} color={c.gris}>{nombre}</T>
                <T x={174 + i * 137} y={145} s={17} w={700} color={color}>{monto}</T>
              </g>
            ))}
          <R x={162} y={170} w={406} h={98} r={10} stroke={c.linea} />
          {[196, 220, 244].map(y => <path key={y} d={`M176 ${y}h378`} stroke={c.linea} strokeDasharray="3 5" />)}
          <path d="M176 248C210 240 224 214 258 220S312 246 346 226 398 192 432 204s54 8 74-10 30-12 48-16V258H176z" fill={`url(#${id}a)`} />
          <path className="landing-trazo" pathLength="1" d="M176 248C210 240 224 214 258 220S312 246 346 226 398 192 432 204s54 8 74-10 30-12 48-16"
            fill="none" stroke={c.azul} strokeWidth="2.5" strokeLinecap="round" />
          <R x={162} y={278} w={406} h={108} r={10} stroke={c.linea} />
          {([['Comercial Ejemplo', '$1,250.00', 'ok', 'Pagado'], ['Servicios Modelo', '$860.50', 'aviso', 'Por vencer'],
            ['Industria Demo', '$2,410.75', 'info', 'Al día']] as const).map(([nombre, monto, tono, estado], i) => (
              <g key={nombre}>
                {i > 0 && <path d={`M176 ${278 + i * 36}h378`} stroke={c.linea} />}
                <T x={176} y={300 + i * 36} s={11.5} w={600}>{nombre}</T>
                <T x={420} y={300 + i * 36} s={11.5} w={600} fin>{monto}</T>
                <Pildora x={470} y={286 + i * 36} w={84} tono={tono}>{estado}</Pildora>
              </g>
            ))}
          <Panel x={392} y={392} w={200} h={58} sombra={sombra} flota="landing-flota">
            <Visto cx={422} cy={421} />
            <T x={448} y={418} s={12} w={700} color={c.tinta}>Cobro registrado</T>
            <T x={448} y={435} s={11} color={c.gris}>Saldo actualizado</T>
          </Panel>
        </>
      )}
    </Lienzo>
  )
}

function Cobros() {
  return (
    <Lienzo>
      {sombra => (
        <>
          <Panel x={20} y={24} w={470} h={306} sombra={sombra}>
            <T x={44} y={60} s={16} w={700} color={c.tinta}>DTE registrados</T>
            <R x={44} y={76} w={270} h={32} fill={c.fondo} stroke={c.linea} />
            <circle cx="62" cy="91" r="5" fill="none" stroke={c.gris} strokeWidth="1.6" />
            <path d="M66 95l4 4" stroke={c.gris} strokeWidth="1.6" />
            <T x={78} y={96} s={11.5} color={c.gris}>Buscar cliente o documento</T>
            <R x={324} y={76} w={76} h={32} stroke={c.linea} />
            <T x={362} y={96} s={11.5} w={600} medio>Filtros</T>
            <path d="M20 122h470" stroke={c.linea} />
            {([['DTE-0148', 'Comercial Ejemplo', '$1,250.00', 'ok', 'Pagado'], ['DTE-0147', 'Servicios Modelo', '$860.50', 'aviso', 'Por vencer'],
              ['DTE-0146', 'Industria Demo', '$2,410.75', 'info', 'Al día'], ['DTE-0145', 'Grupo Muestra', '$540.00', 'mal', 'Vencido'],
              ] as const).map(([doc, cliente, monto, tono, estado], i) => (
                <g key={doc}>
                  {i > 0 && <path d={`M44 ${124 + i * 46}h422`} stroke={c.linea} />}
                  <T x={44} y={146 + i * 46} s={12} w={700} color={c.azul}>{doc}</T>
                  <T x={44} y={162 + i * 46} s={11} color={c.gris}>{cliente}</T>
                  <T x={350} y={154 + i * 46} s={12.5} w={600} fin>{monto}</T>
                  <Pildora x={380} y={140 + i * 46} w={86} tono={tono}>{estado}</Pildora>
                </g>
              ))}
          </Panel>
          <Panel x={190} y={318} w={390} h={106} sombra={sombra} flota="landing-flota">
            <T x={212} y={346} s={11} color={c.gris}>Saldo pendiente</T>
            <T x={212} y={376} s={24} w={700} color={c.tinta}>$860.50</T>
            <R x={212} y={392} w={190} h={8} r={4} fill={c.linea} />
            <R x={212} y={392} w={114} h={8} r={4} fill={c.azul} />
            <T x={402} y={374} s={11} color={c.gris} fin>Abonado 60 %</T>
            <R x={426} y={356} w={134} h={40} r={9} fill={c.tinta} />
            <T x={493} y={381} s={12.5} w={600} color="#fff" medio>Registrar cobro</T>
          </Panel>
        </>
      )}
    </Lienzo>
  )
}

function Ventas() {
  return (
    <Lienzo>
      {sombra => (
        <>
          <g transform="translate(46 0)">
          <Panel x={150} y={20} w={400} h={400} sombra={sombra}>
            <path d="M150 34a14 14 0 0 1 14-14h372a14 14 0 0 1 14 14v62H150z" fill={c.tinta} />
            <T x={176} y={54} s={11} color={c.lima} w={600}>PRESUPUESTO</T>
            <T x={176} y={78} s={18} w={700} color="#fff">PRE-0012</T>
            <Pildora x={440} y={46} w={88} tono="ok">Aprobado</Pildora>
            <T x={528} y={84} s={11} color="#c6cbdb" fin>Versión 2</T>
            <T x={176} y={124} s={11} color={c.gris}>Preparado para</T>
            <T x={176} y={142} s={13.5} w={700}>Comercial Ejemplo</T>
            <R x={176} y={158} w={348} h={26} r={6} fill={c.fondo} />
            <T x={188} y={175} s={10.5} w={600} color={c.gris}>Descripción</T>
            <T x={512} y={175} s={10.5} w={600} color={c.gris} fin>Importe</T>
            {[['Servicio de instalación', '$450.00'], ['Equipo de medición', '$1,120.00'], ['Capacitación inicial', '$180.00']].map(([nombre, monto], i) => (
              <g key={nombre}>
                <T x={188} y={208 + i * 32} s={12}>{nombre}</T>
                <T x={512} y={208 + i * 32} s={12} w={600} fin>{monto}</T>
                <path d={`M176 ${220 + i * 32}h348`} stroke={c.linea} />
              </g>
            ))}
            <T x={380} y={316} s={12} color={c.gris}>Total</T>
            <T x={512} y={318} s={20} w={700} color={c.tinta} fin>$1,750.00</T>
            <R x={176} y={346} w={166} h={40} r={9} fill={c.azul} />
            <T x={259} y={371} s={12.5} w={600} color="#fff" medio>Ver documento PDF</T>
          </Panel>
          </g>
          <Panel x={14} y={196} w={190} h={120} sombra={sombra} flota="landing-flota">
            <circle cx="52" cy="230" r="17" fill={c.azulSuave} />
            <T x={52} y={235} s={12} w={700} color={c.azul} medio>CE</T>
            <T x={78} y={227} s={12} w={700}>Ficha de cliente</T>
            <T x={78} y={243} s={10.5} color={c.gris}>Datos al día</T>
            <path d="M36 262h158" stroke={c.linea} />
            <T x={36} y={284} s={10.5} color={c.gris}>Condición de pago</T>
            <T x={36} y={301} s={12} w={600}>Crédito a 30 días</T>
          </Panel>
        </>
      )}
    </Lienzo>
  )
}

function Compras() {
  return (
    <Lienzo>
      {sombra => (
        <>
          <Panel x={120} y={32} w={460} h={368} sombra={sombra}>
            <T x={144} y={68} s={16} w={700} color={c.tinta}>Registro de compra</T>
            <Pildora x={466} y={52} w={90} tono="info">Desde JSON</Pildora>
            {[['Proveedor', 'Suministros Ejemplo', 144], ['Fecha de emisión', '12/03/2026', 356]].map(([nombre, valor, x]) => (
              <g key={String(nombre)}>
                <T x={Number(x)} y={104} s={10.5} color={c.gris}>{nombre}</T>
                <R x={Number(x)} y={112} w={200} h={34} stroke="#cfd5e1" />
                <T x={Number(x) + 12} y={134} s={12} w={600}>{valor}</T>
              </g>
            ))}
            <R x={144} y={166} w={412} h={26} r={6} fill={c.fondo} />
            <T x={156} y={183} s={10.5} w={600} color={c.gris}>Producto</T>
            <T x={418} y={183} s={10.5} w={600} color={c.gris} fin>Cantidad</T>
            <T x={544} y={183} s={10.5} w={600} color={c.gris} fin>Subtotal</T>
            {[['Cable calibre 12', '40', '$320.00'], ['Tablero de control', '2', '$580.00'], ['Sensor de presión', '6', '$270.00']].map(([nombre, cantidad, monto], i) => (
              <g key={nombre}>
                <T x={156} y={216 + i * 34} s={12}>{nombre}</T>
                <T x={418} y={216 + i * 34} s={12} fin>{cantidad}</T>
                <T x={544} y={216 + i * 34} s={12} w={600} fin>{monto}</T>
                <path d={`M144 ${228 + i * 34}h412`} stroke={c.linea} />
              </g>
            ))}
            <T x={418} y={336} s={12} color={c.gris} fin>Total</T>
            <T x={544} y={338} s={19} w={700} color={c.tinta} fin>$1,170.00</T>
            <R x={420} y={354} w={136} h={32} r={8} fill={c.tinta} />
            <T x={488} y={374} s={12} w={600} color="#fff" medio>Guardar compra</T>
          </Panel>
          <g transform="translate(0 60)">
          <Panel x={20} y={248} w={196} h={132} sombra={sombra} flota="landing-flota">
            <R x={40} y={268} w={36} h={44} r={6} fill={c.azulSuave} />
            <T x={58} y={295} s={13} w={700} color={c.azul} medio>{'{ }'}</T>
            <T x={86} y={286} s={12} w={700}>documento.json</T>
            <T x={86} y={303} s={10.5} color={c.gris}>Archivo leído</T>
            <R x={40} y={330} w={156} h={7} r={3.5} fill={c.azul} />
            <Visto cx={50} cy={358} r={9} color={c.verde} />
            <T x={66} y={362} s={11} w={600} color={c.verde}>3 líneas cargadas</T>
          </Panel>
          </g>
        </>
      )}
    </Lienzo>
  )
}

function Bodega() {
  return (
    <Lienzo>
      {sombra => (
        <>
          <Panel x={20} y={24} w={452} h={290} sombra={sombra}>
            <T x={44} y={64} s={16} w={700} color={c.tinta}>Existencias</T>
            <Pildora x={340} y={48} w={108} tono="marca">Bodega central</Pildora>
            <path d="M20 86h452" stroke={c.linea} />
            {([['Cable calibre 12', 'Estante A-01', 0.82, '164 m', c.azul], ['Tablero de control', 'Estante B-03', 0.46, '12 u', c.azul],
              ['Sensor de presión', 'Estante A-04', 0.68, '34 u', c.azul], ['Válvula de paso', 'Estante C-02', 0.16, '5 u', c.rojo]] as const).map(([nombre, estante, nivel, cantidad, color], i) => (
                <g key={nombre}>
                  {i > 0 && <path d={`M44 ${92 + i * 54}h404`} stroke={c.linea} />}
                  <T x={44} y={115 + i * 54} s={12.5} w={600}>{nombre}</T>
                  <T x={44} y={132 + i * 54} s={11} color={c.gris}>{estante}</T>
                  <R x={240} y={115 + i * 54} w={130} h={8} r={4} fill={c.linea} />
                  <R x={240} y={115 + i * 54} w={130 * nivel} h={8} r={4} fill={color} />
                  <T x={448} y={124 + i * 54} s={13} w={700} fin>{cantidad}</T>
                </g>
              ))}
          </Panel>
          <Panel x={250} y={302} w={330} h={126} sombra={sombra} flota="landing-flota">
            <T x={272} y={330} s={12.5} w={700} color={c.tinta}>Movimientos recientes</T>
            {([['Ingreso', '+40 m', 'ok'], ['Salida interna', '−6 u', 'aviso'], ['Ingreso', '+12 u', 'ok']] as const).map(([tipo, cantidad, tono], i) => (
              <g key={i}>
                <circle cx="278" cy={354 + i * 26} r="5" fill={tonos[tono][1]} />
                <T x={292} y={358 + i * 26} s={11.5}>{tipo}</T>
                <T x={556} y={358 + i * 26} s={12} w={700} color={tonos[tono][1]} fin>{cantidad}</T>
              </g>
            ))}
          </Panel>
        </>
      )}
    </Lienzo>
  )
}

const porModulo: Partial<Record<VistaModulo, () => ReactNode>> = {
  cobros: Cobros, ventas: Ventas, presupuestos: Ventas, compras: Compras, bodega: Bodega,
}

export function IlustracionModulo({ modulo }: { modulo: VistaModulo }) {
  const Dibujo = porModulo[modulo]
  return Dibujo ? <Dibujo /> : null
}
