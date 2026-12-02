import type { PageServerLoad } from "./$types"
import type { AirtableUser, User } from "$lib/types"
import { getAllUsers } from "$lib/db"
import { requireAdminPage } from "$lib/server/auth"
const filterPII = (userData: AirtableUser): User => {
	return {
		email: userData.fields.email,
		balanceHundredths: userData.fields.balanceHundredths,
	}
}
export const load: PageServerLoad = async ({ locals }) => {
	requireAdminPage(locals, "super_admin")
	const userRespone = await getAllUsers()
	const userData = await userRespone.json()

	const users: User[] = userData.records.map((record: AirtableUser) => filterPII(record))
	// users.email is meant to be unique, but a database where that constraint was never applied can hold the same
	// email twice. Balances are changed WHERE email = ..., so that is a data problem the super admins need to see.
	const counts = new Map<string, number>()
	for (const user of users) counts.set(user.email, (counts.get(user.email) ?? 0) + 1)
	const duplicateEmails = [...counts].filter(([, count]) => count > 1).map(([email, count]) => ({ email, count }))

	// The page lists emails only; never send ids or Slack IDs it doesn't use. `key` is the row's position in this
	// response (not a database id): the list is keyed by it, since a repeated email as the key crashes the page.
	return { userData: users.map((fields, key) => ({ key, fields })), duplicateEmails }
}
