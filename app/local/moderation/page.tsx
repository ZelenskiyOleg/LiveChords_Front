import { redirect } from "next/navigation";

export default function LocalModerationPage() {
  redirect("/local/admin/moderation");
}
