import type { Metadata } from "next";
import { PublicInventoryPage } from "@/components/public/PublicInventoryPage";
export const metadata: Metadata = { title: "Instrumental Generator", description: "Explore instrumental music creation with MusicKH AI." };
export default function Page() { return <PublicInventoryPage titleKm="បង្កើតតន្ត្រីឥតសំឡេងច្រៀង" titleEn="Instrumental Generator" descriptionKm="ស្វែងយល់អំពីការបង្កើតភ្លេងសុទ្ធសម្រាប់ការច្នៃប្រឌិតរបស់អ្នក។" descriptionEn="Explore instrumental music creation for your projects." categoryKm="បង្កើត" categoryEn="Create" studioPath="/create" />; }
