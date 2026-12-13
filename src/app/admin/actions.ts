"use server";
import { randomBytes, randomInt } from "crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { BookingStatus, CarClass, BodyType, Fuel, CarStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { findConflict, lockCar } from "@/lib/availability";
import { sendStatusPush } from "@/lib/push";
import { normalizePhone, rentalDays, totalPrice } from "@/lib/format";
import { TZ_OFFSET, dayStart, isYmd } from "@/lib/tashkent";
import { isCode, normalizeCode } from "@/lib/promo";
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

function date(v: FormDataEntryValue | null) {
  const s = String(v ?? "");
  return isYmd(s) ? dayStart(s) : null;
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
    insuranceUntil: date(fd.get("insuranceUntil")),
    inspectionUntil: date(fd.get("inspectionUntil")),
    oilChangeAt: date(fd.get("oilChangeAt")),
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

// Telefon orqali yoki ofisga kelgan mijoz bronini admin o'zi kiritadi.
// Saytdagi bron kabi sana bandligi tekshiriladi va sayt/ilovada darhol band ko'rinadi.
type ManualState = { error?: string; values?: Record<string, string> };
export async function createManualBooking(_: ManualState | undefined, fd: FormData): Promise<ManualState> {
  await requireAdmin();
  const res = await saveManualBooking(fd);
  // Xato bo'lsa forma tozalanib ketmasin: yozilgan qiymatlarni qaytaramiz
  const values = Object.fromEntries(["name", "phone", "totalPrice", "comment", "address", "status"].map((k) => [k, String(fd.get(k) ?? "")]));
  return { ...res, values };
}

async function saveManualBooking(fd: FormData): Promise<{ error?: string }> {
  const carId = String(fd.get("carId") ?? "");
  const name = String(fd.get("name") ?? "").trim().slice(0, 80);
  const phone = normalizePhone(String(fd.get("phone") ?? ""));
  const at = (k: string) => {
    const v = String(fd.get(k) ?? "");
    return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) ? new Date(`${v}:00${TZ_OFFSET}`) : new Date(NaN);
  };
  const startAt = at("startAt");
  const endAt = at("endAt");
  const status = (["NEW", "CONFIRMED", "ACTIVE"] as const).find((s) => s === fd.get("status")) ?? "CONFIRMED";
  const pickupType = fd.get("pickupType") === "DELIVERY" ? "DELIVERY" : "OFFICE";
  const address = String(fd.get("address") ?? "").trim().slice(0, 200) || null;
  const comment = String(fd.get("comment") ?? "").trim().slice(0, 500) || null;
  const priceRaw = int(String(fd.get("totalPrice") ?? "").replace(/\D/g, ""));

  if (name.length < 2) return { error: "Mijoz ismini yozing" };
  if (!phone) return { error: "Telefon raqami noto'g'ri. Masalan: 90 123 45 67" };
  if (isNaN(+startAt) || isNaN(+endAt)) return { error: "Olish va qaytarish vaqtini tanlang" };
  if (endAt <= startAt) return { error: "Qaytarish vaqti olish vaqtidan keyin bo'lishi kerak" };
  if (endAt.getTime() - startAt.getTime() > 90 * 86_400_000) return { error: "Ijara 90 kundan uzun bo'lmasin" };
  if (pickupType === "DELIVERY" && !address) return { error: "Yetkazish manzilini yozing" };
  const car = carId ? await prisma.car.findUnique({ where: { id: carId } }) : null;
  if (!car) return { error: "Mashinani tanlang" };

  const days = rentalDays(startAt, endAt);
  const total = priceRaw ?? totalPrice(car, days);
  const result = await prisma.$transaction(async (tx) => {
    await lockCar(tx, car.id);
    const other = await findConflict(tx, car.id, startAt, endAt);
    if (other) return { busy: other.code };
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = `BR-${randomInt(100000, 999999)}`;
      if (await tx.booking.findUnique({ where: { code }, select: { id: true } })) continue;
      return tx.booking.create({
        data: {
          code, accessKey: randomBytes(16).toString("hex"), carId: car.id, name, phone, startAt, endAt, days, totalPrice: total,
          pickupType, address: pickupType === "DELIVERY" ? address : null, comment, status, locale: "uz",
          adminNote: "Admin qo'lda kiritdi",
        },
        select: { code: true },
      });
    }
    return null;
  });
  if (!result) return { error: "Saqlanmadi, qayta urinib ko'ring" };
  if ("busy" in result) return { error: `Bu mashina shu vaqtga band: #${result.busy} bron bor. Kalendarda bo'sh kunni tanlang.` };
  revalidatePath("/admin");
  for (const l of ["uz", "ru"]) revalidatePath(`/${l}/cars/${car.slug}`);
  redirect(`/admin?q=${result.code}`);
}

// Qora ro'yxat: telefon raqami bo'yicha. Bron bloklanmaydi, admin panel va Telegram ogohlantiradi.
export async function addToBlacklist(fd: FormData) {
  await requireAdmin();
  const phone = normalizePhone(String(fd.get("phone") ?? ""));
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 300) || "Sabab yozilmagan";
  const back = String(fd.get("back") ?? "");
  if (phone) await prisma.blacklist.upsert({ where: { phone }, update: { reason }, create: { phone, reason } });
  revalidatePath("/admin");
  redirect(back.startsWith("/admin") ? back : "/admin/blacklist");
}

export async function removeFromBlacklist(fd: FormData) {
  await requireAdmin();
  const phone = String(fd.get("phone") ?? "");
  const back = String(fd.get("back") ?? "");
  await prisma.blacklist.delete({ where: { phone } }).catch(() => {});
  revalidatePath("/admin");
  redirect(back.startsWith("/admin") ? back : "/admin/blacklist");
}

// Promo-kodlar
export async function savePromo(fd: FormData) {
  await requireAdmin();
  const code = normalizeCode(fd.get("code"));
  const percent = int(fd.get("percent"));
  const validUntil = date(fd.get("validUntil"));
  const maxUses = int(fd.get("maxUses"));
  const note = String(fd.get("note") ?? "").trim().slice(0, 200) || null;
  if (!isCode(code) || !percent || percent < 1 || percent > 90) redirect("/admin/promo?err=1");
  // Sana kiritilgan bo'lsa, o'sha kunning oxirigacha amal qiladi
  const until = validUntil ? new Date(validUntil.getTime() + 86_400_000 - 1) : null;
  await prisma.promoCode.upsert({
    where: { code },
    update: { percent, validUntil: until, maxUses: maxUses || null, note, active: true },
    create: { code, percent, validUntil: until, maxUses: maxUses || null, note },
  });
  revalidatePath("/admin/promo");
  redirect("/admin/promo");
}

export async function togglePromo(fd: FormData) {
  await requireAdmin();
  const code = String(fd.get("code") ?? "");
  const op = String(fd.get("op") ?? "");
  if (op === "delete") await prisma.promoCode.delete({ where: { code } }).catch(() => {});
  else await prisma.promoCode.update({ where: { code }, data: { active: op === "on" } }).catch(() => {});
  revalidatePath("/admin/promo");
  redirect("/admin/promo");
}
