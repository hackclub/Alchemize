<script lang="ts">
	import Button from "$lib/components/ui/button/button.svelte"
	import Switch from "$lib/components/ui/switch/switch.svelte"
	import Input from "$lib/components/ui/input/input.svelte"
	import Textarea from "$lib/components/ui/textarea/textarea.svelte"
	import * as Dialog from "$lib/components/ui/dialog"
	import { ArrowLeft } from "lucide-svelte"
	import { toast } from "svelte-sonner"
	import { invalidateAll } from "$app/navigation"
	import { SLACK_USER_ID_PATTERN } from "$lib/roles"
	import { CURRENCY_NAME, formatAqua } from "$lib/currency"
	import {
		ADJUSTMENT_REASON_MAX_LENGTH,
		ADJUSTMENT_REASON_MIN_LENGTH,
		applyAdjustment,
		MAX_ADJUSTMENT_HUNDREDTHS,
		normalizeAdjustmentReason,
		parseAdjustmentAmount,
		type AdjustmentDirection,
	} from "$lib/balanceAdjustment"
	let { data } = $props()

	// Balance adjustment. Everything here is a convenience for the admin: the endpoint validates the same things again
	// and applies the change only if the balance is still the one shown in the confirmation.
	let direction = $state<AdjustmentDirection>("add")
	let amountText = $state("")
	let adjustReason = $state("")
	let confirmOpen = $state(false)
	let confirmEmail = $state("")
	let adjusting = $state(false)
	// What the dialog was opened with, so the confirmed numbers can't shift underneath the admin
	let pending = $state<{
		direction: AdjustmentDirection
		amountHundredths: number
		reason: string
		balance: number
		// Identifies this one confirmation, so the server applies it at most once
		requestId: string
	} | null>(null)
	const balance = $derived(data.balanceHundredths)
	const amountHundredths = $derived(parseAdjustmentAmount(amountText))
	const cleanReason = $derived(normalizeAdjustmentReason(adjustReason))
	const preview = $derived(
		balance === null || amountHundredths === null ? null : applyAdjustment(balance, direction, amountHundredths)
	)
	const adjustProblem = $derived.by(() => {
		if (amountText.trim() === "") return ""
		if (amountHundredths === null) {
			return `Enter an amount above zero with at most two decimals, up to ${formatAqua(MAX_ADJUSTMENT_HUNDREDTHS)}.`
		}
		if (preview && !preview.ok) {
			return preview.problem === "overdraft"
				? "This is more than the user has. A balance can't go below zero."
				: "This would take the balance past the maximum an account can hold."
		}
		return ""
	})
	const canReview = $derived(preview?.ok === true && cleanReason !== null)
	const confirmMatches = $derived(confirmEmail.trim().toLowerCase() === data.email.toLowerCase())

	const openConfirm = () => {
		if (balance === null || amountHundredths === null || cleanReason === null || !preview?.ok) return
		pending = { direction, amountHundredths, reason: cleanReason, balance, requestId: crypto.randomUUID() }
		confirmEmail = ""
		confirmOpen = true
	}
	const submitAdjustment = async () => {
		if (adjusting || pending === null || !confirmMatches) return
		adjusting = true
		try {
			const response = await fetch("/admin/super-admin/adjustBalance", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					email: data.email,
					direction: pending.direction,
					amountHundredths: pending.amountHundredths,
					expectedBalanceHundredths: pending.balance,
					reason: pending.reason,
					requestId: pending.requestId,
					confirmEmail,
				}),
			})
			const result = await response.json().catch(() => null)
			if (response.ok) {
				toast.success(
					`${result?.message ?? "Balance adjusted"}. New balance: ${formatAqua(result?.balanceHundredths ?? 0)}`
				)
				amountText = ""
				adjustReason = ""
			} else {
				toast.error(result?.error ?? result?.message ?? "Failed to adjust the balance.")
			}
		} catch {
			toast.error("Couldn't reach the server. Check the balance below before trying again.")
		} finally {
			// Applied, refused or unknown, the numbers in the dialog are stale now: close it and show the current
			// balance, so another attempt goes through review again
			confirmOpen = false
			pending = null
			adjusting = false
			await invalidateAll().catch(() => {})
		}
	}
	let isReviewer = $state(data.isReviewer ?? false)
	let isT2Reviewer = $state(data.isT2Reviewer ?? false)
	let isFulfiller = $state(data.isFulfiller ?? false)
	let isSuperAdmin = $state(data.isSuperAdmin ?? false)
	let isShopManager = $state(data.isShopManager ?? false)

	let slackId = $state(data.slackId ?? "")
	let nda = $state(data.nda ?? false)
	let loading = $state(false)
	const handleSaveChanges = () => {
		// Admin login matches on Slack ID, so it is required (the server enforces this too)
		if (!SLACK_USER_ID_PATTERN.test(slackId.trim())) {
			alert("Enter this person's Slack user ID (it starts with U, e.g. U01ABCDEF).")
			return
		}
		loading = true
		const updatedUser = {
			email: data.email,
			isReviewer,
			isT2Reviewer,
			isFulfiller,
			isSuperAdmin,
			isShopManager,
			slackId,
			nda,
		}
		const response = fetch("/admin/super-admin/updateAdmin", {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify(updatedUser),
			credentials: "include",
		})
		response
			.then(async res => {
				if (res.ok) {
					alert("User updated successfully!")
				} else {
					const body = await res.json().catch(() => null)
					alert(`Failed to update user${body?.error ? `: ${body.error}` : "."}`)
				}
			})
			.catch(() => {
				alert("An error occurred while updating the user.")
			})
		loading = false
	}
</script>

<main class="flex h-full w-full flex-col overflow-hidden text-primary-foreground">
	<div class="flex-none px-6 pt-8 pb-4">
		<div class="mb-5 flex items-center justify-between p-2">
			<div class="flex items-center gap-3">
				<a
					href="/admin/super-admin/"
					class="rounded-xl border border-white/10 bg-white/5 p-2 transition hover:bg-white/10">
					<ArrowLeft class="size-5" />
				</a>

				<div>
					<p class="text-sm text-zinc-400">Manage User</p>
					<h1 class="text-3xl font-bold tracking-tight">{data.slackName}</h1>
				</div>
			</div>

			<div class="flex items-center justify-between gap-x-3 border-l-2 pl-2">
				<div>
					<p class="font-medium">Slack ID</p>
					<p class="text-sm text-zinc-400">User's Slack ID (Use /se info)</p>
				</div>

				<Input bind:value={slackId} class="w-60" />
			</div>
		</div>

		<div class="border-b-2 px-6 py-2">
			<h2 class="text-xl font-semibold">Roles & Permissions</h2>
			<p class="text-sm text-zinc-400">Control what this user can access.</p>
		</div>
	</div>

	<section class="min-h-0 flex-1 overflow-y-auto px-6 pb-4">
		<div class=" grid grid-cols-2 gap-x-2 gap-y-2 overflow-y-auto rounded-xl p-2">
			<div class="flex items-center justify-between rounded-2xl px-4 py-3 transition hover:bg-white/5">
				<div>
					<p class="font-medium">T1 Reviewer</p>
					<p class="text-sm text-zinc-400">Can review tier 1 submissions</p>
				</div>

				<Switch bind:checked={isReviewer} />
			</div>

			<div class="flex items-center justify-between rounded-2xl px-4 py-3 transition hover:bg-white/5">
				<div>
					<p class="font-medium">T2 Reviewer</p>
					<p class="text-sm text-zinc-400">Can review tier 2 submittions</p>
				</div>

				<Switch bind:checked={isT2Reviewer} />
			</div>

			<div class="flex items-center justify-between rounded-2xl px-4 py-3 transition hover:bg-white/5">
				<div>
					<p class="font-medium">Fulfillment</p>
					<p class="text-sm text-zinc-400">Handles fulfillment</p>
				</div>

				<Switch bind:checked={isFulfiller} />
			</div>

			<div class="flex items-center justify-between rounded-2xl px-4 py-3 transition hover:bg-white/5">
				<div>
					<p class="font-medium">Super Admin</p>
					<p class="text-sm text-zinc-400">Full access</p>
				</div>

				<Switch bind:checked={isSuperAdmin} />
			</div>
			<div class="flex items-center justify-between rounded-2xl px-4 py-3 transition hover:bg-white/5">
				<div>
					<p class="font-medium">Shop Manager</p>
					<p class="text-sm text-zinc-400">Can manage shop items</p>
				</div>

				<Switch bind:checked={isShopManager} />
			</div>
			<div class="flex items-center justify-between rounded-2xl px-4 py-3 transition hover:bg-white/5">
				<div>
					<p class="font-medium">NDA'ed</p>
					<p class="text-sm text-zinc-400">Has signed NDA?</p>
				</div>

				<Switch bind:checked={nda} />
			</div>
		</div>

		<div class="mt-4 border-b-2 px-6 py-2">
			<h2 class="text-xl font-semibold">{CURRENCY_NAME} balance</h2>
			<p class="text-sm text-zinc-400">
				Add or deduct by hand. Every adjustment is recorded in the ledger with your Slack ID.
			</p>
		</div>
		{#if balance === null}
			<p class="px-6 py-4 text-sm text-zinc-400">
				No Alchemize account uses this email, so there is no balance to adjust.
			</p>
		{:else}
			<div class="flex flex-col gap-y-3 px-6 py-4">
				<p class="text-sm text-zinc-400">
					Current balance
					<span class="ml-2 text-2xl font-bold text-primary-foreground">{formatAqua(balance)}</span>
				</p>
				{#if data.isSelf}
					<p class="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-sm text-amber-300">
						This is your own account. Another super admin has to make adjustments to it.
					</p>
				{:else}
					<div class="flex flex-wrap items-center gap-2">
						<Button
							variant="outline"
							class={direction === "add" ? "border-emerald-500 bg-emerald-600/20 text-emerald-300" : "text-zinc-400"}
							aria-pressed={direction === "add"}
							onclick={() => (direction = "add")}>Add</Button>
						<Button
							variant="outline"
							class={direction === "deduct" ? "border-red-500 bg-red-600/20 text-red-300" : "text-zinc-400"}
							aria-pressed={direction === "deduct"}
							onclick={() => (direction = "deduct")}>Deduct</Button>
						<Input
							bind:value={amountText}
							class="w-40"
							inputmode="decimal"
							autocomplete="off"
							aria-label={`Amount of ${CURRENCY_NAME}`}
							placeholder="Amount, e.g. 12.5" />
						{#if preview?.ok}
							<p class="text-sm text-zinc-400">
								New balance: <span class="font-semibold text-primary-foreground"
									>{formatAqua(preview.balanceHundredths)}</span>
							</p>
						{/if}
					</div>
					{#if adjustProblem}
						<p class="text-sm text-red-400">{adjustProblem}</p>
					{/if}
					<div class="flex max-w-xl flex-col gap-1.5">
						<label for="adjust-reason" class="text-xs font-medium text-zinc-400">
							Reason (required, at least {ADJUSTMENT_REASON_MIN_LENGTH} characters; recorded in the ledger)
						</label>
						<Textarea
							id="adjust-reason"
							bind:value={adjustReason}
							maxlength={ADJUSTMENT_REASON_MAX_LENGTH}
							placeholder="Why is this balance being changed?" />
					</div>
					<div>
						<Button
							class="rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground"
							disabled={!canReview}
							onclick={openConfirm}>
							Review adjustment
						</Button>
					</div>
				{/if}
			</div>
		{/if}
	</section>

	<div class="flex flex-none justify-start border-t border-white/10 bg-zinc-950/10 px-8 py-4">
		<Button
			class="rounded-xl bg-primary px-6 py-5 text-sm font-semibold text-primary-foreground transition hover:scale-104 hover:opacity-90"
			onclick={() => handleSaveChanges()}>
			{#if loading}
				<div class="loader mx-auto h-5 w-5 animate-spin rounded-full border-2 border-gray-400 border-t-white"></div>
			{/if}
			Save Changes
		</Button>
	</div>
</main>

<Dialog.Root bind:open={confirmOpen}>
	<Dialog.Content class="sm:max-w-md">
		{#if pending}
			{@const after =
				pending.direction === "add"
					? pending.balance + pending.amountHundredths
					: pending.balance - pending.amountHundredths}
			<Dialog.Header>
				<Dialog.Title>
					{pending.direction === "add" ? "Add" : "Deduct"}
					{formatAqua(pending.amountHundredths)}?
				</Dialog.Title>
				<Dialog.Description>
					{pending.direction === "add" ? "To" : "From"}
					<span class="font-semibold text-foreground">{data.email}</span>. Their balance goes from
					<span class="font-semibold text-foreground">{formatAqua(pending.balance)}</span> to
					<span class="font-semibold text-foreground">{formatAqua(after)}</span>. This is recorded in the ledger under
					your Slack ID and can only be reversed by another adjustment.
				</Dialog.Description>
			</Dialog.Header>
			<p class="rounded-lg border border-white/10 bg-white/5 p-2 text-sm whitespace-pre-wrap">{pending.reason}</p>
			<div class="flex flex-col gap-1.5">
				<label for="adjust-confirm" class="text-xs font-medium text-muted-foreground">
					Type the user's email to confirm
				</label>
				<Input id="adjust-confirm" bind:value={confirmEmail} autocomplete="off" placeholder={data.email} />
			</div>
			<Dialog.Footer>
				<Button variant="outline" disabled={adjusting} onclick={() => (confirmOpen = false)}>Cancel</Button>
				<Button
					class={pending.direction === "add"
						? "bg-emerald-700 text-white hover:bg-emerald-600"
						: "bg-red-700 text-white hover:bg-red-600"}
					disabled={adjusting || !confirmMatches}
					onclick={submitAdjustment}>
					{adjusting ? "Applying..." : pending.direction === "add" ? "Confirm & add" : "Confirm & deduct"}
				</Button>
			</Dialog.Footer>
		{/if}
	</Dialog.Content>
</Dialog.Root>
