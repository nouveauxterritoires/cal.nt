import type { EventTypeSetup, FormValues } from "@calcom/features/eventtypes/lib/types";
import { useLocale } from "@calcom/lib/hooks/useLocale";
import classNames from "@calcom/ui/classNames";
import { Label, Select, SettingsToggle } from "@calcom/ui/components/form";
import { Controller, useFormContext } from "react-hook-form";

const DEFAULT_HOURS_BEFORE = 24;
const HOURS_BEFORE_CHOICES = [1, 2, 4, 24, 48, 72];

export function AttendeeReminderController({ eventType }: { eventType: EventTypeSetup }) {
  const { t } = useLocale();
  const formMethods = useFormContext<FormValues>();

  return (
    <Controller
      name="metadata.attendeeReminder"
      control={formMethods.control}
      defaultValue={eventType.metadata?.attendeeReminder}
      render={({ field: { value, onChange } }) => {
        const enabled = value?.enabled ?? false;
        const hoursBefore = value?.hoursBefore ?? DEFAULT_HOURS_BEFORE;
        const options = HOURS_BEFORE_CHOICES.map((hours) => ({
          value: hours,
          label: t("attendee_reminder_delay_option", { count: hours }),
        }));

        return (
          <SettingsToggle
            labelClassName="text-sm"
            toggleSwitchAtTheEnd={true}
            switchContainerClassName={classNames(
              "border-subtle rounded-lg border py-6 px-4 sm:px-6",
              enabled && "rounded-b-none"
            )}
            childrenClassName="lg:ml-0"
            title={t("attendee_reminder_toggle_title")}
            description={t("attendee_reminder_toggle_description")}
            data-testid="attendee-reminder-toggle"
            checked={enabled}
            onCheckedChange={(checked) => onChange({ enabled: checked, hoursBefore })}>
            <div className="rounded-b-lg border border-subtle border-t-0 p-6">
              <Label htmlFor="attendee-reminder-delay">{t("attendee_reminder_delay_label")}</Label>
              <Select
                inputId="attendee-reminder-delay"
                className="w-full sm:w-56"
                isSearchable={false}
                options={options}
                value={
                  options.find((option) => option.value === hoursBefore) ?? {
                    value: hoursBefore,
                    label: t("attendee_reminder_delay_option", { count: hoursBefore }),
                  }
                }
                onChange={(option) => option && onChange({ enabled, hoursBefore: option.value })}
              />
            </div>
          </SettingsToggle>
        );
      }}
    />
  );
}
