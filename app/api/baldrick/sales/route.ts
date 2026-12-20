import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

import { isFeedKey } from '@/lib/commerce84-stock'
import {
  parseSalesMonths,
  salesTotals,
  type SalesLine,
  type SalesMapping,
  type SalesProduct,
} from '@/lib/sales'

export const runtime = 'nodejs'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const PAGE = 5000
const headers = { 'cache-control': 'no-store' }

// Every order line for the months asked, with a day either side because months
// are UK time. Selects no customer fields.
async function loadLines(from: string, to: string): Promise<SalesLine[]> {
  const start = new Date(`${from}-01T00:00:00Z`)
  start.setUTCDate(start.getUTCDate() - 1)
  const end = new Date(`${to}-01T00:00:00Z`)
  end.setUTCMonth(end.getUTCMonth() + 1)
  end.setUTCDate(end.getUTCDate() + 1)

  const lines: SalesLine[] = []
  for (;;) {
    const { data, error } = await supabase
      .from('tblorderlines')
      .select('orderid, productid, sku, productname, quantityordered, tblorders!inner (orderdate, ordersource)')
      .neq('tblorders.status', 'Cancelled')
      .is('tblorders.parentorderid', null)
      .gte('tblorders.orderdate', start.toISOString())
      .lt('tblorders.orderdate', end.toISOString())
      .order('orderlineid')
      .range(lines.length, lines.length + PAGE - 1)
    if (error) throw error
    lines.push(...(data as unknown as SalesLine[]))
    if (data.length < PAGE) return lines
  }
}

export async function POST(request: Request) {
  if (!isFeedKey(request.headers.get('x-commerce84-api-key'), [process.env.BALDRICK_API_SECRET])) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers })
  }

  let months: { from: string; to: string }
  try {
    months = parseSalesMonths(await request.json())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Invalid sales request' },
      { status: 400, headers }
    )
  }

  try {
    const [lines, products, mappings] = await Promise.all([
      loadLines(months.from, months.to),
      supabase.from('tblproducts').select('productid, sku, altsku, productname').range(0, 9999),
      supabase.from('tblskumapping').select('websitesku, realsku').range(0, 9999),
    ])
    if (products.error) throw products.error
    if (mappings.error) throw mappings.error

    const totals = salesTotals(lines, products.data as SalesProduct[], mappings.data as SalesMapping[])
    return NextResponse.json(
      {
        source: 'pickflow',
        observedAt: new Date().toISOString(),
        ...months,
        lines: totals.filter((t) => t.month >= months.from && t.month <= months.to),
      },
      { headers }
    )
  } catch (error) {
    console.error('Baldrick sales feed failed:', error)
    return NextResponse.json(
      { error: 'Pickflow sales are temporarily unavailable' },
      { status: 503, headers }
    )
  }
}
