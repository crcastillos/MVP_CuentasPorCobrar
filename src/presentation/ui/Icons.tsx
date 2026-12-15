import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement>

const base = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  viewBox: '0 0 24 24',
  'aria-hidden': true,
}

export const ShieldIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M12 3.2 19 6v5.7c0 4.3-2.8 8-7 10.1-4.2-2.1-7-5.8-7-10.1V6l7-2.8Z" />
    <path d="m8.8 12.1 2.3 2.3 4.3-4.5" />
  </svg>
)

export const UploadIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M12 16V4.8" />
    <path d="m7.6 9.2 4.4-4.4 4.4 4.4" />
    <path d="M4.5 15.6v2.9a1.9 1.9 0 0 0 1.9 1.9h11.2a1.9 1.9 0 0 0 1.9-1.9v-2.9" />
  </svg>
)

export const FolderIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M3.7 7.2a2 2 0 0 1 2-2h3l1.8 2.1h6.8a2 2 0 0 1 2 2v7.6a2 2 0 0 1-2 2H5.7a2 2 0 0 1-2-2Z" />
  </svg>
)

export const FileIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M13.6 3.6H7.9a2 2 0 0 0-2 2v12.8a2 2 0 0 0 2 2h8.2a2 2 0 0 0 2-2V8.1Z" />
    <path d="M13.4 3.8v4.3h4.4" />
    <path d="M9.2 13.2h5.6M9.2 16.4h4" />
  </svg>
)

export const TrashIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M4.8 6.6h14.4" />
    <path d="M9.4 6.6V5.2a1.4 1.4 0 0 1 1.4-1.4h2.4a1.4 1.4 0 0 1 1.4 1.4v1.4" />
    <path d="M6.6 6.6l.8 12a1.6 1.6 0 0 0 1.6 1.5h6a1.6 1.6 0 0 0 1.6-1.5l.8-12" />
  </svg>
)

export const DownloadIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M12 4.4v11" />
    <path d="m7.6 11 4.4 4.4L16.4 11" />
    <path d="M4.8 19.4h14.4" />
  </svg>
)

export const ReporteVentaIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M13.5 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9zM13.5 3.5V9H19" />
    <path d="M9 16.8v-2.5m3 2.5v-5m3 5v-3.7" />
  </svg>
)

export const ResumenGeneralIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M4 4v16h16M8 16v-4m4 4V9m4 7V6m4 10V4" />
  </svg>
)

export const RetencionesIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M5 4h14v16l-3.5-2-3.5 2-3.5-2L5 20V4zM9 14l6-6" />
    <circle cx="9.5" cy="8.5" r="1" />
    <circle cx="14.5" cy="13.5" r="1" />
  </svg>
)

export const PrintIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M7.2 8.6V4.8h9.6v3.8" />
    <path d="M7.2 17.2H5.6a1.8 1.8 0 0 1-1.8-1.8v-4.6a1.8 1.8 0 0 1 1.8-1.8h12.8a1.8 1.8 0 0 1 1.8 1.8v4.6a1.8 1.8 0 0 1-1.8 1.8h-1.6" />
    <path d="M7.2 14h9.6v5.2H7.2Z" />
  </svg>
)

export const CheckIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="m5.2 12.6 4.3 4.3 9.3-9.8" />
  </svg>
)

export const AlertIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M12 4.6 21 20H3Z" />
    <path d="M12 9.6v4.6" />
    <path d="M12 17.2h.01" />
  </svg>
)

export const EyeIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M2.8 12S6.2 6.2 12 6.2 21.2 12 21.2 12 17.8 17.8 12 17.8 2.8 12 2.8 12Z" />
    <circle cx="12" cy="12" r="2.7" />
  </svg>
)

export const ZoomInIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <circle cx="10.8" cy="10.8" r="6.2" />
    <path d="m19.4 19.4-3.6-3.6M10.8 8.4v4.8M8.4 10.8h4.8" />
  </svg>
)

export const ZoomOutIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <circle cx="10.8" cy="10.8" r="6.2" />
    <path d="m19.4 19.4-3.6-3.6M8.4 10.8h4.8" />
  </svg>
)

export const ChevronLeftIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="m14.4 6.6-5.4 5.4 5.4 5.4" />
  </svg>
)

export const ChevronRightIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="m9.6 6.6 5.4 5.4-5.4 5.4" />
  </svg>
)

export const CloseIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="m6.4 6.4 11.2 11.2M17.6 6.4 6.4 17.6" />
  </svg>
)

export const LockIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <rect x="5" y="10.6" width="14" height="9.2" rx="2" />
    <path d="M8.4 10.6V7.8a3.6 3.6 0 0 1 7.2 0v2.8" />
  </svg>
)

export const CopyIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15V6a2 2 0 0 1 2-2h9" />
  </svg>
)

export const SaveIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M5.4 4.6h9.2L19 9v10.4a.8.8 0 0 1-.8.8H5.8a.8.8 0 0 1-.8-.8V5.4a.8.8 0 0 1 .4-.8Z" />
    <path d="M8.2 4.6v4.2h6.4V4.6" />
    <path d="M8.2 20.2v-5.4h7.6v5.4" />
  </svg>
)

export const SearchIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <circle cx="10.8" cy="10.8" r="6.2" />
    <path d="m19.4 19.4-3.6-3.6" />
  </svg>
)

export const PlusIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M12 5v14M5 12h14" />
  </svg>
)

export const MinusIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M5 12h14" />
  </svg>
)

export const SendIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M20.5 3.5 10.2 13.8" />
    <path d="m20.5 3.5-6.6 17-3.7-6.7-6.7-3.7Z" />
  </svg>
)

export const MessageIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M5 5.8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7.4a2 2 0 0 1-2 2H9.6l-4.6 3.3Z" />
    <path d="M8.5 8.5h7M8.5 11.2h4.5" />
  </svg>
)

export const FilterIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M4.2 5.4h15.6l-6.1 7.3v5.2l-3.4 1.8v-7Z" />
  </svg>
)

export const RefreshIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M19.4 12a7.4 7.4 0 1 1-2.2-5.2" />
    <path d="M19.6 5.2v4.6h-4.6" />
  </svg>
)

export const SparkIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M12 3.4v3.2M12 17.4v3.2M3.4 12h3.2M17.4 12h3.2" />
    <path d="m6.4 6.4 2.3 2.3M15.3 15.3l2.3 2.3M17.6 6.4l-2.3 2.3M8.7 15.3l-2.3 2.3" />
  </svg>
)

export const SpinnerIcon = (props: IconProps) => (
  <svg {...base} {...props} className={`animate-spin ${props.className ?? ''}`}>
    <path d="M12 3.6a8.4 8.4 0 1 1-8.4 8.4" />
  </svg>
)

export const CalendarIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <rect x="3.8" y="5.4" width="16.4" height="15" rx="2" />
    <path d="M8 3.6v3.6M16 3.6v3.6M3.8 10h16.4" />
  </svg>
)

export const CashIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <rect x="2.8" y="6.4" width="18.4" height="11.2" rx="2" />
    <circle cx="12" cy="12" r="2.4" />
    <path d="M6.2 10.2v3.6M17.8 10.2v3.6" />
  </svg>
)

export const CreditCardIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <rect x="2.8" y="5.4" width="18.4" height="13.2" rx="2" />
    <path d="M2.8 10h18.4M6.4 14.8h3.4" />
  </svg>
)

export const EditIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M4.2 19.8h4.2L19 9.2a2.3 2.3 0 0 0-3.2-3.2L5.2 16.6Z" />
    <path d="m14.4 7.4 2.2 2.2" />
  </svg>
)

export const InfoIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <circle cx="12" cy="12" r="8.4" />
    <path d="M12 10.8v5M12 7.8h.01" />
  </svg>
)

export const GearIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
)

export const CartIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <circle cx="8" cy="20.6" r="1" />
    <circle cx="18.6" cy="20.6" r="1" />
    <path d="M2.4 3.4h1.8l2.6 12a2 2 0 0 0 2 1.6h9.3a2 2 0 0 0 1.9-1.5l1.6-7.3H5.3" />
  </svg>
)

export const BankIcon = (props: IconProps) => (
  <svg {...base} {...props}>
    <path d="M3.6 9.6 12 4.3l8.4 5.3" />
    <path d="M5.8 10.6v7.2M10 10.6v7.2M14 10.6v7.2M18.2 10.6v7.2" />
    <path d="M3.6 20.1h16.8" />
  </svg>
)
