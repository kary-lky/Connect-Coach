import { getLocale, getTranslations } from "next-intl/server";

export default async function TermsPage() {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("legal")]);
  const zh = locale === "zh-HK";
  return (
    <article className="card stack" style={{ maxWidth: 760, margin: "0 auto" }}>
      <h1>{t("termsTitle")}</h1>
      {zh ? (
        <>
          <p>歡迎使用 Connect Coach。註冊或使用本平台即表示你同意以下條款：</p>
          <h3>1. 平台角色與教練審核</h3>
          <p>Connect Coach 為學員與獨立教練提供配對、預約與溝通工具。所有教練上架前均須提交資歷證明並經平台審核，惟課程內容及安全仍由授課教練負責。</p>
          <h3>2. 點數購買與預約規則</h3>
          <p>學員可透過 FPS 或 PayMe 轉帳並上傳收據申請增值點數，經核實後入帳。點數僅供在本平台預約課堂之用，不可轉讓予第三方。</p>
          <h3>3. 取消與退點政策</h3>
          <p>學員於開課前達到平台設定之免費取消時限（預設 24 小時）取消預約，系統將自動全額退回點數。若由教練取消時段，所有受影響學員將獲全額退點。</p>
          <h3>4. 教練結算與提款</h3>
          <p>課堂完成後，系統按平台費率扣除服務費並將淨額計入教練可提款餘額。教練可隨時申請透過 FPS 或 PayMe 提取款項。</p>
        </>
      ) : (
        <>
          <p>Welcome to Connect Coach. By creating an account or booking a session, you agree to these terms:</p>
          <h3>1. Marketplace Role & Coach Verification</h3>
          <p>Connect Coach connects students with independent coaches. Every coach undergoes manual credential review before listing, while coaches remain responsible for session delivery and safety.</p>
          <h3>2. Credits & Bookings</h3>
          <p>Students purchase platform credits via FPS or PayMe receipt verification. Credits are redeemable solely for coaching sessions on Connect Coach and are non-transferable.</p>
          <h3>3. Cancellations & Refunds</h3>
          <p>Student cancellations made before the configured free-cancellation window (default 24 hours) receive an automatic full credit refund. Coach cancellations always refund affected students in full.</p>
          <h3>4. Coach Settlement & Payouts</h3>
          <p>Completed sessions settle to the coach's earnings balance minus the published platform fee. Coaches may request payouts via FPS or PayMe.</p>
        </>
      )}
    </article>
  );
}
