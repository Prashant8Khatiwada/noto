<script lang="ts">
  import { enhance } from '$app/forms';
  import { resolve } from '$app/paths';
  import type { PageProps } from './$types';

  let { form }: PageProps = $props();
</script>

<form method="POST" use:enhance class="mx-auto mt-24 flex max-w-sm flex-col gap-3">
  <h1 class="text-xl font-medium">Log in</h1>
  <input name="email" type="email" value={form?.email ?? ''} placeholder="Email" required class="rounded border px-3 py-2" />
  <input name="password" type="password" placeholder="Password" required class="rounded border px-3 py-2" />
  {#if form?.message}<p class="text-sm text-red-600">{form.message}</p>{/if}
  <button class="rounded bg-black px-3 py-2 text-white">Log in</button>
  <a href={resolve('/(auth)/register')} class="text-sm underline">Create an account</a>
</form>