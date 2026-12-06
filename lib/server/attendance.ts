import { getSql } from "@/lib/server/db";
import { AppError } from "@/lib/server/http";
import { tokyoDateString, yesterdayTokyo } from "@/lib/server/time";

export type AttendanceRow = {
  id: number;
  employee_id: number;
  work_date: string;
  start_time1: Date | null;
  end_time1: Date | null;
  start_time2: Date | null;
  end_time2: Date | null;
  break_start: Date | null;
  break_end: Date | null;
  store_id1: number;
  store_id2: number | null;
  status_id: number;
};

async function findAttendance(employeeId: number, workDate: string): Promise<AttendanceRow | null> {
  const rows = await getSql()<AttendanceRow[]>`
    SELECT id, employee_id, work_date::text AS work_date,
           start_time1, end_time1, start_time2, end_time2,
           break_start, break_end, store_id1, store_id2, status_id
    FROM attendances
    WHERE employee_id = ${employeeId}
      AND work_date = ${workDate}::date
      AND deleted_at IS NULL
    LIMIT 1
  `;
  return rows[0] ?? null;
}

async function saveAttendance(row: AttendanceRow): Promise<void> {
  await getSql()`
    UPDATE attendances
    SET
      start_time1 = ${row.start_time1},
      end_time1 = ${row.end_time1},
      start_time2 = ${row.start_time2},
      end_time2 = ${row.end_time2},
      break_start = ${row.break_start},
      break_end = ${row.break_end},
      store_id1 = ${row.store_id1},
      store_id2 = ${row.store_id2},
      status_id = ${row.status_id},
      updated_at = now()
    WHERE id = ${row.id} AND deleted_at IS NULL
  `;
}

export async function clockIn(employeeId: number, storeId: number): Promise<void> {
  const now = new Date();
  const workDate = tokyoDateString(now);
  const existing = await findAttendance(employeeId, workDate);
  if (existing) {
    return;
  }

  await getSql()`
    INSERT INTO attendances (
      employee_id, work_date, start_time1, store_id1, status_id, created_at, updated_at
    ) VALUES (
      ${employeeId}, ${workDate}::date, ${now}, ${storeId}, 1, now(), now()
    )
  `;
}

export async function clockOut(employeeId: number, storeId: number): Promise<void> {
  const now = new Date();
  const workDate = tokyoDateString(now);
  let attendance = await findAttendance(employeeId, workDate);
  if (!attendance) {
    attendance = await findAttendance(employeeId, yesterdayTokyo(now));
  }
  if (!attendance) {
    throw new AppError(500, "record not found");
  }

  if (attendance.start_time2 == null) {
    if (attendance.store_id1 !== storeId && attendance.status_id !== 3) {
      throw new AppError(500, "打刻する店舗が違います。");
    }
    attendance.end_time1 = now;
    attendance.status_id = 3;
  } else {
    if (attendance.store_id2 !== storeId && attendance.status_id !== 3) {
      throw new AppError(500, "打刻する店舗が違います。");
    }
    attendance.end_time2 = now;
    attendance.status_id = 3;
  }

  await saveAttendance(attendance);
}

export async function goOut(employeeId: number, storeId: number): Promise<void> {
  const now = new Date();
  const attendance = await findAttendance(employeeId, tokyoDateString(now));
  if (!attendance) {
    throw new AppError(500, "record not found");
  }
  if (attendance.store_id1 !== storeId) {
    throw new AppError(500, "打刻する店舗が違います。");
  }

  attendance.break_start = now;
  attendance.status_id = 2;
  await saveAttendance(attendance);
}

export async function returnToWork(employeeId: number, storeId: number): Promise<void> {
  const now = new Date();
  const attendance = await findAttendance(employeeId, tokyoDateString(now));
  if (!attendance) {
    throw new AppError(500, "record not found");
  }

  attendance.status_id = 4;
  attendance.break_end = now;

  if (attendance.store_id1 !== storeId) {
    attendance.end_time1 = attendance.break_start;
    attendance.start_time2 = now;
    attendance.store_id2 = storeId;
  }

  await saveAttendance(attendance);
}
