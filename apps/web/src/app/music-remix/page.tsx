import type { Metadata } from "next";
import { PublicInventoryPage } from "@/components/public/PublicInventoryPage";
export const metadata: Metadata = { title: "Music Remix", description: "Explore music remix workflows in MusicKH AI Studio." };
export default function Page() { return <PublicInventoryPage titleKm="កែច្នៃបទចម្រៀងឡើងវិញ" titleEn="Music Remix" descriptionKm="ស្វែងយល់អំពីការកែច្នៃ និងបង្កើតកំណែថ្មីនៃគំនិតតន្ត្រី។" descriptionEn="Explore remix workflows for new musical arrangements." categoryKm="បង្កើត" categoryEn="Create" studioPath="/create" />; }
