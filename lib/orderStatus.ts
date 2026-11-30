import type { SupabaseClient } from '@supabase/supabase-js'

export const STALE_ORDER_MESSAGE =
  'This order was changed in another tab or by someone else, so nothing was changed here.'

// Saves an order status change only if the order still has the status this tab
// is showing, so an out-of-date tab can't overwrite a newer status.
// Returns null when saved, otherwise the message to show.
export async function changeOrderStatus(
  client: SupabaseClient,
  orderid: string | number,
  fromStatus: string,
  updates: { status: string; despatchdate?: string | null }
): Promise<string | null> {
  const { data, error } = await client
    .from('tblorders')
    .update(updates)
    .eq('orderid', orderid)
    .eq('status', fromStatus)
    .select('orderid')

  if (error) {
    console.error('[changeOrderStatus] update failed:', error)
    return `Order status could not be saved: ${error.message}`
  }
  return data.length === 0 ? STALE_ORDER_MESSAGE : null
}

// Same check without changing anything, for use before stock is moved.
export async function checkOrderStatus(
  client: SupabaseClient,
  orderid: string | number,
  expectedStatus: string
): Promise<string | null> {
  const { data, error } = await client
    .from('tblorders')
    .select('status')
    .eq('orderid', orderid)
    .single()

  if (error) {
    console.error('[checkOrderStatus] lookup failed:', error)
    return `Order status could not be checked, so nothing was changed: ${error.message}`
  }
  return data.status === expectedStatus ? null : STALE_ORDER_MESSAGE
}
