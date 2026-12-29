import { test } from "node:test"
import assert from "node:assert/strict"
import { amortize, commissionFor, slotsFor, manilaDay } from "../src/lib/utils"
test("Mortgage principal, interest, final balance and zero interest", () => {
  const result = amortize(5000000, 20, 7, 20)
  assert.equal(result.rows.length, 240)
  assert.equal(result.payment, 1000000)
  assert.equal(result.principal, 4000000)
  assert(Math.abs(result.monthly - 31011.96) < 0.01)
  assert.equal(result.rows.at(-1)?.balance, 0)
  assert(Math.abs(result.total - result.monthly * 240) < 0.01)
  assert.equal(amortize(1200000, 0, 0, 10).monthly, 10000)
  assert.equal(amortize(1200000, 100, 0, 10).monthly, 0)
})
test("Commission split applies to gross before unreimbursed expenses", () => {
  assert.deepEqual(commissionFor({ price: 5000000, rate: 3, split: 20, expenses: 3000 }), {
    gross: 150000,
    shared: 30000,
    net: 117000,
  })
})
test("Availability uses Philippine business time, holidays and occupied slots", () => {
  const now = new Date("2026-12-31T17:00:00Z")
  assert.equal(manilaDay(now), "2027-01-01")
  const hours = { start: 9, end: 12, days: [5], blocked: ["2027-01-08"] }
  assert.deepEqual(slotsFor("2027-01-01", hours, [{ day: "2027-01-01", slot: "10:00" }], now), [
    "09:00",
    "11:00",
  ])
  assert.deepEqual(slotsFor("2027-01-08", hours, [], now), [])
  assert.deepEqual(slotsFor("2027-01-02", hours, [], now), [])
})
