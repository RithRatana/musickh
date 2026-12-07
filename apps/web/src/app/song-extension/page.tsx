import type { Metadata } from "next";
import { PublicInventoryPage } from "@/components/public/PublicInventoryPage";
export const metadata: Metadata = { title: "Song Extension", description: "Explore song extension workflows in MusicKH AI Studio." };
export default function Page() { return <PublicInventoryPage titleKm="បន្តបទចម្រៀង" titleEn="Song Extension" descriptionKm="ស្វែងយល់អំពីការបន្តគំនិត និងផ្នែកបទចម្រៀងនៅក្នុងស្ទូឌីយោ។" descriptionEn="Explore ways to continue song ideas in Studio." categoryKm="បង្កើត" categoryEn="Create" studioPath="/create" />; }
