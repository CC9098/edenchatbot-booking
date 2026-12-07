import type {
  BookingPractitionerGroup,
  BookingVisitOption,
  ClinicId,
  DoctorId,
} from '@/shared/clinic-data';
import type { BookingTreatmentOption } from '@/shared/booking-treatment-options';
import type { WeeklySchedule } from '@/shared/schedule-config';

export type BookableClinicSchedule = {
  clinicId: ClinicId;
  clinicNameZh: string;
  clinicNameEn: string;
  schedule: WeeklySchedule;
  summary: string;
  nextEffectiveFrom?: string;
  scheduleFrom?: string;
  versions?: { from: string; schedule: WeeklySchedule | null }[];
};

export type BookableScheduleNotice = {
  id: string;
  text: string;
  clinicId?: ClinicId;
  clinicNameZh?: string;
};

export type BookableDoctorSchedule = {
  doctorId: DoctorId;
  doctorNameZh: string;
  doctorNameEn: string;
  avatarSrc?: string;
  avatarObjectPosition?: string;
  bookingPractitionerGroup: BookingPractitionerGroup;
  bookingGroupLabel: string;
  bookingRoleLabel: string;
  bookingSupportNote?: string;
  scheduleNote?: string;
  bookingNotices?: BookableScheduleNotice[];
  bookingTreatmentLabel: string;
  bookingTreatmentOptions: BookingTreatmentOption[];
  bookingSlotMinutes: number;
  bookingVisitOptions: BookingVisitOption[];
  summary: string;
  clinics: BookableClinicSchedule[];
};

export function getScheduleForDayFromPublicSchedule(
  schedule: WeeklySchedule,
  dayOfWeek: number
) {
  return schedule[dayOfWeek] ?? null;
}
