// The one rule for which stock a tracked product is picked from. Used by the
// picking list (printOrder) and by Confirm Pick, so what is printed is what is deducted.

export type OverflowStock = { quantityonhand: number; bagsize: number }

export type PickStep = {
  index: number // position in the overflow list passed in
  kind: 'bags' | 'open' | 'loose'
  units: number // units that go to the order
  bags?: number // 'bags': whole bags taken
  toBin?: number // 'open': units from the opened bag that go into the picking bin
  leftAfter: number // units left at this location after the step
}

export type PickPlan = { fromBin: number; steps: PickStep[]; short: number }

// Order: picking bin first, then each overflow location in the order given:
// whole bags, then either open one full bag (rest goes to the bin) or, when the
// location holds less than a full bag, take its loose units.
export function planPick(binQty: number, overflow: OverflowStock[], qty: number): PickPlan {
  let remaining = qty
  const fromBin = Math.max(0, Math.min(binQty, remaining))
  remaining -= fromBin
  const steps: PickStep[] = []

  overflow.forEach((ovf, index) => {
    if (remaining <= 0 || ovf.quantityonhand <= 0) return
    const bagsize = ovf.bagsize > 0 ? ovf.bagsize : 1
    let left = ovf.quantityonhand

    const bags = Math.min(Math.floor(remaining / bagsize), Math.floor(left / bagsize))
    if (bags > 0) {
      left -= bags * bagsize
      remaining -= bags * bagsize
      steps.push({ index, kind: 'bags', units: bags * bagsize, bags, leftAfter: left })
    }
    if (remaining <= 0) return

    if (left >= bagsize) {
      // remaining < bagsize here: open one bag, the rest of it goes into the bin
      left -= bagsize
      steps.push({ index, kind: 'open', units: remaining, toBin: bagsize - remaining, leftAfter: left })
      remaining = 0
    } else if (left > 0) {
      // Less than a full bag here: take the loose units
      const loose = Math.min(left, remaining)
      left -= loose
      remaining -= loose
      steps.push({ index, kind: 'loose', units: loose, leftAfter: left })
    }
  })

  return { fromBin, steps, short: remaining }
}
