export const LOCATIONS_ROUTES = {
  locations: '/ubicaciones',
  locationDetail: (id: string) => `/ubicaciones/${id}`,
  locationDetailPattern: '/ubicaciones/:locationId',
  groups: '/lotes',
  groupDetail: (id: string) => `/lotes/${id}`,
  groupDetailPattern: '/lotes/:groupId',
} as const
