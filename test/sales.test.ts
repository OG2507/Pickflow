import assert from 'node:assert/strict'
import test from 'node:test'

import { londonMonth, parseSalesMonths, salesTotals, type SalesLine } from '../lib/sales.ts'

const products = [
  { productid: 1, sku: 'B03-06', altsku: 'PR-1', productname: 'Cornish Flag' },
  { productid: 2, sku: 'B02-17', altsku: null, productname: 'Poppy' },
]
const line = (over: Partial<SalesLine>, orderdate = '2026-05-10T10:00:00Z', ordersource = 'Shopwired'): SalesLine => ({
  orderid: 1, productid: 1, sku: 'B03-06', productname: 'Line name', quantityordered: 10,
  tblorders: { orderdate, ordersource }, ...over,
})

test('adds units and counts each order once per product, month and channel', () => {
  const rows = salesTotals([
    line({}), line({ quantityordered: 5 }), line({ orderid: 2 }),
    line({ orderid: 3 }, '2026-05-11T10:00:00Z', 'Email'),
    line({ orderid: 4, quantityordered: 0 }),
  ], products, [])
  assert.deepEqual(rows, [
    { month: '2026-05', pickflow_sku: 'B03-06', name: 'Cornish Flag', channel: "JK's website", orders: 2, units: 25, recognised: true },
    { month: '2026-05', pickflow_sku: 'B03-06', name: 'Cornish Flag', channel: 'Email, phone and wholesale', orders: 1, units: 10, recognised: true },
  ])
})

test('matches old unlinked lines by SKU, alternative SKU or website mapping', () => {
  const rows = salesTotals([
    line({ productid: null, sku: ' b03-06 ' }), line({ productid: null, sku: 'PR-1' }),
    line({ productid: null, sku: 'J1605' }), line({ productid: null, sku: 'OLD-9' }),
  ], products, [{ websitesku: 'J1605', realsku: 'B02-17-W' }])
  assert.deepEqual(rows.map((r) => [r.pickflow_sku, r.name, r.units, r.recognised]), [
    ['B03-06', 'Cornish Flag', 20, true], ['B02-17', 'Poppy', 10, true], ['OLD-9', 'Line name', 10, false],
  ])
})

test('keeps different items under one unmatched code apart', () => {
  const rows = salesTotals([
    line({ productid: null, sku: 'NB', productname: 'Lucky dip' }),
    line({ productid: null, sku: 'NB', productname: 'K9 Bookmark' }),
  ], products, [])
  assert.deepEqual(rows.map((r) => [r.name, r.units]).sort(), [['K9 Bookmark', 10], ['Lucky dip', 10]])
})

test('uses UK months and rejects bad ranges', () => {
  assert.equal(londonMonth('2026-05-31T23:30:00Z'), '2026-06')
  assert.equal(londonMonth('2026-01-31T23:30:00Z'), '2026-01')
  assert.deepEqual(parseSalesMonths({ from: '2026-01', to: '2026-01' }), { from: '2026-01', to: '2026-01' })
  for (const bad of [null, {}, { from: '2026-13', to: '2026-13' }, { from: '2026-02', to: '2026-01' }, { from: '2026-01-01', to: '2026-02' }]) {
    assert.throws(() => parseSalesMonths(bad), /months like/)
  }
})
