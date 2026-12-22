import { PageHeader } from "@/components/dashboard/page-header";
import { t } from "@/i18n/fr";
import { SettingsNav } from "./settings-nav";

export default function SettingsLayout({ children }: LayoutProps<"/settings">) {
  return (
    <>
      <PageHeader title={t.settings.title} description={t.settings.subtitle} />
      <SettingsNav />
      {children}
    </>
  );
}
