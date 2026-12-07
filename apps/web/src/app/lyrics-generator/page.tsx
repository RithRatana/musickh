import type { Metadata } from "next";
import { PublicInventoryPage } from "@/components/public/PublicInventoryPage";
export const metadata: Metadata = { title: "Lyrics Generator", description: "Explore lyrics creation with MusicKH AI." };
export default function Page() { return <PublicInventoryPage titleKm="បង្កើតទំនុកច្រៀង" titleEn="Lyrics Generator" descriptionKm="ស្វែងយល់អំពីការបង្កើតទំនុកច្រៀងសម្រាប់គម្រោងតន្ត្រី។" descriptionEn="Explore lyrics creation for music projects." categoryKm="បង្កើត" categoryEn="Create" studioPath="/dashboard/lyrics-studio" />; }
