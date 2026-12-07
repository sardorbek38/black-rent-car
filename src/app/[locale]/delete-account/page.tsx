import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import type { Locale } from "@/lib/i18n";
import { site } from "@/lib/site";

// Google Play talab qiladigan "akkauntni o'chirish" sahifasi.
const text = {
  uz: {
    title: "Akkauntni o'chirish",
    lead: "Black Rent Car ilovasidagi akkauntingiz va ma'lumotlaringizni qanday o'chirish mumkin.",
    inApp: "Ilovaning o'zida",
    steps: ["Ilovani oching va pastdagi \"Profil\" bo'limiga o'ting.", "Pastdagi \"Akkauntni o'chirish\" havolasini bosing va \"O'chirish\" bilan tasdiqlang (akkauntga kirmagan bo'lsangiz, \"Akkauntdan chiqish\" tugmasi).", "Profilingiz (ism, telefon), yuklangan hujjat suratlari va akkauntingiz serverdan darhol o'chiriladi."],
    other: "Ilovaga kira olmasangiz",
    otherText: "Akkaunt ochilgan telefon raqamidan qo'ng'iroq qiling yoki Instagram'ga yozing. So'rov 30 kun ichida bajariladi.",
    kept: "Nimalar saqlanib qoladi",
    keptText: "Allaqachon yuborilgan bronlar yozuvi (avtomobil, sanalar, ism va telefon) ijara va hisob yuritish uchun qonunda talab qilingan muddatgacha saqlanadi. Bronga biriktirilmagan hujjatlar va profil to'liq o'chiriladi.",
    phone: "Telefon",
  },
  ru: {
    title: "Удаление аккаунта",
    lead: "Как удалить аккаунт и данные в приложении Black Rent Car.",
    inApp: "В самом приложении",
    steps: ["Откройте приложение и перейдите в раздел «Профиль» внизу.", "Нажмите ссылку «Удалить аккаунт» внизу и подтвердите кнопкой «Удалить» (если вы не входили в аккаунт, кнопка «Выйти из аккаунта»).", "Ваш профиль (имя, телефон), загруженные фото документов и аккаунт сразу удаляются с сервера."],
    other: "Если вы не можете войти в приложение",
    otherText: "Позвоните с номера, на который зарегистрирован аккаунт, или напишите в Instagram. Запрос выполняется в течение 30 дней.",
    kept: "Что сохраняется",
    keptText: "Записи уже отправленных броней (автомобиль, даты, имя и телефон) хранятся в течение срока, необходимого для аренды и учёта по закону. Профиль и документы, не привязанные к брони, удаляются полностью.",
    phone: "Телефон",
  },
};

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMeta(locale, "/delete-account", { title: text[locale].title, description: text[locale].lead });
}

export default async function DeleteAccountPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const t = text[locale];
  return (
    <div className="container-x max-w-3xl pt-10 md:pt-14">
      <h1 className="font-display text-[32px] font-extrabold uppercase leading-tight md:text-[44px]"><span className="gold-text">{t.title}</span></h1>
      <p className="mt-5 text-muted">{t.lead}</p>
      <div className="mt-8 space-y-4">
        <section className="card p-6">
          <h2 className="font-display text-lg font-bold">{t.inApp}</h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-muted marker:text-gold">
            {t.steps.map((s) => <li key={s}>{s}</li>)}
          </ol>
        </section>
        <section className="card p-6">
          <h2 className="font-display text-lg font-bold">{t.other}</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">{t.otherText}</p>
          <ul className="mt-3 space-y-1.5 text-sm text-muted">
            <li>{t.phone}: <a className="text-gold hover:underline" href={site.phoneHref}>{site.phone}</a></li>
            <li>Instagram: <a className="text-gold hover:underline" href={site.instagramHref} target="_blank" rel="noopener">@{site.instagram}</a></li>
          </ul>
        </section>
        <section className="card p-6">
          <h2 className="font-display text-lg font-bold">{t.kept}</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">{t.keptText}</p>
        </section>
      </div>
    </div>
  );
}
