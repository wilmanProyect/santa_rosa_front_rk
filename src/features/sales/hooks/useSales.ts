import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { customersApi, exchangeRatesApi, fetchAll, offersApi, reservationsApi, salesApi, sellersApi } from '../api/sales.api'
import type {
  CommissionFilters,
  CreateReservationInput,
  CreateSaleInput,
  CustomerFilters,
  CurrencyInput,
  Commission,
  CustomerInput,
  ExchangeRateFilters,
  OfferFilters,
  OfferItemInput,
  PaymentInput,
  RefundInput,
  ReservationFilters,
  ReturnInput,
  SaleFilters,
  SalesReportFilters,
  SellerInput,
  UpdateSaleInput,
} from '../types/sales.types'

/** Todo cuelga de `sales`: una venta cambia ofertas, reservas, clientes y comisiones a la vez. */
export const salesKeys = {
  all: ['sales'] as const,
  list: (filters: SaleFilters) => ['sales', 'list', filters] as const,
  detail: (id: string) => ['sales', 'detail', id] as const,
  offers: (filters: OfferFilters) => ['sales', 'offers', filters] as const,
  reservations: (filters: ReservationFilters) => ['sales', 'reservations', filters] as const,
  availability: ['sales', 'availability'] as const,
  customers: (filters: CustomerFilters) => ['sales', 'customers', filters] as const,
  customer: (id: string) => ['sales', 'customer', id] as const,
  sellers: (isActive?: boolean) => ['sales', 'sellers', isActive ?? 'all'] as const,
  commissions: (filters: CommissionFilters) => ['sales', 'commissions', filters] as const,
  report: (filters: SalesReportFilters) => ['sales', 'report', filters] as const,
  animal: (animalId: string) => ['sales', 'animal', animalId] as const,
}

// ---------- Consultas ----------
export function useSales(filters: SaleFilters, enabled = true) {
  return useQuery({
    queryKey: salesKeys.list(filters),
    queryFn: ({ signal }) => salesApi.list(filters, signal),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useSale(id: string | undefined) {
  return useQuery({ queryKey: salesKeys.detail(id ?? ''), queryFn: () => salesApi.get(id!), enabled: !!id })
}

export function useOffers(filters: OfferFilters) {
  return useQuery({
    queryKey: salesKeys.offers(filters),
    queryFn: ({ signal }) => offersApi.list(filters, signal),
    placeholderData: keepPreviousData,
  })
}

export function useReservations(filters: ReservationFilters) {
  return useQuery({
    queryKey: salesKeys.reservations(filters),
    queryFn: ({ signal }) => reservationsApi.list(filters, signal),
    placeholderData: keepPreviousData,
  })
}

/** Todas las ofertas abiertas y reservas activas: precio y disponibilidad en Nueva venta. */
export function useAvailability() {
  return useQuery({
    queryKey: salesKeys.availability,
    queryFn: async () => {
      const [offers, reservations] = await Promise.all([
        fetchAll((page, limit) => offersApi.list({ page, limit })),
        fetchAll((page, limit) => reservationsApi.list({ status: 'ACTIVE', page, limit })),
      ])
      return { offers, reservations }
    },
  })
}

export function useCustomers(filters: CustomerFilters, enabled = true) {
  return useQuery({
    queryKey: salesKeys.customers(filters),
    queryFn: ({ signal }) => customersApi.list(filters, signal),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useCustomer(id: string | undefined) {
  return useQuery({ queryKey: salesKeys.customer(id ?? ''), queryFn: () => customersApi.get(id!), enabled: !!id })
}

export function useSellers(isActive?: boolean) {
  return useQuery({ queryKey: salesKeys.sellers(isActive), queryFn: () => sellersApi.list(isActive) })
}

export function useCommissions(filters: CommissionFilters, enabled = true) {
  return useQuery({
    queryKey: salesKeys.commissions(filters),
    queryFn: ({ signal }) => salesApi.commissions(filters, signal),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useSalesReport(filters: SalesReportFilters, enabled = true) {
  return useQuery({
    queryKey: salesKeys.report(filters),
    queryFn: ({ signal }) => salesApi.report(filters, signal),
    placeholderData: keepPreviousData,
    enabled,
  })
}

/** Oferta, reserva y venta vigentes del animal (exige `sales:read`). */
export function useAnimalCommercial(animalId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: salesKeys.animal(animalId ?? ''),
    queryFn: () => salesApi.ofAnimal(animalId!),
    enabled: enabled && !!animalId,
  })
}

// ---------- Tipo de cambio ----------
export const exchangeRateKeys = {
  all: ['exchange-rates'] as const,
  current: ['exchange-rates', 'current'] as const,
  list: (filters: ExchangeRateFilters) => ['exchange-rates', 'list', filters] as const,
  on: (date: string) => ['exchange-rates', 'on', date] as const,
}

export function useCurrentExchangeRate() {
  return useQuery({ queryKey: exchangeRateKeys.current, queryFn: exchangeRatesApi.current })
}

export function useExchangeRates(filters: ExchangeRateFilters, enabled = true) {
  return useQuery({
    queryKey: exchangeRateKeys.list(filters),
    queryFn: ({ signal }) => exchangeRatesApi.list(filters, signal),
    placeholderData: keepPreviousData,
    enabled,
  })
}

/** El tipo de cambio de una fecha exacta; `null`: nadie lo registró. */
export function useExchangeRateOn(date: string, enabled = true) {
  return useQuery({
    queryKey: exchangeRateKeys.on(date),
    queryFn: async () => (await exchangeRatesApi.list({ from: date, to: date, limit: 1 })).items[0] ?? null,
    enabled: enabled && /^\d{4}-\d{2}-\d{2}$/.test(date),
  })
}

/** Cambiar un tipo de cambio mueve los equivalentes en Bs de las ofertas (`listPriceBs`). */
function useInvalidateRates() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: exchangeRateKeys.all }),
      queryClient.invalidateQueries({ queryKey: salesKeys.all }),
    ])
}

export function useSetExchangeRate() {
  const invalidate = useInvalidateRates()
  return useMutation({
    mutationFn: ({ date, rate }: { date: string; rate: number }) => exchangeRatesApi.set(date, rate),
    onSuccess: invalidate,
  })
}

export function useSyncOfficialRate() {
  const invalidate = useInvalidateRates()
  return useMutation({ mutationFn: () => exchangeRatesApi.syncOfficial(), onSuccess: invalidate })
}

export function useDeleteExchangeRate() {
  const invalidate = useInvalidateRates()
  return useMutation({ mutationFn: (date: string) => exchangeRatesApi.remove(date), onSuccess: invalidate })
}

// ---------- Cambios ----------
function useInvalidateSales() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: salesKeys.all })
}

/**
 * Registrar o anular una venta saca o devuelve animales al inventario: además de `sales`, se
 * refrescan las features que dependen de él (claves literales, para no importarlas a todas).
 */
const INVENTORY_KEYS = [
  'sales',
  'animals',
  'locations',
  'animal-groups',
  'movements',
  'controls',
  'reproduction',
  'reminders',
  'indicators',
]

function useInvalidateInventory() {
  const queryClient = useQueryClient()
  return () => Promise.all(INVENTORY_KEYS.map((key) => queryClient.invalidateQueries({ queryKey: [key] })))
}

export function useCreateSale() {
  const invalidate = useInvalidateInventory()
  return useMutation({ mutationFn: (body: CreateSaleInput) => salesApi.create(body), onSuccess: invalidate })
}

export function useCancelSale() {
  const invalidate = useInvalidateInventory()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => salesApi.cancel(id, reason),
    onSuccess: invalidate,
  })
}

export function useUpdateSale() {
  const invalidate = useInvalidateSales()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateSaleInput }) => salesApi.update(id, body),
    onSuccess: invalidate,
  })
}

export function useAddPayment() {
  const invalidate = useInvalidateSales()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: PaymentInput }) => salesApi.addPayment(id, body),
    onSuccess: invalidate,
  })
}

export function useAddRefund() {
  const invalidate = useInvalidateSales()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: RefundInput }) => salesApi.addRefund(id, body),
    onSuccess: invalidate,
  })
}

/** Los animales devueltos vuelven al inventario. */
export function useCreateReturn() {
  const invalidate = useInvalidateInventory()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: ReturnInput }) => salesApi.createReturn(id, body),
    onSuccess: invalidate,
  })
}

export function useVoidPayment() {
  const invalidate = useInvalidateSales()
  return useMutation({
    mutationFn: ({ id, paymentId, reason }: { id: string; paymentId: string; reason: string }) =>
      salesApi.voidPayment(id, paymentId, reason),
    onSuccess: invalidate,
  })
}

/** Marca la comisión como pagada (`paidOn`) o quita ese pago (`null`). */
export function useCommissionPayment() {
  const invalidate = useInvalidateSales()
  return useMutation({
    mutationFn: ({ id, paidOn }: { id: string; paidOn: string | null }) =>
      paidOn ? salesApi.payCommission(id, paidOn) : salesApi.undoCommission(id),
    onSuccess: invalidate,
  })
}

export function useCreateOffers() {
  const invalidate = useInvalidateSales()
  return useMutation({
    mutationFn: ({ items, commission }: { items: OfferItemInput[]; commission?: Commission }) =>
      offersApi.create(items, commission),
    onSuccess: invalidate,
  })
}

export function useUpdateOffer() {
  const invalidate = useInvalidateSales()
  return useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string
      body: CurrencyInput & { listPrice: number; notes: string | null; commission?: Commission | null }
    }) =>
      offersApi.update(id, body),
    onSuccess: invalidate,
  })
}

export function useWithdrawOffer() {
  const invalidate = useInvalidateSales()
  return useMutation({ mutationFn: (id: string) => offersApi.withdraw(id), onSuccess: invalidate })
}

export function useCreateReservation() {
  const invalidate = useInvalidateSales()
  return useMutation({
    mutationFn: (body: CreateReservationInput) => reservationsApi.create(body),
    onSuccess: invalidate,
  })
}

export function useUpdateReservation() {
  const invalidate = useInvalidateSales()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: { expiresOn: string; notes: string | null } }) =>
      reservationsApi.update(id, body),
    onSuccess: invalidate,
  })
}

export function useCancelReservation() {
  const invalidate = useInvalidateSales()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => reservationsApi.cancel(id, reason),
    onSuccess: invalidate,
  })
}

export function useSaveCustomer() {
  const invalidate = useInvalidateSales()
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: CustomerInput }) =>
      id ? customersApi.update(id, body) : customersApi.create(body),
    onSuccess: invalidate,
  })
}

export function useDeleteCustomer() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => customersApi.remove(id),
    // Solo los listados: volver a pedir la ficha borrada respondería 404 mientras se sale de ella.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sales', 'customers'] }),
  })
}

export function useSaveSeller() {
  const invalidate = useInvalidateSales()
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: SellerInput & { isActive?: boolean } }) => {
      if (id) return sellersApi.update(id, body)
      const { isActive: _isActive, ...input } = body
      return sellersApi.create(input)
    },
    onSuccess: invalidate,
  })
}

export function useDeleteSeller() {
  const invalidate = useInvalidateSales()
  return useMutation({ mutationFn: (id: string) => sellersApi.remove(id), onSuccess: invalidate })
}
