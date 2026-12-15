-- CreateTable
CREATE TABLE "AttendeeReminder" (
    "id" SERIAL NOT NULL,
    "bookingId" INTEGER NOT NULL,
    "attendeeEmail" TEXT NOT NULL,
    "hoursBefore" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AttendeeReminder_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AttendeeReminder_bookingId_attendeeEmail_key" ON "AttendeeReminder"("bookingId", "attendeeEmail");

-- AddForeignKey
ALTER TABLE "AttendeeReminder" ADD CONSTRAINT "AttendeeReminder_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
