// Rules for a super admin adjusting a user's Aqua Regia balance by hand, shared by the endpoint, the database layer
// and the page. Pure functions only: no database or env access, so the page can import it and
// testing/manualTests/test-balanceAdjustment.ts can run it.
import { HUNDREDTHS_PER_UNIT, MAX_HUNDREDTHS } from "./currency"

export type AdjustmentDirection = "add" | "deduct"

// Most a single adjustment can move: 1,000 Aqua Regia (1,000 approved hours). A typo or a stolen session can't
// mint more than this per confirmed request; a larger correction takes several, each with its own ledger entry.
export const MAX_ADJUSTMENT_HUNDREDTHS = 1_000 * HUNDREDTHS_PER_UNIT

// The reason is copied into the ledger remarks (1000 characters) next to the admin and the balances
export const ADJUSTMENT_REASON_MIN_LENGTH = 5
export const ADJUSTMENT_REASON_MAX_LENGTH = 500

// Every confirmation gets its own id (a UUID made by the page when the dialog opens). It is written at the start of
// the ledger remarks, and an id that is already there is refused: a confirmed adjustment is applied at most once even
// if the same request is sent again after the balance has come back to the value it was confirmed against.
const REQUEST_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export const parseAdjustmentRequestId = (value: unknown): string | null => {
	if (typeof value !== "string") return null
	const id = value.toLowerCase()
	return REQUEST_ID_PATTERN.test(id) ? id : null
}

// Start of the ledger remarks for an adjustment. The repeat check compares exactly this many leading characters, so
// nothing typed into the reason (which comes later in the remarks) can imitate or hide an id.
export const adjustmentRemarksPrefix = (requestId: string): string => `[adjustment ${requestId}] `

export const parseAdjustmentDirection = (value: unknown): AdjustmentDirection | null =>
	value === "add" || value === "deduct" ? value : null

// What the admin typed ("12", "12.5", "0.25") -> hundredths. Digits with at most two decimals and nothing else:
// no sign, no exponent, no rounding ("1.005" is refused rather than read as 1 or 1.01). No floating point involved.
export const parseAdjustmentAmount = (value: unknown): number | null => {
	if (typeof value !== "string") return null
	const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(value.trim())
	if (!match) return null
	const hundredths = Number(match[1]) * HUNDREDTHS_PER_UNIT + Number((match[2] ?? "").padEnd(2, "0"))
	return isAdjustmentAmount(hundredths) ? hundredths : null
}

// The amount as the endpoint receives it: a whole, positive number of hundredths within the per-adjustment cap
export const isAdjustmentAmount = (value: unknown): value is number =>
	typeof value === "number" && Number.isSafeInteger(value) && value > 0 && value <= MAX_ADJUSTMENT_HUNDREDTHS

// A balance as the page saw it: a whole number of hundredths a balance column could actually hold
export const isBalanceHundredths = (value: unknown): value is number =>
	typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= MAX_HUNDREDTHS

export const normalizeAdjustmentReason = (value: unknown): string | null => {
	if (typeof value !== "string") return null
	// Control characters (other than a line break) have no place in a reason, and Postgres rejects a NUL outright
	// eslint-disable-next-line no-control-regex -- matching control characters is the point
	const reason = value.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, " ").trim()
	if (reason.length < ADJUSTMENT_REASON_MIN_LENGTH || reason.length > ADJUSTMENT_REASON_MAX_LENGTH) return null
	return reason
}

export type AdjustedBalance = { ok: true; balanceHundredths: number } | { ok: false; problem: "overdraft" | "overflow" }

// The balance after the adjustment. A deduction never takes a balance below zero and a credit never takes it past
// what the integer column holds; either is refused, not clamped.
export const applyAdjustment = (
	balanceHundredths: number,
	direction: AdjustmentDirection,
	amountHundredths: number
): AdjustedBalance => {
	const next = direction === "add" ? balanceHundredths + amountHundredths : balanceHundredths - amountHundredths
	if (next < 0) return { ok: false, problem: "overdraft" }
	if (next > MAX_HUNDREDTHS) return { ok: false, problem: "overflow" }
	return { ok: true, balanceHundredths: next }
}
