<script lang="ts">
	type Props = {
		values?: Partial<Record<string, string>>;
		errors?: Partial<Record<string, string[]>>;
		/** Omit to hide the thread select (e.g. on a thread's own page). */
		threads?: { id: string; title: string }[];
		/** Only title, decision and reasoning. */
		compact?: boolean;
	};
	let { values = {}, errors = {}, threads, compact = false }: Props = $props();

	const input = 'w-full rounded border px-3 py-2 text-sm';
</script>

{#snippet error(name: string)}
	{#if errors[name]}<p class="mt-1 text-xs text-red-600">{errors[name][0]}</p>{/if}
{/snippet}

<div class="flex flex-col gap-3">
	<label class="block text-sm">
		<span class="mb-1 block font-medium">Title</span>
		<input name="title" required value={values.title ?? ''} class={input} />
		{@render error('title')}
	</label>
	<label class="block text-sm">
		<span class="mb-1 block font-medium">Decision</span>
		<input
			name="decision"
			required
			value={values.decision ?? ''}
			placeholder="What did you choose?"
			class={input}
		/>
		{@render error('decision')}
	</label>
	<label class="block text-sm">
		<span class="mb-1 block font-medium">Reasoning</span>
		<textarea name="reasoning" required rows={compact ? 2 : 3} placeholder="Why?" class={input}
			>{values.reasoning ?? ''}</textarea
		>
		{@render error('reasoning')}
	</label>

	{#if !compact}
		<label class="block text-sm">
			<span class="mb-1 block font-medium">
				Context <span class="font-normal text-neutral-400">(optional)</span>
			</span>
			<textarea name="context" rows="2" placeholder="What was the situation?" class={input}
				>{values.context ?? ''}</textarea
			>
			{@render error('context')}
		</label>
		<label class="block text-sm">
			<span class="mb-1 block font-medium">
				Alternatives <span class="font-normal text-neutral-400">(optional)</span>
			</span>
			<textarea
				name="alternatives"
				rows="2"
				placeholder="What did you reject, and why?"
				class={input}>{values.alternatives ?? ''}</textarea
			>
			{@render error('alternatives')}
		</label>
		<div class="flex flex-wrap gap-3">
			{#if threads}
				<label class="block text-sm">
					<span class="mb-1 block font-medium">Thread</span>
					<select name="threadId" class="rounded border px-2 py-2 text-sm">
						<option value="">No thread</option>
						{#each threads as t (t.id)}
							<option value={t.id} selected={values.threadId === t.id}>{t.title}</option>
						{/each}
					</select>
					{@render error('threadId')}
				</label>
			{/if}
			<label class="block text-sm">
				<span class="mb-1 block font-medium">
					Revisit on <span class="font-normal text-neutral-400">(optional)</span>
				</span>
				<input
					type="date"
					name="revisitAt"
					value={values.revisitAt ?? ''}
					class="rounded border px-2 py-2 text-sm"
				/>
				{@render error('revisitAt')}
			</label>
		</div>
	{/if}
</div>
