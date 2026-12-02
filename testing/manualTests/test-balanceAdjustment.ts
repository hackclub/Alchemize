// Tests for src/lib/balanceAdjustment.ts (imports the real module).
// Run: npx tsx testing/manualTests/test-balanceAdjustment.ts
import assert from "node:assert/strict"
import {
	ADJUSTMENT_REASON_MAX_LENGTH,
	applyAdjustment,
	isAdjustmentAmount,
	isBalanceHundredths,
	MAX_ADJUSTMENT_HUNDREDTHS,
	normalizeAdjustmentReason,
	parseAdjustmentAmount,
	parseAdjustmentDirection,
	parseAdjustmentRequestId,
	adjustmentRemarksPrefix,
} from "../../src/lib/balanceAdjustment"

assert.equal(parseAdjustmentDirection("add"), "add")
assert.equal(parseAdjustmentDirection("deduct"), "deduct")
for (const bad of ["ADD", "credit", "", null, undefined, true, 1]) {
	assert.equal(parseAdjustmentDirection(bad), null, `rejects ${JSON.stringify(bad)}`)
}
console.log("ok - the direction is exactly add or deduct")

assert.equal(parseAdjustmentAmount("12"), 1200)
assert.equal(parseAdjustmentAmount("12.5"), 1250)
assert.equal(parseAdjustmentAmount("12.05"), 1205)
assert.equal(parseAdjustmentAmount("0.01"), 1)
assert.equal(parseAdjustmentAmount(" 66.4 "), 6640)
assert.equal(parseAdjustmentAmount("0.29"), 29, "no floating point drift (0.29 * 100 is 28.999...)")
assert.equal(parseAdjustmentAmount("1000"), MAX_ADJUSTMENT_HUNDREDTHS)
for (const bad of [
	"",
	"0",
	"0.00",
	"-5",
	"+5",
	"1.005",
	"1e3",
	"1,5",
	".5",
	"5.",
	"abc",
	"1000.01",
	"9999999",
	12,
	null,
]) {
	assert.equal(parseAdjustmentAmount(bad), null, `rejects ${JSON.stringify(bad)}`)
}
console.log("ok - a typed amount is digits with at most two decimals, above zero and within the cap")

assert.equal(isAdjustmentAmount(1), true)
assert.equal(isAdjustmentAmount(MAX_ADJUSTMENT_HUNDREDTHS), true)
for (const bad of [0, -1, 1.5, MAX_ADJUSTMENT_HUNDREDTHS + 1, NaN, Infinity, "100", null, undefined, {}]) {
	assert.equal(isAdjustmentAmount(bad), false, `rejects ${JSON.stringify(bad)}`)
}
assert.equal(isBalanceHundredths(0), true)
assert.equal(isBalanceHundredths(2_147_483_647), true)
for (const bad of [-1, 0.5, 2_147_483_648, "0", null, undefined]) {
	assert.equal(isBalanceHundredths(bad), false, `rejects ${JSON.stringify(bad)}`)
}
console.log("ok - amounts and balances sent to the endpoint are whole numbers in range")

assert.equal(normalizeAdjustmentReason("  Workshop prize  "), "Workshop prize")
assert.equal(normalizeAdjustmentReason("oops"), null, "too short to be a reason")
assert.equal(normalizeAdjustmentReason("     "), null)
assert.equal(normalizeAdjustmentReason(undefined), null)
assert.equal(normalizeAdjustmentReason(42), null)
assert.equal(
	normalizeAdjustmentReason("x".repeat(ADJUSTMENT_REASON_MAX_LENGTH)),
	"x".repeat(ADJUSTMENT_REASON_MAX_LENGTH)
)
assert.equal(normalizeAdjustmentReason("x".repeat(ADJUSTMENT_REASON_MAX_LENGTH + 1)), null)
assert.equal(normalizeAdjustmentReason("refund\u0000for\u0007\nevent"), "refund for \nevent")
console.log("ok - an adjustment needs a real reason within the length limit")

const requestId = "3f2b8c1e-9a4d-4e6f-8b7a-0c1d2e3f4a5b"
assert.equal(parseAdjustmentRequestId(requestId), requestId)
assert.equal(parseAdjustmentRequestId(requestId.toUpperCase()), requestId, "one id whatever its case")
for (const bad of [
	"",
	"abc",
	requestId + "0",
	requestId.slice(1),
	` ${requestId}`,
	`${requestId}%`,
	"%",
	null,
	7,
	{},
]) {
	assert.equal(parseAdjustmentRequestId(bad), null, `rejects ${JSON.stringify(bad)}`)
}
assert.equal(adjustmentRemarksPrefix(requestId), `[adjustment ${requestId}] `)
console.log("ok - a confirmation id is a UUID and marks the start of the ledger remarks")

assert.deepEqual(applyAdjustment(500, "add", 250), { ok: true, balanceHundredths: 750 })
assert.deepEqual(applyAdjustment(500, "deduct", 250), { ok: true, balanceHundredths: 250 })
assert.deepEqual(applyAdjustment(500, "deduct", 500), { ok: true, balanceHundredths: 0 })
assert.deepEqual(applyAdjustment(500, "deduct", 501), { ok: false, problem: "overdraft" })
assert.deepEqual(applyAdjustment(2_147_483_647, "add", 1), { ok: false, problem: "overflow" })
assert.deepEqual(applyAdjustment(2_147_483_646, "add", 1), { ok: true, balanceHundredths: 2_147_483_647 })
console.log("ok - an adjustment never overdraws a balance or overflows the column")
