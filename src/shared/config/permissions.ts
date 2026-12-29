/**
 * Códigos de permiso del backend (ver docs/FRONTEND.md, sección 3).
 * Mantener sincronizado con permission-catalog.ts del backend.
 */
export const PERMISSIONS = {
  USERS_READ: 'users:read',
  USERS_CREATE: 'users:create',
  USERS_UPDATE: 'users:update',
  USERS_CHANGE_STATUS: 'users:change-status',
  USERS_ASSIGN_ROLES: 'users:assign-roles',
  USERS_ASSIGN_PERMISSIONS: 'users:assign-permissions',
  USERS_RESET_PASSWORD: 'users:reset-password',
  USERS_DELETE: 'users:delete',

  ROLES_READ: 'roles:read',
  ROLES_CREATE: 'roles:create',
  ROLES_UPDATE: 'roles:update',
  ROLES_DELETE: 'roles:delete',

  AREAS_READ: 'areas:read',
  AREAS_CREATE: 'areas:create',
  AREAS_UPDATE: 'areas:update',
  AREAS_DELETE: 'areas:delete',

  ANIMALS_READ: 'animals:read',
  ANIMALS_CREATE: 'animals:create',
  ANIMALS_UPDATE: 'animals:update',
  ANIMALS_CHANGE_STATUS: 'animals:change-status',
  ANIMALS_DELETE: 'animals:delete',
  ANIMALS_ISSUE_CERTIFICATE: 'animals:issue-certificate',
  ANIMALS_CONFIRM_GENETIC_CATEGORY: 'animals:confirm-genetic-category',
  ANIMALS_READ_PRICE: 'animals:read-price',
  ANIMALS_SET_PRICE: 'animals:set-price',
  ANIMAL_CATALOGS_MANAGE: 'animal-catalogs:manage',
  ANIMAL_PHOTOS_UPLOAD: 'animal-photos:upload',
  ANIMAL_PHOTOS_DELETE: 'animal-photos:delete',

  WEIGHINGS_WRITE: 'weighings:write',

  HEALTH_READ: 'health:read',
  HEALTH_WRITE: 'health:write',
  HEALTH_OVERRIDE_WITHDRAWAL: 'health:override-withdrawal',
  HEALTH_PROTOCOL: 'health:protocol',
  VETERINARY_PRODUCTS_MANAGE: 'veterinary-products:manage',

  REPRODUCTION_READ: 'reproduction:read',
  REPRODUCTION_WRITE: 'reproduction:write',
  REPRODUCTION_OVERRIDE_KINSHIP: 'reproduction:override-kinship',

  REVIEWS_READ: 'reviews:read',
  REVIEWS_CREATE: 'reviews:create',
  REVIEWS_RESOLVE: 'reviews:resolve',

  AUDIT_READ: 'audit:read',
  BACKUPS_CREATE: 'backups:create',
  EXPORTS_DOWNLOAD: 'exports:download',

  LOCATIONS_MANAGE: 'locations:manage',
  ANIMAL_GROUPS_MANAGE: 'animal-groups:manage',
  ANIMALS_MOVE: 'animals:move',

  SALES_READ: 'sales:read',
  CUSTOMERS_MANAGE: 'customers:manage',
  SALES_CREATE: 'sales:create',
  SALES_CANCEL: 'sales:cancel',
  SALES_COLLECT: 'sales:collect',
  SALES_COMMISSIONS: 'sales:commissions',
  SALES_READ_ALL: 'sales:read-all',
  SALES_OVERRIDE: 'sales:override',
  SALES_RETURN: 'sales:return',
  EXCHANGE_RATES_MANAGE: 'exchange-rates:manage',

  INVENTORY_READ: 'inventory:read',
  INVENTORY_READ_COSTS: 'inventory:read-costs',
  INVENTORY_MANAGE: 'inventory:manage',
  INVENTORY_PURCHASE: 'inventory:purchase',
  INVENTORY_MOVE: 'inventory:move',
  INVENTORY_ADJUST: 'inventory:adjust',
  INVENTORY_PRODUCE: 'inventory:produce',

  INDICATORS_READ: 'indicators:read',
  BACKUPS_RESTORE: 'backups:restore',

  NOTIFICATIONS_SETTINGS: 'notifications:settings',
} as const

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS]
