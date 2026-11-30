import { FailedDonation } from "@/components/services/Donate";

export const metadata = {
  title: "기부 결제 안내",
  robots: { index: false },
  referrer: "no-referrer" as const,
};
export default function FailurePage() {
  return <FailedDonation />;
}
