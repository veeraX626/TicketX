-- Enforce domain invariants at the PostgreSQL database level
ALTER TABLE "Event"
  ADD CONSTRAINT "Event_seatsAvailable_non_negative" CHECK ("seatsAvailable" >= 0),
  ADD CONSTRAINT "Event_ticketPrice_non_negative" CHECK ("ticketPrice" >= 0);

ALTER TABLE "Booking"
  ADD CONSTRAINT "Booking_tickets_positive" CHECK ("tickets" >= 1),
  ADD CONSTRAINT "Booking_totalPrice_non_negative" CHECK ("totalPrice" >= 0);
