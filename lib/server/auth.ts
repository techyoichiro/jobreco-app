import { getSql } from "@/lib/server/db";
import { encryptLoginId, hashPassword, verifyPassword } from "@/lib/server/crypto";
import { AppError } from "@/lib/server/http";
import { tokyoDateString } from "@/lib/server/time";

type EmployeeRow = {
  id: number;
  name: string;
  login_id: string;
  password: string;
  role_id: number;
  hourly_pay: number;
  competent_store_id: number | null;
};

function sql() {
  return getSql();
}

export async function findByLoginId(loginId: string): Promise<EmployeeRow | null> {
  const rows = await sql()<EmployeeRow[]>`
    SELECT id, name, login_id, password, role_id::int AS role_id,
           hourly_pay::int AS hourly_pay, competent_store_id
    FROM employees
    WHERE login_id = ${loginId} AND deleted_at IS NULL
    LIMIT 1
  `;
  return rows[0] ?? null;
}

export async function findById(employeeId: number): Promise<EmployeeRow | null> {
  const rows = await sql()<EmployeeRow[]>`
    SELECT id, name, login_id, password, role_id::int AS role_id,
           hourly_pay::int AS hourly_pay, competent_store_id
    FROM employees
    WHERE id = ${employeeId} AND deleted_at IS NULL
    LIMIT 1
  `;
  return rows[0] ?? null;
}

export async function signup(name: string, loginId: string, password: string) {
  const existing = await findByLoginId(loginId);
  if (existing) {
    throw new AppError(400, "同一の従業員IDが既に登録されています");
  }

  const passwordHash = await hashPassword(password);
  const encryptedLoginId = encryptLoginId(loginId);

  const rows = await sql()<EmployeeRow[]>`
    INSERT INTO employees (
      name, login_id, password, role_id, hourly_pay, created_at, updated_at
    ) VALUES (
      ${name}, ${encryptedLoginId}, ${passwordHash}, 1, 1162, now(), now()
    )
    RETURNING id, name, role_id::int AS role_id, hourly_pay::int AS hourly_pay,
              competent_store_id, login_id, password
  `;

  const employee = rows[0];
  return {
    ID: employee.id,
    Name: employee.name,
    RoleID: employee.role_id,
    HourlyPay: employee.hourly_pay,
  };
}

export async function login(employeeId: string, password: string) {
  const id = Number(employeeId);
  if (!Number.isInteger(id)) {
    throw new AppError(500, "Failed to retrieve login_id");
  }

  const byId = await findById(id);
  if (!byId) {
    throw new AppError(401, "ログインIDが一致するユーザーが存在しません。");
  }

  const employee = await findByLoginId(byId.login_id);
  if (!employee) {
    throw new AppError(401, "ログインIDが一致するユーザーが存在しません。");
  }

  const matched = await verifyPassword(employee.password, password);
  if (!matched) {
    throw new AppError(401, "パスワードが一致しませんでした。");
  }

  const today = tokyoDateString();
  const statusRows = await sql()<{ status_id: number }[]>`
    SELECT status_id
    FROM attendances
    WHERE employee_id = ${employee.id}
      AND DATE(created_at) = ${today}::date
      AND deleted_at IS NULL
    ORDER BY created_at DESC
    LIMIT 1
  `;

  return {
    employee: {
      ID: Number(employee.id),
      Name: employee.name,
      RoleID: Number(employee.role_id),
      HourlyPay: Number(employee.hourly_pay),
      CompetentID: Number(employee.competent_store_id ?? 0),
    },
    status_id: statusRows[0]?.status_id ?? 0,
  };
}

export async function changePassword(
  employeeId: string,
  currentPassword: string,
  newPassword: string,
) {
  const id = Number(employeeId);
  if (!Number.isInteger(id)) {
    throw new AppError(500, "Failed to retrieve login_id");
  }

  const byId = await findById(id);
  if (!byId) {
    throw new AppError(400, "従業員が見つかりません");
  }

  const employee = await findByLoginId(byId.login_id);
  if (!employee) {
    throw new AppError(400, "従業員が見つかりません");
  }

  const matched = await verifyPassword(employee.password, currentPassword);
  if (!matched) {
    throw new AppError(400, "現在のパスワードが一致しません");
  }

  const passwordHash = await hashPassword(newPassword);
  await sql()`
    UPDATE employees
    SET password = ${passwordHash}, updated_at = now()
    WHERE id = ${employee.id} AND deleted_at IS NULL
  `;
}

export async function updateAccount(
  employeeId: number,
  name: string,
  hourlyPay: number,
  competentStoreId: number,
) {
  const employee = await findById(employeeId);
  if (!employee) {
    throw new AppError(400, "従業員が見つかりません");
  }

  await sql()`
    UPDATE employees
    SET
      name = CASE WHEN ${name} = '' THEN name ELSE ${name} END,
      hourly_pay = CASE WHEN ${hourlyPay} = 0 THEN hourly_pay ELSE ${hourlyPay} END,
      competent_store_id = CASE WHEN ${competentStoreId} = 0 THEN competent_store_id ELSE ${competentStoreId} END,
      updated_at = now()
    WHERE id = ${employee.id} AND deleted_at IS NULL
  `;
}
