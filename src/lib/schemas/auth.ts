import { z } from 'zod';

export const credentialsSchema = z.object({
	email: z.string().trim().toLowerCase().email('Enter a valid email'),
	password: z.string().min(8, 'At least 8 characters').max(128)
});

export const newPasswordSchema = z
	.object({ password: credentialsSchema.shape.password, confirm: z.string() })
	.refine((v) => v.password === v.confirm, { message: 'The passwords don’t match' });

export const registerSchema = credentialsSchema.extend({
	name: z.string().trim().min(1, 'Enter your name').max(100, 'Name is too long')
});
