import assert from 'node:assert/strict'
import test from 'node:test'

import { createClient } from '@supabase/supabase-js'

import {
  changeOrderStatus,
  checkOrderStatus,
  STALE_ORDER_MESSAGE,
} from '../lib/orderStatus.ts'

// Real Supabase client over a fake one-order database that applies the filters sent to it.
function fakeDatabase(status: string, fail = false) {
  const order = { orderid: 1, status, despatchdate: null as string | null }
  const client = createClient('http://pickflow.test', 'key', {
    global: {
      fetch: async (input, init) => {
        if (fail) return Response.json({ message: 'offline' }, { status: 500 })
        const params = new URL(String(input)).searchParams
        const matches =
          params.get('orderid') === `eq.${order.orderid}` &&
          (!params.has('status') || params.get('status') === `eq.${order.status}`)
        if (init?.method === 'PATCH') {
          if (matches) Object.assign(order, JSON.parse(String(init.body)))
          return Response.json(matches ? [{ orderid: order.orderid }] : [])
        }
        return Response.json({ status: order.status })
      },
    },
  })
  return { order, client }
}

test('saves when the order still has the status the tab shows', async () => {
  const { order, client } = fakeDatabase('Printed')
  assert.equal(await changeOrderStatus(client, 1, 'Printed', { status: 'Picking' }), null)
  assert.equal(order.status, 'Picking')
})

test('an out-of-date tab cannot move a Completed order back to Picking', async () => {
  const { order, client } = fakeDatabase('Completed')
  assert.equal(
    await changeOrderStatus(client, 1, 'Printed', { status: 'Picking' }),
    STALE_ORDER_MESSAGE
  )
  assert.equal(order.status, 'Completed')
  assert.equal(await checkOrderStatus(client, 1, 'Picking'), STALE_ORDER_MESSAGE)
})

test('only the first of two tabs on the same status gets its change saved', async () => {
  const { order, client } = fakeDatabase('Printed')
  const results = await Promise.all([
    changeOrderStatus(client, 1, 'Printed', { status: 'Picking' }),
    changeOrderStatus(client, 1, 'Printed', { status: 'Cancelled' }),
  ])
  assert.deepEqual(results, [null, STALE_ORDER_MESSAGE])
  assert.equal(order.status, 'Picking')
})

test('a database failure is reported, not treated as saved', async () => {
  const { client } = fakeDatabase('Picking', true)
  assert.match((await changeOrderStatus(client, 1, 'Picking', { status: 'Dispatched' }))!, /could not be saved/)
  assert.match((await checkOrderStatus(client, 1, 'Picking'))!, /could not be checked/)
})
