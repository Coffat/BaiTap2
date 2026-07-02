import { z } from 'zod';
import { AI_TOOL_NAMES } from './tool.types.js';

const toolNameSchema = z.enum(AI_TOOL_NAMES);

export const handoffToStaffArgumentsSchema = z
  .object({
    reason: z.string().trim().min(1).max(120).optional(),
  })
  .strict();

export const searchProductsArgumentsSchema = z
  .object({
    keyword: z.string().trim().min(1).max(120),
    filters: z
      .object({
        categorySlug: z.string().trim().min(1).max(80).optional(),
        color: z.string().trim().min(1).max(40).optional(),
        style: z.string().trim().min(1).max(40).optional(),
        minPrice: z.number().nonnegative().optional(),
        maxPrice: z.number().nonnegative().optional(),
        // Accept any string from the model; coerce unknown values (e.g. "relevance")
        // to undefined so the search runs without sorting by an unsupported field.
        sortBy: z
          .string()
          .optional()
          .transform((val) =>
            val === 'price_asc' || val === 'price_desc' || val === 'sold'
              ? (val as 'price_asc' | 'price_desc' | 'sold')
              : undefined
          ),
      })
      .strict()
      .optional(),
  })
  .strict();

export const getProductDetailArgumentsSchema = z
  .object({
    productId: z.string().trim().min(1).max(120),
  })
  .strict();

export const checkOrderStatusArgumentsSchema = z
  .object({
    orderCode: z.string().trim().min(2).max(64),
  })
  .strict();

const clarifyGroupSchema = z.object({
  question: z.string().trim().min(2).max(300),
  options: z.array(z.string().trim().min(1).max(80)).min(2).max(5),
});

export const clarifyRequirementArgumentsSchema = z
  .object({
    groups: z.array(clarifyGroupSchema).min(1).max(4),
  })
  .or(
    z.object({
      question: z.string().trim().min(2).max(500),
      options: z.array(z.string().trim().min(1).max(100)).min(1).max(10),
      allowMultiple: z.boolean().optional(),
    })
  );

export const getShippingPoliciesArgumentsSchema = z.object({}).strict();

export const estimateShippingFeeArgumentsSchema = z
  .object({
    provinceName: z.string().trim().min(1).describe('Tên Tỉnh/Thành phố (VD: Hồ Chí Minh, Hà Nội)'),
    districtName: z.string().trim().min(1).describe('Tên Quận/Huyện (VD: Quận 1, Gò Vấp)'),
    wardName: z.string().trim().optional().describe('Tên Phường/Xã'),
  })
  .strict();

export const toolCallProtocolSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('tool_call'),
    toolName: toolNameSchema,
    arguments: z.record(z.string(), z.unknown()),
  }),
  z
    .object({
      type: z.literal('no_tool'),
      reason: z.string().trim().min(1).max(120),
    })
    .strict(),
  z
    .object({
      type: z.literal('handoff'),
      reason: z.string().trim().min(1).max(120),
    })
    .strict(),
]);

export type ToolCallProtocol = z.infer<typeof toolCallProtocolSchema>;
