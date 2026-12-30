import { createBrowserRouter } from 'react-router'
import { AnimalFormPage, ANIMALS_ROUTES, CatalogsPage } from '@/features/animals'
import { AreasPage, AREAS_ROUTES } from '@/features/areas'
import { AUDIT_ROUTES, AuditPage } from '@/features/audit'
import { BackupsPage, BACKUPS_ROUTES } from '@/features/backups'
import {
  HealthEventPage,
  HealthRecordsPage,
  HEALTH_ROUTES,
  NewbornProtocolPage,
  VeterinaryProductsPage,
} from '@/features/health'
import {
  AUTH_ROUTES,
  ChangePasswordPage,
  LoginPage,
  ProfilePage,
  RequireAuth,
  RequirePermission,
} from '@/features/auth'
import { ControlsPage, CONTROLS_ROUTES } from '@/features/controls'
import { IndicatorsPage, INDICATORS_ROUTES } from '@/features/indicators'
import {
  InventoryCostsPage,
  InventoryItemPage,
  InventoryMovementsPage,
  InventoryPensPage,
  InventoryProductionPage,
  InventoryPage,
  INVENTORY_CATEGORIES,
  INVENTORY_ROUTES,
} from '@/features/inventory'
import {
  AnimalGroupDetailPage,
  AnimalGroupsPage,
  LocationDetailPage,
  LocationsPage,
  LOCATIONS_ROUTES,
} from '@/features/locations'
import { DashboardPage } from '@/features/dashboard'
import {
  BirthDetailPage,
  BirthFormPage,
  BirthsPage,
  BreedingServiceDetailPage,
  BreedingServiceFormPage,
  BreedingServicesPage,
  REPRODUCTION_ROUTES,
  ReproductionStatsPage,
} from '@/features/reproduction'
import { NotificationsPage, NOTIFICATIONS_ROUTES } from '@/features/notifications'
import { ReviewsPage, REVIEWS_ROUTES } from '@/features/reviews'
import { RoleEditorPage, RolesPage, ROLES_ROUTES } from '@/features/roles'
import {
  CommissionsPage,
  CustomerDetailPage,
  CustomersPage,
  ExchangeRatesPage,
  NewSalePage,
  OffersPage,
  ReservationsPage,
  SaleDetailPage,
  SALES_ROUTES,
  SalesLayout,
  SalesPage,
  SalesReportPage,
} from '@/features/sales'
import { UserDetailPage, UsersPage, USERS_ROUTES } from '@/features/users'
import { PERMISSIONS } from '@/shared/config/permissions'
import { MainLayout } from '../layouts/MainLayout'
import { AnimalDetailRoute } from './AnimalDetailRoute'
import { NAVIGATION } from '../navigation'
import { NotFoundPage } from './NotFoundPage'
import { AnimalsRoute, HealthBatchRoute, WeighingBatchRoute } from './PlacementRoutes'
import { SettingsPage, SETTINGS_ROUTE } from '../settings/SettingsPage'

export const router = createBrowserRouter([
  { path: AUTH_ROUTES.login, element: <LoginPage /> },
  {
    element: <RequireAuth />,
    children: [
      { path: AUTH_ROUTES.changePassword, element: <ChangePasswordPage /> },
      {
        element: <MainLayout />,
        children: [
          { index: true, element: <DashboardPage modules={NAVIGATION} /> },
          { path: AUTH_ROUTES.profile, element: <ProfilePage /> },
          { path: SETTINGS_ROUTE, element: <SettingsPage /> },
          { path: NOTIFICATIONS_ROUTES.list, element: <NotificationsPage /> },
          {
            element: (
              <RequirePermission anyPermissions={[PERMISSIONS.WEIGHINGS_WRITE, PERMISSIONS.HEALTH_WRITE]} />
            ),
            children: [{ path: CONTROLS_ROUTES.page, element: <ControlsPage /> }],
          },
          {
            element: <RequirePermission permissions={[PERMISSIONS.ANIMALS_READ]} />,
            children: [
              { path: ANIMALS_ROUTES.list, element: <AnimalsRoute /> },
              { path: ANIMALS_ROUTES.detailPattern, element: <AnimalDetailRoute /> },
              { path: LOCATIONS_ROUTES.locations, element: <LocationsPage /> },
              { path: LOCATIONS_ROUTES.locationDetailPattern, element: <LocationDetailPage /> },
              { path: LOCATIONS_ROUTES.groups, element: <AnimalGroupsPage /> },
              { path: LOCATIONS_ROUTES.groupDetailPattern, element: <AnimalGroupDetailPage /> },
            ],
          },
          {
            element: <RequirePermission permissions={[PERMISSIONS.ANIMALS_CREATE]} />,
            children: [{ path: ANIMALS_ROUTES.create, element: <AnimalFormPage /> }],
          },
          {
            element: <RequirePermission permissions={[PERMISSIONS.ANIMALS_UPDATE]} />,
            children: [{ path: ANIMALS_ROUTES.editPattern, element: <AnimalFormPage /> }],
          },
          {
            element: <RequirePermission permissions={[PERMISSIONS.ANIMAL_CATALOGS_MANAGE]} />,
            children: [{ path: ANIMALS_ROUTES.catalogs, element: <CatalogsPage /> }],
          },
          {
            element: <RequirePermission permissions={[PERMISSIONS.WEIGHINGS_WRITE]} />,
            children: [{ path: ANIMALS_ROUTES.weighingBatch, element: <WeighingBatchRoute /> }],
          },
          {
            element: <RequirePermission permissions={[PERMISSIONS.HEALTH_READ]} />,
            children: [
              { path: HEALTH_ROUTES.records, element: <HealthRecordsPage /> },
              { path: HEALTH_ROUTES.products, element: <VeterinaryProductsPage /> },
              { path: HEALTH_ROUTES.protocol, element: <NewbornProtocolPage /> },
            ],
          },
          {
            element: <RequirePermission permissions={[PERMISSIONS.HEALTH_WRITE]} />,
            children: [
              { path: HEALTH_ROUTES.batch, element: <HealthBatchRoute /> },
              { path: HEALTH_ROUTES.event, element: <HealthEventPage /> },
            ],
          },
          {
            element: <RequirePermission permissions={[PERMISSIONS.REPRODUCTION_WRITE]} />,
            children: [{ path: REPRODUCTION_ROUTES.newService, element: <BreedingServiceFormPage /> }],
          },
          {
            element: (
              <RequirePermission permissions={[PERMISSIONS.REPRODUCTION_WRITE, PERMISSIONS.ANIMALS_CREATE]} />
            ),
            children: [{ path: REPRODUCTION_ROUTES.newBirth, element: <BirthFormPage /> }],
          },
          {
            element: <RequirePermission permissions={[PERMISSIONS.REPRODUCTION_READ]} />,
            children: [
              { path: REPRODUCTION_ROUTES.services, element: <BreedingServicesPage /> },
              { path: REPRODUCTION_ROUTES.serviceDetailPattern, element: <BreedingServiceDetailPage /> },
              { path: REPRODUCTION_ROUTES.births, element: <BirthsPage /> },
              { path: REPRODUCTION_ROUTES.birthDetailPattern, element: <BirthDetailPage /> },
              { path: REPRODUCTION_ROUTES.stats, element: <ReproductionStatsPage /> },
            ],
          },
          // Comercialización, con el aviso del tipo de cambio del día arriba.
          {
            element: <SalesLayout />,
            children: [
              {
                element: <RequirePermission permissions={[PERMISSIONS.SALES_READ]} />,
                children: [
                  { path: SALES_ROUTES.list, element: <SalesPage /> },
                  { path: SALES_ROUTES.detailPattern, element: <SaleDetailPage /> },
                  { path: SALES_ROUTES.offers, element: <OffersPage /> },
                  { path: SALES_ROUTES.reservations, element: <ReservationsPage /> },
                  { path: SALES_ROUTES.customers, element: <CustomersPage /> },
                  { path: SALES_ROUTES.customerDetailPattern, element: <CustomerDetailPage /> },
                ],
              },
              {
                element: (
                  <RequirePermission
                    permissions={[PERMISSIONS.SALES_READ, PERMISSIONS.SALES_CREATE, PERMISSIONS.ANIMALS_READ_PRICE]}
                  />
                ),
                children: [{ path: SALES_ROUTES.create, element: <NewSalePage /> }],
              },
              {
                element: <RequirePermission permissions={[PERMISSIONS.SALES_READ, PERMISSIONS.SALES_COMMISSIONS]} />,
                children: [{ path: SALES_ROUTES.commissions, element: <CommissionsPage /> }],
              },
              {
                element: (
                  <RequirePermission
                    permissions={[PERMISSIONS.SALES_READ, PERMISSIONS.SALES_READ_ALL, PERMISSIONS.ANIMALS_READ_PRICE]}
                  />
                ),
                children: [{ path: SALES_ROUTES.report, element: <SalesReportPage /> }],
              },
            ],
          },
          { path: SALES_ROUTES.exchangeRates, element: <ExchangeRatesPage /> },
          {
            element: <RequirePermission permissions={[PERMISSIONS.INVENTORY_READ]} />,
            children: [
              { path: INVENTORY_ROUTES.list, element: <InventoryPage /> },
              // Un inventario por rubro; `key` reinicia los filtros al cambiar de rubro.
              ...INVENTORY_CATEGORIES.map((category) => ({
                path: INVENTORY_ROUTES.category(category),
                element: <InventoryPage key={category} category={category} />,
              })),
              { path: INVENTORY_ROUTES.detailPattern, element: <InventoryItemPage /> },
              { path: INVENTORY_ROUTES.movements, element: <InventoryMovementsPage /> },
              { path: INVENTORY_ROUTES.pens, element: <InventoryPensPage /> },
              { path: INVENTORY_ROUTES.production, element: <InventoryProductionPage /> },
            ],
          },
          {
            element: <RequirePermission permissions={[PERMISSIONS.INVENTORY_READ, PERMISSIONS.INVENTORY_READ_COSTS]} />,
            children: [{ path: INVENTORY_ROUTES.costs, element: <InventoryCostsPage /> }],
          },
          {
            element: <RequirePermission permissions={[PERMISSIONS.INDICATORS_READ, PERMISSIONS.ANIMALS_READ]} />,
            children: [{ path: INDICATORS_ROUTES.dashboard, element: <IndicatorsPage /> }],
          },
          {
            element: <RequirePermission permissions={[PERMISSIONS.REVIEWS_READ]} />,
            children: [{ path: REVIEWS_ROUTES.list, element: <ReviewsPage /> }],
          },
          {
            element: <RequirePermission permissions={[PERMISSIONS.AUDIT_READ]} />,
            children: [{ path: AUDIT_ROUTES.loginHistory, element: <AuditPage /> }],
          },
          {
            element: <RequirePermission permissions={[PERMISSIONS.BACKUPS_CREATE]} />,
            children: [{ path: BACKUPS_ROUTES.page, element: <BackupsPage /> }],
          },
          {
            element: <RequirePermission permissions={[PERMISSIONS.USERS_READ]} />,
            children: [
              { path: USERS_ROUTES.list, element: <UsersPage /> },
              { path: USERS_ROUTES.detailPattern, element: <UserDetailPage /> },
            ],
          },
          {
            element: <RequirePermission permissions={[PERMISSIONS.ROLES_READ]} />,
            children: [
              { path: ROLES_ROUTES.list, element: <RolesPage /> },
              { path: ROLES_ROUTES.detailPattern, element: <RoleEditorPage /> },
            ],
          },
          {
            element: <RequirePermission permissions={[PERMISSIONS.ROLES_CREATE]} />,
            children: [{ path: ROLES_ROUTES.create, element: <RoleEditorPage /> }],
          },
          {
            element: <RequirePermission permissions={[PERMISSIONS.AREAS_READ]} />,
            children: [{ path: AREAS_ROUTES.list, element: <AreasPage /> }],
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
])
