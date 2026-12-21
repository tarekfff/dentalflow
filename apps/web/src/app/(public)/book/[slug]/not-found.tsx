import { Card, CardContent } from "@/components/ui/card";
import { t } from "@/i18n/fr";

export default function ClinicNotFound() {
  return (
    <Card>
      <CardContent className="text-muted-foreground py-8 text-center text-sm">{t.booking.notFound}</CardContent>
    </Card>
  );
}
