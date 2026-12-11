import { buildPublicMetadata } from "@/lib/public-metadata";
import { ContactSupportView } from "@/components/public/ContactSupportView";

export const metadata = buildPublicMetadata({
  title: "Contact Support | ទាក់ទងជំនួយ",
  description:
    "Have a question or need help using MusicKH AI? Contact our support team for general assistance, technical issues, feedback, and business inquiries.",
  path: "/help/contact",
});

export default function HelpContactPage() {
  return <ContactSupportView />;
}
