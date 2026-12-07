import type { Metadata } from "next";
import { ContactSupportView } from "@/components/public/ContactSupportView";

export const metadata: Metadata = {
  title: "Contact Support | ទាក់ទងជំនួយ",
  description:
    "Have a question or need help using MusicKH AI? Contact our support team for general assistance, technical issues, feedback, and business inquiries.",
  alternates: {
    canonical: "/help/contact",
  },
};

export default function HelpContactPage() {
  return <ContactSupportView />;
}
