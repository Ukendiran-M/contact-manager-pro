import { z } from 'zod';

const schema = z.object({
    name: z.string().min(1),
});

try {
    schema.parse({ name: '' });
} catch (err: any) {
    console.log("NAME:", err.name);
    console.log("INSTANCEOF ZODERROR?", err instanceof z.ZodError);
}
