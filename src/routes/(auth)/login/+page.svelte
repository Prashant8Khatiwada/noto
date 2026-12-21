<script lang="ts">
  import { enhance } from '$app/forms';
  import { resolve } from '$app/paths';
  import type { PageProps } from './$types';

  let { form }: PageProps = $props();
  let showPassword = $state(false);
</script>

<form method="POST" use:enhance class="mx-auto mt-24 flex max-w-sm flex-col gap-3">
  <h1 class="text-xl font-medium">Log in</h1>
  <input name="email" type="email" value={form?.email ?? ''} placeholder="Email" required class="rounded border px-3 py-2" />
  <div class="relative">
    <input
      name="password"
      type={showPassword ? 'text' : 'password'}
      placeholder="Password"
      required
      class="w-full rounded border px-3 py-2 pr-14"
    />
    <button
      type="button"
      onclick={() => (showPassword = !showPassword)}
      aria-label={showPassword ? 'Hide password' : 'Show password'}
      class="absolute top-1/2 right-2 -translate-y-1/2 text-xs text-neutral-600 hover:text-neutral-900"
    >
      {showPassword ? 'Hide' : 'Show'}
    </button>
  </div>
  {#if form?.message}<p class="text-sm text-red-600">{form.message}</p>{/if}
  <button class="rounded bg-black px-3 py-2 text-white">Log in</button>
  <a href={resolve('/(auth)/register')} class="text-sm underline">Create an account</a>
</form>