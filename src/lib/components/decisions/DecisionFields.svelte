<script lang="ts">
	import { Input } from '#lib/components/ui/input/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import * as NativeSelect from '#lib/components/ui/native-select/index.js';
	import Field from '#lib/components/app/Field.svelte';

	type Props = {
		values?: Partial<Record<string, string>>;
		errors?: Partial<Record<string, string[]>>;
		/** Omit to hide the project select (e.g. on a project's own page). */
		threads?: { id: string; title: string }[];
		/** Only title, decision and reasoning. */
		compact?: boolean;
	};
	let { values = {}, errors = {}, threads, compact = false }: Props = $props();
</script>

<div class="grid gap-3">
	<Field label="Title" hint="optional" errors={errors.title}>
		<Input name="title" value={values.title ?? ''} placeholder="Taken from the decision if empty" />
	</Field>
	<Field label="Decision" errors={errors.decision}>
		<Input
			name="decision"
			required
			value={values.decision ?? ''}
			placeholder="What did you choose?"
		/>
	</Field>
	<Field label="Why" errors={errors.reasoning}>
		<Textarea
			name="reasoning"
			required
			rows={compact ? 2 : 3}
			placeholder="Your reasons. Future you will want to know."
			value={values.reasoning ?? ''}
		/>
	</Field>

	{#if !compact}
		<div class="grid gap-3 sm:grid-cols-2">
			<Field label="Context" hint="optional" errors={errors.context}>
				<Textarea
					name="context"
					rows={2}
					placeholder="What was the situation?"
					value={values.context ?? ''}
				/>
			</Field>
			<Field label="Rejected options" hint="optional" errors={errors.alternatives}>
				<Textarea
					name="alternatives"
					rows={2}
					placeholder="What else did you consider, and why not?"
					value={values.alternatives ?? ''}
				/>
			</Field>
		</div>
		<div class="grid gap-3 sm:grid-cols-2">
			{#if threads}
				<Field label="Project" hint="optional" errors={errors.threadId}>
					<NativeSelect.Root name="threadId" class="w-full">
						<NativeSelect.Option value="">No project</NativeSelect.Option>
						{#each threads as t (t.id)}
							<NativeSelect.Option value={t.id} selected={values.threadId === t.id}>
								{t.title}
							</NativeSelect.Option>
						{/each}
					</NativeSelect.Root>
				</Field>
			{/if}
			<Field label="Revisit on" hint="optional" errors={errors.revisitAt}>
				<Input type="date" name="revisitAt" value={values.revisitAt ?? ''} />
			</Field>
		</div>
	{/if}
</div>
