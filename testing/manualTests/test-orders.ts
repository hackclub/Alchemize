// Tests for src/lib/orders.ts (imports the real module).
// Run: npx tsx testing/manualTests/test-orders.ts
import assert from "node:assert/strict"
import {
	computeRefundHundredths,
	DENY_REASON_MAX_LENGTH,
	encodeOrderDenial,
	getOrderState,
	normalizeDenyReason,
	parseOrderDenial,
	parseOrderId,
} from "../../src/lib/orders"

assert.equal(getOrderState("pending", ""), "pending")
assert.equal(getOrderState("pending", null), "pending")
assert.equal(getOrderState("fulfilled", "U123"), "fulfilled")
assert.equal(getOrderState("pending", "U123"), "fulfilled", "a fulfiller alone still means fulfilled")
assert.equal(getOrderState("denied", ""), "denied")
assert.equal(getOrderState("denied", "U123"), "denied", "denied wins over a stray fulfiller")
console.log("ok - order state comes from the status, with the fulfiller as the legacy fallback")

assert.equal(parseOrderId("12"), 12)
assert.equal(parseOrderId(12), 12)
for (const bad of ["12abc", "0", "-1", "1.5", 1.5, "", " 12", "1e3", null, undefined, {}, "99999999999", NaN]) {
	assert.equal(parseOrderId(bad), null, `rejects ${JSON.stringify(bad)}`)
}
console.log("ok - order ids are whole positive numbers that fit the id column")

assert.equal(normalizeDenyReason("  out of stock  "), "out of stock")
assert.equal(normalizeDenyReason("   "), null)
assert.equal(normalizeDenyReason(undefined), null)
assert.equal(normalizeDenyReason(42), null)
assert.equal(normalizeDenyReason("x".repeat(DENY_REASON_MAX_LENGTH)), "x".repeat(DENY_REASON_MAX_LENGTH))
assert.equal(normalizeDenyReason("x".repeat(DENY_REASON_MAX_LENGTH + 1)), null)
assert.equal(normalizeDenyReason("a\u0000b\u0007\nc"), "a b \nc", "control characters become spaces, line breaks stay")
console.log("ok - a denial needs a non-empty reason within the length limit")

assert.equal(computeRefundHundredths(250, "3"), 750)
assert.equal(computeRefundHundredths(250, 3), 750)
assert.equal(computeRefundHundredths(null, "3"), null, "no price recorded and no item to fall back on")
assert.equal(computeRefundHundredths(0, "3"), null)
assert.equal(computeRefundHundredths(-250, "3"), null)
assert.equal(computeRefundHundredths(2.5, "3"), null)
assert.equal(computeRefundHundredths("250", "3"), null)
for (const badQty of ["0", "-3", "3.5", "three", "", "3 ", null]) {
	assert.equal(computeRefundHundredths(250, badQty), null, `rejects quantity ${JSON.stringify(badQty)}`)
}
assert.equal(computeRefundHundredths(2_147_483_647, "1"), 2_147_483_647)
assert.equal(computeRefundHundredths(2_147_483_647, "2"), null, "a total above the integer column is refused")
console.log("ok - the refund is unit price x quantity, or nothing when either can't be trusted")

const denial = {
	reason: "Out of stock",
	deniedBy: "U123ABC456",
	deniedAt: "2026-11-24T10:00:00.000Z",
	refundHundredths: 750,
}
assert.deepEqual(parseOrderDenial(encodeOrderDenial(denial)), denial)
assert.equal(parseOrderDenial(""), null)
assert.equal(parseOrderDenial(null), null)
assert.equal(parseOrderDenial("not json"), null)
assert.equal(parseOrderDenial("null"), null)
assert.equal(parseOrderDenial('{"something":"else"}'), null)
assert.deepEqual(parseOrderDenial('{"denial":{"reason":"r"}}'), {
	reason: "r",
	deniedBy: "",
	deniedAt: "",
	refundHundredths: 0,
})
console.log("ok - a denial round-trips through orders.moreData and anything else there reads as no denial")
