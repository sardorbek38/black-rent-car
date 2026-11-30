"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { BookingStatus, CarClass, BodyType, Fuel, CarStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { findConflict, lockCar } from "@/lib/availability";
import { sendStatusPush } from "@/lib/push";
import { hashIp, removeDocument } from "@/lib/documents";
import { checkAdminPassword, clearLoginFails, loginLocked, recordLoginFail, resetAdminPassword } from "@/lib/adminPassword";
import { ADMIN_COOKIE, cookieOptions, createToken, verifyToken } from "@/lib/auth";

async function requireAdmin() {
  const ok = await verifyToken((await cookies()).get(ADMIN_COOKIE)?.value);
  if (!ok) redirect("/admin/login");
}

export async function login(_: { error?: string } | undefined, fd: FormData) {
  const pw = String(fd.get("password") ?? "").slice(0, 200);
  const ip = hashIp({ headers: await headers() });
  if (await loginLocked(ip)) return { error: "Juda ko'p noto'g'ri urinish. 15 daqiqadan keyin qayta urinib ko'ring" };
  if (!(await checkAdminPassword(pw))) {
    await recordLoginFail(ip);
    await new Promise((r) => setTimeout(r, 800));
    return { error: "Parol noto'g'ri" };
  }
  await clearLoginFails(ip).catch(() => {});
  (await cookies()).set(ADMIN_COOKIE, await createToken(), cookieOptions);
  redirect("/admin");
}

export async function sendNewPassword(): Promise<{ error?: string; info?: string }> {
  const r = await resetAdminPassword();
  if (r === "wait") return { error: "Yangi parol yaqinda yuborilgan. 10 daqiqadan keyin qayta urinib ko'ring" };
  if (r === "no_telegram") return { error: "Telegram'ga yuborib bo'lmadi, parol o'zgarmadi" };
  return { info: "Yangi parol egasining Telegramiga yuborildi" };
}

export async function logout() {
  (await cookies()).delete(ADMIN_COOKIE);
  redirect("/admin/login");
}

const STATUSES: BookingStatus[] = ["NEW", "CONFIRMED", "ACTIVE", "DONE", "CANCELLED"];

export async function updateBooking(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id"));
  const status = STATUSES.find((s) => s === fd.get("status"));
  const note = fd.get("adminNote");
  const adminNote = note === null ? undefined : String(note).trim().slice(0, 500) || null;
  const back = String(fd.get("back") ?? "");
  const backUrl = back.startsWith("/admin") ? back : "/admin";

  let changed = false;
  // Tasdiqlash/ijaraga berishda shu mashinaning boshqa tasdiqlangan broniga to'qnashmasligini tekshiramiz
  const clash = await prisma.$transaction(async (tx) => {
    const b = await tx.booking.findUnique({ where: { id }, select: { carId: true, startAt: true, endAt: true, status: true } });
    if (!b) return null;
    if (status === "CONFIRMED" || status === "ACTIVE") {
      await lockCar(tx, b.carId);
      const other = await findConflict(tx, b.carId, b.startAt, b.endAt, { excludeId: id, statuses: ["CONFIRMED", "ACTIVE"] });
      if (other) return other.code;
    }
    await tx.booking.update({ where: { id }, data: { ...(status && { status }), ...(adminNote !== undefined && { adminNote }) } });
    if (status && status !== b.status) changed = true;
    return null;
  });
  // Status o'zgargan bo'lsa, ilovadan bron qilgan mijozga push yuboramiz (xato bo'lsa jim o'tadi)
  if (changed) await sendStatusPush(id);
  revalidatePath("/admin");
  const url = new URL(backUrl, "http://x");
  url.searchParams.delete("clash");
  if (clash) url.searchParams.set("clash", clash);
  redirect(url.pathname + url.search);
}

function int(v: FormDataEntryValue | null) {
  const s = String(v ?? "").replace(/\s/g, "");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
}

export async function saveCar(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id") ?? "");
  const auto = String(fd.get("automatic"));
  const fuel = String(fd.get("fuel") ?? "");
  const data = {
    brand: String(fd.get("brand")).trim(),
    model: String(fd.get("model")).trim(),
    carClass: String(fd.get("carClass")) as CarClass,
    bodyType: String(fd.get("bodyType")) as BodyType,
    fuel: (fuel || null) as Fuel | null,
    automatic: auto === "yes" ? true : auto === "no" ? false : null,
    year: int(fd.get("year")),
    seats: int(fd.get("seats")) ?? 5,
    pricePerDay: int(fd.get("pricePerDay")),
    price3Days: int(fd.get("price3Days")),
    price7Days: int(fd.get("price7Days")),
    deposit: int(fd.get("deposit")),
    descriptionUz: String(fd.get("descriptionUz") ?? ""),
    descriptionRu: String(fd.get("descriptionRu") ?? ""),
    status: String(fd.get("status")) as CarStatus,
    isVisible: fd.get("isVisible") === "on",
    sortOrder: int(fd.get("sortOrder")) ?? 0,
    images: String(fd.get("images") ?? "").split("\n").map((s) => s.trim()).filter(Boolean),
  };
  if (!data.brand || !data.model) return;
  if (id) {
    await prisma.car.update({ where: { id }, data });
  } else {
    const base = `${data.brand}-${data.model}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    // newId forma ochilganda bir marta yaratiladi. Tugma ikki marta bosilsa ham
    // ikkinchi so'rov shu id bilan keladi va yangi mashina yaratilmaydi.
    const raw = String(fd.get("newId") ?? "");
    const newId = /^[a-z0-9-]{20,40}$/.test(raw) ? raw : undefined;
    if (newId && (await prisma.car.findUnique({ where: { id: newId }, select: { id: true } }))) redirect("/admin/cars");
    let slug = base || "car";
    for (let i = 2; await prisma.car.findUnique({ where: { slug }, select: { id: true } }); i++) slug = `${base || "car"}-${i}`;
    try {
      await prisma.car.create({ data: { ...data, slug, ...(newId && { id: newId }) } });
    } catch (e) {
      // bir vaqtda kelgan ikkinchi so'rov: mashina allaqachon yaratilgan
      const dup = (e as { code?: string }).code === "P2002" && newId && (await prisma.car.findUnique({ where: { id: newId }, select: { id: true } }));
      if (!dup) throw e;
    }
  }
  revalidatePath("/", "layout");
  redirect("/admin/cars");
}

export async function deleteCar(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id"));
  const used = await prisma.booking.count({ where: { carId: id } });
  if (used > 0) {
    // bronlari bor mashinani o'chirmaymiz, faqat yashiramiz
    await prisma.car.update({ where: { id }, data: { isVisible: false } });
  } else {
    await prisma.car.delete({ where: { id } });
  }
  revalidatePath("/", "layout");
  redirect("/admin/cars");
}

const REVIEW_STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;

// Sharhni tasdiqlash / rad etish / o'chirish
export async function moderateReview(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id"));
  const op = String(fd.get("op"));
  const back = String(fd.get("back") ?? "");
  const review = await prisma.review.findUnique({ where: { id }, include: { car: { select: { slug: true } } } });
  if (review) {
    if (op === "delete") await prisma.review.delete({ where: { id } });
    else {
      const status = REVIEW_STATUSES.find((s) => s === op);
      if (status) await prisma.review.update({ where: { id }, data: { status } });
    }
    // Mashina sahifasi keshlanadi: yangilangan sharhlar darhol ko'rinsin
    for (const l of ["uz", "ru"]) revalidatePath(`/${l}/cars/${review.car.slug}`);
  }
  revalidatePath("/admin/reviews");
  redirect(back.startsWith("/admin/reviews") ? back : "/admin/reviews");
}

// Ilova profilidagi hujjatlarni tasdiqlash yoki rad etish
export async function verifyCustomer(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id"));
  const op = String(fd.get("op"));
  const back = String(fd.get("back") ?? "");
  const note = String(fd.get("adminNote") ?? "").trim().slice(0, 300) || null;
  if (op === "VERIFIED" || op === "REJECTED")
    await prisma.customer.update({ where: { id }, data: { status: op, adminNote: op === "REJECTED" ? note : null } }).catch(() => {});
  revalidatePath("/admin/customers");
  redirect(back.startsWith("/admin") ? back : "/admin/customers");
}

// Mijoz hujjatlari suratini Blob'dan va bazadan o'chiradi (ijara tugagach kerak bo'lmasa)
export async function deleteBookingDocuments(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id"));
  const back = String(fd.get("back") ?? "");
  const docs = await prisma.bookingDocument.findMany({ where: { bookingId: id } });
  for (const d of docs) await removeDocument(d);
  revalidatePath("/admin");
  redirect(back.startsWith("/admin") ? back : "/admin");
}
