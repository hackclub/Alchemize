// Shop order rules shared by the fulfillment endpoints, the database layer and the pages. Pure functions only:
// no database or env access, so the pages can import it and testing/manualTests/test-orders.ts can run it.
import { MAX_HUNDREDTHS } from "./currency"

export type OrderState = "pending" | "fulfilled" | "denied"

// orders.status is the source of truth. A fulfiller on a row whose status was never updated still counts as
// fulfilled, which is how these pages decided it before orders could be denied.
export const getOrderState = (status: string | null | undefined, fulfiller: string | null | undefined): OrderState => {
	if (status === "denied") return "denied"
	if (status === "fulfilled" || (fulfiller ?? "") !== "") return "fulfilled"
	return "pending"
}

// Order ids arrive as route params and JSON bodies. Digits only: parseInt would read "12abc" as order 12.
export const parseOrderId = (value: unknown): number | null => {
	const text = typeof value === "number" ? String(value) : value
	if (typeof text !== "string" || !/^[1-9]\d{0,9}$/.test(text)) return null
	const id = Number(text)
	return id <= MAX_HUNDREDTHS ? id : null
}

// The reason is shown to the orderer and copied into the ledger remarks (1000 characters), so it stays short
export const DENY_REASON_MAX_LENGTH = 500

export const normalizeDenyReason = (value: unknown): string | null => {
	if (typeof value !== "string") return null
	// Control characters (other than a line break) have no place in a reason, and Postgres rejects a NUL outright
	// eslint-disable-next-line no-control-regex -- matching control characters is the point
	const reason = value.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, " ").trim()
	if (reason === "" || reason.length > DENY_REASON_MAX_LENGTH) return null
	return reason
}

// What denying an order gives back: unit price x quantity. orders.qty is a varchar. Null when the amount can't be
// trusted (no price, a malformed quantity, or a total that doesn't fit an integer column), so nothing is refunded
// on a guess.
export const computeRefundHundredths = (unitPriceHundredths: unknown, qty: unknown): number | null => {
	if (typeof unitPriceHundredths !== "number" || !Number.isSafeInteger(unitPriceHundredths)) return null
	if (unitPriceHundredths <= 0) return null
	const qtyText = typeof qty === "number" ? String(qty) : qty
	if (typeof qtyText !== "string" || !/^[1-9]\d{0,9}$/.test(qtyText)) return null
	const total = unitPriceHundredths * Number(qtyText)
	if (!Number.isSafeInteger(total) || total > MAX_HUNDREDTHS) return null
	return total
}

// A denial is recorded in orders."moreData" (unused by purchases) as JSON, so denying needs no schema change
export interface OrderDenial {
	reason: string
	// Slack ID of the admin who denied the order. Admin-only: never sent to the orderer
	deniedBy: string
	deniedAt: string
	refundHundredths: number
}

export const encodeOrderDenial = (denial: OrderDenial): string => JSON.stringify({ denial })

export const parseOrderDenial = (moreData: string | null | undefined): OrderDenial | null => {
	if (!moreData) return null
	try {
		const denial = (JSON.parse(moreData) as { denial?: Partial<OrderDenial> } | null)?.denial
		if (!denial || typeof denial.reason !== "string") return null
		return {
			reason: denial.reason,
			deniedBy: typeof denial.deniedBy === "string" ? denial.deniedBy : "",
			deniedAt: typeof denial.deniedAt === "string" ? denial.deniedAt : "",
			refundHundredths: typeof denial.refundHundredths === "number" ? denial.refundHundredths : 0,
		}
	} catch {
		return null
	}
}
