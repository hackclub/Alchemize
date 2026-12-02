import { getAdminByEmail, getUserBalanceByEmail } from "$lib/db"
import type { PageServerLoad } from "./$types"
import { SLACK_BOT_TOKEN } from "$env/static/private"
import { WebClient } from "@slack/web-api"
import { requireAdminPage } from "$lib/server/auth"
import { hasRole } from "$lib/roles"

const slackClient = new WebClient(SLACK_BOT_TOKEN)
async function getUserName(userId: string) {
	try {
		const result = await slackClient.users.info({ user: userId })

		return result.user?.profile?.display_name || "Unknown User"
	} catch {
		return "Unknown User"
	}
}
export const load: PageServerLoad = async ({ params, locals }) => {
	const viewer = requireAdminPage(locals, "super_admin")

	const email = params.id
	// Balance only (null when this email has no account); the adjustment endpoint re-checks everything itself
	const balanceHundredths = await getUserBalanceByEmail(email)
	// Only decides what the page shows: the endpoint refuses self-adjustment on its own, by email and Slack ID
	const isSelf = viewer.email.trim().toLowerCase() === email.trim().toLowerCase()
	const adminRes = await getAdminByEmail(email)
	const adminData = await adminRes.json()
	if (!adminRes.ok || !adminData.records || adminData.records.length === 0) {
		return {
			slackName: "Unknown User",

			slackId: "",
			email,
			balanceHundredths,
			isSelf,
			isReviewer: false,
			isSuperAdmin: false,
			isFulfiller: false,
			isT2Reviewer: false,
			isShopManager: false,
		}
	}
	const roles = adminData.records[0].fields.roles || ""
	return {
		slackName: await getUserName(adminData.records[0].fields.slackId),
		slackId: adminData.records[0].fields.slackId,
		email: adminData.records[0].fields.email,
		balanceHundredths,
		isSelf,
		isReviewer: hasRole(roles, "reviewer"),
		isSuperAdmin: hasRole(roles, "super_admin"),
		isFulfiller: hasRole(roles, "fulfiller"),
		isT2Reviewer: hasRole(roles, "t2_reviewer"),
		isShopManager: hasRole(roles, "shop_manager"),
		nda: adminData.records[0].fields.nda === "true",
	}
}
