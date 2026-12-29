"use server";

import { hash } from "bcryptjs";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import {
  decryptAdminCredentialSecret,
  encryptAdminCredentialSecret,
  getAdminCredentialSecretDigest,
  getAdminCredentialSecretPreview,
} from "@/lib/admin-credentials";
import { setMaintenanceMode } from "@/lib/app-settings";
import { upsertCattyUserMemory } from "@/lib/catty-user-memory";
import { hasCompleteFinancialRegistration } from "@/lib/financial-completeness";
import { saveTuitionTerms } from "@/lib/financial-terms";
import { acquireTransactionAdvisoryLock } from "@/lib/postgres-advisory-lock";
import { getPrisma } from "@/lib/prisma";
import type { Role } from "@/lib/roles";
import { deleteAvatarImage } from "@/lib/storage";
import { ensureStudentAdministrativeRecords } from "@/lib/student-administrative-linkage";
import { getUserAnonymizationDate } from "@/lib/user-retention";
import { ADMIN_USER_ACCESS_LOCK, changeAvaUserStatusInTransaction } from "@/lib/admin-user-access";
import {
  productInvoiceSettlementSchema,
  type ProductInvoiceSettlementInput,
} from "@/lib/validations/sales";
import {
  adminCredentialCreateSchema,
  adminCredentialIdSchema,
  adminCredentialUpdateSchema,
  type AdminCredentialCreateInput,
  type AdminCredentialIdInput,
  type AdminCredentialUpdateInput,
} from "@/lib/validations/admin-credentials";
import {
  adminAgendaAttendanceSchema,
  adminAgendaMakeupSchema,
  adminAgendaRemoveStudentSchema,
  adminAgendaScheduleCreateSchema,
  adminAgendaStudentDeleteSchema,
  adminAgendaStudentUpdateSchema,
  adminFinanceExpenseCreateSchema,
  adminMaintenanceSchema,
  adminAssignTeacherSchema,
  adminCreateUserSchema,
  adminDeleteUserSchema,
  adminFinanceExportLogSchema,
  adminFinancePaymentUpdateSchema,
  adminFinanceStatusSchema,
  adminFinanceStudentCreateSchema,
  adminFinanceStudentDeleteSchema,
  adminFinanceStudentUpdateSchema,
  adminResetUserPasswordSchema,
  adminSiteContentSchema,
  adminToggleUserStatusSchema,
  adminUpdateStudentContactSchema,
  type AdminAgendaAttendanceInput,
  type AdminAgendaMakeupInput,
  type AdminAgendaRemoveStudentInput,
  type AdminAgendaScheduleCreateInput,
  type AdminAgendaStudentDeleteInput,
  type AdminAgendaStudentUpdateInput,
  type AdminMaintenanceInput,
  type AdminAssignTeacherInput,
  type AdminCreateUserInput,
  type AdminDeleteUserInput,
  type AdminFinanceExportLogInput,
  type AdminFinanceExpenseCreateInput,
  type AdminFinancePaymentUpdateInput,
  type AdminFinanceStatusInput,
  type AdminFinanceStudentCreateInput,
  type AdminFinanceStudentDeleteInput,
  type AdminFinanceStudentUpdateInput,
  type AdminResetUserPasswordInput,
  type AdminSiteContentInput,
  type AdminToggleUserStatusInput,
  type AdminUpdateStudentContactInput,
} from "@/lib/validations/admin-users";

export type AdminCreateUserResult = {
  errors?: Partial<Record<keyof AdminCreateUserInput, string>>;
  message: string;
  ok: boolean;
};

export type AdminActionResult<TInput extends Record<string, unknown>> = {
  errors?: Partial<Record<keyof TInput, string>>;
  message: string;
  ok: boolean;
};

export type AdminRevealCredentialResult = {
  message: string;
  ok: boolean;
  secret?: string;
};

const FINANCE_YEAR_MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);

class AdminFinanceRuleError extends Error {}

type FinancialSnapshotSource = {
  address: string | null;
  amountCents: number;
  cpf: string | null;
  email: string | null;
  installmentsTotal: number | null;
  name: string;
  paymentDay: number;
  paymentMethod: string;
  phone: string | null;
  unit: AdminFinanceStudentCreateInput["unit"];
};

function getFinanceMonthsFrom(month: number) {
  return FINANCE_YEAR_MONTHS.filter((candidateMonth) => candidateMonth >= month);
}

function getFinanceMonthsForPlan(month: number, installmentsTotal?: number) {
  if (!installmentsTotal) {
    return getFinanceMonthsFrom(month);
  }

  const lastMonth = Math.min(12, month + installmentsTotal - 1);

  return FINANCE_YEAR_MONTHS.filter(
    (candidateMonth) => candidateMonth >= month && candidateMonth <= lastMonth,
  );
}

function getFinancialInstallmentNumber(
  month: number,
  startMonth: number,
  installmentsTotal?: number | null,
) {
  if (!installmentsTotal) {
    return null;
  }

  const installmentNumber = month - startMonth + 1;

  return installmentNumber >= 1 && installmentNumber <= installmentsTotal
    ? installmentNumber
    : null;
}

function buildFinancialPaymentSnapshot(
  student: FinancialSnapshotSource,
  installmentNumber?: number | null,
) {
  return {
    snapshotAddress: student.address,
    snapshotAmountCents: student.amountCents,
    snapshotCpf: student.cpf,
    snapshotEmail: student.email,
    snapshotInstallmentNumber: installmentNumber ?? null,
    snapshotInstallmentsTotal: student.installmentsTotal,
    snapshotName: student.name,
    snapshotPaymentDay: student.paymentDay,
    snapshotPaymentMethod: student.paymentMethod,
    snapshotPhone: student.phone,
    snapshotUnit: student.unit,
  };
}

function getAgendaDateParts(date: Date) {
  return {
    month: date.getUTCMonth() + 1,
    weekday: date.getUTCDay(),
    year: date.getUTCFullYear(),
  };
}

function getAgendaRecurringDates(year: number, startMonth: number, weekdays: number[]) {
  const selectedWeekdays = new Set(weekdays);
  const dates: Date[] = [];

  for (let month = startMonth; month <= 12; month += 1) {
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();

    for (let day = 1; day <= lastDay; day += 1) {
      const date = new Date(Date.UTC(year, month - 1, day, 12));

      if (selectedWeekdays.has(date.getUTCDay())) {
        dates.push(date);
      }
    }
  }

  return dates;
}

function buildAgendaWeekdayMask(weekdays: number[]) {
  return weekdays.reduce((mask, weekday) => mask | (1 << weekday), 0);
}

function getAgendaDateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function isUniqueConstraintError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2002"
  );
}

function isAllowedRole(role: unknown): role is Role {
  return role === "ADMIN" || role === "TEACHER" || role === "STUDENT";
}

async function requireAdmin() {
  const session = await auth();

  if (!isAllowedRole(session?.user?.role) || session.user.role !== "ADMIN") {
    return null;
  }

  return session;
}

function fieldErrors<TInput extends Record<string, unknown>>(
  issues: { message: string; path: PropertyKey[] }[],
) {
  return issues.reduce<Partial<Record<keyof TInput, string>>>(
    (accumulator, issue) => {
      const fieldName = issue.path[0];

      if (typeof fieldName === "string") {
        accumulator[fieldName as keyof TInput] = issue.message;
      }

      return accumulator;
    },
    {},
  );
}

export async function createAdminCredential(
  input: AdminCredentialCreateInput,
): Promise<AdminActionResult<AdminCredentialCreateInput>> {
  const session = await requireAdmin();

  if (!session) {
    return {
      ok: false,
      message: "Voce nao tem permissao para registrar APIs e senhas.",
    };
  }

  const parsed = adminCredentialCreateSchema.safeParse(input);

  if (!parsed.success) {
    return {
      errors: fieldErrors<AdminCredentialCreateInput>(parsed.error.issues),
      ok: false,
      message: "Revise os dados da credencial.",
    };
  }

  const prisma = getPrisma();
  const secretCiphertext = encryptAdminCredentialSecret(parsed.data.secret);

  await prisma.adminCredential.create({
    data: {
      createdByUserId: session.user.id,
      kind: parsed.data.kind,
      label: parsed.data.label,
      notes: parsed.data.notes ?? null,
      secretCiphertext,
      secretDigest: getAdminCredentialSecretDigest(parsed.data.secret),
      secretPreview: getAdminCredentialSecretPreview(parsed.data.secret),
      service: parsed.data.service,
      source: "MANUAL",
      updatedByUserId: session.user.id,
      url: parsed.data.url ?? null,
      username: parsed.data.username ?? null,
    },
  });

  revalidatePath("/ava/admin");

  return {
    ok: true,
    message: "Credencial registrada com seguranca.",
  };
}

export async function updateAdminCredential(
  input: AdminCredentialUpdateInput,
): Promise<AdminActionResult<AdminCredentialUpdateInput>> {
  const session = await requireAdmin();

  if (!session) {
    return {
      ok: false,
      message: "Voce nao tem permissao para alterar APIs e senhas.",
    };
  }

  const parsed = adminCredentialUpdateSchema.safeParse(input);

  if (!parsed.success) {
    return {
      errors: fieldErrors<AdminCredentialUpdateInput>(parsed.error.issues),
      ok: false,
      message: "Revise os dados da credencial.",
    };
  }

  const prisma = getPrisma();
  const credential = await prisma.adminCredential.findUnique({
    where: { id: parsed.data.credentialId },
    select: { id: true, source: true },
  });

  if (!credential) {
    return {
      ok: false,
      message: "Credencial nao encontrada.",
    };
  }

  if (credential.source === "ENV" && parsed.data.secret) {
    return {
      errors: {
        secret: "Valores vindos do .env precisam ser alterados no servidor.",
      },
      ok: false,
      message: "Essa credencial vem do ambiente do servidor.",
    };
  }

  const secretData = parsed.data.secret
    ? {
        secretCiphertext: encryptAdminCredentialSecret(parsed.data.secret),
        secretDigest: getAdminCredentialSecretDigest(parsed.data.secret),
        secretPreview: getAdminCredentialSecretPreview(parsed.data.secret),
      }
    : {};

  await prisma.adminCredential.update({
    where: { id: credential.id },
    data: {
      ...secretData,
      kind: parsed.data.kind,
      label: parsed.data.label,
      notes: parsed.data.notes ?? null,
      service: parsed.data.service,
      updatedByUserId: session.user.id,
      url: parsed.data.url ?? null,
      username: parsed.data.username ?? null,
    },
  });

  revalidatePath("/ava/admin");

  return {
    ok: true,
    message: "Credencial atualizada.",
  };
}

export async function deleteAdminCredential(
  input: AdminCredentialIdInput,
): Promise<AdminActionResult<AdminCredentialIdInput>> {
  const session = await requireAdmin();

  if (!session) {
    return {
      ok: false,
      message: "Voce nao tem permissao para excluir APIs e senhas.",
    };
  }

  const parsed = adminCredentialIdSchema.safeParse(input);

  if (!parsed.success) {
    return {
      errors: fieldErrors<AdminCredentialIdInput>(parsed.error.issues),
      ok: false,
      message: "Credencial invalida.",
    };
  }

  const prisma = getPrisma();
  const credential = await prisma.adminCredential.findUnique({
    where: { id: parsed.data.credentialId },
    select: { id: true, source: true },
  });

  if (!credential) {
    return {
      ok: false,
      message: "Credencial nao encontrada.",
    };
  }

  if (credential.source === "ENV") {
    return {
      ok: false,
      message: "Credenciais vindas do .env devem ser removidas no servidor.",
    };
  }

  await prisma.adminCredential.delete({
    where: { id: credential.id },
  });

  revalidatePath("/ava/admin");

  return {
    ok: true,
    message: "Credencial excluida.",
  };
}

export async function revealAdminCredential(
  input: AdminCredentialIdInput,
): Promise<AdminRevealCredentialResult> {
  const session = await requireAdmin();

  if (!session) {
    return {
      ok: false,
      message: "Voce nao tem permissao para revelar APIs e senhas.",
    };
  }

  const parsed = adminCredentialIdSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      message: "Credencial invalida.",
    };
  }

  const prisma = getPrisma();
  const credential = await prisma.adminCredential.findUnique({
    where: { id: parsed.data.credentialId },
    select: {
      secretCiphertext: true,
    },
  });

  if (!credential) {
    return {
      ok: false,
      message: "Credencial nao encontrada.",
    };
  }

  try {
    return {
      ok: true,
      message: "Valor revelado apenas nesta tela.",
      secret: decryptAdminCredentialSecret(credential.secretCiphertext),
    };
  } catch {
    return {
      ok: false,
      message: "Nao foi possivel descriptografar esta credencial.",
    };
  }
}

export async function createAvaUser(
  input: AdminCreateUserInput,
): Promise<AdminCreateUserResult> {
  const session = await requireAdmin();

  if (!session) {
    return {
      ok: false,
      message: "Voce nao tem permissao para cadastrar usuarios.",
    };
  }

  const parsed = adminCreateUserSchema.safeParse(input);

  if (!parsed.success) {
    return {
      errors: fieldErrors<AdminCreateUserInput>(parsed.error.issues),
      ok: false,
      message: "Revise os dados do cadastro.",
    };
  }

  const prisma = getPrisma();
  const {
    bio,
    birthDate,
    cattyContext,
    email,
    guardianDocument,
    level,
    motherName,
    motherPhone,
    name,
    notes,
    password,
    role,
    studentPhone,
    studentPhoneAlt,
    unit,
  } = parsed.data;
  const passwordHash = await hash(password, 12);
  let createdUserId: string | null = null;

  try {
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          name,
          passwordHash,
          phone: role === "STUDENT" ? studentPhone : undefined,
          role,
        },
      });
      createdUserId = user.id;

      if (role === "STUDENT") {
        const studentProfile = await tx.studentProfile.create({
          data: {
            birthDate,
            guardianDocument,
            level,
            motherName,
            motherPhone,
            notes,
            studentPhone,
            studentPhoneAlt,
            unit,
            userId: user.id,
          },
        });

        await ensureStudentAdministrativeRecords(tx, {
          actorUserId: session.user.id,
          sourceDescription: "cadastro direto do Admin",
          studentProfileId: studentProfile.id,
        });
      }

      if (role === "TEACHER") {
        await tx.teacherProfile.create({
          data: {
            bio,
            userId: user.id,
          },
        });
      }
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return {
        errors: {
          email: "Ja existe um usuario com este email.",
        },
        ok: false,
        message: "Este email ja esta cadastrado.",
      };
    }

    return {
      ok: false,
      message: "Nao foi possivel cadastrar o usuario agora.",
    };
  }

  let message =
    role === "STUDENT"
      ? "Aluno cadastrado com AVA, financeiro e agenda vinculados."
      : "Usuario cadastrado com sucesso.";

  if (role === "STUDENT" && cattyContext && createdUserId) {
    const memoryResult = await upsertCattyUserMemory({
      actorRole: "ADMIN",
      actorUserId: session.user.id,
      category: "NOTE",
      confidence: 90,
      key: "contexto_catty",
      source: "ADMIN_NOTE",
      status: "ACTIVE",
      targetUserId: createdUserId,
      value: cattyContext,
    });

    if (!memoryResult.ok) {
      message =
        "Aluno cadastrado com AVA, financeiro e agenda vinculados, mas o contexto Catty nao foi salvo. Revise em Memoria da Catty.";
    } else {
      message =
        "Aluno cadastrado com AVA, financeiro, agenda e contexto Catty inicial.";
    }
  }

  revalidatePath("/ava/admin");

  return {
    ok: true,
    message,
  };
}

export async function deleteAvaUser(
  input: AdminDeleteUserInput,
): Promise<AdminActionResult<AdminDeleteUserInput>> {
  const session = await requireAdmin();

  if (!session) {
    return {
      ok: false,
      message: "Voce nao tem permissao para excluir usuarios.",
    };
  }

  const parsed = adminDeleteUserSchema.safeParse(input);

  if (!parsed.success) {
    return {
      errors: fieldErrors<AdminDeleteUserInput>(parsed.error.issues),
      ok: false,
      message: "Revise a confirmacao da exclusao.",
    };
  }

  if (parsed.data.userId === session.user.id) {
    return {
      ok: false,
      message: "Voce nao pode excluir sua propria conta.",
    };
  }

  const prisma = getPrisma();
  const user = await prisma.user.findUnique({
    where: { id: parsed.data.userId },
    select: {
      avatarPath: true,
      deletedAt: true,
      id: true,
    },
  });

  if (!user || user.deletedAt) {
    return {
      ok: false,
      message: user ? "Esta conta ja foi excluida." : "Usuario nao encontrado.",
    };
  }

  const deletedAt = new Date();
  const scheduledAnonymizationAt = getUserAnonymizationDate(deletedAt);
  const updateResult = await prisma.$transaction(async (tx) => {
    await acquireTransactionAdvisoryLock(tx, ADMIN_USER_ACCESS_LOCK);

    const lockedUser = await tx.user.findUnique({
      where: { id: user.id },
      select: { deletedAt: true, isActive: true, role: true },
    });

    if (!lockedUser || lockedUser.deletedAt) {
      return { code: "NOT_AVAILABLE" as const, count: 0 };
    }

    if (lockedUser.role === "ADMIN" && lockedUser.isActive) {
      const activeAdmins = await tx.user.count({
        where: {
          deletedAt: null,
          isActive: true,
          role: "ADMIN",
        },
      });

      if (activeAdmins <= 1) {
        return { code: "LAST_ADMIN" as const, count: 0 };
      }
    }

    const updated = await tx.user.updateMany({
      data: {
        deletedAt,
        deletedByName: session.user.name ?? "Administrador",
        deletionReason: parsed.data.reason,
        isActive: false,
        scheduledAnonymizationAt,
        sessionVersion: { increment: 1 },
      },
      where: {
        deletedAt: null,
        id: user.id,
      },
    });

    if (updated.count === 1) {
      await tx.mobileDevice.deleteMany({ where: { userId: user.id } });
      await tx.userMfa.deleteMany({ where: { userId: user.id } });
    }

    return { code: "UPDATED" as const, count: updated.count };
  });

  if (updateResult.code === "LAST_ADMIN") {
    return {
      ok: false,
      message: "Mantenha pelo menos um admin ativo.",
    };
  }

  if (updateResult.count !== 1) {
    return {
      ok: false,
      message: "A conta foi alterada por outro processo. Atualize e tente novamente.",
    };
  }

  let avatarWarning = "";

  try {
    await deleteAvatarImage(user.avatarPath);
    await prisma.user.updateMany({
      data: {
        avatarMimeType: null,
        avatarPath: null,
      },
      where: {
        deletedAt: { not: null },
        id: user.id,
      },
    });
  } catch {
    avatarWarning = " A foto antiga ficou pendente de limpeza no armazenamento.";
  }

  revalidatePath("/ava/admin");

  return {
    ok: true,
    message: `Conta excluida da base ativa. Os dados pessoais serao anonimizados em ${scheduledAnonymizationAt.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}.${avatarWarning}`,
  };
}

export async function toggleAvaUserStatus(
  input: AdminToggleUserStatusInput,
): Promise<AdminActionResult<AdminToggleUserStatusInput>> {
  const session = await requireAdmin();

  if (!session) {
    return {
      ok: false,
      message: "Voce nao tem permissao para alterar usuarios.",
    };
  }

  const parsed = adminToggleUserStatusSchema.safeParse(input);

  if (!parsed.success) {
    return {
      errors: fieldErrors<AdminToggleUserStatusInput>(parsed.error.issues),
      ok: false,
      message: "Revise os dados do usuario.",
    };
  }

  if (parsed.data.userId === session.user.id && !parsed.data.isActive) {
    return {
      ok: false,
      message: "Voce nao pode desativar seu proprio acesso.",
    };
  }

  const prisma = getPrisma();
  const result = await prisma.$transaction((tx) =>
    changeAvaUserStatusInTransaction(tx, parsed.data.userId, parsed.data.isActive),
  );
  if (result !== "UPDATED") {
    return {
      ok: false,
      message: result === "LAST_ADMIN"
        ? "Mantenha pelo menos um admin ativo."
        : "Usuario indisponivel. Atualize e tente novamente.",
    };
  }

  revalidatePath("/ava/admin");

  return {
    ok: true,
    message: parsed.data.isActive
      ? "Usuario reativado com sucesso."
      : "Usuario desativado com sucesso.",
  };
}

export async function resetAvaUserPassword(
  input: AdminResetUserPasswordInput,
): Promise<AdminActionResult<AdminResetUserPasswordInput>> {
  const session = await requireAdmin();

  if (!session) {
    return {
      ok: false,
      message: "Voce nao tem permissao para redefinir senhas.",
    };
  }

  const parsed = adminResetUserPasswordSchema.safeParse(input);

  if (!parsed.success) {
    return {
      errors: fieldErrors<AdminResetUserPasswordInput>(parsed.error.issues),
      ok: false,
      message: "Revise a nova senha.",
    };
  }

  const prisma = getPrisma();
  const user = await prisma.user.findUnique({
    where: { id: parsed.data.userId },
    select: {
      deletedAt: true,
      id: true,
      name: true,
    },
  });

  if (!user || user.deletedAt) {
    return {
      ok: false,
      message: user ? "Uma conta excluida nao aceita nova senha." : "Usuario nao encontrado.",
    };
  }

  const passwordHash = await hash(parsed.data.newPassword, 12);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash,
      sessionVersion: {
        increment: 1,
      },
    },
  });

  revalidatePath("/ava/admin");

  return {
    ok: true,
    message: `Senha redefinida para ${user.name}.`,
  };
}

export async function updateStudentContactByAdmin(
  input: AdminUpdateStudentContactInput,
): Promise<AdminActionResult<AdminUpdateStudentContactInput>> {
  const session = await requireAdmin();

  if (!session) {
    return {
      ok: false,
      message: "Voce nao tem permissao para editar dados de alunos.",
    };
  }

  const parsed = adminUpdateStudentContactSchema.safeParse(input);

  if (!parsed.success) {
    return {
      errors: fieldErrors<AdminUpdateStudentContactInput>(parsed.error.issues),
      ok: false,
      message: "Revise os dados do aluno.",
    };
  }

  const prisma = getPrisma();
  const user = await prisma.user.findUnique({
    where: { id: parsed.data.userId },
    select: {
      deletedAt: true,
      email: true,
      id: true,
      role: true,
      studentProfile: {
        select: {
          agendaStudent: {
            select: { id: true },
          },
          convertedStudentPreRegistration: {
            select: {
              convertedAgendaStudentId: true,
              convertedFinancialStudentId: true,
            },
          },
          financialStudent: {
            select: { id: true },
          },
          id: true,
        },
      },
    },
  });

  if (
    !user ||
    user.deletedAt ||
    user.role !== "STUDENT" ||
    !user.studentProfile
  ) {
    return {
      errors: {
        userId: "Aluno nao encontrado.",
      },
      ok: false,
      message: "Aluno nao encontrado.",
    };
  }

  const emailChanged = parsed.data.email !== user.email;
  const studentProfileId = user.studentProfile.id;
  const convertedRegistration =
    user.studentProfile.convertedStudentPreRegistration;
  const financialStudentId =
    user.studentProfile.financialStudent?.id ??
    convertedRegistration?.convertedFinancialStudentId;
  const agendaStudentId =
    user.studentProfile.agendaStudent?.id ??
    convertedRegistration?.convertedAgendaStudentId;

  if (emailChanged) {
    const emailOwner = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      select: {
        id: true,
      },
    });

    if (emailOwner && emailOwner.id !== user.id) {
      return {
        errors: {
          email: "Ja existe um usuario com este email.",
        },
        ok: false,
        message: "Este email ja esta cadastrado.",
      };
    }
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          email: parsed.data.email,
          name: parsed.data.name,
          phone: parsed.data.phone ?? null,
          ...(emailChanged
            ? {
                sessionVersion: {
                  increment: 1,
                },
              }
            : {}),
        },
      });

      await tx.studentProfile.update({
        where: { id: studentProfileId },
        data: {
          studentPhone: parsed.data.phone ?? null,
          unit: parsed.data.unit,
        },
      });

      if (financialStudentId) {
        await tx.financialStudent.update({
          where: { id: financialStudentId },
          data: {
            email: parsed.data.email,
            name: parsed.data.name,
            phone: parsed.data.phone ?? null,
            unit: parsed.data.unit,
          },
        });
      }

      if (agendaStudentId) {
        await tx.agendaStudent.update({
          where: { id: agendaStudentId },
          data: {
            name: parsed.data.name,
            phone: parsed.data.phone ?? null,
            unit: parsed.data.unit,
          },
        });
      }

      await ensureStudentAdministrativeRecords(tx, {
        actorUserId: session.user.id,
        sourceDescription: "edicao pela Secretaria",
        studentProfileId,
      });
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return {
        errors: {
          email: "Ja existe um usuario com este email.",
        },
        ok: false,
        message: "Este email ja esta cadastrado.",
      };
    }

    return {
      ok: false,
      message: "Nao foi possivel atualizar o aluno agora.",
    };
  }

  revalidatePath("/ava/admin");
  revalidatePath("/ava/secretaria");
  revalidatePath("/ava/teacher");
  revalidatePath("/ava/student");

  return {
    ok: true,
    message: emailChanged
      ? "Dados atualizados. O aluno deve entrar com o novo email."
      : "Dados do aluno atualizados.",
  };
}

export async function assignStudentToTeacher(
  input: AdminAssignTeacherInput,
): Promise<AdminActionResult<AdminAssignTeacherInput>> {
  const session = await requireAdmin();

  if (!session) {
    return {
      ok: false,
      message: "Voce nao tem permissao para criar vinculos.",
    };
  }

  const parsed = adminAssignTeacherSchema.safeParse(input);

  if (!parsed.success) {
    return {
      errors: fieldErrors<AdminAssignTeacherInput>(parsed.error.issues),
      ok: false,
      message: "Revise teacher e aluno.",
    };
  }

  const prisma = getPrisma();
  const [teacher, student] = await Promise.all([
    prisma.teacherProfile.findUnique({
      where: { id: parsed.data.teacherProfileId },
      select: { id: true },
    }),
    prisma.studentProfile.findUnique({
      where: { id: parsed.data.studentProfileId },
      select: { id: true },
    }),
  ]);

  if (!teacher) {
    return {
      errors: { teacherProfileId: "Teacher nao encontrada." },
      ok: false,
      message: "Teacher nao encontrada.",
    };
  }

  if (!student) {
    return {
      errors: { studentProfileId: "Aluno nao encontrado." },
      ok: false,
      message: "Aluno nao encontrado.",
    };
  }

  await prisma.studentTeacherAssignment.upsert({
    where: {
      teacherProfileId_studentProfileId: {
        studentProfileId: student.id,
        teacherProfileId: teacher.id,
      },
    },
    create: {
      studentProfileId: student.id,
      teacherProfileId: teacher.id,
    },
    update: {},
  });

  revalidatePath("/ava/admin");
  revalidatePath("/ava/teacher");

  return {
    ok: true,
    message: "Aluno vinculado a teacher com sucesso.",
  };
}

export async function updateSiteContent(
  input: AdminSiteContentInput,
): Promise<AdminActionResult<AdminSiteContentInput>> {
  const session = await requireAdmin();

  if (!session) {
    return {
      ok: false,
      message: "Voce nao tem permissao para alterar o site.",
    };
  }

  const parsed = adminSiteContentSchema.safeParse(input);

  if (!parsed.success) {
    return {
      errors: fieldErrors<AdminSiteContentInput>(parsed.error.issues),
      ok: false,
      message: "Revise o conteudo do site.",
    };
  }

  const prisma = getPrisma();

  await prisma.sitePageContent.upsert({
    where: { slug: parsed.data.slug },
    create: parsed.data,
    update: {
      ctaLabel: parsed.data.ctaLabel,
      description: parsed.data.description,
      title: parsed.data.title,
    },
  });

  revalidatePath("/");
  revalidatePath("/sobre");
  revalidatePath("/metodologia");
  revalidatePath("/planos");
  revalidatePath("/contato");
  revalidatePath("/ava/admin");

  return {
    ok: true,
    message: "Conteudo do site atualizado com sucesso.",
  };
}

export async function toggleMaintenanceMode(
  input: AdminMaintenanceInput,
): Promise<AdminActionResult<AdminMaintenanceInput>> {
  const session = await requireAdmin();

  if (!session) {
    return {
      ok: false,
      message: "Voce nao tem permissao para alterar manutencao.",
    };
  }

  const parsed = adminMaintenanceSchema.safeParse(input);

  if (!parsed.success) {
    return {
      errors: fieldErrors<AdminMaintenanceInput>(parsed.error.issues),
      ok: false,
      message: "Revise a configuracao de manutencao.",
    };
  }

  await setMaintenanceMode(parsed.data.enabled);

  revalidatePath("/ava/admin");
  revalidatePath("/ava/login");
  revalidatePath("/ava/student");

  return {
    ok: true,
    message: parsed.data.enabled
      ? "Modo manutencao ativado para alunos."
      : "Modo manutencao desativado.",
  };
}

export async function createFinancialStudent(
  input: AdminFinanceStudentCreateInput,
): Promise<AdminActionResult<AdminFinanceStudentCreateInput>> {
  const session = await requireAdmin();

  if (!session) {
    return {
      ok: false,
      message: "Voce nao tem permissao para cadastrar financeiro.",
    };
  }

  const parsed = adminFinanceStudentCreateSchema.safeParse(input);

  if (!parsed.success) {
    return {
      errors: fieldErrors<AdminFinanceStudentCreateInput>(parsed.error.issues),
      ok: false,
      message: "Revise os dados do lancamento.",
    };
  }

  const prisma = getPrisma();
  const createsAvaStudent = !parsed.data.studentProfileId;
  const initialPasswordHash = parsed.data.initialPassword
    ? await hash(parsed.data.initialPassword, 12)
    : null;
  const creationKey =
    parsed.data.studentProfileId ??
    parsed.data.email ??
    parsed.data.name.toLocaleLowerCase("pt-BR");

  try {
    const result = await prisma.$transaction(async (tx) => {
      await acquireTransactionAdvisoryLock(
        tx,
        `financial-student-create:${creationKey}`,
      );

      const selectedStudentProfile = parsed.data.studentProfileId
        ? await tx.studentProfile.findUnique({
            where: { id: parsed.data.studentProfileId },
            select: {
              financialStudent: { select: { id: true } },
              id: true,
              user: {
                select: { isActive: true, role: true },
              },
            },
          })
        : null;

      if (
        parsed.data.studentProfileId &&
        (!selectedStudentProfile ||
          !selectedStudentProfile.user.isActive ||
          selectedStudentProfile.user.role !== "STUDENT")
      ) {
        return {
          message: "O aluno selecionado nao esta ativo no AVA.",
          ok: false as const,
        };
      }

      if (selectedStudentProfile?.financialStudent) {
        return {
          message: "Este aluno ja possui cadastro no financeiro.",
          ok: false as const,
        };
      }

      if (parsed.data.email) {
        const existingEmail = await tx.financialStudent.findFirst({
          where: { email: parsed.data.email },
          select: { id: true },
        });

        if (existingEmail) {
          return {
            message: "Ja existe um cadastro financeiro com este email.",
            ok: false as const,
          };
        }
      }

      let linkedStudentProfileId = selectedStudentProfile?.id;

      if (createsAvaStudent) {
        if (!parsed.data.email || !initialPasswordHash) {
          return {
            message: "Confirme o login e a senha inicial do novo aluno.",
            ok: false as const,
          };
        }

        const existingUser = await tx.user.findUnique({
          where: { email: parsed.data.email },
          select: { id: true },
        });

        if (existingUser) {
          return {
            message:
              "Este login ja existe. Selecione o aluno na lista ou altere o email sugerido.",
            ok: false as const,
          };
        }

        const user = await tx.user.create({
          data: {
            email: parsed.data.email,
            name: parsed.data.name,
            passwordHash: initialPasswordHash,
            phone: parsed.data.phone,
            role: "STUDENT",
          },
        });
        const studentProfile = await tx.studentProfile.create({
          data: {
            studentPhone: parsed.data.phone,
            unit: parsed.data.unit,
            userId: user.id,
          },
        });

        linkedStudentProfileId = studentProfile.id;
      }

      const linkedStudentProfile = linkedStudentProfileId
        ? await tx.studentProfile.findUnique({
            where: { id: linkedStudentProfileId },
            select: {
              id: true,
              studentPhone: true,
              unit: true,
              user: {
                select: {
                  address: true,
                  email: true,
                  name: true,
                  phone: true,
                },
              },
            },
          })
        : null;

      if (!linkedStudentProfile) {
        return {
          message: "Nao foi possivel localizar o aluno do AVA para vincular.",
          ok: false as const,
        };
      }

      const student = await tx.financialStudent.create({
        data: {
          address: linkedStudentProfile.user.address ?? parsed.data.address,
          amountCents: parsed.data.amount,
          cpf: parsed.data.cpf,
          email: linkedStudentProfile.user.email,
          installmentsTotal: parsed.data.installmentsTotal ?? null,
          name: linkedStudentProfile.user.name,
          paymentDay: parsed.data.paymentDay,
          paymentMethod: parsed.data.paymentMethod,
          phone:
            linkedStudentProfile.studentPhone ??
            linkedStudentProfile.user.phone ??
            parsed.data.phone,
          studentProfileId: linkedStudentProfile.id,
          unit: linkedStudentProfile.unit,
        },
      });

      const financeMonths = getFinanceMonthsForPlan(
        parsed.data.month,
        parsed.data.installmentsTotal,
      );

      await tx.financialPayment.createMany({
        data: financeMonths.map((month) => ({
          ...buildFinancialPaymentSnapshot(
            student,
            getFinancialInstallmentNumber(
              month,
              parsed.data.month,
              student.installmentsTotal,
            ),
          ),
          isActive: true,
          isPaid: month === parsed.data.month && Boolean(parsed.data.paidAt),
          month,
          note: month === parsed.data.month ? parsed.data.note ?? null : null,
          paidAt: month === parsed.data.month ? parsed.data.paidAt ?? null : null,
          studentId: student.id,
          year: parsed.data.year,
        })),
      });

      const payment = await tx.financialPayment.findUnique({
        where: {
          studentId_year_month: {
            month: parsed.data.month,
            studentId: student.id,
            year: parsed.data.year,
          },
        },
        select: { id: true },
      });

      await tx.financialLog.create({
        data: {
          action: "CREATE",
          createdByUserId: session.user.id,
          description: student.installmentsTotal
            ? `${createsAvaStudent ? "Aluno AVA e financeiro criados" : "Aluno financeiro vinculado"}: ${student.name}, em ${student.installmentsTotal} parcela(s).`
            : `${createsAvaStudent ? "Aluno AVA e financeiro criados" : "Aluno financeiro vinculado"}: ${student.name}.`,
          paymentId: payment?.id,
          studentId: student.id,
        },
      });

      await ensureStudentAdministrativeRecords(tx, {
        actorUserId: session.user.id,
        sourceDescription: "cadastro pelo Financeiro",
        startMonth: parsed.data.month,
        studentProfileId: linkedStudentProfile.id,
        year: parsed.data.year,
      });

      return { ok: true as const };
    });

    if (!result.ok) {
      return result;
    }
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return {
        ok: false,
        message: createsAvaStudent
          ? "O login informado ja existe ou o aluno ja foi cadastrado."
          : "Este aluno ja possui cadastro no financeiro.",
      };
    }

    throw error;
  }

  revalidatePath("/ava/admin");

  return {
    ok: true,
    message: createsAvaStudent
      ? "Novo aluno criado com AVA, financeiro e agenda vinculados."
      : "Aluno do AVA adicionado ao financeiro e vinculado a agenda.",
  };
}

export async function updateFinancialStudent(
  input: AdminFinanceStudentUpdateInput,
): Promise<AdminActionResult<AdminFinanceStudentUpdateInput>> {
  const session = await requireAdmin();

  if (!session) {
    return {
      ok: false,
      message: "Voce nao tem permissao para atualizar financeiro.",
    };
  }

  const parsed = adminFinanceStudentUpdateSchema.safeParse(input);

  if (!parsed.success) {
    return {
      errors: fieldErrors<AdminFinanceStudentUpdateInput>(parsed.error.issues),
      ok: false,
      message: "Revise os dados do aluno financeiro.",
    };
  }

  const prisma = getPrisma();
  const student = await prisma.financialStudent.findUnique({
    where: { id: parsed.data.studentId },
    select: {
      id: true,
      studentProfile: {
        select: { id: true, userId: true },
      },
    },
  });

  if (!student) {
    return {
      ok: false,
      message: "Aluno financeiro nao encontrado.",
    };
  }

  await prisma.$transaction(async (tx) => {
    const updatedStudent = await tx.financialStudent.update({
      where: { id: student.id },
      data: {
        address: parsed.data.address ?? null,
        amountCents: parsed.data.amount,
        cpf: parsed.data.cpf ?? null,
        email: parsed.data.email ?? null,
        installmentsTotal: parsed.data.installmentsTotal ?? null,
        name: parsed.data.name,
        paymentDay: parsed.data.paymentDay,
        paymentMethod: parsed.data.paymentMethod,
        phone: parsed.data.phone ?? null,
        unit: parsed.data.unit,
      },
    });

    if (student.studentProfile) {
      await tx.studentProfile.update({
        where: { id: student.studentProfile.id },
        data: {
          studentPhone: parsed.data.phone ?? null,
          unit: parsed.data.unit,
        },
      });
      await tx.user.update({
        where: { id: student.studentProfile.userId },
        data: {
          name: parsed.data.name,
          phone: parsed.data.phone ?? null,
        },
      });
      await tx.agendaStudent.updateMany({
        where: { studentProfileId: student.studentProfile.id },
        data: {
          name: parsed.data.name,
          phone: parsed.data.phone ?? null,
          unit: parsed.data.unit,
        },
      });
      await ensureStudentAdministrativeRecords(tx, {
        actorUserId: session.user.id,
        sourceDescription: "edicao pelo Financeiro",
        startMonth: parsed.data.month,
        studentProfileId: student.studentProfile.id,
        year: parsed.data.year,
      });
    }
    // Uma alteração dos dados fixos também substitui um padrão anterior da planilha.
    await saveTuitionTerms(tx, {
      studentId: student.id, year: parsed.data.year, month: parsed.data.month,
    }, updatedStudent);
    const financeMonths = getFinanceMonthsForPlan(
      parsed.data.month,
      updatedStudent.installmentsTotal ?? undefined,
    );

    for (const month of financeMonths) {
      const existingPayment = await tx.financialPayment.findUnique({
        where: {
          studentId_year_month: {
            month,
            studentId: student.id,
            year: parsed.data.year,
          },
        },
        select: { id: true },
      });
      const snapshot = buildFinancialPaymentSnapshot(
        updatedStudent,
        getFinancialInstallmentNumber(
          month,
          parsed.data.month,
          updatedStudent.installmentsTotal,
        ),
      );

      if (existingPayment) {
        await tx.financialPayment.update({
          where: { id: existingPayment.id },
          data: {
            ...snapshot,
            isActive: true,
          },
        });
      } else {
        await tx.financialPayment.create({
          data: {
            ...snapshot,
            isActive: true,
            month,
            studentId: student.id,
            year: parsed.data.year,
          },
        });
      }
    }

    if (updatedStudent.installmentsTotal) {
      const activeMonths = new Set(financeMonths);

      await tx.financialPayment.updateMany({
        where: {
          month: {
            gte: parsed.data.month,
          },
          studentId: student.id,
          year: parsed.data.year,
          NOT: {
            month: {
              in: Array.from(activeMonths),
            },
          },
        },
        data: {
          isActive: false,
        },
      });
    }

    await tx.financialLog.create({
      data: {
        action: "UPDATE_STUDENT",
        createdByUserId: session.user.id,
        description: updatedStudent.installmentsTotal
          ? `Dados financeiros atualizados a partir do mes ${parsed.data.month}: ${updatedStudent.name}, ${updatedStudent.installmentsTotal} parcela(s).`
          : `Dados financeiros atualizados a partir do mes ${parsed.data.month}: ${updatedStudent.name}.`,
        studentId: updatedStudent.id,
      },
    });
  });

  revalidatePath("/ava/admin");

  return {
    ok: true,
    message: "Dados do aluno financeiro atualizados.",
  };
}

export async function updateFinancialPaymentDetails(
  input: AdminFinancePaymentUpdateInput,
): Promise<AdminActionResult<AdminFinancePaymentUpdateInput> & { updatedAt?: string }> {
  const session = await requireAdmin();

  if (!session) {
    return {
      ok: false,
      message: "Voce nao tem permissao para atualizar financeiro.",
    };
  }

  const parsed = adminFinancePaymentUpdateSchema.safeParse(input);

  if (!parsed.success) {
    return {
      errors: fieldErrors<AdminFinancePaymentUpdateInput>(parsed.error.issues),
      ok: false,
      message: "Revise a data e a observacao.",
    };
  }

  const prisma = getPrisma();
  const student = await prisma.financialStudent.findUnique({
    where: { id: parsed.data.studentId },
    select: {
      address: true,
      amountCents: true,
      cpf: true,
      email: true,
      id: true,
      installmentsTotal: true,
      name: true,
      paymentDay: true,
      paymentMethod: true,
      phone: true,
      unit: true,
    },
  });

  if (!student) {
    return {
      ok: false,
      message: "Aluno financeiro nao encontrado.",
    };
  }

  const paymentForValidation = await prisma.financialPayment.findUnique({
    where: {
      studentId_year_month: {
        month: parsed.data.month,
        studentId: student.id,
        year: parsed.data.year,
      },
    },
    select: {
      snapshotAmountCents: true,
      snapshotPaymentDay: true,
      snapshotPaymentMethod: true,
    },
  });
  const completionSource = paymentForValidation
    ? {
        amountCents: paymentForValidation.snapshotAmountCents,
        paymentDay: paymentForValidation.snapshotPaymentDay,
        paymentMethod: paymentForValidation.snapshotPaymentMethod,
      }
    : student;

  if (!hasCompleteFinancialRegistration(completionSource)) {
    return {
      ok: false,
      message:
        "Complete os dados fixos do aluno antes de atualizar o pagamento.",
    };
  }

  const updated = await prisma.$transaction(async (tx) => {
    const currentPayment = await tx.financialPayment.findUnique({
      where: {
        studentId_year_month: {
          month: parsed.data.month,
          studentId: student.id,
          year: parsed.data.year,
        },
      },
      select: { id: true, isPaid: true, snapshotAmountCents: true, updatedAt: true },
    });
    if (!currentPayment || currentPayment.updatedAt.toISOString() !== parsed.data.expectedUpdatedAt) {
      return false;
    }
    const write = await tx.financialPayment.updateMany({
      where: { id: currentPayment.id, updatedAt: currentPayment.updatedAt },
      data: {
        isPaid: parsed.data.paidAt ? true : currentPayment.isPaid,
        note: parsed.data.note ?? null,
        paidAt: parsed.data.paidAt ?? null,
        ...(parsed.data.amount
          ? { snapshotAmountCents: parsed.data.amount }
          : {}),
      },
    });
    if (write.count !== 1) {
      return false;
    }

    await tx.financialLog.create({
      data: {
        action: "UPDATE_PAYMENT",
        createdByUserId: session.user.id,
        description: `Pagamento mensal atualizado: ${student.name}.`,
        paymentId: currentPayment.id,
        studentId: student.id,
      },
    });
    const savedPayment = await tx.financialPayment.findUniqueOrThrow({
      where: { id: currentPayment.id },
      select: { updatedAt: true },
    });
    return savedPayment.updatedAt.toISOString();
  });

  if (!updated) {
    return {
      ok: false,
      message: "Este pagamento foi alterado. Atualize a pagina e reabra o pagamento antes de salvar.",
    };
  }

  revalidatePath("/ava/admin");

  return {
    ok: true,
    message: "Pagamento mensal atualizado.",
    updatedAt: updated,
  };
}

export async function toggleFinancialPaymentStatus(
  input: AdminFinanceStatusInput,
): Promise<AdminActionResult<AdminFinanceStatusInput>> {
  const session = await requireAdmin();

  if (!session) {
    return {
      ok: false,
      message: "Voce nao tem permissao para atualizar financeiro.",
    };
  }

  const parsed = adminFinanceStatusSchema.safeParse(input);

  if (!parsed.success) {
    return {
      errors: fieldErrors<AdminFinanceStatusInput>(parsed.error.issues),
      ok: false,
      message: "Revise o status do lancamento.",
    };
  }

  const prisma = getPrisma();
  const student = await prisma.financialStudent.findUnique({
    where: { id: parsed.data.studentId },
    select: {
      address: true,
      amountCents: true,
      cpf: true,
      email: true,
      id: true,
      installmentsTotal: true,
      name: true,
      paymentDay: true,
      paymentMethod: true,
      phone: true,
      unit: true,
    },
  });

  if (!student) {
    return {
      ok: false,
      message: "Aluno financeiro nao encontrado.",
    };
  }

  const paymentForValidation = await prisma.financialPayment.findUnique({
    where: {
      studentId_year_month: {
        month: parsed.data.month,
        studentId: student.id,
        year: parsed.data.year,
      },
    },
    select: {
      snapshotAmountCents: true,
      snapshotPaymentDay: true,
      snapshotPaymentMethod: true,
    },
  });
  const completionSource = paymentForValidation
    ? {
        amountCents: paymentForValidation.snapshotAmountCents,
        paymentDay: paymentForValidation.snapshotPaymentDay,
        paymentMethod: paymentForValidation.snapshotPaymentMethod,
      }
    : student;

  if (!hasCompleteFinancialRegistration(completionSource)) {
    return {
      ok: false,
      message:
        "Complete os dados fixos do aluno antes de alterar o status do pagamento.",
    };
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`
      SELECT "id" FROM "FinancialPayment"
      WHERE "studentId" = ${student.id}
        AND "year" = ${parsed.data.year} AND "month" = ${parsed.data.month}
      FOR UPDATE
    `;
    const currentPayment = await tx.financialPayment.findUnique({
      where: {
        studentId_year_month: {
          month: parsed.data.month,
          studentId: student.id,
          year: parsed.data.year,
        },
      },
      select: { id: true, isActive: true, isPaid: true, updatedAt: true },
    });
    if (
      !currentPayment?.isActive ||
      currentPayment.updatedAt.toISOString() !== parsed.data.expectedUpdatedAt ||
      currentPayment.isPaid === parsed.data.isPaid
    ) {
      return false;
    }
    const write = await tx.financialPayment.updateMany({
      where: {
        id: currentPayment.id,
        isActive: true,
        isPaid: currentPayment.isPaid,
        updatedAt: currentPayment.updatedAt,
      },
      data: {
        isPaid: parsed.data.isPaid,
        paidAt: parsed.data.isPaid ? new Date() : null,
      },
    });
    if (write.count !== 1) return false;

    await tx.financialLog.create({
      data: {
        action: "STATUS",
        createdByUserId: session.user.id,
        description: parsed.data.isPaid
          ? `Status marcado como pago: ${student.name}.`
          : `Status marcado como pendente: ${student.name}.`,
        paymentId: currentPayment.id,
        studentId: student.id,
      },
    });
    return true;
  });

  if (!updated) {
    return {
      ok: false,
      message: "Este pagamento mudou ou foi retirado. Atualize a pagina antes de confirmar.",
    };
  }

  revalidatePath("/ava/admin");

  return {
    ok: true,
    message: parsed.data.isPaid
      ? "Status marcado como pago."
      : "Status marcado como pendente.",
  };
}

export async function deleteFinancialStudent(
  input: AdminFinanceStudentDeleteInput,
): Promise<AdminActionResult<AdminFinanceStudentDeleteInput>> {
  const session = await requireAdmin();

  if (!session) {
    return {
      ok: false,
      message: "Voce nao tem permissao para excluir financeiro.",
    };
  }

  const parsed = adminFinanceStudentDeleteSchema.safeParse(input);

  if (!parsed.success) {
    return {
      errors: fieldErrors<AdminFinanceStudentDeleteInput>(parsed.error.issues),
      ok: false,
      message: "Revise o aluno financeiro.",
    };
  }

  const prisma = getPrisma();
  const student = await prisma.financialStudent.findUnique({
    where: { id: parsed.data.studentId },
    select: { id: true, name: true },
  });

  if (!student) {
    return {
      ok: false,
      message: "Aluno financeiro nao encontrado.",
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.financialLog.create({
      data: {
        action: parsed.data.mode === "FROM_MONTH" ? "CLOSE_STUDENT" : "DELETE",
        createdByUserId: session.user.id,
        description:
          parsed.data.mode === "FROM_MONTH"
            ? `Aluno financeiro encerrado a partir do mes ${parsed.data.month}: ${student.name}.`
            : `Aluno financeiro retirado do mes ${parsed.data.month}: ${student.name}.`,
        studentId: student.id,
      },
    });

    await tx.financialPayment.updateMany({
      where: {
        month:
          parsed.data.mode === "FROM_MONTH"
            ? {
                gte: parsed.data.month,
              }
            : parsed.data.month,
        studentId: student.id,
        year: parsed.data.year,
      },
      data: {
        isActive: false,
      },
    });
  });

  revalidatePath("/ava/admin");

  return {
    ok: true,
    message:
      parsed.data.mode === "FROM_MONTH"
        ? "Aluno encerrado a partir deste mes."
        : "Aluno retirado deste mes.",
  };
}

export async function recordFinancialExport(
  input: AdminFinanceExportLogInput,
): Promise<AdminActionResult<AdminFinanceExportLogInput>> {
  const session = await requireAdmin();

  if (!session) {
    return {
      ok: false,
      message: "Voce nao tem permissao para exportar financeiro.",
    };
  }

  const parsed = adminFinanceExportLogSchema.safeParse(input);

  if (!parsed.success) {
    return {
      errors: fieldErrors<AdminFinanceExportLogInput>(parsed.error.issues),
      ok: false,
      message: "Revise o mes da exportacao.",
    };
  }

  const prisma = getPrisma();

  await prisma.financialLog.create({
    data: {
      action: "EXPORT",
      createdByUserId: session.user.id,
      description: `Exportacao ${parsed.data.format} do financeiro ${parsed.data.year}/${parsed.data.month}.`,
    },
  });

  revalidatePath("/ava/admin");

  return {
    ok: true,
    message: "Exportacao registrada no log.",
  };
}

export async function settleProductInvoice(
  input: ProductInvoiceSettlementInput,
): Promise<AdminActionResult<ProductInvoiceSettlementInput>> {
  const session = await requireAdmin();

  if (!session) {
    return {
      ok: false,
      message: "Voce nao tem permissao para confirmar faturas de produtos.",
    };
  }

  const parsed = productInvoiceSettlementSchema.safeParse(input);

  if (!parsed.success) {
    return {
      errors: fieldErrors<ProductInvoiceSettlementInput>(parsed.error.issues),
      ok: false,
      message: "Revise as vendas selecionadas para a fatura.",
    };
  }

  const prisma = getPrisma();

  try {
    await prisma.$transaction(async (tx) => {
      const buyer = await tx.user.findFirst({
        where: {
          id: parsed.data.buyerUserId,
          role: { in: ["STUDENT", "TEACHER"] },
        },
        select: { id: true, name: true, role: true },
      });
      const sales = await tx.sale.findMany({
        where: { id: { in: parsed.data.saleIds } },
        select: {
          buyerUserId: true,
          buyerStudentProfileId: true,
          financialPaymentId: true,
          id: true,
          invoiceMonth: true,
          invoiceYear: true,
          paidAt: true,
          settlementType: true,
          status: true,
          totalCents: true,
          updatedAt: true,
        },
      });

      if (!buyer || sales.length !== parsed.data.saleIds.length) {
        throw new AdminFinanceRuleError(
          "A fatura mudou ou a conta do comprador nao esta mais disponivel.",
        );
      }

      const buyerProfileIsValid =
        buyer.role === "STUDENT"
          ? sales.every((sale) => Boolean(sale.buyerStudentProfileId))
          : sales.every((sale) => !sale.buyerStudentProfileId);
      const hasInvalidSale = sales.some(
        (sale) =>
          sale.updatedAt.toISOString() !== parsed.data.expectedVersions[sale.id] ||
          sale.buyerUserId !== buyer.id ||
          sale.financialPaymentId !== null ||
          sale.invoiceMonth !== parsed.data.month ||
          sale.invoiceYear !== parsed.data.year ||
          sale.settlementType !== "MONTHLY_INVOICE" ||
          sale.status !== "COMPLETED" ||
          (parsed.data.isPaid ? sale.paidAt !== null : sale.paidAt === null),
      );

      if (!buyerProfileIsValid || hasInvalidSale) {
        throw new AdminFinanceRuleError(
          "A fatura ja foi alterada. Atualize a tela antes de confirmar.",
        );
      }

      const update = await tx.sale.updateMany({
        where: {
          buyerUserId: buyer.id,
          financialPaymentId: null,
          OR: sales.map((sale) => ({ id: sale.id, updatedAt: sale.updatedAt })),
          invoiceMonth: parsed.data.month,
          invoiceYear: parsed.data.year,
          paidAt: parsed.data.isPaid ? null : { not: null },
          settlementType: "MONTHLY_INVOICE",
          status: "COMPLETED",
        },
        data: { paidAt: parsed.data.isPaid ? new Date() : null },
      });

      if (update.count !== sales.length) {
        throw new AdminFinanceRuleError(
          "A fatura mudou durante a confirmacao. Atualize a tela e tente novamente.",
        );
      }

      const totalCents = sales.reduce(
        (total, sale) => total + sale.totalCents,
        0,
      );
      const isStudentInvoice = buyer.role === "STUDENT";
      await tx.financialLog.create({
        data: {
          action: parsed.data.isPaid
            ? isStudentInvoice
              ? "STUDENT_PRODUCT_INVOICE_PAID"
              : "STAFF_INVOICE_PAID"
            : isStudentInvoice
              ? "STUDENT_PRODUCT_INVOICE_REOPENED"
              : "STAFF_INVOICE_REOPENED",
          createdByUserId: session.user.id,
          description: `${parsed.data.isPaid ? "Fatura de produtos confirmada" : "Fatura de produtos reaberta"}: ${buyer.name}, ${parsed.data.month}/${parsed.data.year}, ${sales.length} venda(s), ${totalCents} centavos.`,
        },
      });
    });
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof AdminFinanceRuleError
          ? error.message
          : "Nao foi possivel atualizar a fatura de produtos.",
    };
  }

  revalidatePath("/ava/admin");
  revalidatePath("/ava/teacher");
  revalidatePath("/ava/vendas");

  return {
    ok: true,
    message: parsed.data.isPaid
      ? "Fatura de produtos marcada como paga."
      : "Fatura de produtos reaberta como pendente.",
  };
}

export async function createFinancialExpense(
  input: AdminFinanceExpenseCreateInput,
): Promise<AdminActionResult<AdminFinanceExpenseCreateInput>> {
  const session = await requireAdmin();

  if (!session) {
    return {
      ok: false,
      message: "Voce nao tem permissao para registrar pagamento da loja.",
    };
  }

  const parsed = adminFinanceExpenseCreateSchema.safeParse(input);

  if (!parsed.success) {
    return {
      errors: fieldErrors<AdminFinanceExpenseCreateInput>(parsed.error.issues),
      ok: false,
      message: "Revise os dados do pagamento.",
    };
  }

  const prisma = getPrisma();

  await prisma.$transaction(async (tx) => {
    const expense = await tx.financialExpense.create({
      data: {
        actorName: parsed.data.actorName,
        amountCents: parsed.data.amount,
        createdByUserId: session.user.id,
        itemName: parsed.data.itemName,
        month: parsed.data.month,
        note: parsed.data.note ?? null,
        purchasedAt: parsed.data.purchasedAt,
        unit: parsed.data.unit,
        year: parsed.data.year,
      },
    });

    await tx.financialLog.create({
      data: {
        action: "EXPENSE",
        createdByUserId: session.user.id,
        description: `Pagamento da loja registrado: ${expense.itemName}, feito por ${expense.actorName}.`,
      },
    });
  });

  revalidatePath("/ava/admin");

  return {
    ok: true,
    message: "Pagamento da loja registrado.",
  };
}

export async function createAgendaSchedule(
  input: AdminAgendaScheduleCreateInput,
): Promise<AdminActionResult<AdminAgendaScheduleCreateInput>> {
  const session = await requireAdmin();

  if (!session) {
    return {
      ok: false,
      message: "Voce nao tem permissao para cadastrar agenda.",
    };
  }

  const parsed = adminAgendaScheduleCreateSchema.safeParse(input);

  if (!parsed.success) {
    return {
      errors: fieldErrors<AdminAgendaScheduleCreateInput>(parsed.error.issues),
      ok: false,
      message: "Revise os dados da agenda.",
    };
  }

  const dates = getAgendaRecurringDates(
    parsed.data.year,
    parsed.data.month,
    parsed.data.weekdays,
  );

  if (dates.length === 0) {
    return {
      ok: false,
      message: "Nenhum dia encontrado para essa agenda.",
    };
  }

  const prisma = getPrisma();
  const scheduleKey = [
    parsed.data.studentProfileId,
    parsed.data.year,
    parsed.data.time,
  ].join(":");
  const created = await prisma.$transaction(async (tx) => {
    await acquireTransactionAdvisoryLock(
      tx,
      `agenda-schedule:${scheduleKey}`,
    );

    const studentProfile = await tx.studentProfile.findUnique({
      where: { id: parsed.data.studentProfileId },
      select: {
        agendaStudent: {
          select: { id: true },
        },
        id: true,
        studentPhone: true,
        unit: true,
        user: {
          select: {
            isActive: true,
            name: true,
            phone: true,
            role: true,
          },
        },
      },
    });

    if (
      !studentProfile ||
      !studentProfile.user.isActive ||
      studentProfile.user.role !== "STUDENT"
    ) {
      return { kind: "INVALID_STUDENT" as const };
    }

    if (studentProfile.agendaStudent) {
      return { kind: "ALREADY_LINKED" as const };
    }

    const linkedRecords = await ensureStudentAdministrativeRecords(tx, {
      actorUserId: session.user.id,
      sourceDescription: "cadastro pela Agenda",
      startMonth: parsed.data.month,
      studentProfileId: studentProfile.id,
      year: parsed.data.year,
    });
    const student = await tx.agendaStudent.update({
      where: { id: linkedRecords.agendaStudentId! },
      data: {
        defaultTime: parsed.data.time,
        isActive: true,
        name: studentProfile.user.name,
        notes: parsed.data.notes ?? null,
        phone: studentProfile.studentPhone ?? studentProfile.user.phone,
        unit: studentProfile.unit,
        weekdayMask: buildAgendaWeekdayMask(parsed.data.weekdays),
      },
    });

    await tx.agendaLesson.createMany({
      data: dates.map((date) => {
        const parts = getAgendaDateParts(date);

        return {
          date,
          isActive: true,
          isMakeup: false,
          month: parts.month,
          status: "SCHEDULED",
          studentId: student.id,
          time: parsed.data.time,
          weekday: parts.weekday,
          year: parsed.data.year,
        };
      }),
    });

    await tx.agendaLog.create({
      data: {
        action: "CREATE_SCHEDULE",
        createdByUserId: session.user.id,
        description: `Agenda criada para ${student.name}: ${dates.length} aula(s) ate dezembro.`,
        studentId: student.id,
      },
    });

    return { kind: "CREATED" as const };
  });

  if (created.kind === "INVALID_STUDENT") {
    return {
      ok: false,
      message: "O aluno selecionado nao esta ativo no AVA.",
    };
  }

  if (created.kind === "ALREADY_LINKED") {
    return {
      ok: false,
      message:
        "Este aluno ja esta vinculado a agenda. Abra a linha dele para editar dias e horario.",
    };
  }

  revalidatePath("/ava/admin");

  return {
    ok: true,
    message: "Rotina da agenda salva no cadastro vinculado do aluno.",
  };
}

export async function updateAgendaStudentSchedule(
  input: AdminAgendaStudentUpdateInput,
): Promise<AdminActionResult<AdminAgendaStudentUpdateInput>> {
  const session = await requireAdmin();

  if (!session) {
    return {
      ok: false,
      message: "Voce nao tem permissao para editar agenda.",
    };
  }

  const parsed = adminAgendaStudentUpdateSchema.safeParse(input);

  if (!parsed.success) {
    return {
      errors: fieldErrors<AdminAgendaStudentUpdateInput>(parsed.error.issues),
      ok: false,
      message: "Revise os dados do aluno da agenda.",
    };
  }

  const dates = parsed.data.isActive
    ? getAgendaRecurringDates(parsed.data.year, parsed.data.month, parsed.data.weekdays)
    : [];

  if (parsed.data.isActive && dates.length === 0) {
    return {
      ok: false,
      message: "Nenhum dia encontrado para essa agenda.",
    };
  }

  const prisma = getPrisma();
  const student = await prisma.agendaStudent.findUnique({
    where: { id: parsed.data.studentId },
    select: {
      id: true,
      name: true,
      studentProfile: {
        select: { id: true, userId: true },
      },
    },
  });

  if (!student) {
    return {
      ok: false,
      message: "Aluno da agenda nao encontrado.",
    };
  }

  if (parsed.data.isActive) {
    const duplicateLesson = await prisma.agendaLesson.findFirst({
      where: {
        isActive: true,
        isMakeup: false,
        studentId: {
          not: student.id,
        },
        time: parsed.data.time,
        weekday: {
          in: parsed.data.weekdays,
        },
        year: parsed.data.year,
        student: {
          name: {
            equals: parsed.data.name,
            mode: "insensitive",
          },
          unit: parsed.data.unit,
        },
      },
      select: {
        id: true,
      },
    });

    if (duplicateLesson) {
      return {
        ok: false,
        message: "Esse aluno ja tem agenda ativa nesse dia e horario.",
      };
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.agendaStudent.update({
      where: { id: student.id },
      data: {
        defaultTime: parsed.data.isActive ? parsed.data.time : null,
        isActive: parsed.data.isActive,
        name: parsed.data.name,
        notes: parsed.data.notes ?? null,
        phone: parsed.data.phone ?? null,
        unit: parsed.data.unit,
        weekdayMask: parsed.data.isActive
          ? buildAgendaWeekdayMask(parsed.data.weekdays)
          : 0,
      },
    });

    if (student.studentProfile) {
      await tx.studentProfile.update({
        where: { id: student.studentProfile.id },
        data: {
          studentPhone: parsed.data.phone ?? null,
          unit: parsed.data.unit,
        },
      });
      await tx.user.update({
        where: { id: student.studentProfile.userId },
        data: {
          name: parsed.data.name,
          phone: parsed.data.phone ?? null,
        },
      });
      const linkedRecords = await ensureStudentAdministrativeRecords(tx, {
        actorUserId: session.user.id,
        sourceDescription: "edicao pela Agenda",
        startMonth: parsed.data.month,
        studentProfileId: student.studentProfile.id,
        year: parsed.data.year,
      });

      await tx.financialStudent.update({
        where: { id: linkedRecords.financialStudentId! },
        data: {
          name: parsed.data.name,
          phone: parsed.data.phone ?? null,
          unit: parsed.data.unit,
        },
      });
      await tx.financialPayment.updateMany({
        where: {
          month: { gte: parsed.data.month },
          studentId: linkedRecords.financialStudentId!,
          year: parsed.data.year,
        },
        data: {
          snapshotName: parsed.data.name,
          snapshotPhone: parsed.data.phone ?? null,
          snapshotUnit: parsed.data.unit,
        },
      });
    }

    await tx.agendaLesson.updateMany({
      where: {
        isMakeup: false,
        month: {
          gte: parsed.data.month,
        },
        studentId: student.id,
        year: parsed.data.year,
      },
      data: {
        isActive: false,
      },
    });

    if (parsed.data.isActive) {
      const existingLessons = await tx.agendaLesson.findMany({
        where: {
          isMakeup: false,
          month: {
            gte: parsed.data.month,
          },
          studentId: student.id,
          year: parsed.data.year,
        },
        select: {
          date: true,
          id: true,
          time: true,
        },
      });
      const existingByDateTime = new Map(
        existingLessons.map((lesson) => [
          `${getAgendaDateKey(lesson.date)}|${lesson.time}`,
          lesson.id,
        ]),
      );
      const missingDates: Date[] = [];

      for (const date of dates) {
        const key = `${getAgendaDateKey(date)}|${parsed.data.time}`;
        const existingLessonId = existingByDateTime.get(key);

        if (existingLessonId) {
          await tx.agendaLesson.update({
            where: { id: existingLessonId },
            data: {
              isActive: true,
            },
          });
        } else {
          missingDates.push(date);
        }
      }

      if (missingDates.length > 0) {
        await tx.agendaLesson.createMany({
          data: missingDates.map((date) => {
            const parts = getAgendaDateParts(date);

            return {
              date,
              isActive: true,
              isMakeup: false,
              month: parts.month,
              status: "SCHEDULED",
              studentId: student.id,
              time: parsed.data.time,
              weekday: parts.weekday,
              year: parsed.data.year,
            };
          }),
        });
      }
    }

    await tx.agendaLog.create({
      data: {
        action: parsed.data.isActive ? "UPDATE_SCHEDULE" : "INACTIVATE_STUDENT",
        createdByUserId: session.user.id,
        description: parsed.data.isActive
          ? `Agenda atualizada para ${parsed.data.name}.`
          : `Aluno inativado na agenda: ${parsed.data.name}.`,
        studentId: student.id,
      },
    });
  });

  revalidatePath("/ava/admin");

  return {
    ok: true,
    message: parsed.data.isActive
      ? "Agenda do aluno atualizada."
      : "Aluno inativado na agenda.",
  };
}

export async function deleteAgendaStudent(
  input: AdminAgendaStudentDeleteInput,
): Promise<AdminActionResult<AdminAgendaStudentDeleteInput>> {
  const session = await requireAdmin();

  if (!session) {
    return {
      ok: false,
      message: "Voce nao tem permissao para excluir aluno da agenda.",
    };
  }

  const parsed = adminAgendaStudentDeleteSchema.safeParse(input);

  if (!parsed.success) {
    return {
      errors: fieldErrors<AdminAgendaStudentDeleteInput>(parsed.error.issues),
      ok: false,
      message: "Revise o aluno da agenda.",
    };
  }

  const prisma = getPrisma();
  const student = await prisma.agendaStudent.findUnique({
    where: { id: parsed.data.studentId },
    select: {
      _count: {
        select: {
          lessons: true,
        },
      },
      id: true,
      name: true,
    },
  });

  if (!student) {
    return {
      ok: false,
      message: "Aluno da agenda nao encontrado.",
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.agendaLog.create({
      data: {
        action: "DELETE_STUDENT",
        createdByUserId: session.user.id,
        description: `Aluno excluido da agenda: ${student.name}. ${student._count.lessons} ocorrencia(s) removida(s).`,
        studentId: student.id,
      },
    });

    await tx.agendaStudent.delete({
      where: {
        id: student.id,
      },
    });
  });

  revalidatePath("/ava/admin");

  return {
    ok: true,
    message: "Aluno excluido da agenda.",
  };
}

export async function updateAgendaAttendance(
  input: AdminAgendaAttendanceInput,
): Promise<AdminActionResult<AdminAgendaAttendanceInput>> {
  const session = await requireAdmin();

  if (!session) {
    return {
      ok: false,
      message: "Voce nao tem permissao para atualizar agenda.",
    };
  }

  const parsed = adminAgendaAttendanceSchema.safeParse(input);

  if (!parsed.success) {
    return {
      errors: fieldErrors<AdminAgendaAttendanceInput>(parsed.error.issues),
      ok: false,
      message: "Revise a presenca da agenda.",
    };
  }

  const prisma = getPrisma();
  const lesson = await prisma.agendaLesson.findUnique({
    where: { id: parsed.data.lessonId },
    select: {
      id: true,
      isMakeup: true,
      student: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  if (!lesson) {
    return {
      ok: false,
      message: "Aula da agenda nao encontrada.",
    };
  }

  const status =
    parsed.data.status === "ATTENDED" && lesson.isMakeup
      ? "MAKEUP_ATTENDED"
      : parsed.data.status;

  await prisma.$transaction(async (tx) => {
    await tx.agendaLesson.update({
      where: { id: lesson.id },
      data: {
        status,
      },
    });

    await tx.agendaLog.create({
      data: {
        action: "ATTENDANCE",
        createdByUserId: session.user.id,
        description:
          status === "ATTENDED" || status === "MAKEUP_ATTENDED"
            ? `Presenca confirmada: ${lesson.student.name}.`
            : status === "MISSED"
              ? `Falta registrada: ${lesson.student.name}.`
              : `Presenca resetada: ${lesson.student.name}.`,
        lessonId: lesson.id,
        studentId: lesson.student.id,
      },
    });
  });

  revalidatePath("/ava/admin");

  return {
    ok: true,
    message: "Agenda atualizada.",
  };
}

export async function createAgendaMakeup(
  input: AdminAgendaMakeupInput,
): Promise<AdminActionResult<AdminAgendaMakeupInput>> {
  const session = await requireAdmin();

  if (!session) {
    return {
      ok: false,
      message: "Voce nao tem permissao para criar reposicao.",
    };
  }

  const parsed = adminAgendaMakeupSchema.safeParse(input);

  if (!parsed.success) {
    return {
      errors: fieldErrors<AdminAgendaMakeupInput>(parsed.error.issues),
      ok: false,
      message: "Revise a reposicao.",
    };
  }

  const prisma = getPrisma();
  const dateParts = getAgendaDateParts(parsed.data.date);
  try {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "AgendaLesson" WHERE "id" = ${parsed.data.lessonId} FOR UPDATE`;
      const lesson = await tx.agendaLesson.findUnique({
        where: { id: parsed.data.lessonId },
        select: { id: true, isActive: true, isMakeup: true, student: { select: { id: true, name: true, isActive: true } } },
      });
      if (!lesson || !lesson.isActive || lesson.isMakeup || !lesson.student.isActive) {
        throw new AdminFinanceRuleError("Aula original indisponivel para reposicao.");
      }
      const existing = await tx.agendaLesson.findFirst({
        where: { makeupForLessonId: lesson.id, isActive: true },
        select: { date: true, time: true },
      });
      if (existing) {
        if (existing.date.getTime() === parsed.data.date.getTime() && existing.time === parsed.data.time) return;
        throw new AdminFinanceRuleError("Ja existe reposicao ativa para esta aula. Cancele a anterior antes de remarcar.");
      }
      await tx.agendaLesson.update({
        where: { id: lesson.id },
        data: { notes: parsed.data.notes ?? null, status: "MISSED" },
      });
      const makeupLesson = await tx.agendaLesson.create({
        data: {
          date: parsed.data.date, isActive: true, isMakeup: true,
          makeupForLessonId: lesson.id, month: dateParts.month,
          notes: parsed.data.notes ?? null, status: "MAKEUP_SCHEDULED",
          studentId: lesson.student.id, time: parsed.data.time,
          weekday: dateParts.weekday, year: dateParts.year,
        },
      });
      await tx.agendaLog.create({
        data: {
          action: "MAKEUP", createdByUserId: session.user.id,
          description: `Reposicao criada para ${lesson.student.name}.`,
          lessonId: makeupLesson.id, studentId: lesson.student.id,
        },
      });
    });
  } catch (error) {
    return { ok: false, message: error instanceof AdminFinanceRuleError ? error.message : "Nao foi possivel criar a reposicao." };
  }

  revalidatePath("/ava/admin");

  return {
    ok: true,
    message: "Reposicao criada.",
  };
}

export async function removeAgendaStudentFromMonth(
  input: AdminAgendaRemoveStudentInput,
): Promise<AdminActionResult<AdminAgendaRemoveStudentInput>> {
  const session = await requireAdmin();

  if (!session) {
    return {
      ok: false,
      message: "Voce nao tem permissao para retirar aluno da agenda.",
    };
  }

  const parsed = adminAgendaRemoveStudentSchema.safeParse(input);

  if (!parsed.success) {
    return {
      errors: fieldErrors<AdminAgendaRemoveStudentInput>(parsed.error.issues),
      ok: false,
      message: "Revise o aluno da agenda.",
    };
  }

  const prisma = getPrisma();
  const student = await prisma.agendaStudent.findUnique({
    where: { id: parsed.data.studentId },
    select: { id: true, name: true },
  });

  if (!student) {
    return {
      ok: false,
      message: "Aluno da agenda nao encontrado.",
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.agendaStudent.update({
      where: {
        id: student.id,
      },
      data: {
        defaultTime: null,
        isActive: false,
        weekdayMask: 0,
      },
    });

    await tx.agendaLesson.updateMany({
      where: {
        isMakeup: false,
        month: {
          gte: parsed.data.month,
        },
        studentId: student.id,
        year: parsed.data.year,
      },
      data: {
        isActive: false,
      },
    });

    await tx.agendaLog.create({
      data: {
        action: "REMOVE_STUDENT",
        createdByUserId: session.user.id,
        description: `Aluno retirado da agenda a partir do mes ${parsed.data.month}: ${student.name}.`,
        studentId: student.id,
      },
    });
  });

  revalidatePath("/ava/admin");

  return {
    ok: true,
    message: "Aluno retirado da agenda deste mes em diante.",
  };
}
