import dayjs from "@calcom/dayjs";
import "@calcom/dayjs/locales";
import { getRichDescription } from "@calcom/lib/CalEventParser";
import { getReplyToHeader } from "@calcom/lib/getReplyToHeader";

import renderEmail from "../src/renderEmail";
import AttendeeScheduledEmail from "./attendee-scheduled-email";

export default class AttendeeReminderEmail extends AttendeeScheduledEmail {
  name = "SEND_ATTENDEE_REMINDER";
  protected throwOnDeliveryFailure = true;

  protected async getNodeMailerPayload(): Promise<Record<string, unknown>> {
    const date = dayjs(this.calEvent.startTime)
      .tz(this.getTimezone())
      .locale(this.getLocale())
      .format(this.getLocale().startsWith("fr") ? "dddd D MMMM [à] HH:mm" : "dddd D MMMM, HH:mm");

    return {
      to: `${this.attendee.name} <${this.attendee.email}>`,
      from: `${this.calEvent.organizer.name} <${this.getMailerOptions().from}>`,
      ...getReplyToHeader(this.calEvent),
      subject: this.t("attendee_reminder_email_subject", {
        title: this.calEvent.title,
        date,
        interpolation: { escapeValue: false },
      }),
      html: await renderEmail("AttendeeReminderEmail", {
        calEvent: this.calEvent,
        attendee: this.attendee,
      }),
      text: `${this.t("attendee_reminder_email_title")}\n\n${this.t("when")}:\n${date}\n\n${getRichDescription(this.calEvent, this.t)}`.trim(),
    };
  }
}
