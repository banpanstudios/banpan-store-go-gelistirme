import { z } from 'zod'
import { defaultSchema, defineCollection, defineConfig, fields } from 'v0-cms/config'

const pollOption = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(120),
})

export default defineConfig({
  collections: {
    events: defineCollection({
      label: 'Mağaza etkinlikleri',
      schema: defaultSchema.extend({
        startTime: fields.datetime().optional(),
        location: z.string().optional(),
      }),
    }),
    polls: defineCollection({
      label: 'Topluluk anketleri',
      schema: defaultSchema.extend({
        question: fields.textarea(),
        options: z.array(pollOption).min(2).max(8),
      }),
    }),
    help: defineCollection({
      label: 'Yardım merkezi makaleleri',
      schema: defaultSchema.extend({
        category: z.enum(['hesap', 'indirme', 'yayınlama', 'yükleme-takibi', 'güvenlik-crex']),
        readTime: z.number().int().min(1).max(30).default(4),
        featured: z.boolean().default(false),
      }),
    }),
  },
})
