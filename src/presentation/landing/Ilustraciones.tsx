import { useId, type ReactNode } from 'react'
import type { VistaModulo } from '../layout/navegacion'

/*
 * Pantallas ilustrativas del producto en un teléfono, dibujadas en SVG. Todos los nombres,
 * documentos y montos son inventados; no hay capturas ni datos del sistema.
 */

const claro = {
  pantalla: '#ffffff', tarjeta: '#ffffff', suave: '#f4f3f9', texto: '#1e1b33', gris: '#66637a', linea: '#e9e8f1',
  marca: '#5b3ee4', marcaSuave: '#ece8fd',
  verde: '#1d6b45', verdeSuave: '#e4f3ea', ambar: '#7d5300', ambarSuave: '#fbefcc', rojo: '#b42318', rojoSuave: '#fde7e4',
}
type Tema = typeof claro
const oscuro: Tema = {
  pantalla: '#1f1c30', tarjeta: '#28253c', suave: '#322e4a', texto: '#ffffff', gris: '#b6b3ca', linea: '#3b3756',
  marca: '#a898ff', marcaSuave: '#38325c',
  verde: '#7fd8a8', verdeSuave: '#1f3d33', ambar: '#f3c96b', ambarSuave: '#423620', rojo: '#ff9a8c', rojoSuave: '#46272c',
}
const violeta = '#5b3ee4'
const coral = '#f7603f'
const celeste = '#45b8e8'

function T({ x, y, children, s = 12, w = 500, color, fin, medio }: {
  x: number; y: number; children: ReactNode; s?: number; w?: number; color: string; fin?: boolean; medio?: boolean
}) {
  return (
    <text x={x} y={y} fontSize={s} fontWeight={w} fill={color} textAnchor={fin ? 'end' : medio ? 'middle' : 'start'}
      style={{ fontVariantNumeric: 'tabular-nums' }}>
      {children}
    </text>
  )
}

const R = ({ x, y, w, h, r = 12, fill, stroke }: {
  x: number; y: number; w: number; h: number; r?: number; fill: string; stroke?: string
}) => <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} stroke={stroke} />

type Tono = 'ok' | 'aviso' | 'mal' | 'info'
const tono = (t: Tema, nombre: Tono) => ({
  ok: [t.verdeSuave, t.verde], aviso: [t.ambarSuave, t.ambar], mal: [t.rojoSuave, t.rojo], info: [t.marcaSuave, t.marca],
})[nombre]

function Pildora({ t, x, y, w, de, children }: { t: Tema; x: number; y: number; w: number; de: Tono; children: string }) {
  const [fondo, color] = tono(t, de)
  return (
    <g>
      <R x={x} y={y} w={w} h={18} r={9} fill={fondo} />
      <T x={x + w / 2} y={y + 12.5} s={9.5} w={700} color={color} medio>{children}</T>
    </g>
  )
}

/** Barra de avance partida en tramos de color. */
function Tramos({ t, x, y, w, partes }: { t: Tema; x: number; y: number; w: number; partes: [number, string][] }) {
  return (
    <g>
      <R x={x} y={y} w={w} h={6} r={3} fill={t.linea} />
      {partes.map(([parte, color], i) => {
        const desde = partes.slice(0, i).reduce((suma, [anterior]) => suma + anterior, 0)
        return <R key={i} x={x + desde * w} y={y} w={Math.max(parte * w - 2, 4)} h={6} r={3} fill={color} />
      })}
    </g>
  )
}

function Boton({ x, y, w, children }: { x: number; y: number; w: number; children: string }) {
  return (
    <g>
      <R x={x} y={y} w={w} h={38} r={19} fill={violeta} />
      <T x={x + w / 2} y={y + 24} s={12} w={700} color="#fff" medio>{children}</T>
    </g>
  )
}

function Lienzo({ ancho, children }: { ancho: number; children: (sombra: string) => ReactNode }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '') + 's'
  return (
    <svg viewBox={`0 0 ${ancho} 600`} className="h-auto w-full overflow-visible" aria-hidden="true" focusable="false">
      <defs>
        <filter id={id} filterUnits="userSpaceOnUse" x="-120" y="-120" width={ancho + 240} height="840">
          <feDropShadow dx="0" dy="22" stdDeviation="22" floodColor="#2a1d6b" floodOpacity="0.2" />
        </filter>
      </defs>
      {children(`url(#${id})`)}
    </svg>
  )
}

/** Círculo grande, órbita fina y puntos que enmarcan el teléfono. */
function Fondo({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r + 48} fill="none" stroke="#9c97b8" strokeOpacity="0.28" />
      <circle cx={cx} cy={cy} r={r} fill={violeta} />
      <circle cx={cx - r - 34} cy={cy + 34} r="8" fill={coral} />
      <circle cx={cx + r + 26} cy={cy + 96} r="10" fill={coral} />
      <circle cx={cx + r - 2} cy={cy - r + 24} r="5" fill={coral} />
      <circle cx={cx - r + 6} cy={cy - r + 42} r="5" fill={violeta} />
    </g>
  )
}

/** Teléfono de 290 × 560 con barra de estado, título y navegación inferior. */
function Telefono({ t, x, y, sombra, titulo, pestanas, activa, children }: {
  t: Tema; x: number; y: number; sombra: string; titulo: string; pestanas: string[]; activa: string; children: ReactNode
}) {
  const nombres = ['Inicio', ...pestanas.slice(0, 3)]
  if (!nombres.includes(activa) && pestanas.includes(activa)) nombres[nombres.length - 1] = activa
  const paso = 270 / nombres.length
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width="290" height="560" rx="34" fill={t.pantalla} filter={sombra} />
      <T x={24} y={24} s={10} w={700} color={t.texto}>INNOVASAL</T>
      <R x={232} y={16} w={14} h={8} r={2} fill={t.texto} />
      <R x={250} y={16} w={18} h={8} r={3} fill={t.texto} />
      <path d="M28 45l-6 7 6 7M262 46v12M256 52h12" fill="none" stroke={t.gris} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <T x={145} y={57} s={13} w={700} color={t.texto} medio>{titulo}</T>
      {children}
      <path d="M0 502h290" stroke={t.linea} />
      {nombres.map((nombre, i) => {
        const cx = 10 + paso * i + paso / 2
        const color = nombre === activa ? t.marca : t.gris
        return (
          <g key={nombre}>
            <R x={cx - 8} y={513} w={16} h={14} r={4} fill={color} />
            <T x={cx} y={541} s={nombre.length > 11 ? 7.5 : 9} w={nombre === activa ? 700 : 500} color={color} medio>{nombre}</T>
          </g>
        )
      })}
      <R x={100} y={550} w={90} h={4} r={2} fill={t.texto} />
    </g>
  )
}

const Visto = ({ cx, cy, r = 16, color = violeta }: { cx: number; cy: number; r?: number; color?: string }) => (
  <g>
    <circle cx={cx} cy={cy} r={r} fill={color} />
    <path d={`M${cx - r * 0.42} ${cy + r * 0.02}l${r * 0.3} ${r * 0.3} ${r * 0.56}-${r * 0.6}`}
      fill="none" stroke="#fff" strokeWidth={r * 0.18} strokeLinecap="round" strokeLinejoin="round" />
  </g>
)

/** Encabezado: resumen de cobros al frente y dos pantallas en abanico detrás. */
export function IlustracionHero({ modulos }: { modulos: string[] }) {
  const t = claro
  return (
    <Lienzo ancho={540}>
      {sombra => (
        <>
          <Fondo cx={240} cy={258} r={212} />
          {([[16, 250, 78, 0.75], [8, 200, 56, 0.9]] as const).map(([giro, x, y, opacidad]) => (
            <g key={giro} transform={`rotate(${giro} ${x + 145} ${y + 420})`} opacity={opacidad}>
              <rect x={x} y={y} width="250" height="490" rx="32" fill="#fff" filter={sombra} />
              {[0, 1, 2, 3, 4].map(i => (
                <g key={i}>
                  <R x={x + 150} y={y + 90 + i * 62} w={72} h={10} r={5} fill={t.marcaSuave} />
                  <R x={x + 180} y={y + 110 + i * 62} w={42} h={8} r={4} fill={t.linea} />
                </g>
              ))}
            </g>
          ))}
          <Telefono t={t} x={96} y={20} sombra={sombra} titulo="Resumen de cobros" pestanas={modulos} activa="Inicio">
            <T x={145} y={90} s={11} color={t.gris} medio>Este mes ▾</T>
            <T x={145} y={126} s={32} w={800} color={t.texto} medio>$24,850.00</T>
            <T x={145} y={146} s={11} color={t.gris} medio>Por cobrar</T>
            <R x={18} y={162} w={254} h={76} r={16} fill={t.tarjeta} stroke={t.linea} />
            <T x={34} y={185} s={10} color={t.gris}>Cobrado</T>
            <T x={34} y={204} s={14} w={800} color={t.verde}>$18,320.00</T>
            <T x={256} y={185} s={10} color={t.gris} fin>Vencido</T>
            <T x={256} y={204} s={14} w={800} color={t.rojo} fin>$3,140.00</T>
            <Tramos t={t} x={34} y={218} w={222} partes={[[0.12, coral], [0.16, celeste], [0.6, violeta]]} />
            <R x={18} y={252} w={254} h={232} r={16} fill={t.tarjeta} stroke={t.linea} />
            {([['Comercial Ejemplo', '$1,250.00', 'ok', 'Pagado', 1], ['Servicios Modelo', '$860.50', 'aviso', 'Por vencer', 0.6],
              ['Industria Demo', '$2,410.75', 'info', 'Al día', 0.35]] as const).map(([nombre, monto, de, estado, avance], i) => (
                <g key={nombre} transform={`translate(0 ${i * 74})`}>
                  {i > 0 && <path d="M34 262h222" stroke={t.linea} />}
                  <T x={34} y={285} s={12} w={700} color={t.texto}>{nombre}</T>
                  <T x={256} y={285} s={12} w={700} color={t.texto} fin>{monto}</T>
                  <Pildora t={t} x={34} y={295} w={70} de={de}>{estado}</Pildora>
                  <Tramos t={t} x={120} y={301} w={136} partes={[[avance, violeta]]} />
                </g>
              ))}
          </Telefono>
          <g className="landing-flota">
            <rect x="362" y="456" width="174" height="62" rx="18" fill="#fff" filter={sombra} />
            <Visto cx={392} cy={487} />
            <T x={416} y={484} s={11.5} w={700} color={t.texto}>Cobro registrado</T>
            <T x={416} y={502} s={10.5} color={t.gris}>Saldo actualizado</T>
          </g>
        </>
      )}
    </Lienzo>
  )
}

interface Vista { t: Tema; sombra: string; pestanas: string[]; activa: string }

function Cobros({ t, ...marco }: Vista) {
  return (
    <Telefono t={t} x={75} y={20} titulo="DTE registrados" {...marco}>
      {/* Medidor del abono: 60 % del arco. */}
      <path d="M69 160a76 76 0 0 1 152 0" fill="none" stroke={t.linea} strokeWidth="9" strokeLinecap="round" />
      <path d="M69 160a76 76 0 0 1 152 0" pathLength="100" strokeDasharray="60 100" fill="none" stroke={violeta} strokeWidth="9" strokeLinecap="round" />
      <T x={145} y={120} s={10} color={t.gris} medio>Saldo pendiente</T>
      <T x={145} y={148} s={24} w={800} color={t.texto} medio>$860.50</T>
      <T x={145} y={164} s={10} w={700} color={t.marca} medio>Abonado 60 %</T>
      <R x={18} y={178} w={254} h={30} r={15} fill={t.suave} />
      <circle cx="35" cy="192" r="4.5" fill="none" stroke={t.gris} strokeWidth="1.5" />
      <path d="M38.5 195.5l4 4" stroke={t.gris} strokeWidth="1.5" />
      <T x={50} y={197} s={10.5} color={t.gris}>Buscar cliente o documento</T>
      <R x={18} y={218} w={254} h={220} r={16} fill={t.tarjeta} stroke={t.linea} />
      {([['DTE-0148', 'Comercial Ejemplo', '$1,250.00', 'ok', 'Pagado'], ['DTE-0147', 'Servicios Modelo', '$860.50', 'aviso', 'Por vencer'],
        ['DTE-0146', 'Industria Demo', '$2,410.75', 'info', 'Al día'], ['DTE-0145', 'Grupo Muestra', '$540.00', 'mal', 'Vencido'],
      ] as const).map(([doc, cliente, monto, de, estado], i) => (
        <g key={doc} transform={`translate(0 ${i * 53})`}>
          {i > 0 && <path d="M34 222h222" stroke={t.linea} />}
          <T x={34} y={242} s={11.5} w={700} color={t.marca}>{doc}</T>
          <T x={34} y={259} s={10} color={t.gris}>{cliente}</T>
          <T x={256} y={242} s={11.5} w={700} color={t.texto} fin>{monto}</T>
          <Pildora t={t} x={186} y={248} w={70} de={de}>{estado}</Pildora>
        </g>
      ))}
      <Boton x={55} y={450} w={180}>Registrar cobro</Boton>
    </Telefono>
  )
}

function Ventas({ t, ...marco }: Vista) {
  return (
    <Telefono t={t} x={75} y={20} titulo="PRE-0012" {...marco}>
      <T x={145} y={88} s={10} w={700} color={t.marca} medio>PRESUPUESTO · Versión 2</T>
      <T x={145} y={126} s={32} w={800} color={t.texto} medio>$1,750.00</T>
      <Pildora t={t} x={105} y={138} w={80} de="ok">Aprobado</Pildora>
      <R x={18} y={170} w={254} h={72} r={16} fill={t.tarjeta} stroke={t.linea} />
      <circle cx="50" cy="206" r="17" fill={t.marcaSuave} />
      <T x={50} y={210} s={11} w={800} color={t.marca} medio>CE</T>
      <T x={76} y={194} s={9.5} color={t.gris}>Preparado para</T>
      <T x={76} y={210} s={12} w={700} color={t.texto}>Comercial Ejemplo</T>
      <T x={76} y={227} s={10} color={t.gris}>Crédito a 30 días</T>
      <R x={18} y={254} w={254} h={184} r={16} fill={t.tarjeta} stroke={t.linea} />
      {([['Servicio de instalación', '$450.00', 0.26, coral], ['Equipo de medición', '$1,120.00', 0.64, violeta],
        ['Capacitación inicial', '$180.00', 0.1, celeste]] as const).map(([nombre, monto, parte, color], i) => (
          <g key={nombre} transform={`translate(0 ${i * 56})`}>
            <T x={34} y={282} s={11.5} w={600} color={t.texto}>{nombre}</T>
            <T x={256} y={282} s={11.5} w={700} color={t.texto} fin>{monto}</T>
            <Tramos t={t} x={34} y={293} w={222} partes={[[parte, color]]} />
          </g>
        ))}
      <Boton x={55} y={450} w={180}>Ver documento PDF</Boton>
    </Telefono>
  )
}

function Compras({ t, ...marco }: Vista) {
  return (
    <Telefono t={t} x={75} y={20} titulo="Registro de compra" {...marco}>
      <Pildora t={t} x={100} y={74} w={90} de="info">Desde JSON</Pildora>
      <T x={145} y={126} s={32} w={800} color={t.texto} medio>$1,170.00</T>
      <T x={145} y={146} s={11} color={t.gris} medio>Total</T>
      <R x={18} y={162} w={254} h={62} r={16} fill={t.tarjeta} stroke={t.linea} />
      <T x={34} y={186} s={9.5} color={t.gris}>Proveedor</T>
      <T x={34} y={205} s={11.5} w={700} color={t.texto}>Suministros Ejemplo</T>
      <T x={256} y={186} s={9.5} color={t.gris} fin>Fecha de emisión</T>
      <T x={256} y={205} s={11.5} w={700} color={t.texto} fin>12/03/2026</T>
      <R x={18} y={236} w={254} h={150} r={16} fill={t.tarjeta} stroke={t.linea} />
      {([['Cable calibre 12', '40', '$320.00'], ['Tablero de control', '2', '$580.00'], ['Sensor de presión', '6', '$270.00']] as const)
        .map(([nombre, cantidad, monto], i) => (
          <g key={nombre} transform={`translate(0 ${i * 48})`}>
            {i > 0 && <path d="M34 238h222" stroke={t.linea} />}
            <T x={34} y={259} s={11.5} w={700} color={t.texto}>{nombre}</T>
            <T x={34} y={276} s={10} color={t.gris}>{`Cantidad ${cantidad}`}</T>
            <T x={256} y={267} s={12} w={700} color={t.texto} fin>{monto}</T>
          </g>
        ))}
      <R x={18} y={398} w={254} h={42} r={14} fill={t.suave} />
      <Visto cx={40} cy={419} r={9} color="#1d6b45" />
      <T x={56} y={416} s={10.5} w={700} color={t.texto}>documento.json</T>
      <T x={56} y={431} s={9.5} color={t.gris}>3 líneas cargadas</T>
      <Boton x={55} y={452} w={180}>Guardar compra</Boton>
    </Telefono>
  )
}

function Bodega({ t, ...marco }: Vista) {
  return (
    <Telefono t={t} x={75} y={20} titulo="Existencias" {...marco}>
      <Pildora t={t} x={90} y={74} w={110} de="info">Bodega central</Pildora>
      <R x={18} y={104} w={254} h={232} r={16} fill={t.tarjeta} stroke={t.linea} />
      {([['Cable calibre 12', 'Estante A-01', 0.82, '164 m', violeta], ['Tablero de control', 'Estante B-03', 0.46, '12 u', celeste],
        ['Sensor de presión', 'Estante A-04', 0.68, '34 u', violeta], ['Válvula de paso', 'Estante C-02', 0.16, '5 u', coral]] as const)
        .map(([nombre, estante, nivel, cantidad, color], i) => (
          <g key={nombre} transform={`translate(0 ${i * 56})`}>
            {i > 0 && <path d="M34 108h222" stroke={t.linea} />}
            <T x={34} y={129} s={11.5} w={700} color={t.texto}>{nombre}</T>
            <T x={34} y={146} s={10} color={t.gris}>{estante}</T>
            <T x={256} y={129} s={12} w={800} color={t.texto} fin>{cantidad}</T>
            <Tramos t={t} x={160} y={140} w={96} partes={[[nivel, color]]} />
          </g>
        ))}
      <R x={18} y={348} w={254} h={138} r={16} fill={t.tarjeta} stroke={t.linea} />
      <T x={34} y={373} s={12} w={800} color={t.texto}>Movimientos recientes</T>
      {([['Ingreso', '+40 m', 'ok'], ['Salida interna', '−6 u', 'aviso'], ['Ingreso', '+12 u', 'ok']] as const).map(([tipo, cantidad, de], i) => (
        <g key={i}>
          <circle cx="40" cy={399 + i * 30} r="5" fill={tono(t, de)[1]} />
          <T x={54} y={403 + i * 30} s={11} color={t.texto}>{tipo}</T>
          <T x={256} y={403 + i * 30} s={11.5} w={700} color={tono(t, de)[1]} fin>{cantidad}</T>
        </g>
      ))}
    </Telefono>
  )
}

const porModulo: Partial<Record<VistaModulo, (vista: Vista) => ReactNode>> = {
  cobros: Cobros, ventas: Ventas, presupuestos: Ventas, compras: Compras, bodega: Bodega,
}

export function IlustracionModulo({ modulo, pestanas, activa, noche }: {
  modulo: VistaModulo; pestanas: string[]; activa: string; noche: boolean
}) {
  const Pantalla = porModulo[modulo]
  if (!Pantalla) return null
  return (
    <Lienzo ancho={440}>
      {sombra => (
        <>
          <Fondo cx={220} cy={290} r={178} />
          <Pantalla t={noche ? oscuro : claro} sombra={sombra} pestanas={pestanas} activa={activa} />
        </>
      )}
    </Lienzo>
  )
}
