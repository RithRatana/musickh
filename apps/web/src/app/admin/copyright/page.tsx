import type { Metadata } from "next";
import { CopyrightReviewView } from "@/components/admin/copyright-review";

export const metadata: Metadata = {
  title: "Copyright Takedown Review | Admin",
  robots: { index: false, follow: false },
};

export default function AdminCopyrightReviewPage() {
  return <CopyrightReviewView />;
}
