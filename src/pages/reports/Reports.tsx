import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { reportApi, paymentApi } from '../../api/services';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { FormInput } from '../../components/forms/FormInput';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format } from 'date-fns';
import {
  Download,
  Mail,
  MessageCircle,
  TrendingUp,
  DollarSign,
  Receipt,
  User,
  Calendar,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuthStore } from '../../stores/authStore';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { toLocalDateTime } from '../../lib/date-util';

// ─── Schemas ──────────────────────────────────────────────────────────────────

const filterSchema = z.object({
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  userId: z.number().optional(),
  reportType: z.string().optional(),
});

const sendEmailSchema = z.object({
  email: z.string().email(),
  phoneNumber: z.string().optional(),
  recipientName: z.string().min(1),
  subject: z.string().min(1),
  message: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  userId: z.number().optional(),
  reportType: z.string().optional(),
});

type FilterForm = z.infer<typeof filterSchema>;
type SendEmailForm = z.infer<typeof sendEmailSchema>;

// ─── Helpers ──────────────────────────────────────────────────────────────────

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];

function formatCurrency(val: number | null | undefined) {
  if (val == null) return '—';
  return `₦${val.toLocaleString()}`;
}

function buildPayload(data: FilterForm) {
  return {
    ...data,
    startDate: data.startDate ? toLocalDateTime(data.startDate) : undefined,
    endDate: data.endDate ? toLocalDateTime(data.endDate) : undefined,
  };
}

// FIX: accept Blob directly — avoids AxiosResponse<Blob> vs { data: BlobPart } mismatch
async function downloadBlob(blob: Blob, filename: string) {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SummaryRow({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`flex justify-between items-center py-2 border-b border-gray-100 last:border-0 ${
        highlight ? 'font-semibold' : ''
      }`}
    >
      <span className="text-sm text-gray-600">{label}</span>
      <span
        className={`text-sm ${
          highlight ? 'text-indigo-600 font-bold' : 'text-gray-900 font-medium'
        }`}
      >
        {value}
      </span>
    </div>
  );
}

function DateRangeFields({
  register,
}: {
  register: ReturnType<typeof useForm<FilterForm>>['register'];
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <FormInput label="Start Date" type="date" {...register('startDate')} />
      <FormInput label="End Date" type="date" {...register('endDate')} />
    </div>
  );
}

// ─── Tab type ─────────────────────────────────────────────────────────────────

type Tab = 'financial' | 'expenses' | 'payments' | 'monthly' | 'contribution';

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: 'financial', label: 'Financial Summary', icon: <TrendingUp size={15} /> },
  { id: 'expenses', label: 'Expenses', icon: <Receipt size={15} /> },
  { id: 'payments', label: 'Payments', icon: <DollarSign size={15} /> },
  { id: 'monthly', label: 'Monthly', icon: <Calendar size={15} /> },
  { id: 'contribution', label: 'My Contribution', icon: <User size={15} /> },
];

// ─── Main Component ───────────────────────────────────────────────────────────

export default function Reports() {
  const [activeTab, setActiveTab] = useState<Tab>('financial');
  const { user } = useAuthStore();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Reports</h1>

      <div className="flex gap-1 bg-gray-100 p-1 rounded-lg w-fit flex-wrap">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
              activeTab === tab.id
                ? 'bg-white text-indigo-600 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'financial' && <FinancialSummaryTab />}
      {activeTab === 'expenses' && <ExpensesTab />}
      {activeTab === 'payments' && <PaymentsTab />}
      {activeTab === 'monthly' && <MonthlyTab />}
      {activeTab === 'contribution' && <ContributionTab userId={user?.id} />}
    </div>
  );
}

// ─── Financial Summary Tab ────────────────────────────────────────────────────

function FinancialSummaryTab() {
  const [summary, setSummary] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);

  const { register, handleSubmit, getValues } = useForm<FilterForm>({
    resolver: zodResolver(filterSchema),
  });

  const handleGenerate = async (data: FilterForm) => {
    setIsLoading(true);
    try {
      // POST /reports/financial-summary → JSON
      const res = await reportApi.financialSummary(buildPayload(data));
      setSummary(res);
    } catch {
      toast.error('Failed to generate financial summary');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = async () => {
    try {
      // POST /reports/financial-summary/download → Blob
      // Add financialSummaryDownload to reportApi in services.ts
      const blob: Blob = await reportApi.financialSummaryDownload(buildPayload(getValues()));
      await downloadBlob(blob, `financial-summary-${format(new Date(), 'yyyyMMdd')}.pdf`);
      toast.success('Downloaded successfully');
    } catch {
      toast.error('Failed to download report');
    }
  };

  const expenseChart = summary?.expensesByCategory
    ? Object.entries(summary.expensesByCategory).map(([name, value]) => ({ name, value }))
    : [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Card title="Generate Financial Summary">
        <form onSubmit={handleSubmit(handleGenerate)} className="space-y-4">
          <DateRangeFields register={register} />
          <div className="grid grid-cols-2 gap-2">
            <FormInput
              label="User ID (optional)"
              type="number"
              {...register('userId', { valueAsNumber: true })}
            />
            <FormInput label="Report Type" {...register('reportType')} placeholder="PDF, EXCEL" />
          </div>
          {/* FIX: isLoading (not loading) throughout */}
          <div className="flex flex-wrap gap-2 pt-1">
            <Button type="submit" size="sm" isLoading={isLoading}>
              Generate
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              icon={<Download size={14} />}
              onClick={handleDownload}
            >
              Download PDF
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              icon={<Mail size={14} />}
              onClick={() => setShowEmailModal(true)}
            >
              Email
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              icon={<MessageCircle size={14} />}
              onClick={() => setShowWhatsAppModal(true)}
            >
              WhatsApp
            </Button>
          </div>
        </form>
      </Card>

      <Card title="Summary Results">
        {summary ? (
          <div className="space-y-0.5">
            <SummaryRow label="Total Income" value={formatCurrency(summary.totalIncome)} />
            <SummaryRow label="Total Expenses" value={formatCurrency(summary.totalExpenses)} />
            <SummaryRow label="Net Balance" value={formatCurrency(summary.netBalance)} highlight />
            <SummaryRow label="Verified Payments" value={formatCurrency(summary.verifiedPayments)} />
            <SummaryRow label="Pending Payments" value={formatCurrency(summary.pendingPayments)} />
            <SummaryRow label="Approved Expenses" value={formatCurrency(summary.approvedExpenses)} />
            <SummaryRow label="Total Payment Count" value={summary.totalPaymentCount ?? '—'} />
            {summary.periodStart && (
              <p className="text-xs text-gray-400 pt-2">
                Period: {format(new Date(summary.periodStart), 'dd MMM yyyy')} –{' '}
                {format(new Date(summary.periodEnd), 'dd MMM yyyy')}
              </p>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-32 text-gray-400">
            <TrendingUp size={32} className="mb-2 opacity-30" />
            <p className="text-sm">Generate a summary to see results</p>
          </div>
        )}
      </Card>

      {expenseChart.length > 0 && (
        <Card title="Expenses by Category" className="lg:col-span-2">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={expenseChart}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  {expenseChart.map((_: any, i: number) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(val: number) => formatCurrency(val)} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {showEmailModal && (
        <SendEmailModal
          title="Send Financial Summary via Email"
          filterValues={getValues()}
          onClose={() => setShowEmailModal(false)}
          onSend={async (payload) => {
            await reportApi.financialSummaryEmail(payload);
            toast.success('Report sent via email');
            setShowEmailModal(false);
          }}
        />
      )}

      {showWhatsAppModal && (
        <SendWhatsAppModal
          onClose={() => setShowWhatsAppModal(false)}
          onSend={async (payload) => {
            await reportApi.financialSummaryWhatsApp(payload);
            toast.success('Report sent via WhatsApp');
            setShowWhatsAppModal(false);
          }}
        />
      )}
    </div>
  );
}

// ─── Expenses Tab ─────────────────────────────────────────────────────────────

function ExpensesTab() {
  const [report, setReport] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { register, handleSubmit, getValues } = useForm<FilterForm>({
    resolver: zodResolver(filterSchema),
  });

  const handleGenerate = async (data: FilterForm) => {
    setIsLoading(true);
    try {
      // POST /reports/expenses → JSON
      // Add expenseReportData to reportApi in services.ts
      const res = await reportApi.expenseReportData(buildPayload(data));
      setReport(res);
    } catch {
      toast.error('Failed to generate expense report');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = async () => {
    try {
      // expenseReport → POST /reports/expenses/download (Blob) — existing method
      const blob: Blob = await reportApi.expenseReport(buildPayload(getValues()));
      await downloadBlob(blob, `expense-report-${format(new Date(), 'yyyyMMdd')}.pdf`);
      toast.success('Downloaded successfully');
    } catch {
      toast.error('Failed to download report');
    }
  };

  const chartData = report?.expensesByCategory
    ? Object.entries(report.expensesByCategory).map(([name, value]) => ({ name, value }))
    : [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Card title="Expense Report">
        <form onSubmit={handleSubmit(handleGenerate)} className="space-y-4">
          <DateRangeFields register={register} />
          <div className="grid grid-cols-2 gap-2">
            <FormInput
              label="User ID (optional)"
              type="number"
              {...register('userId', { valueAsNumber: true })}
            />
            <FormInput label="Report Type" {...register('reportType')} placeholder="PDF, EXCEL" />
          </div>
          <div className="flex gap-2">
            <Button type="submit" size="sm" isLoading={isLoading}>
              Generate
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              icon={<Download size={14} />}
              onClick={handleDownload}
            >
              Download PDF
            </Button>
          </div>
        </form>
      </Card>

      <Card title="Expense Results">
        {report ? (
          <div className="space-y-0.5">
            <SummaryRow
              label="Total Expenses"
              value={formatCurrency(report.totalExpenses)}
              highlight
            />
            {report.expensesByCategory &&
              Object.entries(report.expensesByCategory).map(([k, v]) => (
                <SummaryRow key={k} label={k} value={formatCurrency(v as number)} />
              ))}
            {report.periodStart && (
              <p className="text-xs text-gray-400 pt-2">
                Period: {format(new Date(report.periodStart), 'dd MMM yyyy')} –{' '}
                {format(new Date(report.periodEnd), 'dd MMM yyyy')}
              </p>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-32 text-gray-400">
            <Receipt size={32} className="mb-2 opacity-30" />
            <p className="text-sm">Generate a report to see results</p>
          </div>
        )}
      </Card>

      {chartData.length > 0 && (
        <Card title="Expenses by Category" className="lg:col-span-2">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" angle={-30} textAnchor="end" height={60} />
                <YAxis tickFormatter={(v) => `₦${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(val: number) => formatCurrency(val)} />
                <Legend />
                <Bar dataKey="value" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}
    </div>
  );
}

// ─── Payments Tab ─────────────────────────────────────────────────────────────

function PaymentsTab() {
  const [report, setReport] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { register, handleSubmit, getValues } = useForm<FilterForm>({
    resolver: zodResolver(filterSchema),
  });

  const { data: payments } = useQuery({
    queryKey: ['payments-chart'],
    queryFn: () => paymentApi.getAll(0, 1000).then((res) => res.content),
  });

  const handleGenerate = async (data: FilterForm) => {
    setIsLoading(true);
    try {
      // POST /reports/payments → JSON
      // Add paymentReportData to reportApi in services.ts
      const res = await reportApi.paymentReportData(buildPayload(data));
      setReport(res);
    } catch {
      toast.error('Failed to generate payment report');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = async () => {
    try {
      // paymentReport → POST /reports/payments/download (Blob) — existing method
      const blob: Blob = await reportApi.paymentReport(buildPayload(getValues()));
      await downloadBlob(blob, `payment-report-${format(new Date(), 'yyyyMMdd')}.pdf`);
      toast.success('Downloaded successfully');
    } catch {
      toast.error('Failed to download report');
    }
  };

  const statusChartData = payments?.reduce(
    (acc: Record<string, number>, p: any) => {
      acc[p.status] = (acc[p.status] || 0) + p.amount;
      return acc;
    },
    {},
  );
  const chartData = Object.entries(statusChartData || {}).map(([name, value]) => ({
    name,
    value,
  }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Card title="Payment Report">
        <form onSubmit={handleSubmit(handleGenerate)} className="space-y-4">
          <DateRangeFields register={register} />
          <div className="grid grid-cols-2 gap-2">
            <FormInput
              label="User ID (optional)"
              type="number"
              {...register('userId', { valueAsNumber: true })}
            />
            <FormInput label="Report Type" {...register('reportType')} placeholder="PDF, EXCEL" />
          </div>
          <div className="flex gap-2">
            <Button type="submit" size="sm" isLoading={isLoading}>
              Generate
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              icon={<Download size={14} />}
              onClick={handleDownload}
            >
              Download PDF
            </Button>
          </div>
        </form>
      </Card>

      <Card title="Payment Results">
        {report ? (
          <div className="space-y-0.5">
            <SummaryRow label="Total Income" value={formatCurrency(report.totalIncome)} />
            <SummaryRow
              label="Verified Payments"
              value={formatCurrency(report.verifiedPayments)}
              highlight
            />
            <SummaryRow label="Pending Payments" value={formatCurrency(report.pendingPayments)} />
            <SummaryRow label="Total Payment Count" value={report.totalPaymentCount ?? '—'} />
            {report.periodStart && (
              <p className="text-xs text-gray-400 pt-2">
                Period: {format(new Date(report.periodStart), 'dd MMM yyyy')} –{' '}
                {format(new Date(report.periodEnd), 'dd MMM yyyy')}
              </p>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-32 text-gray-400">
            <DollarSign size={32} className="mb-2 opacity-30" />
            <p className="text-sm">Generate a report to see results</p>
          </div>
        )}
      </Card>

      {chartData.length > 0 && (
        <Card title="Payments by Status" className="lg:col-span-2">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis tickFormatter={(v) => `₦${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(val: number) => formatCurrency(val)} />
                <Legend />
                <Bar dataKey="value" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}
    </div>
  );
}

// ─── Monthly Tab ──────────────────────────────────────────────────────────────

function MonthlyTab() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [report, setReport] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);

  const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  const handleGenerate = async () => {
    setIsLoading(true);
    try {
      // GET /reports/monthly?year=&month= → JSON
      // Add monthlyReportData to reportApi in services.ts
      const res = await reportApi.monthlyReportData(year, month);
      setReport(res);
    } catch {
      toast.error('Failed to generate monthly report');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = async () => {
    try {
      // monthlyReport → existing method in services.ts (Blob)
      const blob: Blob = await reportApi.monthlyReport(year, month);
      await downloadBlob(
        blob,
        `monthly-report-${year}-${String(month).padStart(2, '0')}.pdf`,
      );
      toast.success('Downloaded successfully');
    } catch {
      toast.error('Failed to download monthly report');
    }
  };

  const expenseChart = report?.expensesByCategory
    ? Object.entries(report.expensesByCategory).map(([name, value]) => ({ name, value }))
    : [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Card title="Monthly Report">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Year</label>
              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500"
              >
                {[now.getFullYear() - 2, now.getFullYear() - 1, now.getFullYear()].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Month</label>
              <select
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500"
              >
                {MONTHS.map((m, i) => (
                  <option key={i + 1} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex gap-2">
            <Button size="sm" isLoading={isLoading} onClick={handleGenerate}>
              Generate
            </Button>
            <Button
              size="sm"
              variant="outline"
              icon={<Download size={14} />}
              onClick={handleDownload}
            >
              Download PDF
            </Button>
          </div>
        </div>
      </Card>

      <Card title={`${MONTHS[month - 1]} ${year} Results`}>
        {report ? (
          <div className="space-y-0.5">
            <SummaryRow label="Total Income" value={formatCurrency(report.totalIncome)} />
            <SummaryRow label="Total Expenses" value={formatCurrency(report.totalExpenses)} />
            <SummaryRow label="Net Balance" value={formatCurrency(report.netBalance)} highlight />
            <SummaryRow label="Verified Payments" value={formatCurrency(report.verifiedPayments)} />
            <SummaryRow label="Pending Payments" value={formatCurrency(report.pendingPayments)} />
            <SummaryRow label="Approved Expenses" value={formatCurrency(report.approvedExpenses)} />
            <SummaryRow label="Total Payments" value={report.totalPaymentCount ?? '—'} />
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-32 text-gray-400">
            <Calendar size={32} className="mb-2 opacity-30" />
            <p className="text-sm">Select a month and generate</p>
          </div>
        )}
      </Card>

      {expenseChart.length > 0 && (
        <Card title="Monthly Expenses Breakdown" className="lg:col-span-2">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={expenseChart}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis tickFormatter={(v) => `₦${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(val: number) => formatCurrency(val)} />
                <Bar dataKey="value" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}
    </div>
  );
}

// ─── Contribution Tab ─────────────────────────────────────────────────────────

function ContributionTab({ userId }: { userId?: number }) {
  const [customUserId, setCustomUserId] = useState<number | undefined>(userId);
  const [inputId, setInputId] = useState(String(userId ?? ''));

  const { data: contribution, refetch, isLoading } = useQuery({
    queryKey: ['user-contribution', customUserId],
    queryFn: () => (customUserId ? reportApi.userContribution(customUserId) : null),
    enabled: !!customUserId,
    select: (res: any) => res?.data ?? res,
  });

  const handleDownload = async () => {
    if (!customUserId) return;
    try {
      // GET /reports/user-contribution/:id/download → Blob
      // Add userContributionDownload to reportApi in services.ts
      const blob: Blob = await reportApi.userContributionDownload(customUserId);
      await downloadBlob(
        blob,
        `contribution-${customUserId}-${format(new Date(), 'yyyyMMdd')}.pdf`,
      );
      toast.success('Downloaded successfully');
    } catch {
      toast.error('Failed to download contribution report');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Card title="User Contribution Report">
        <div className="space-y-4">
          <FormInput
            label="User ID"
            type="number"
            value={inputId}
            onChange={(e) => setInputId(e.target.value)}
            placeholder="Enter user ID"
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              isLoading={isLoading}
              onClick={() => {
                setCustomUserId(Number(inputId));
                setTimeout(() => refetch(), 50);
              }}
            >
              Load
            </Button>
            <Button
              size="sm"
              variant="outline"
              icon={<Download size={14} />}
              onClick={handleDownload}
            >
              Download PDF
            </Button>
          </div>
        </div>
      </Card>

      <Card title="Contribution Summary">
        {contribution ? (
          <div className="space-y-0.5">
            <SummaryRow
              label="Total Contributions"
              value={formatCurrency(contribution.totalContributions)}
              highlight
            />
            <SummaryRow
              label="Verified"
              value={formatCurrency(contribution.verifiedContributions)}
            />
            <SummaryRow
              label="Pending"
              value={formatCurrency(contribution.pendingContributions)}
            />
            <SummaryRow label="Payment Count" value={String(contribution.paymentCount ?? '—')} />
            {contribution.lastPaymentDate && (
              <SummaryRow
                label="Last Payment"
                value={format(new Date(contribution.lastPaymentDate), 'dd MMM yyyy')}
              />
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-32 text-gray-400">
            <User size={32} className="mb-2 opacity-30" />
            <p className="text-sm">Enter a user ID to load contribution data</p>
          </div>
        )}
      </Card>
    </div>
  );
}

// ─── Send Email Modal ─────────────────────────────────────────────────────────

function SendEmailModal({
  title,
  filterValues,
  onClose,
  onSend,
}: {
  title: string;
  filterValues: FilterForm;
  onClose: () => void;
  onSend: (payload: any) => Promise<void>;
}) {
  const [isLoading, setIsLoading] = useState(false);
  const { register, handleSubmit } = useForm<SendEmailForm>({
    resolver: zodResolver(sendEmailSchema),
  });

  const onSubmit = async (data: SendEmailForm) => {
    setIsLoading(true);
    try {
      await onSend({
        reportRequest: {
          ...buildPayload(filterValues),
          userId: data.userId,
          reportType: data.reportType,
        },
        sendRequest: {
          email: data.email,
          phoneNumber: data.phoneNumber,
          recipientName: data.recipientName,
          subject: data.subject,
          message: data.message,
        },
      });
    } catch {
      toast.error('Failed to send report');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
        <div className="flex justify-between items-center p-4 border-b">
          <h2 className="font-semibold text-gray-900">{title}</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl leading-none"
          >
            ×
          </button>
        </div>
        <form onSubmit={handleSubmit(onSubmit)} className="p-4 space-y-3">
          <FormInput
            label="Recipient Name"
            {...register('recipientName')}
            placeholder="John Doe"
          />
          <FormInput
            label="Email"
            type="email"
            {...register('email')}
            placeholder="admin@example.com"
          />
          <FormInput
            label="Phone (optional)"
            {...register('phoneNumber')}
            placeholder="+2348012345678"
          />
          <FormInput
            label="Subject"
            {...register('subject')}
            placeholder="Monthly Financial Report"
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Message (optional)
            </label>
            <textarea
              {...register('message')}
              rows={3}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="Additional message..."
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={isLoading} icon={<Mail size={14} />}>
              Send Email
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Send WhatsApp Modal ──────────────────────────────────────────────────────

function SendWhatsAppModal({
  onClose,
  onSend,
}: {
  onClose: () => void;
  onSend: (payload: any) => Promise<void>;
}) {
  const [isLoading, setIsLoading] = useState(false);
  const { register, handleSubmit } = useForm<{
    email: string;
    phoneNumber: string;
    recipientName: string;
    subject: string;
    message?: string;
  }>();

  const onSubmit = async (data: any) => {
    setIsLoading(true);
    try {
      await onSend(data);
    } catch {
      toast.error('Failed to send WhatsApp message');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
        <div className="flex justify-between items-center p-4 border-b">
          <h2 className="font-semibold text-gray-900">Send via WhatsApp</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl leading-none"
          >
            ×
          </button>
        </div>
        <form onSubmit={handleSubmit(onSubmit)} className="p-4 space-y-3">
          <FormInput
            label="Recipient Name"
            {...register('recipientName')}
            placeholder="John Doe"
          />
          <FormInput
            label="Phone Number"
            {...register('phoneNumber')}
            placeholder="+2348012345678"
          />
          <FormInput
            label="Email"
            type="email"
            {...register('email')}
            placeholder="admin@example.com"
          />
          <FormInput
            label="Subject"
            {...register('subject')}
            placeholder="Monthly Financial Report"
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Message (optional)
            </label>
            <textarea
              {...register('message')}
              rows={3}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              isLoading={isLoading}
              icon={<MessageCircle size={14} />}
            >
              Send WhatsApp
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}