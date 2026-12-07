import type { Metadata } from "next";
import { PublicInventoryPage } from "@/components/public/PublicInventoryPage";
export const metadata: Metadata = { title: "AI Music Generator", description: "Explore MusicKH AI music creation." };
export default function Page() { return <PublicInventoryPage titleKm="បង្កើតតន្ត្រី AI" titleEn="AI Music Generator" descriptionKm="ស្វែងយល់អំពីការបង្កើតតន្ត្រី AI នៅ MusicKH AI។" descriptionEn="Explore AI music creation with MusicKH AI." categoryKm="បង្កើត" categoryEn="Create" studioPath="/create" />; }
