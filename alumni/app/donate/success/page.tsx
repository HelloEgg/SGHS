import { ConfirmDonation } from "@/components/services/Donate";

export const metadata = {
  title: "기부 결제 확인",
  robots: { index: false },
  referrer: "no-referrer" as const,
};
export default function SuccessPage() {
  return <ConfirmDonation />;
}
