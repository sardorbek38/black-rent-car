"use client";
import { useActionState, useState } from "react";
import { createManualBooking } from "../actions";
import { SubmitButton } from "../ui";
import { Icon } from "@/components/Icon";
import { formatSum, rentalDays, totalPrice } from "@/lib/format";

type Car = { id: string; brand: string; model: string; pricePerDay: number | null; price3Days: number | null; price7Days: number | null };

const label = "mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-dim";

export function NewBookingForm({ cars, initialCar, initialStart, initialEnd }: { cars: Car[]; initialCar: string; initialStart: string; initialEnd: string }) {
  const [state, action] = useActionState(createManualBooking, undefined);
  const [carId, setCarId] = useState(initialCar);
  const [start, setStart] = useState(initialStart);
  const [end, setEnd] = useState(initialEnd);
  const [delivery, setDelivery] = useState(false);
  const v = state?.values ?? {};

  const car = cars.find((c) => c.id === carId);
  const s = new Date(`${start}:00+05:00`);
  const e = new Date(`${end}:00+05:00`);
  const valid = !isNaN(+s) && !isNaN(+e) && e > s;
  const days = valid ? rentalDays(s, e) : 0;
  const auto = car && days ? totalPrice(car, days) : null;

  if (!cars.length) return <p className="card mt-5 p-8 text-center text-muted">Bron qilsa bo&apos;ladigan mashina yo&apos;q.</p>;

  return (
    <form key={JSON.stringify(v)} action={action} className="card mt-5 grid max-w-3xl gap-4 p-5 md:grid-cols-2">
      <div className="md:col-span-2">
        <label className={label} htmlFor="carId">Mashina</label>
        <select id="carId" name="carId" value={carId} onChange={(ev) => setCarId(ev.target.value)} className="field">
          {cars.map((c) => <option key={c.id} value={c.id}>{c.brand} {c.model}</option>)}
        </select>
      </div>
      <div>
        <label className={label} htmlFor="name">Mijoz ismi</label>
        <input id="name" name="name" required minLength={2} maxLength={80} defaultValue={v.name} className="field" placeholder="Ism Familiya" />
      </div>
      <div>
        <label className={label} htmlFor="phone">Telefon</label>
        <input id="phone" name="phone" required inputMode="tel" defaultValue={v.phone} className="field" placeholder="+998 90 123 45 67" />
      </div>
      <div>
        <label className={label} htmlFor="startAt">Olish vaqti</label>
        <input id="startAt" name="startAt" type="datetime-local" required value={start} onChange={(ev) => setStart(ev.target.value)} className="field" />
      </div>
      <div>
        <label className={label} htmlFor="endAt">Qaytarish vaqti</label>
        <input id="endAt" name="endAt" type="datetime-local" required value={end} min={start} onChange={(ev) => setEnd(ev.target.value)} className="field" />
      </div>
      <div className="md:col-span-2">
        <span className={label}>Qayerdan oladi</span>
        <div className="flex flex-wrap gap-2">
          {([["OFFICE", "Ofisdan"], ["DELIVERY", "Yetkazib berish"]] as const).map(([v, t]) => (
            <label key={v} className={`cursor-pointer rounded-full border px-4 py-2 text-sm font-semibold ${delivery === (v === "DELIVERY") ? "border-gold/60 bg-gold/15 text-gold" : "border-line text-muted"}`}>
              <input type="radio" name="pickupType" value={v} checked={delivery === (v === "DELIVERY")} onChange={() => setDelivery(v === "DELIVERY")} className="sr-only" />{t}
            </label>
          ))}
        </div>
        {delivery && <input name="address" required maxLength={200} className="field mt-2" placeholder="Yetkazish manzili" defaultValue={v.address} />}
      </div>
      <div>
        <label className={label} htmlFor="totalPrice">Umumiy summa (so&apos;m)</label>
        <input id="totalPrice" name="totalPrice" inputMode="numeric" defaultValue={v.totalPrice} className="field" placeholder={auto ? formatSum(auto) : "Summani yozing"} />
        <p className="mt-1 text-xs text-dim">
          {days ? `${days} kun. ` : ""}{auto ? `Bo'sh qoldirsangiz, narx jadvali bo'yicha ${formatSum(auto)} so'm yoziladi.` : "Bu mashinada narx yo'q, summani o'zingiz yozing."}
        </p>
      </div>
      <div>
        <label className={label} htmlFor="status">Holati</label>
        <select id="status" name="status" defaultValue={v.status || "CONFIRMED"} className="field">
          <option value="CONFIRMED">Tasdiqlangan</option>
          <option value="ACTIVE">Mashina berildi (ijarada)</option>
          <option value="NEW">Yangi (hali kelishilmagan)</option>
        </select>
      </div>
      <div className="md:col-span-2">
        <label className={label} htmlFor="comment">Izoh</label>
        <textarea id="comment" name="comment" maxLength={500} rows={2} defaultValue={v.comment} className="field" placeholder="Masalan: depozit naqd olindi" />
      </div>
      {state?.error && (
        <p className="flex items-center gap-2 rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm text-danger md:col-span-2">
          <Icon name="error" className="!text-[18px]" />{state.error}
        </p>
      )}
      <div className="md:col-span-2">
        <SubmitButton pendingText="Saqlanmoqda..."><Icon name="check" className="!text-[18px]" />Bronni saqlash</SubmitButton>
      </div>
    </form>
  );
}
