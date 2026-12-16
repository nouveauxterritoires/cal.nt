import type { EventTypeSetup, FormValues } from "@calcom/features/eventtypes/lib/types";
import { useLocale } from "@calcom/lib/hooks/useLocale";
import classNames from "@calcom/ui/classNames";
import { Button } from "@calcom/ui/components/button";
import { Label, Select, SettingsToggle } from "@calcom/ui/components/form";
import { Controller, useFormContext } from "react-hook-form";

const DEFAULT_HOURS_BEFORE = 24;
const HOURS_BEFORE_CHOICES = [1, 2, 4, 24, 48, 72];
const MAX_REMINDERS = 3;
/** Delay proposed for a new reminder: the first one of this list that is not used yet. */
const SUGGESTED_HOURS_BEFORE = [24, 1, 48, 2];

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
        const delays = [value?.hoursBefore ?? DEFAULT_HOURS_BEFORE, ...(value?.additionalHoursBefore ?? [])];
        const save = ([hoursBefore, ...additionalHoursBefore]: number[], isEnabled = enabled) =>
          onChange({ enabled: isEnabled, hoursBefore, additionalHoursBefore });
        const toOption = (hours: number) => ({
          value: hours,
          label: t("attendee_reminder_delay_option", { count: hours }),
        });
        const suggestedDelay = SUGGESTED_HOURS_BEFORE.find((hours) => !delays.includes(hours));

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
            onCheckedChange={(checked) => save(delays, checked)}>
            <div className="rounded-b-lg border border-subtle border-t-0 p-6">
              <div className="stack-y-4">
                {delays.map((delay, index) => (
                  <div key={delay} data-testid="attendee-reminder-delay">
                    <Label htmlFor={`attendee-reminder-delay-${index}`}>
                      {delays.length === 1
                        ? t("attendee_reminder_delay_label")
                        : t("attendee_reminder_nth_label", { number: index + 1 })}
                    </Label>
                    <div className="flex items-center gap-2">
                      <Select
                        inputId={`attendee-reminder-delay-${index}`}
                        className="w-full sm:w-56"
                        isSearchable={false}
                        options={HOURS_BEFORE_CHOICES.filter(
                          (hours) => hours === delay || !delays.includes(hours)
                        ).map(toOption)}
                        value={toOption(delay)}
                        onChange={(option) =>
                          option && save(delays.map((hours, i) => (i === index ? option.value : hours)))
                        }
                      />
                      {delays.length > 1 && (
                        <Button
                          type="button"
                          variant="icon"
                          color="destructive"
                          StartIcon="trash-2"
                          aria-label={t("attendee_reminder_remove")}
                          data-testid="remove-attendee-reminder"
                          onClick={() => save(delays.filter((_, i) => i !== index))}
                        />
                      )}
                    </div>
                  </div>
                ))}
              </div>
              {delays.length < MAX_REMINDERS && suggestedDelay !== undefined && (
                <Button
                  type="button"
                  className="mt-4"
                  color="secondary"
                  StartIcon="plus"
                  data-testid="add-attendee-reminder"
                  onClick={() => save([...delays, suggestedDelay])}>
                  {t("attendee_reminder_add")}
                </Button>
              )}
            </div>
          </SettingsToggle>
        );
      }}
    />
  );
}
