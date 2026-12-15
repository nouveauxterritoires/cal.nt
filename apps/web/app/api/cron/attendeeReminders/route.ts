import { defaultResponderForAppDir } from "app/api/defaultResponderForAppDir";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { sendAttendeeReminderEmail } from "@calcom/emails/email-manager";
import { AttendeeReminderRepository } from "@calcom/features/bookings/reminders/AttendeeReminderRepository";
import { AttendeeReminderService } from "@calcom/features/bookings/reminders/AttendeeReminderService";
import { getTranslation } from "@calcom/i18n/server";
import { isCronRequestAuthorized } from "@calcom/lib/cronAuth";
import prisma from "@calcom/prisma";

async function postHandler(request: NextRequest) {
  if (!isCronRequestAuthorized(request.headers.get("authorization"))) {
    return NextResponse.json({ message: "Not authenticated" }, { status: 401 });
  }

  const service = new AttendeeReminderService({
    repository: new AttendeeReminderRepository(prisma),
    getTranslation,
    sendReminderEmail: sendAttendeeReminderEmail,
  });

  return NextResponse.json(await service.sendDueReminders());
}

export const POST = defaultResponderForAppDir(postHandler);
