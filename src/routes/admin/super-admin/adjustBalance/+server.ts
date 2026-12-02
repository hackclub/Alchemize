import { json, type RequestHandler } from "@sveltejs/kit"
import { adjustUserBalance } from "$lib/db"
import {
	ADJUSTMENT_REASON_MAX_LENGTH,
	ADJUSTMENT_REASON_MIN_LENGTH,
	isAdjustmentAmount,
	isBalanceHundredths,
	MAX_ADJUSTMENT_HUNDREDTHS,
	normalizeAdjustmentReason,
	parseAdjustmentDirection,
	parseAdjustmentRequestId,
} from "$lib/balanceAdjustment"
import { formatAqua } from "$lib/currency"
import { requireAdminApi } from "$lib/server/auth"
import { consumeRateLimit } from "$lib/server/rateLimit"

const TEN_MINUTES = 10 * 60_000
// Per admin, counted on every authorized attempt (refused ones included)
const ADJUSTMENTS_PER_WINDOW = 20
// users.email column length
const EMAIL_MAX_LENGTH = 455

// Adds to or deducts from a user's Aqua Regia balance by hand. Super admins only: the role is re-read from the
// admins table on every request (see getAdminSession), so a removed role stops working immediately.
// The body carries what the admin confirmed in the dialog: the account, the direction, the amount, the balance they
// saw and the id of that confirmation. The database layer applies it only if that balance is still the current one
// and that id hasn't been applied before.
export const POST: RequestHandler = async ({ request, locals }) => {
	const admin = requireAdminApi(locals, "super_admin")

	// JSON only: a cross-site form can't send this content type, so the request can't be forged from another site
	const contentType = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase()
	if (contentType !== "application/json") {
		return json({ error: "Expected a JSON body" }, { status: 415 })
	}

	const limit = consumeRateLimit(`adjustBalance admin:${admin.slackId}`, ADJUSTMENTS_PER_WINDOW, TEN_MINUTES)
	if (!limit.allowed) {
		return json(
			{ error: "Too many balance adjustments, please wait and try again" },
			{ status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
		)
	}

	const body: Record<string, unknown> | null = await request.json().catch(() => null)
	if (body === null || typeof body !== "object" || Array.isArray(body)) {
		return json({ error: "Invalid JSON body" }, { status: 400 })
	}
	const { email, amountHundredths, expectedBalanceHundredths, confirmEmail } = body
	if (typeof email !== "string" || email === "" || email.length > EMAIL_MAX_LENGTH) {
		return json({ error: "Missing the account to adjust" }, { status: 400 })
	}
	// The admin types the account's email to confirm; it has to be the account being adjusted
	if (typeof confirmEmail !== "string" || confirmEmail.trim().toLowerCase() !== email.toLowerCase()) {
		return json({ error: "The confirmation doesn't match this account's email" }, { status: 400 })
	}
	const direction = parseAdjustmentDirection(body.direction)
	if (direction === null) {
		return json({ error: "Choose whether to add or deduct" }, { status: 400 })
	}
	if (!isAdjustmentAmount(amountHundredths)) {
		return json(
			{ error: `Enter an amount above zero, up to ${formatAqua(MAX_ADJUSTMENT_HUNDREDTHS)} per adjustment` },
			{ status: 400 }
		)
	}
	if (!isBalanceHundredths(expectedBalanceHundredths)) {
		return json({ error: "Missing the balance to confirm against. Reload the page and try again." }, { status: 400 })
	}
	const requestId = parseAdjustmentRequestId(body.requestId)
	if (requestId === null) {
		return json({ error: "Missing the confirmation id. Reload the page and try again." }, { status: 400 })
	}
	const reason = normalizeAdjustmentReason(body.reason)
	if (reason === null) {
		return json(
			{
				error: `Give a reason for the adjustment (${ADJUSTMENT_REASON_MIN_LENGTH} to ${ADJUSTMENT_REASON_MAX_LENGTH} characters); it is recorded in the ledger`,
			},
			{ status: 400 }
		)
	}

	const result = await adjustUserBalance(
		email,
		direction,
		amountHundredths,
		expectedBalanceHundredths,
		reason,
		{ slackId: admin.slackId, email: admin.email },
		requestId
	)
	const data = await result.json()
	if (!result.ok) {
		console.warn(`Balance adjustment refused (${result.status}) for super admin ${admin.slackId}: ${data.message}`)
		return json({ error: data.message ?? "Failed to adjust the balance" }, { status: result.status })
	}
	// Server log trail next to the ledger entry: who, which account (by id, not email) and how much
	console.info(
		`Balance adjustment by super admin ${admin.slackId}: user #${data.userId} ${direction === "add" ? "+" : "-"}${amountHundredths} hundredths, balance now ${data.balanceHundredths}`
	)
	return json({ message: data.message, balanceHundredths: data.balanceHundredths })
}
