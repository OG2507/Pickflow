// Monthly sales totals per product and channel. No customer details.

export type SalesLine = {
  orderid: number
  productid: number | null
  sku: string | null
  productname: string | null
  quantityordered: number
  tblorders: { orderdate: string; ordersource: string | null }
}
export type SalesProduct = { productid: number; sku: string; altsku: string | null; productname: string }
export type SalesMapping = { websitesku: string; realsku: string }
export type SalesTotal = {
  month: string
  pickflow_sku: string
  name: string
  channel: string
  orders: number
  units: number
  recognised: boolean
}

const key = (sku: string | null) => (sku ?? '').trim().toUpperCase()

const monthFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London', year: 'numeric', month: '2-digit',
})

export function londonMonth(date: string): string {
  const parts = Object.fromEntries(monthFormat.formatToParts(new Date(date)).map((p) => [p.type, p.value]))
  return `${parts.year}-${parts.month}`
}

export function parseSalesMonths(body: unknown): { from: string; to: string } {
  const { from, to } = (body ?? {}) as { from?: unknown; to?: unknown }
  const valid = (month: unknown): month is string =>
    typeof month === 'string' && /^20\d{2}-(0[1-9]|1[0-2])$/.test(month)
  if (!valid(from) || !valid(to) || from > to) {
    throw new Error('from and to must be months like 2026-01, with from no later than to')
  }
  return { from, to }
}

function channelName(source: string | null): string {
  if (source === 'Shopwired') return "JK's website"
  if (source === 'eBay' || source === 'The Badge Room') return source
  return 'Email, phone and wholesale'
}

// Callers must leave out cancelled orders and backorder child orders: the
// original order keeps its full quantity, so a child would count twice.
export function salesTotals(
  lines: readonly SalesLine[],
  products: readonly SalesProduct[],
  mappings: readonly SalesMapping[]
): SalesTotal[] {
  const byId = new Map(products.map((p) => [p.productid, p]))
  const bySku = new Map(products.map((p) => [key(p.sku), p]))
  const byAltSku = new Map(products.filter((p) => key(p.altsku)).map((p) => [key(p.altsku), p]))
  const realSku = new Map(mappings.map((m) => [key(m.websitesku), key(m.realsku).replace(/-W$/, '')]))

  const totals = new Map<string, SalesTotal & { ids: Set<number> }>()
  for (const line of lines) {
    if (line.quantityordered <= 0) continue
    const sku = key(line.sku)
    // Orders imported before April 2026 have the SKU but no product link
    const product =
      (line.productid !== null ? byId.get(line.productid) : undefined) ??
      bySku.get(sku) ?? byAltSku.get(sku) ?? bySku.get(realSku.get(sku) ?? '')
    const month = londonMonth(line.tblorders.orderdate)
    const channel = channelName(line.tblorders.ordersource)
    const pickflow_sku = product?.sku ?? sku
    const name = product?.productname ?? line.productname ?? ''
    // Unmatched codes such as NB are shared by different items, so the name separates them
    const id = [month, pickflow_sku, channel, product ? '' : name].join('|')
    let total = totals.get(id)
    if (!total) {
      total = {
        month, pickflow_sku, name, channel,
        orders: 0, units: 0, recognised: Boolean(product), ids: new Set(),
      }
      totals.set(id, total)
    }
    total.units += line.quantityordered
    total.ids.add(line.orderid)
  }

  return [...totals.values()]
    .map(({ ids, ...total }) => ({ ...total, orders: ids.size }))
    .sort((a, b) => a.month.localeCompare(b.month) || b.units - a.units || a.pickflow_sku.localeCompare(b.pickflow_sku))
}
