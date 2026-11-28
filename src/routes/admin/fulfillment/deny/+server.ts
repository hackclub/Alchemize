import { json, type RequestHandler } from "@sveltejs/kit"
import { denyOrder } from "$lib/db"
import { DENY_REASON_MAX_LENGTH, normalizeDenyReason, parseOrderId } from "$lib/orders"
import { requireAdminApi } from "$lib/server/auth"

// Denies a pending order and refunds what was paid for it. The refund is computed in the database from the
// order itself; the amount sent here is only what the admin saw and confirmed, and a mismatch refuses the denial.
export const POST: RequestHandler = async ({ request, locals }) => {
	const admin = requireAdminApi(locals, "fulfiller")
	const body = await request.json().catch(() => null)
	const orderId = parseOrderId(body?.orderId)
	if (orderId === null) {
		return json({ error: "Invalid order id" }, { status: 400 })
	}
	const reason = normalizeDenyReason(body?.reason)
	if (reason === null) {
		return json(
			{ error: `Give a reason for the denial (at most ${DENY_REASON_MAX_LENGTH} characters); the orderer will see it` },
			{ status: 400 }
		)
	}
	const expectedRefundHundredths = body?.expectedRefundHundredths
	if (!Number.isSafeInteger(expectedRefundHundredths) || expectedRefundHundredths <= 0) {
		return json({ error: "Missing the refund amount to confirm. Reload the page and try again." }, { status: 400 })
	}
	const result = await denyOrder(orderId, admin.slackId, reason, expectedRefundHundredths)
	const data = await result.json()
	if (!result.ok) {
		return json({ error: data.message ?? "Failed to deny the order" }, { status: result.status })
	}
	return json({ message: data.message, refundHundredths: data.refundHundredths })
}
