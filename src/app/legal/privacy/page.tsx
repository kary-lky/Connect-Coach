import { getLocale, getTranslations } from "next-intl/server";

export default async function PrivacyPage() {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("legal")]);
  const zh = locale === "zh-HK";
  return (
    <article className="card stack" style={{ maxWidth: 760, margin: "0 auto" }}>
      <h1>{t("privacyTitle")}</h1>
      {zh ? (
        <>
          <p>我們嚴格遵守香港《個人資料（私隱）條例》（第 486 章，PDPO）的六項保障資料原則。</p>
          <h3>1. 收集的資料</h3>
          <p>帳戶電郵、名稱、預約紀錄、訊息內容；如為教練，包括用作資歷審核之證書文件；如為增值申請，包括付款截圖及轉帳參考編號。</p>
          <h3>2. 資料保安與存取控制</h3>
          <p>密碼以 Argon2id 單向雜湊保存。所有上傳的證書與付款收據皆存放於非公開私密目錄，僅限上傳者本人及授權管理員經權限檢查後查閱，絕不對公眾公開。</p>
          <h3>3. 保存期限與查閱更正權</h3>
          <p>我們僅於提供服務、財務核對及法例要求期間保存個人資料。你有權隨時要求查閱、更正或刪除你的個人資料。</p>
        </>
      ) : (
        <>
          <p>We handle personal data in accordance with the Hong Kong Personal Data (Privacy) Ordinance (Cap. 486, PDPO).</p>
          <h3>1. Data Collected</h3>
          <p>Account email, display name, bookings, and direct messages; qualification certificates for coach verification; and payment receipts for credit top-up verification.</p>
          <h3>2. Security & Access Control</h3>
          <p>Passwords are stored as Argon2id hashes. Uploaded certificates and receipts are stored privately outside public web roots and served strictly to the owner or authorized administrators.</p>
          <h3>3. Retention & Your Rights</h3>
          <p>Data is retained only as long as necessary to operate bookings, financial records, and legal compliance. You may request access to, correction of, or deletion of your personal data at any time.</p>
        </>
      )}
    </article>
  );
}
