import 'server-only';

import { buildBookingUrl } from '@/lib/public-url';
import { getActiveScheduleMappings } from '@/lib/doctor-schedule-store';
import { getTodayIsoInHongKong } from '@/lib/timetable-admin-utils';
import {
  getUpcomingHolidayNotices, getHolidayRowsInRange,
  type HolidayNotice as TimetableNotice,
} from '@/lib/holiday-notices';
import {
  CLINIC_BY_ID,
  DOCTOR_BY_ID,
  PHYSICAL_CLINIC_IDS,
  type DoctorId,
  type PhysicalClinicId,
} from '@/shared/clinic-data';

type SessionId = 'morning' | 'afternoon';
const AFTERNOON_SESSION_START_MINUTES = 14 * 60 + 30;

type TimetableDoctorEntry = {
  doctorId: DoctorId;
  doctorNameZh: string;
  shortNameZh: string;
  timeLabel: string;
  bookingUrl?: string;
  dates: number[];
  showDates: boolean;
};

type TimetableSessionRow = {
  id: SessionId;
  label: string;
  cells: Record<number, TimetableDoctorEntry[]>;
};

export type TimetableClinicCard = {
  clinicId: PhysicalClinicId;
  clinicNameZh: string;
  clinicNameEn: string;
  address: string;
  phones: string[];
  hoursText: string;
  rows: TimetableSessionRow[];
};

export type PublicTimetableData = {
  generatedAtLabel: string;
  cards: TimetableClinicCard[];
  notices: TimetableNotice[];
};

const DAY_KEYS = [1, 2, 3, 4, 5, 6, 0] as const;

function createEmptyCells(): Record<number, TimetableDoctorEntry[]> {
  return { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
}

function minutesFromTime(value: string): number {
  const [hour, minute] = value.split(':').map(Number);
  return hour * 60 + minute;
}

function resolveSessionId(startTime: string): SessionId {
  return minutesFromTime(startTime) < AFTERNOON_SESSION_START_MINUTES ? 'morning' : 'afternoon';
}

function shortDoctorName(nameZh: string): string {
  return nameZh.replace(/醫師$/, '');
}

export async function getPublicTimetableData(targetDate?: string): Promise<PublicTimetableData> {
  const effectiveDate =
    typeof targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(targetDate.trim())
      ? targetDate.trim()
      : getTodayIsoInHongKong();

  const month = effectiveDate.slice(0, 7);
  const first = new Date(month + '-01T00:00:00Z');
  const daysInMonth = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const dates = Array.from({ length: daysInMonth }, (_, i) => month + '-' + String(i + 1).padStart(2, '0'));
  const [dailyMappings, holidays] = await Promise.all([
    Promise.all(dates.map(date => getActiveScheduleMappings(date))),
    getHolidayRowsInRange(dates[0], dates[dates.length - 1]),
  ]);
  const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];
  const rowsByClinic = Object.fromEntries(
    PHYSICAL_CLINIC_IDS.map((clinicId) => [
      clinicId,
      {
        morning: createEmptyCells(),
        afternoon: createEmptyCells(),
      },
    ])
  ) as Record<PhysicalClinicId, Record<SessionId, Record<number, TimetableDoctorEntry[]>>>;

  for (const [index, mappings] of dailyMappings.entries()) {
    const day = (first.getUTCDay() + index) % 7;
    weekdayCounts[day]++;
    const closed = holidays.filter(h => h.holiday_date === dates[index] && (!h.start_time || !h.end_time));
    for (const mapping of mappings) {
      const { clinicId, doctorId } = mapping;
      if (clinicId === 'online' || closed.some(h => (!h.clinic_id || h.clinic_id === clinicId)
        && (!h.doctor_id || h.doctor_id === doctorId))) continue;
      const doctor = DOCTOR_BY_ID[doctorId];
      for (const range of mapping.schedule[day] ?? []) {
        const entries = rowsByClinic[clinicId][resolveSessionId(range.start)][day];
        const timeLabel = range.start + '-' + range.end;
        let entry = entries.find(e => e.doctorId === doctorId && e.timeLabel === timeLabel);
        if (!entry) {
          entry = { doctorId, doctorNameZh: doctor.nameZh, shortNameZh: shortDoctorName(doctor.nameZh),
            timeLabel, bookingUrl: buildBookingUrl({ doctorId, clinicId }), dates: [], showDates: false };
          entries.push(entry);
        }
        entry.dates.push(index + 1);
      }
    }
  }

  const cards: TimetableClinicCard[] = PHYSICAL_CLINIC_IDS.map((clinicId) => {
    const clinic = CLINIC_BY_ID[clinicId];
    const morningCells = rowsByClinic[clinicId].morning;
    const afternoonCells = rowsByClinic[clinicId].afternoon;

    for (const day of DAY_KEYS) {
      for (const entry of [...morningCells[day], ...afternoonCells[day]]) {
        entry.showDates = entry.dates.length !== weekdayCounts[day] || (clinicId === 'tsuenwan' && day === 0);
      }
      morningCells[day].sort((a, b) => a.timeLabel.localeCompare(b.timeLabel) || a.doctorNameZh.localeCompare(b.doctorNameZh));
      afternoonCells[day].sort((a, b) => a.timeLabel.localeCompare(b.timeLabel) || a.doctorNameZh.localeCompare(b.doctorNameZh));
    }

    return {
      clinicId,
      clinicNameZh: clinic.nameZh,
      clinicNameEn: clinic.nameEn,
      address: clinic.address,
      phones: clinic.phones,
      hoursText: clinic.hoursText,
      rows: [
        { id: 'morning', label: '上午', cells: morningCells },
        { id: 'afternoon', label: '下午', cells: afternoonCells },
      ],
    };
  });

  const notices = (await getUpcomingHolidayNotices()).slice(0, 10);

  const generatedAtLabel = new Intl.DateTimeFormat('zh-HK', {
    timeZone: 'Asia/Hong_Kong',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());

  return {
    generatedAtLabel,
    cards,
    notices,
  };
}
