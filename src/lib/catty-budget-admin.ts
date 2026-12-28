import { getPrisma } from "./prisma";
import { monthRange } from "./catty-budget";
import { schoolDate } from "./catty-guard";
import { isActiveWhatsappAdmin } from "./catty-whatsapp/permissions";
import { cattyBudgetInput } from "./validations/catty-budget";

export async function changeCattyBudget(actorId: string, input: unknown) {
  const parsed = cattyBudgetInput.safeParse(input);
  if (!parsed.success) return false;
  const { version, limitCents, usdCents } = parsed.data;
  return getPrisma().$transaction(async tx => {
    const actor = await tx.user.findUnique({ where: { id: actorId }, select: { role: true, isActive: true, deletedAt: true } });
    if (!isActiveWhatsappAdmin(actor)) return false;
    const saved = await tx.cattyBudget.updateMany({
      where: { id: "school", version },
      data: { limitCents, usdCents, updatedBy: actorId, version: { increment: 1 } },
    });
    return saved.count === 1;
  });
}

export async function getCattySpendOverview(actor: { role: string; isActive: boolean; deletedAt: Date | null }, now = new Date()) {
  if (!isActiveWhatsappAdmin(actor)) throw new Error("ADMIN_REQUIRED");
  const db = getPrisma();
  const day = schoolDate(now);
  const [config, rows] = await Promise.all([
    db.cattyBudget.findUniqueOrThrow({ where: { id: "school" } }),
    db.cattySpend.groupBy({ by: ["channel", "state", "day", "model"], where: { day: monthRange(day) },
      _sum: { micros: true, input: true, output: true }, _count: true, orderBy: { day: "desc" } }),
  ]);
  const total = (selected: typeof rows) => selected.reduce((sum, row) => sum + Number(row._sum.micros ?? BigInt(0)), 0) / 1e6;
  const measured = rows.filter(r => r.state === "measured");
  const reserved = total(rows.filter(r => r.state === "reserved"));
  const channels = ["ava", "whatsapp", "morning"].map(channel => {
    const group = rows.filter(r => r.channel === channel);
    return { channel, cost: total(group.filter(r => r.state === "measured")),
      calls: group.reduce((n, r) => n + r._count, 0),
      rejected: group.reduce((n, r) => n + (r.state === "rejected" ? r._count : 0), 0),
      tokens: group.reduce((n, r) => n + (r._sum.input ?? 0) + (r._sum.output ?? 0), 0),
      models: Array.from(new Set(group.map(r => r.model))).join(", ") };
  });
  return { limit: config.limitCents === null ? null : config.limitCents / 100,
    version: config.version, rate: config.usdCents / 100, channels, reserved,
    month: total(measured), today: total(measured.filter(r => r.day === day)) };
}
export type CattySpendOverview = Awaited<ReturnType<typeof getCattySpendOverview>>;
