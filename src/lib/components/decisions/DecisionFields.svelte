<script lang="ts">
	import Field from '#lib/components/ui/Field.svelte';

	type Props = {
		values?: Partial<Record<string, string>>;
		errors?: Partial<Record<string, string[]>>;
		/** Omit to hide the thread select (e.g. on a thread's own page). */
		threads?: { id: string; title: string }[];
		/** Only title, decision and reasoning. */
		compact?: boolean;
	};
	let { values = {}, errors = {}, threads, compact = false }: Props = $props();
</script>

<div class="flex flex-col gap-3">
	<Field label="Title" errors={errors.title}>
		<input
			name="title"
			required
			value={values.title ?? ''}
			placeholder="e.g. Database for v1"
			class="input"
		/>
	</Field>
	<Field label="Decision" errors={errors.decision}>
		<input
			name="decision"
			required
			value={values.decision ?? ''}
			placeholder="What did you choose?"
			class="input"
		/>
	</Field>
	<Field label="Reasoning" errors={errors.reasoning}>
		<textarea
			name="reasoning"
			required
			rows={compact ? 2 : 3}
			placeholder="Why? Future you will want to know."
			class="input">{values.reasoning ?? ''}</textarea
		>
	</Field>

	{#if !compact}
		<div class="grid gap-3 sm:grid-cols-2">
			<Field label="Context" hint="optional" errors={errors.context}>
				<textarea name="context" rows="2" placeholder="What was the situation?" class="input"
					>{values.context ?? ''}</textarea
				>
			</Field>
			<Field label="Alternatives" hint="optional" errors={errors.alternatives}>
				<textarea
					name="alternatives"
					rows="2"
					placeholder="What did you reject, and why?"
					class="input">{values.alternatives ?? ''}</textarea
				>
			</Field>
		</div>
		<div class="grid gap-3 sm:grid-cols-2">
			{#if threads}
				<Field label="Thread" hint="optional" errors={errors.threadId}>
					<select name="threadId" class="input">
						<option value="">No thread</option>
						{#each threads as t (t.id)}
							<option value={t.id} selected={values.threadId === t.id}>{t.title}</option>
						{/each}
					</select>
				</Field>
			{/if}
			<Field label="Revisit on" hint="optional" errors={errors.revisitAt}>
				<input type="date" name="revisitAt" value={values.revisitAt ?? ''} class="input" />
			</Field>
		</div>
	{/if}
</div>
