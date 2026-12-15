import { TimeFormat } from "@calcom/lib/timeFormat";

import { AttendeeScheduledEmail } from "./AttendeeScheduledEmail";

export const AttendeeReminderEmail = (props: React.ComponentProps<typeof AttendeeScheduledEmail>) => {
  const t = props.attendee.language.translate;

  return (
    <AttendeeScheduledEmail
      title="attendee_reminder_email_title"
      subtitle={
        <>
          {t("attendee_reminder_email_subtitle", {
            name: props.calEvent.team?.name || props.calEvent.organizer.name,
            interpolation: { escapeValue: false },
          })}
        </>
      }
      headerType="calendarCircle"
      timeFormat={TimeFormat.TWENTY_FOUR_HOUR}
      {...props}
    />
  );
};
