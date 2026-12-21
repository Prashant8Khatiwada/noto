import { getContext, setContext } from 'svelte';

const KEY = Symbol('form');
export type FormState = { readonly pending: boolean };

export const setFormState = (state: FormState) => setContext(KEY, state);
export const getFormState = () => getContext<FormState | undefined>(KEY);
