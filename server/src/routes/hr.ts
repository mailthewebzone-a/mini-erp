import { Router } from 'express';
import { z } from 'zod';
import { Employee, DEPARTMENTS, EMPLOYEE_STATUSES, PayrollRun } from '../models/hr';
import { PAYMENT_METHODS } from '../models/documents';
import { requireRole } from '../middleware/auth';
import { HttpError } from '../middleware/error';
import { audit } from '../lib/audit';
import { paging, pagedResult, searchRegex } from '../lib/listing';
import { createPayrollRun, payPayrollRun, updatePayslips } from '../services/payroll';

// Mounted at /api/hr for admin + manager only (see app.ts).
//   /api/hr/employees ...   /api/hr/payroll ...
const router = Router();

const text = z.string().trim().max(300).optional().or(z.literal(''));
const employeeSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(200),
  email: z.string().trim().email('Enter a valid email').optional().or(z.literal('')),
  phone: text,
  cnic: text,
  department: z.enum(DEPARTMENTS),
  designation: z.string().trim().min(1, 'Designation is required').max(100),
  joinDate: z.coerce.date(),
  basicSalary: z.coerce.number().min(0),
  allowances: z.coerce.number().min(0).default(0),
  bankAccount: text,
  address: text,
  status: z.enum(EMPLOYEE_STATUSES).default('active'),
});

async function nextEmployeeCode() {
  const last = await Employee.findOne().sort({ code: -1 }).select('code');
  const n = last ? Number(last.code.split('-')[1]) + 1 : 1;
  return `EMP-${String(n).padStart(4, '0')}`;
}

// ---------- Employees ----------
router.get('/employees', async (req, res) => {
  const { page, limit, skip } = paging(req, 20);
  const filter: Record<string, unknown> = {};
  if (req.query.status) filter.status = z.enum(EMPLOYEE_STATUSES).parse(req.query.status);
  else filter.status = { $ne: 'left' };
  if (req.query.department) filter.department = z.enum(DEPARTMENTS).parse(req.query.department);
  const s = searchRegex(req.query.search);
  if (s) filter.$or = [{ name: s }, { code: s }, { designation: s }, { phone: s }, { email: s }];

  const [items, total, summary] = await Promise.all([
    Employee.find(filter).sort({ code: 1 }).skip(skip).limit(limit),
    Employee.countDocuments(filter),
    Employee.aggregate([
      { $match: { status: { $ne: 'left' } } },
      { $group: { _id: null, headcount: { $sum: 1 }, monthly: { $sum: { $add: ['$basicSalary', '$allowances'] } } } },
    ]),
  ]);
  res.json({ ...pagedResult(items, total, page, limit), headcount: summary[0]?.headcount ?? 0, monthlyCost: summary[0]?.monthly ?? 0 });
});

router.post('/employees', async (req, res) => {
  const data = employeeSchema.parse(req.body);
  const employee = await Employee.create({ ...data, code: await nextEmployeeCode() });
  await audit(req, 'create', 'employee', employee.id, `Added employee ${employee.name} (${employee.code})`);
  res.status(201).json(employee);
});

router.put('/employees/:id', async (req, res) => {
  const data = employeeSchema.parse(req.body);
  const employee = await Employee.findById(req.params.id);
  if (!employee) throw new HttpError(404, 'Employee not found');
  if (data.status === 'left' && employee.status !== 'left') employee.leftDate = new Date();
  if (data.status !== 'left') employee.leftDate = undefined;
  employee.set(data);
  await employee.save();
  await audit(req, 'update', 'employee', employee.id, `Updated employee ${employee.name} (${employee.code})`);
  res.json(employee);
});

// ---------- Payroll ----------
router.get('/payroll', async (req, res) => {
  const { page, limit, skip } = paging(req, 12);
  const [items, total] = await Promise.all([
    PayrollRun.find().select('-lines').sort({ period: -1 }).skip(skip).limit(limit),
    PayrollRun.countDocuments(),
  ]);
  // headcount without sending every payslip
  const counts = await PayrollRun.aggregate([
    { $match: { _id: { $in: items.map((i) => i._id) } } },
    { $project: { n: { $size: '$lines' } } },
  ]);
  const byId = new Map(counts.map((c) => [String(c._id), c.n]));
  res.json(pagedResult(items.map((i) => ({ ...i.toObject(), employees: byId.get(String(i._id)) ?? 0 })), total, page, limit));
});

router.get('/payroll/:id', async (req, res) => {
  const run = await PayrollRun.findById(req.params.id);
  if (!run) throw new HttpError(404, 'Payroll run not found');
  res.json(run);
});

router.post('/payroll', async (req, res) => {
  const { period } = z.object({ period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Pick a month') }).parse(req.body);
  const run = await createPayrollRun(period, req.user!.id);
  await audit(req, 'create', 'payroll', run.id, `Prepared payroll ${run.number} for ${period}: ${run.total}`);
  res.status(201).json(run);
});

router.put('/payroll/:id', async (req, res) => {
  const { lines } = z
    .object({ lines: z.array(z.object({ lineId: z.string(), bonus: z.coerce.number().min(0), deductions: z.coerce.number().min(0) })) })
    .parse(req.body);
  const run = await updatePayslips(String(req.params.id), lines);
  await audit(req, 'update', 'payroll', run.id, `Updated payslips in ${run.number}`);
  res.json(run);
});

router.post('/payroll/:id/pay', requireRole('admin'), async (req, res) => {
  const { method } = z.object({ method: z.enum(PAYMENT_METHODS).default('bank') }).parse(req.body);
  const run = await payPayrollRun(String(req.params.id), method, req.user!.id);
  await audit(req, 'pay', 'payroll', run.id, `Paid payroll ${run.number} (${run.period}): ${run.total}`);
  res.json(run);
});

router.delete('/payroll/:id', requireRole('admin'), async (req, res) => {
  const run = await PayrollRun.findById(req.params.id);
  if (!run) throw new HttpError(404, 'Payroll run not found');
  if (run.status !== 'draft') throw new HttpError(400, 'A paid payroll cannot be deleted');
  await run.deleteOne();
  await audit(req, 'delete', 'payroll', run.id, `Deleted draft payroll ${run.number}`);
  res.json({ ok: true });
});

export default router;
