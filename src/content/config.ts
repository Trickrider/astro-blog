import { defineCollection, z } from 'astro:content';

const blog = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    date: z.string().transform((s) => new Date(s)),
    excerpt: z.string(),
    cover: z.string().optional(),
  }),
});

export const collections = { blog };
