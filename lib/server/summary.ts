import { getSql } from "@/lib/server/db";
import { AppError } from "@/lib/server/http";
import type { AttendanceRow } from "@/lib/server/attendance";
import {
  formatHm,
  formatWorkDate,
  parseTimeOnDate,
  tokyoHour,
  tokyoWallClock,
  truncate5,
} from "@/lib/server/time";

export type EmployeeListItem = {
  id: number;
  name: string;
  hourlyPay: number;
  competent_store_id: number;
};

const FIVE_MS = 5 * 60 * 1000;

function calculateWorkTime(row: AttendanceRow): string {
  const start = row.start_time1;
  const end = row.end_time2 ?? row.end_time1;
  if (!start || !end) {
    return "0.0";
  }

  let breakMs = 0;
  if (row.break_start && row.break_end) {
    breakMs = truncate5(row.break_end).getTime() - truncate5(row.break_start).getTime();
  }

  const actualMs = truncate5(end).getTime() - truncate5(start).getTime() - breakMs;
  return (actualMs / 1000 / 3600).toFixed(2);
}

function calculateOvertime(row: AttendanceRow): number {
  const end = row.end_time2 ?? row.end_time1;
  if (!end || tokyoHour(end) < 22) {
    return 0;
  }

  const overtimeStart = tokyoWallClock(end, 22, 0);
  if (end.getTime() <= overtimeStart.getTime()) {
    return 0;
  }

  const rounded = Math.trunc((end.getTime() - overtimeStart.getTime()) / FIVE_MS) * FIVE_MS;
  return rounded / 1000 / 3600;
}

function generateRemarks(row: AttendanceRow): string {
  if (!row.start_time1) {
    throw new AppError(500, "start_time1 is null");
  }

  const endTime1 = row.end_time1 ? formatHm(row.end_time1) : "-";
  const remark1 = `${formatHm(row.start_time1)}-${endTime1} ${row.store_id1}`;
  if (!row.start_time2) {
    return remark1;
  }
  if (row.store_id2 == null) {
    throw new AppError(500, "store_id2 is null");
  }

  const endTime2 = row.end_time2 ? formatHm(row.end_time2) : "-";
  const remark2 = `${formatHm(row.start_time2)}-${endTime2} ${row.store_id2}`;
  return `${remark1}, ${remark2}`;
}

function toListItem(row: AttendanceRow, hourlyPay: number) {
  const endTime1 = formatHm(row.end_time1);
  return {
    ID: Number(row.id),
    WorkDate: formatWorkDate(row.work_date),
    StartTime1: formatHm(row.start_time1),
    ...(endTime1 ? { EndTime1: endTime1 } : {}),
    StartTime2: formatHm(row.start_time2),
    EndTime2: formatHm(row.end_time2),
    BreakStart: formatHm(row.break_start),
    BreakEnd: formatHm(row.break_end),
    TotalWorkTime: calculateWorkTime(row),
    Overtime: calculateOvertime(row),
    StoreID1: 0,
    StoreID2: null,
    Remarks: generateRemarks(row),
    HourlyPay: hourlyPay,
  };
}

function toDetail(row: AttendanceRow) {
  const endTime1 = formatHm(row.end_time1);
  return {
    ID: Number(row.id),
    WorkDate: formatWorkDate(row.work_date),
    StartTime1: formatHm(row.start_time1),
    ...(endTime1 ? { EndTime1: endTime1 } : {}),
    StartTime2: formatHm(row.start_time2),
    EndTime2: formatHm(row.end_time2),
    BreakStart: formatHm(row.break_start),
    BreakEnd: formatHm(row.break_end),
    TotalWorkTime: "",
    Overtime: 0,
    StoreID1: Number(row.store_id1),
    StoreID2: row.store_id2 == null ? null : Number(row.store_id2),
    Remarks: generateRemarks(row),
    HourlyPay: 0,
  };
}

export async function listEmployees(): Promise<EmployeeListItem[]> {
  const rows = await getSql()<
    { id: number; name: string; hourly_pay: number; competent_store_id: number | null }[]
  >`
    SELECT id, name, hourly_pay::int AS hourly_pay, competent_store_id
    FROM employees
    WHERE deleted_at IS NULL
    ORDER BY id
  `;

  return rows.map((row) => ({
    id: Number(row.id),
    name: row.name,
    hourlyPay: Number(row.hourly_pay),
    competent_store_id: Number(row.competent_store_id ?? 0),
  }));
}

export async function getMonthlyAttendance(employeeId: number, year: number, month: number) {
  const payRows = await getSql()<{ hourly_pay: number }[]>`
    SELECT hourly_pay::int AS hourly_pay
    FROM employees
    WHERE id = ${employeeId} AND deleted_at IS NULL
    LIMIT 1
  `;
  if (!payRows[0]) {
    throw new AppError(500, "record not found");
  }

  const rows = await getSql()<AttendanceRow[]>`
    SELECT id, employee_id, work_date::text AS work_date,
           start_time1, end_time1, start_time2, end_time2,
           break_start, break_end, store_id1, store_id2, status_id
    FROM attendances
    WHERE employee_id = ${employeeId}
      AND EXTRACT(YEAR FROM work_date) = ${year}
      AND EXTRACT(MONTH FROM work_date) = ${month}
      AND deleted_at IS NULL
  `;

  return rows.map((row) => toListItem(row, Number(payRows[0].hourly_pay)));
}

export async function getAttendanceById(attendanceId: number) {
  const rows = await getSql()<AttendanceRow[]>`
    SELECT id, employee_id, work_date::text AS work_date,
           start_time1, end_time1, start_time2, end_time2,
           break_start, break_end, store_id1, store_id2, status_id
    FROM attendances
    WHERE id = ${attendanceId} AND deleted_at IS NULL
    LIMIT 1
  `;
  if (!rows[0]) {
    throw new AppError(500, "record not found");
  }
  return { attendance: toDetail(rows[0]) };
}

type AttendanceUpdate = {
  ID?: unknown;
  StartTime1?: unknown;
  EndTime1?: unknown;
  StartTime2?: unknown;
  EndTime2?: unknown;
  BreakStart?: unknown;
  BreakEnd?: unknown;
  StoreID1?: unknown;
  StoreID2?: unknown;
};

function optionalTime(workDate: string, value: unknown): Date | null {
  if (value == null) {
    return null;
  }
  const text = String(value).trim();
  if (!text || text === "-") {
    return null;
  }
  return parseTimeOnDate(workDate, text);
}

export async function updateAttendance(body: AttendanceUpdate) {
  const id = Number(body.ID);
  if (!Number.isInteger(id)) {
    throw new AppError(400, "invalid attendance id");
  }

  const current = await getSql()<{ work_date: string }[]>`
    SELECT work_date::text AS work_date
    FROM attendances
    WHERE id = ${id} AND deleted_at IS NULL
    LIMIT 1
  `;
  if (!current[0]) {
    throw new AppError(500, "failed to load workDate");
  }

  const workDate = current[0].work_date;
  let startTime1: Date;
  try {
    const start = optionalTime(workDate, body.StartTime1);
    if (!start) {
      throw new Error("invalid start time 1");
    }
    startTime1 = start;
  } catch (error) {
    throw new AppError(500, error instanceof Error ? error.message : "invalid start time 1");
  }

  const parseOptional = (value: unknown, label: string) => {
    try {
      return optionalTime(workDate, value);
    } catch (error) {
      throw new AppError(500, error instanceof Error ? `invalid ${label}: ${error.message}` : `invalid ${label}`);
    }
  };

  const endTime1 = parseOptional(body.EndTime1, "end time 1");
  const startTime2 = parseOptional(body.StartTime2, "start time 2");
  const endTime2 = parseOptional(body.EndTime2, "end time 2");
  const breakStart = parseOptional(body.BreakStart, "break start");
  const breakEnd = parseOptional(body.BreakEnd, "break end");
  const storeId1 = Number(body.StoreID1 ?? 0);
  const storeId2 = body.StoreID2 == null || body.StoreID2 === "" ? null : Number(body.StoreID2);

  // GORM の Updates は nil / 0 を無視する。空欄は既存値を残す。
  await getSql()`
    UPDATE attendances
    SET
      start_time1 = ${startTime1},
      end_time1 = COALESCE(${endTime1}, end_time1),
      start_time2 = COALESCE(${startTime2}, start_time2),
      end_time2 = COALESCE(${endTime2}, end_time2),
      break_start = COALESCE(${breakStart}, break_start),
      break_end = COALESCE(${breakEnd}, break_end),
      store_id1 = CASE WHEN ${storeId1} = 0 THEN store_id1 ELSE ${storeId1} END,
      store_id2 = COALESCE(${storeId2}, store_id2),
      updated_at = now()
    WHERE id = ${id} AND deleted_at IS NULL
  `;
}
