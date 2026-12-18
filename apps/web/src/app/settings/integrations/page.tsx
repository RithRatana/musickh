import { permanentRedirect } from "next/navigation";

export default function SettingsIntegrationsRedirectPage() {
  permanentRedirect("/settings");
}
