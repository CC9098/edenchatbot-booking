import type { BookableDoctorSchedule } from '@/shared/bookable-schedule-data';
import type { HolidayNotice } from '@/lib/holiday-notices';
import { LAST_BOOKING_CUTOFFS } from '@/shared/last-booking-cutoffs';

// Shape read by the edenclinic.hk homepage booking box (website/homepage-aeo-2026-10-13).
export type HomepageScheduleData = {
  fetchedAt: string;
  lastBookingCutoffs: typeof LAST_BOOKING_CUTOFFS;
  doctors: {
    id: string;
    name: string;
    group: string;
    treatments: string[];
    slotMinutes: number;
    clinics: { id: string; schedule: BookableDoctorSchedule['clinics'][number]['schedule']; versions?: BookableDoctorSchedule['clinics'][number]['versions'] }[];
  }[];
  notices: {
    doctor: string | null;
    clinic: string | null;
    start: string;
    end: string;
    allDay: boolean;
    text: string;
  }[];
};

export function toHomepageSchedule(
  doctors: BookableDoctorSchedule[],
  notices: HolidayNotice[],
  now: Date = new Date()
): HomepageScheduleData {
  return {
    fetchedAt: now.toISOString(),
    lastBookingCutoffs: LAST_BOOKING_CUTOFFS,
    doctors: doctors.map((d) => ({
      id: d.doctorId,
      name: d.doctorNameZh,
      group: d.bookingPractitionerGroup,
      treatments: d.bookingTreatmentOptions.map((t) => t.id),
      slotMinutes: Math.min(d.bookingSlotMinutes, ...d.bookingVisitOptions.map((visit) => visit.durationMinutes)),
      clinics: d.clinics
        .filter((c) => Object.values(c.schedule).some((ranges) => Array.isArray(ranges) && ranges.length > 0))
        .map((c) => ({ id: c.clinicId, schedule: c.schedule, versions: c.versions })),
    })),
    notices: notices.map((n) => ({
      doctor: n.doctorId ?? null,
      clinic: n.clinicId ?? null,
      start: n.startDate,
      end: n.endDate,
      allDay: !n.timeLabel,
      text: n.bookingText,
    })),
  };
}
