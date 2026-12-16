import type { Metadata } from "next";
import { CopyrightReviewView } from "@/components/admin/copyright-review/CopyrightReviewView";

export const metadata: Metadata = {
  title: "Copyright Takedown Review",
  robots: { index: false, follow: false },
};

export default function AdminCopyrightPage() {
  return <CopyrightReviewView />;
}
