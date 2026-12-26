import { z } from "zod";
import { FINANCIAL_PAYMENT_METHODS } from "@/lib/validations/admin-users";
import { openFinancialPeriodSchema } from "@/lib/validations/financial-period";

export const financeEditorKey = openFinancialPeriodSchema.omit({ confirmCreate: true });

export const monthlyTerms = z.object({
  amountCents: z.number().int().min(1).max(99_999_999),
  paymentDay: z.number().int().min(1).max(31),
  paymentMethod: z.enum(FINANCIAL_PAYMENT_METHODS),
}).strict();

export const financeEditorWrite = financeEditorKey.extend({
  version: z.string().min(1).max(512),
  action: z.enum(["FORECAST", "CREATE", "UPDATE"]),
  ...monthlyTerms.shape,
}).strict();

export type FinanceEditorKey = z.infer<typeof financeEditorKey>;
export type FinanceEditorWrite = z.infer<typeof financeEditorWrite>;

export const monthlyTermsForm = z.object({
  amount: z.string().trim().regex(/^(?:\d{1,6}|\d{1,3}\.\d{3})(?:,\d{1,2})?$|^\d{1,6}\.\d{1,2}$/, "Informe um valor em reais, como 250,00.")
    .transform((value) => Math.round(Number(value.includes(",") || /\.\d{3}$/.test(value)
      ? value.replace(/\./g, "").replace(",", ".") : value) * 100))
    .pipe(z.number().int().min(1, "Informe um valor maior que zero.").max(99_999_999, "Valor acima do limite.")),
  paymentDay: z.number({ error: "Informe o dia." }).int().min(1).max(31),
  paymentMethod: z.enum(FINANCIAL_PAYMENT_METHODS, { error: "Escolha a forma de pagamento." }),
});
