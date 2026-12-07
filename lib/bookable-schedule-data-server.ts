import 'server-only';

import { getActiveScheduleMappings, getScheduleVersions } from '@/lib/doctor-schedule-store';
import { getUpcomingHolidayNotices } from '@/lib/holiday-notices';
import { getTodayIsoInHongKong } from '@/lib/timetable-admin-utils';
import {
  CLINIC_BY_ID,
  DOCTORS,
  isDoctorAcceptingBookings,
  PHYSICAL_CLINIC_IDS,
  getDoctorBookingGroupLabel,
  getDoctorBookingPractitionerGroup,
  getDoctorBookingRoleLabel,
  getDoctorBookingSupportNote,
  getDoctorBookingSlotMinutes,
  getDoctorBookingTreatmentLabel,
  getDoctorBookingTreatmentOptions,
  getDoctorBookingVisitOptions,
} from '@/shared/clinic-data';
import type {
  BookableClinicSchedule,
  BookableDoctorSchedule,
} from '@/shared/bookable-schedule-data';
import type { TimeRange, WeeklySchedule } from '@/shared/schedule-config';
import { buildVirtualOnlineScheduleFromMappings } from '@/lib/virtual-online-booking';

const DAY_LABELS_ZH = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
const BOOKING_WINDOW_DAYS = 90;

function hasAnySchedule(schedule: WeeklySchedule): boolean {
  return Object.values(schedule).some((ranges) => ranges !== null && ranges.length > 0);
}

function formatRanges(ranges: TimeRange[]): string {
  return ranges.map((range) => `${range.start}-${range.end}`).join(', ');
}

function formatWeeklySchedule(schedule: WeeklySchedule): string {
  const sections: string[] = [];

  for (let day = 0; day <= 6; day += 1) {
    const ranges = schedule[day];
    if (!ranges || ranges.length === 0) continue;
    sections.push(`${DAY_LABELS_ZH[day]} ${formatRanges(ranges)}`);
  }

  return sections.join(' | ');
}

function addDaysIso(dateIso: string, days: number): string {
  const date = new Date(`${dateIso}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function buildBookableDoctorSchedule(
  doctor: (typeof DOCTORS)[number],
  clinics: BookableClinicSchedule[] = []
): BookableDoctorSchedule {
  return {
    doctorId: doctor.id,
    doctorNameZh: doctor.nameZh,
    doctorNameEn: doctor.nameEn,
    avatarSrc: doctor.avatarSrc,
    avatarObjectPosition: doctor.avatarObjectPosition,
    bookingPractitionerGroup: getDoctorBookingPractitionerGroup(doctor.id),
    bookingGroupLabel: getDoctorBookingGroupLabel(doctor.id),
    bookingRoleLabel: getDoctorBookingRoleLabel(doctor.id),
    bookingSupportNote: getDoctorBookingSupportNote(doctor.id),
    scheduleNote: doctor.scheduleNote,
    bookingTreatmentLabel: getDoctorBookingTreatmentLabel(doctor.id),
    bookingTreatmentOptions: getDoctorBookingTreatmentOptions(doctor.id),
    bookingSlotMinutes: getDoctorBookingSlotMinutes(doctor.id),
    bookingVisitOptions: [...getDoctorBookingVisitOptions(doctor.id)],
    summary: '',
    clinics,
  };
}

export async function getPublicBookableScheduleData(): Promise<BookableDoctorSchedule[]> {
  const today = getTodayIsoInHongKong();
  const horizon = addDaysIso(today, BOOKING_WINDOW_DAYS);
  const [current, versions, holidayNotices] = await Promise.all([
    getActiveScheduleMappings(today), getScheduleVersions(), getUpcomingHolidayNotices(),
  ]);
  const futureDates = [...new Set(versions.map(v => v.effectiveFrom)
    .filter((d): d is string => !!d && d > today))].sort();
  const snapshots = await Promise.all([today, ...futureDates].map(async from => ({
    from, mappings: from === today ? current : await getActiveScheduleMappings(from),
  })));

  return DOCTORS
    .map((profile): BookableDoctorSchedule | null => {
      if (!isDoctorAcceptingBookings(profile.id)) return null;
      const doctor = buildBookableDoctorSchedule(profile);
      const clinics: BookableClinicSchedule[] = [];
      for (const clinicId of [...PHYSICAL_CLINIC_IDS, 'online'] as const) {
        if (clinicId === 'online' && profile.onlineBookingEnabled === false) continue;
        const timeline: NonNullable<BookableClinicSchedule['versions']> = [];
        for (const { from, mappings } of snapshots) {
          const schedule = clinicId === 'online'
            ? buildVirtualOnlineScheduleFromMappings(mappings, profile.id)
            : mappings.find(m => m.doctorId === profile.id && m.clinicId === clinicId)?.schedule;
          const active = schedule && hasAnySchedule(schedule) ? schedule : null;
          if (!timeline.length || JSON.stringify(timeline[timeline.length - 1].schedule) !== JSON.stringify(active)) {
            timeline.push({ from, schedule: active });
          }
        }
        const first = timeline.find(v => v.from <= horizon && v.schedule);
        if (!first?.schedule) continue;
        const clinic = CLINIC_BY_ID[clinicId];
        clinics.push({
          clinicId, clinicNameZh: clinic.nameZh, clinicNameEn: clinic.nameEn,
          schedule: first.schedule, summary: formatWeeklySchedule(first.schedule),
          nextEffectiveFrom: timeline[1]?.from,
          scheduleFrom: first.from > today ? first.from : undefined,
          versions: timeline.length > 1 ? timeline : undefined,
        });
      }
      if (!clinics.length) return null;

      return {
        ...doctor,
        bookingNotices: holidayNotices
          .filter((notice) => {
            if (notice.doctorId && notice.doctorId !== doctor.doctorId) {
              return false;
            }

            if (!notice.clinicId) {
              return true;
            }

            return clinics.some((clinic) => clinic.clinicId === notice.clinicId);
          })
          .map((notice) => ({
            id: notice.id,
            text: notice.bookingText,
            clinicId: notice.clinicId,
            clinicNameZh: notice.clinicNameZh,
          })),
        clinics,
        summary: clinics
          .map((clinic) => `${clinic.clinicNameZh}：${clinic.summary}`)
          .join('\n'),
      };
    })
    .filter((doctor): doctor is BookableDoctorSchedule => Boolean(doctor));
}
