-- DropIndex
DROP INDEX "AttendeeReminder_bookingId_attendeeEmail_key";

-- CreateIndex
CREATE UNIQUE INDEX "AttendeeReminder_bookingId_attendeeEmail_hoursBefore_key" ON "AttendeeReminder"("bookingId", "attendeeEmail", "hoursBefore");
