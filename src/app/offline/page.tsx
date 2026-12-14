import Link from "next/link";

export default function OfflinePage() {
  return (
    <div className="auth-box card stack" style={{ textAlign: "center" }}>
      <h1>Offline · 離線模式</h1>
      <p className="muted">
        You appear to be offline. Reconnect to view bookings, credits, and messages.
        <br />
        目前無法連線至網絡，請恢復連線後重新整理頁面。
      </p>
      <Link href="/" className="btn btn-primary">
        Retry / 重新載入
      </Link>
    </div>
  );
}
