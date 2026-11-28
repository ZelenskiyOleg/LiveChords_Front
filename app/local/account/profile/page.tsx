import type { Metadata } from "next";
import { LiveAccountDialog } from "../../../../features/live-account/ui/live-account-dialog";

export const metadata: Metadata = { title: "Профиль" };

export default function ProfilePage() {
  return (
    <>
      <h1>Профиль</h1>
      <div className="panel">
        <h2>Live Account</h2>
        <p>Данные профиля будут доступны после входа через Live Account.</p>
        <LiveAccountDialog />
      </div>
    </>
  );
}
