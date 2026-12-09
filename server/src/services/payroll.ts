import { Employee, PayrollRun } from '../models/hr';
import { Expense } from '../models/Expense';
import { HttpError } from '../middleware/error';
import { nextNumber } from '../lib/numbering';
import { inTransaction, round2 } from '../lib/documents';

const net = (l: { basic: number; allowances: number; bonus: number; deductions: number }) =>
  round2(l.basic + l.allowances + l.bonus - l.deductions);

// Last day of a 'YYYY-MM' period (salaries are dated at month end).
export function periodEnd(period: string) {
  const [y, m] = period.split('-').map(Number);
  return new Date(y, m, 0, 18, 0, 0);
}

// Create the draft payroll for a month from everyone who is active or on leave.
// Only one run per month is allowed.
export async function createPayrollRun(period: string, userId: string) {
  if (await PayrollRun.exists({ period })) throw new HttpError(409, `Payroll for ${period} already exists`);
  const end = periodEnd(period);
  const employees = await Employee.find({ status: { $ne: 'left' }, joinDate: { $lte: end } }).sort({ code: 1 });
  if (!employees.length) throw new HttpError(400, 'No active employees for this month');

  const lines = employees.map((e) => {
    const line = {
      employee: e._id,
      code: e.code,
      name: e.name,
      department: e.department,
      designation: e.designation,
      basic: e.basicSalary,
      allowances: e.allowances,
      bonus: 0,
      deductions: 0,
      net: 0,
    };
    line.net = net(line);
    return line;
  });

  return PayrollRun.create({
    number: await nextNumber('PR', end),
    period,
    lines,
    total: round2(lines.reduce((s, l) => s + l.net, 0)),
    createdBy: userId,
  });
}

// Change bonus / deductions on a draft run.
export async function updatePayslips(id: string, changes: { lineId: string; bonus: number; deductions: number }[]) {
  const run = await PayrollRun.findById(id);
  if (!run) throw new HttpError(404, 'Payroll run not found');
  if (run.status !== 'draft') throw new HttpError(400, 'Only a draft payroll can be changed');

  for (const c of changes) {
    const line = run.lines.id(c.lineId);
    if (!line) throw new HttpError(400, 'Payslip not found');
    line.bonus = c.bonus;
    line.deductions = c.deductions;
    line.net = net({ basic: line.basic, allowances: line.allowances ?? 0, bonus: c.bonus, deductions: c.deductions });
    if (line.net < 0) throw new HttpError(400, `Deductions for ${line.name} are more than their pay`);
  }
  run.total = round2(run.lines.reduce((s, l) => s + l.net, 0));
  await run.save();
  return run;
}

// Pay the run: mark it paid and book one "Salaries" expense, in one transaction.
export async function payPayrollRun(id: string, method: string, userId: string, paidAt = new Date()) {
  return inTransaction(async (session) => {
    const run = await PayrollRun.findById(id).session(session);
    if (!run) throw new HttpError(404, 'Payroll run not found');
    if (run.status !== 'draft') throw new HttpError(400, 'This payroll is already paid');

    const [expense] = await Expense.create(
      [
        {
          number: await nextNumber('EXP', paidAt, session),
          date: paidAt,
          category: 'Salaries',
          description: `Salaries for ${run.period} (${run.lines.length} employees)`,
          paidTo: 'Employees',
          amount: run.total,
          method,
          reference: run.number,
          payrollRun: run._id,
          createdBy: userId,
        },
      ],
      { session }
    );

    run.status = 'paid';
    run.paidAt = paidAt;
    run.method = method;
    run.expense = expense._id;
    await run.save({ session });
    return run;
  });
}
