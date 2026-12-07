import type { Metadata } from "next";
import { PublicInventoryPage } from "@/components/public/PublicInventoryPage";
export const metadata: Metadata = { title: "Music Cover Generator", description: "Explore authorized music cover workflows." };
export default function Page() { return <PublicInventoryPage titleKm="បង្កើតបទចម្រៀង Cover" titleEn="Music Cover Generator" descriptionKm="ស្វែងយល់អំពីដំណើរការ Cover ដែលត្រូវមានសិទ្ធិ និងការអនុញ្ញាតត្រឹមត្រូវ។" descriptionEn="Explore authorized music cover workflows with appropriate rights and consent." categoryKm="បង្កើត" categoryEn="Create" studioPath="/voice-conversion" />; }
