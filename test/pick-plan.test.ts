import assert from 'node:assert/strict'
import test from 'node:test'

import { planPick } from '../lib/pickPlan.ts'

test('takes loose units from an overflow holding less than a full bag (B03-06-CF, D02)', () => {
  const plan = planPick(19, [{ quantityonhand: 29, bagsize: 50 }], 30)
  assert.equal(plan.fromBin, 19)
  assert.deepEqual(plan.steps, [{ index: 0, kind: 'loose', units: 11, leftAfter: 18 }])
  assert.equal(plan.short, 0)
})

test('whole bags first, then opens a bag and puts the rest in the bin', () => {
  const plan = planPick(0, [{ quantityonhand: 200, bagsize: 50 }], 120)
  assert.deepEqual(plan.steps, [
    { index: 0, kind: 'bags', units: 100, bags: 2, leftAfter: 100 },
    { index: 0, kind: 'open', units: 20, toBin: 30, leftAfter: 50 },
  ])
  assert.equal(plan.short, 0)
})

test('takes the loose units left after whole bags, then moves to the next location', () => {
  const plan = planPick(0, [{ quantityonhand: 120, bagsize: 50 }, { quantityonhand: 100, bagsize: 50 }], 130)
  assert.deepEqual(plan.steps, [
    { index: 0, kind: 'bags', units: 100, bags: 2, leftAfter: 20 },
    { index: 0, kind: 'loose', units: 20, leftAfter: 0 },
    { index: 1, kind: 'open', units: 10, toBin: 40, leftAfter: 50 },
  ])
  assert.equal(plan.short, 0)
})

test('bag size 1 takes single units and reports a real shortfall', () => {
  const plan = planPick(5, [{ quantityonhand: 3, bagsize: 1 }, { quantityonhand: 0, bagsize: 1 }], 10)
  assert.equal(plan.fromBin, 5)
  assert.deepEqual(plan.steps, [{ index: 0, kind: 'bags', units: 3, bags: 3, leftAfter: 0 }])
  assert.equal(plan.short, 2)
})

test('never takes more than was ordered or more than is held', () => {
  for (const [bin, a, b, bag, qty] of [[0, 29, 75, 50, 60], [7, 49, 51, 50, 150], [100, 10, 10, 50, 5]]) {
    const plan = planPick(bin, [{ quantityonhand: a, bagsize: bag }, { quantityonhand: b, bagsize: bag }], qty)
    const taken = plan.fromBin + plan.steps.reduce((s, x) => s + x.units, 0)
    assert.equal(taken + plan.short, qty)
    assert.ok(plan.steps.every((s) => s.leftAfter >= 0))
    assert.ok(plan.fromBin <= bin)
  }
})
