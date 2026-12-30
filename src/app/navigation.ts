import { ANIMALS_ROUTES } from '@/features/animals'
import { AREAS_ROUTES } from '@/features/areas'
import { AUDIT_ROUTES } from '@/features/audit'
import { BACKUPS_ROUTES } from '@/features/backups'
import { CONTROLS_ROUTES } from '@/features/controls'
import { HEALTH_ROUTES } from '@/features/health'
import { INDICATORS_ROUTES } from '@/features/indicators'
import { INVENTORY_ROUTES, INVENTORY_CATEGORY_LABELS } from '@/features/inventory'
import { LOCATIONS_ROUTES } from '@/features/locations'
import { REPRODUCTION_ROUTES } from '@/features/reproduction'
import { REVIEWS_ROUTES } from '@/features/reviews'
import { ROLES_ROUTES } from '@/features/roles'
import { SALES_ROUTES } from '@/features/sales'
import { USERS_ROUTES } from '@/features/users'
import { PERMISSIONS } from '@/shared/config/permissions'
import type { NavItem } from '@/shared/types/navigation.types'
import type { IconName } from '@/shared/ui/Icon'

/** Ícono de cada sección del menú (cabecera del árbol). */
export const NAV_GROUP_ICONS: Record<string, IconName> = {
  Ganado: 'animal',
  Sanidad: 'shield',
  Producción: 'heart',
  Comercialización: 'cart',
  Inventario: 'box',
  Dashboard: 'chart',
  Administración: 'settings',
}

/** Menú principal. Al agregar un módulo nuevo, registrarlo aquí y en el router. */
export const NAVIGATION: NavItem[] = [
  { to: '/', label: 'Inicio', description: 'Resumen', icon: 'home', permissions: [] },
  {
    to: ANIMALS_ROUTES.list,
    label: 'Animales',
    description: 'Inventario de ovinos y caprinos, genealogía y fotos.',
    icon: 'animal',
    group: 'Ganado',
    permissions: [PERMISSIONS.ANIMALS_READ],
  },
  {
    to: LOCATIONS_ROUTES.locations,
    label: 'Ubicaciones y lotes',
    description: 'Corrales, potreros y lotes de manejo: quién está dónde y sus movimientos.',
    icon: 'pin',
    group: 'Ganado',
    alsoActiveOn: [LOCATIONS_ROUTES.groups],
    permissions: [PERMISSIONS.ANIMALS_READ],
  },
  {
    to: ANIMALS_ROUTES.weighingBatch,
    label: 'Jornada de pesaje',
    description: 'Registrar el peso de varios animales a la vez.',
    icon: 'activity',
    group: 'Ganado',
    permissions: [PERMISSIONS.WEIGHINGS_WRITE],
  },
  {
    to: CONTROLS_ROUTES.page,
    label: 'Controles',
    description: 'Destetes, controles de peso y sanitarios pendientes: registrar o justificar.',
    icon: 'check',
    group: 'Ganado',
    permissions: [],
    anyPermissions: [PERMISSIONS.WEIGHINGS_WRITE, PERMISSIONS.HEALTH_WRITE],
  },
  {
    to: ANIMALS_ROUTES.catalogs,
    label: 'Razas y colores',
    description: 'Catálogos para el registro de animales.',
    icon: 'palette',
    group: 'Ganado',
    permissions: [PERMISSIONS.ANIMAL_CATALOGS_MANAGE],
  },
  {
    to: REVIEWS_ROUTES.list,
    label: 'Datos por revisar',
    description: 'Madres, padres, partos y fechas que hay que verificar y corregir.',
    icon: 'alert',
    group: 'Ganado',
    permissions: [PERMISSIONS.REVIEWS_READ],
  },
  {
    to: HEALTH_ROUTES.records,
    label: 'Registro sanitario',
    description: 'Vacunas, desparasitaciones, tratamientos y manejo.',
    icon: 'shield',
    group: 'Sanidad',
    permissions: [PERMISSIONS.HEALTH_READ],
  },
  {
    to: HEALTH_ROUTES.protocol,
    label: 'Protocolo de crías',
    description: 'Selenio, vitaminas, desparasitación y destete de cada recién nacido según sus días.',
    icon: 'baby',
    group: 'Sanidad',
    permissions: [PERMISSIONS.HEALTH_READ],
  },
  {
    to: HEALTH_ROUTES.products,
    label: 'Productos veterinarios',
    description: 'Catálogo de productos y sus días de retiro.',
    icon: 'file',
    group: 'Sanidad',
    permissions: [PERMISSIONS.HEALTH_READ],
  },
  {
    to: REPRODUCTION_ROUTES.services,
    label: 'Montas',
    description: 'Montas, inseminaciones y diagnósticos de preñez.',
    icon: 'heart',
    group: 'Producción',
    permissions: [PERMISSIONS.REPRODUCTION_READ],
  },
  {
    to: REPRODUCTION_ROUTES.births,
    label: 'Partos',
    description: 'Partos y crías, incluidos los históricos.',
    icon: 'calendar',
    group: 'Producción',
    permissions: [PERMISSIONS.REPRODUCTION_READ],
  },
  {
    to: REPRODUCTION_ROUTES.stats,
    label: 'Indicadores',
    description: 'Fertilidad, prolificidad, partos múltiples e intervalo entre partos.',
    icon: 'chart',
    group: 'Producción',
    permissions: [PERMISSIONS.REPRODUCTION_READ],
  },
  {
    to: SALES_ROUTES.list,
    label: 'Ventas',
    description: 'Ventas de animales, pagos con su recibo y saldos por cobrar.',
    icon: 'cart',
    group: 'Comercialización',
    permissions: [PERMISSIONS.SALES_READ],
  },
  {
    to: SALES_ROUTES.offers,
    label: 'Oferta y reservas',
    description: 'Animales publicados con su precio, catálogo en PDF y animales apartados.',
    icon: 'tag',
    group: 'Comercialización',
    alsoActiveOn: [SALES_ROUTES.reservations],
    permissions: [PERMISSIONS.SALES_READ],
  },
  {
    to: SALES_ROUTES.customers,
    label: 'Clientes',
    description: 'Personas y cabañas que compran, sus compras y lo que deben.',
    icon: 'users',
    group: 'Comercialización',
    permissions: [PERMISSIONS.SALES_READ],
  },
  {
    to: SALES_ROUTES.commissions,
    label: 'Vendedores y comisiones',
    description: 'Vendedores, su comisión y lo que falta pagarles.',
    icon: 'user',
    group: 'Comercialización',
    permissions: [PERMISSIONS.SALES_READ, PERMISSIONS.SALES_COMMISSIONS],
  },
  {
    to: SALES_ROUTES.exchangeRates,
    label: 'Tipo de cambio',
    description: 'Bolivianos por dólar de cada día, para vender y cobrar en dólares.',
    icon: 'dollar',
    group: 'Comercialización',
    permissions: [],
  },
  {
    to: SALES_ROUTES.report,
    label: 'Reporte de ventas',
    description: 'Ingresos por mes, canal, evento, cliente, especie y categoría.',
    icon: 'chart',
    group: 'Comercialización',
    permissions: [PERMISSIONS.SALES_READ, PERMISSIONS.SALES_READ_ALL, PERMISSIONS.ANIMALS_READ_PRICE],
  },
  {
    to: INVENTORY_ROUTES.list,
    label: 'Todo el inventario',
    description: 'Resumen y avisos de todos los rubros; movimientos, consumo por corral, elaboración y costos.',
    icon: 'box',
    group: 'Inventario',
    alsoActiveOn: [INVENTORY_ROUTES.movements, INVENTORY_ROUTES.costs, '/inventario/articulos'],
    permissions: [PERMISSIONS.INVENTORY_READ],
  },
  // Cada rubro es un inventario aparte.
  ...(
    [
      ['FEED', 'wheat', 'Alimentos, sales y balanceados: stock, compras y vencimientos.'],
      ['MEDICINE', 'syringe', 'Vacunas, antiparasitarios y demás medicamentos, con sus lotes.'],
      ['VET_SUPPLY', 'flask', 'Jeringas, agujas, guantes y demás insumos veterinarios.'],
      ['TOOL', 'wrench', 'Herramientas: estado, responsable y revisiones.'],
      ['EQUIPMENT', 'scale', 'Equipos: estado, responsable, n.º de serie y revisiones.'],
      ['OTHER', 'layers', 'Terrenos, vehículos y demás bienes, p. ej. recibidos como pago.'],
    ] as const
  ).map(
    ([category, icon, description]): NavItem => ({
      to: INVENTORY_ROUTES.category(category),
      label: INVENTORY_CATEGORY_LABELS[category],
      description,
      icon,
      group: 'Inventario',
      permissions: [PERMISSIONS.INVENTORY_READ],
    }),
  ),
  {
    to: INDICATORS_ROUTES.dashboard,
    label: 'Indicadores',
    description: 'Rebaño, evolución del inventario, crecimiento, mortalidad y costos sanitarios.',
    icon: 'chart',
    group: 'Dashboard',
    permissions: [PERMISSIONS.INDICATORS_READ, PERMISSIONS.ANIMALS_READ],
  },
  {
    to: USERS_ROUTES.list,
    label: 'Usuarios',
    description: 'Personal, estados, roles y accesos individuales.',
    icon: 'users',
    group: 'Administración',
    permissions: [PERMISSIONS.USERS_READ],
  },
  {
    to: ROLES_ROUTES.list,
    label: 'Roles y permisos',
    description: 'Qué puede hacer cada rol dentro del sistema.',
    icon: 'shield',
    group: 'Administración',
    permissions: [PERMISSIONS.ROLES_READ],
  },
  {
    to: AREAS_ROUTES.list,
    label: 'Áreas',
    description: 'Áreas de trabajo de la cabaña.',
    icon: 'area',
    group: 'Administración',
    permissions: [PERMISSIONS.AREAS_READ],
  },
  {
    to: AUDIT_ROUTES.loginHistory,
    label: 'Auditoría',
    description: 'Inicios de sesión y registro de actividad: quién ingresó, modificó o borró cada dato.',
    icon: 'activity',
    group: 'Administración',
    placement: 'settings',
    permissions: [PERMISSIONS.AUDIT_READ],
  },
  {
    to: BACKUPS_ROUTES.page,
    label: 'Copias de seguridad',
    description: 'Descargar una copia completa de los datos, fotos y archivos, o restaurar una.',
    icon: 'download',
    group: 'Administración',
    placement: 'settings',
    permissions: [PERMISSIONS.BACKUPS_CREATE],
  },
]
