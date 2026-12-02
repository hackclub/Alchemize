<script lang="ts">
	import Button from "$lib/components/ui/button/button.svelte"
	import Input from "$lib/components/ui/input/input.svelte"
	import type { User } from "$lib/types"

	let { data } = $props()
	let searchQuery = $state("")

	let filteredUsers = $derived(
		data.userData.filter((user: { key: number; fields: User }) =>
			user.fields?.email?.toLowerCase().includes(searchQuery.toLowerCase())
		)
	)
</script>

<svelte:head>
	<title>Alchemize | Super Admin</title>
	<meta name="description" content="Alchemize Super Admin" />
	<meta property="og:title" content="Alchemize | Super Admin" />
</svelte:head>

<main class="flex h-full w-full items-center justify-center gap-x-5 p-5">
	<div class="flex h-full w-full flex-col items-start justify-start overflow-y-scroll">
		<div class="sticky mb-6 flex w-full items-center gap-x-4 p-2">
			<Input placeholder="Search users using email...." bind:value={searchQuery} />
		</div>

		{#if data.duplicateEmails.length > 0}
			<div class="mb-4 w-full rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-300">
				<p class="font-semibold">
					{data.duplicateEmails.length === 1
						? "1 email belongs to more than one account."
						: `${data.duplicateEmails.length} emails belong to more than one account.`}
				</p>
				<p>
					Purchases, refunds and awards change a balance by email, so they affect every account sharing it, and the
					balance of these accounts can't be adjusted by hand. The accounts need merging in the database.
				</p>
				<ul class="mt-1 list-disc pl-5">
					{#each data.duplicateEmails as duplicate (duplicate.email)}
						<li>{duplicate.email} ({duplicate.count} accounts)</li>
					{/each}
				</ul>
			</div>
		{/if}

		{#each filteredUsers as user (user.key)}
			<div class="users-list flex w-full list-none flex-col items-center justify-start gap-y-2 p-2">
				<li class="flex w-full items-center justify-between rounded-xl border-2 bg-background/40 p-2 py-1">
					<p class="font-alchemize">{user.fields.email}</p>
					<a href={`/admin/super-admin/users/${user.fields.email}`}>
						<Button class="border border-muted bg-primary hover:scale-104">View user</Button>
					</a>
				</li>
			</div>
		{/each}

		{#if filteredUsers.length === 0}
			<p class="w-full p-4 text-center text-sm text-muted-foreground">
				No users found matching "{searchQuery}"
			</p>
		{/if}
	</div>
</main>
