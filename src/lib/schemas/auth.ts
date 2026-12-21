import { z } from 'zod';

export const credentialsSchema = z.object({
    email: z.string().trim().toLowerCase().email('Enter a valid email'),
    password: z.string().min(8, 'At least 8 characters').max(128)
});

export const registerSchema = credentialsSchema.extend({
    name: z.string().trim().min(1, 'Enter your name').max(100, 'Name is too long')
});