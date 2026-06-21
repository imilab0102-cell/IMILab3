import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { TrendingUp, Wrench, DollarSign, BarChart2, FileSpreadsheet, FileText, X } from 'lucide-react';
import { format, getMonth, getYear, parseISO, startOfMonth, endOfMonth, isWithinInterval } from 'date-fns';
import { uk } from 'date-fns/locale';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';

const MONTHS = Array.from({ length: 12 }, (_, i) => ({
  value: String(i),
  label: format(new Date(2024, i, 1), 'LLLL', { locale: uk }),
}));

const YEARS = [2024, 2025, 2026];

export default function Reports() {
  const now = new Date();
  const [useCustomDates, setUseCustomDates] = useState(false);
  const [customDateFrom, setCustomDateFrom] = useState('');
  const [customDateTo, setCustomDateTo] = useState('');
  const [selectedMonth, setSelectedMonth] = useState(String(getMonth(now)));
  const [selectedYear, setSelectedYear] = useState(String(getYear(now)));
  const [filterType, setFilterType] = useState('all'); // 'all' | 'clinic' | 'doctor' | 'technician'
  const [filterValue, setFilterValue] = useState('');

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['workOrders'],
    queryFn: () => base44.entities.WorkOrder.list('-creation_date'),
  });

  const { data: clinics = [] } = useQuery({
    queryKey: ['clinics'],
    queryFn: () => base44.entities.Clinic.list(),
  });

  const { data: doctors = [] } = useQuery({
    queryKey: ['doctors'],
    queryFn: () => base44.entities.Doctor.list(),
  });

  const { data: technicians = [] } = useQuery({
    queryKey: ['technicians'],
    queryFn: () => base44.entities.Technician.list(),
  });

  const periodStart = useCustomDates && customDateFrom 
    ? parseISO(customDateFrom) 
    : startOfMonth(new Date(parseInt(selectedYear), parseInt(selectedMonth), 1));
  const periodEnd = useCustomDates && customDateTo 
    ? parseISO(customDateTo) 
    : endOfMonth(startOfMonth(new Date(parseInt(selectedYear), parseInt(selectedMonth), 1)));

  const filteredOrders = useMemo(() => {
    return orders.filter(o => {
      const dateStr = o.creation_date || o.completion_date;
      if (!dateStr) return false;
      const d = parseISO(dateStr);
      if (!isWithinInterval(d, { start: periodStart, end: periodEnd })) return false;

      if (filterType === 'clinic' && filterValue) return o.clinic_id === filterValue;
      if (filterType === 'doctor' && filterValue) return o.doctor_id === filterValue;
      if (filterType === 'technician' && filterValue) return o.technician_id === filterValue;
      return true;
    });
  }, [orders, selectedMonth, selectedYear, filterType, filterValue]);

  const completedOrders = filteredOrders.filter(o => o.status === 'Зданий');

  const totalRevenue = completedOrders.reduce((s, o) => s + (o.total_amount || 0), 0);
  const totalTechPay = completedOrders.reduce((s, o) => s + (o.technician_total_pay || 0), 0);
  const netProfit = totalRevenue - totalTechPay;

  const totalPaid = completedOrders.filter(o => o.payment_status === 'Оплачено').reduce((s, o) => s + (o.total_amount || 0), 0);
  const totalPartial = completedOrders.filter(o => o.payment_status === 'Частково').reduce((s, o) => s + (o.total_amount || 0), 0);
  const totalDebt = completedOrders.filter(o => !o.payment_status || o.payment_status === 'Борг').reduce((s, o) => s + (o.total_amount || 0), 0);

  const PAYMENT_STATUS_STYLES = {
    'Оплачено': 'text-emerald-600 font-medium',
    'Частково': 'text-amber-600 font-medium',
    'Борг': 'text-red-600 font-medium',
  };

  const techBreakdown = useMemo(() => {
    const map = {};
    completedOrders.forEach(o => {
      const id = o.technician_id || '__none__';
      const name = o.technician_name || 'Не вказано';
      if (!map[id]) map[id] = { name, orders: 0, revenue: 0, pay: 0 };
      map[id].orders += 1;
      map[id].revenue += o.total_amount || 0;
      map[id].pay += o.technician_total_pay || 0;
    });
    return Object.values(map).sort((a, b) => b.pay - a.pay);
  }, [completedOrders]);

  const monthlyChartData = useMemo(() => {
    const data = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(parseInt(selectedYear), parseInt(selectedMonth) - i, 1);
      const m = getMonth(d);
      const y = getYear(d);
      const monthOrders = orders.filter(o => {
        const ds = o.creation_date || o.completion_date;
        if (!ds) return false;
        const od = parseISO(ds);
        return getMonth(od) === m && getYear(od) === y && o.status === 'Зданий';
      });
      data.push({
        month: format(d, 'MMM', { locale: uk }),
        Виручка: parseFloat(monthOrders.reduce((s, o) => s + (o.total_amount || 0), 0).toFixed(2)),
        Техніки: parseFloat(monthOrders.reduce((s, o) => s + (o.technician_total_pay || 0), 0).toFixed(2)),
      });
    }
    return data;
  }, [orders, selectedMonth, selectedYear]);

  const monthLabel = MONTHS[parseInt(selectedMonth)]?.label;
  const periodLabel = `${monthLabel} ${selectedYear}`;

  const getFilterLabel = () => {
    if (filterType === 'all') return 'Всі';
    if (filterType === 'clinic') return clinics.find(c => c.id === filterValue)?.name || '';
    if (filterType === 'doctor') return doctors.find(d => d.id === filterValue)?.full_name || '';
    if (filterType === 'technician') return technicians.find(t => t.id === filterValue)?.full_name || '';
    return '';
  };

  const exportExcel = () => {
    const rows = [
      ['Statement of Accounts'],
      [`Отримувач: ${getFilterLabel()}`],
      [`Період: ${format(periodStart, 'dd.MM.yyyy')} - ${format(periodEnd, 'dd.MM.yyyy')}`],
      [],
      ['#', 'Тип', 'Пацієнт / Клініка', 'Дата виставл.', 'Дата здачі', 'Статус', 'Сума (грн)'],
      ...completedOrders.map((o, i) => [
        i + 1,
        'рахунок',
        `${o.patient_name || '—'} / ${o.clinic_name || '—'}`,
        o.creation_date ? format(parseISO(o.creation_date), 'dd.MM.yyyy') : '—',
        o.due_date ? format(parseISO(o.due_date), 'dd.MM.yyyy') : '—',
        o.payment_status || 'Борг',
        (o.total_amount || 0).toFixed(2),
      ]),
      [],
      ['Загалом (грн)', '', '', '', '', '', totalRevenue.toFixed(2)],
      ['Оплачено (грн)', '', '', '', '', '', totalPaid.toFixed(2)],
      ['Частково (грн)', '', '', '', '', '', totalPartial.toFixed(2)],
      ['Борг (грн)', '', '', '', '', '', totalDebt.toFixed(2)],
    ];

    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [{ wch: 5 }, { wch: 22 }, { wch: 10 }, { wch: 14 }, { wch: 12 }, { wch: 14 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Statement');
    XLSX.writeFile(wb, `Statement_${getFilterLabel()}_${periodLabel}.xlsx`);
  };

  // Fetch invoice template
  const { data: templates = [] } = useQuery({
    queryKey: ['invoiceTemplates'],
    queryFn: () => base44.entities.InvoiceTemplate.list()
  });

  const invoiceTemplate = templates.length > 0 ? templates[0] : null;

  const generateInvoice = () => {
    if (filterType !== 'clinic' || !filterValue) {
      alert('Виберіть клініку для створення рахунку');
      return;
    }

    if (!invoiceTemplate) {
      alert('Спочатку налаштуйте шаблон рахунку в налаштуваннях');
      return;
    }

    const clinic = clinics.find(c => c.id === filterValue);
    if (!clinic) return;

    const doc = new jsPDF();
    const pageW = doc.internal.pageSize.getWidth();
    const hexToRgb = (hex) => {
      const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
      return result ? [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)] : [51, 102, 153];
    };
    const headerColor = hexToRgb(invoiceTemplate.header_color || '#336699');
    const summaryColor = hexToRgb(invoiceTemplate.summary_color || '#336699');

    // Header
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(headerColor[0], headerColor[1], headerColor[2]);
    const invoiceTitle = invoiceTemplate.invoice_title || 'РАХУНОК';
    doc.text(invoiceTitle, (pageW - doc.getTextWidth(invoiceTitle)) / 2, 15);

    // Clinic info
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(0, 0, 0);
    doc.text('Рахунок до оплати:', 14, 26);
    doc.setFont('helvetica', 'bold');
    doc.text(clinic.name || '', 14, 32);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    if (clinic.address) doc.text(`Адреса: ${clinic.address}`, 14, 37);
    if (clinic.phone) doc.text(`Телефон: ${clinic.phone}`, 14, 41);

    // Period
    doc.setFont('helvetica', 'normal');
    const periodStr = `Період: ${format(periodStart, 'dd.MM.yyyy')} - ${format(periodEnd, 'dd.MM.yyyy')}`;
    doc.text(periodStr, pageW - 14 - doc.getTextWidth(periodStr), 26);

    // Invoice date
    const invoiceDate = format(new Date(), 'dd.MM.yyyy');
    doc.text(`Дата рахунку: ${invoiceDate}`, pageW - 14 - doc.getTextWidth(`Дата рахунку: ${invoiceDate}`), 32);

    // Table
    const headers = ['№', 'Пацієнт', 'Послуга', 'Дата', 'Статус оплати', 'Сума'];
    const colWidths = [8, 28, 30, 25, 35, 26];
    const rowH = 7;
    const startX = 14;
    let y = 52;

    // Header row
    doc.setFillColor(headerColor[0], headerColor[1], headerColor[2]);
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    let x = startX;
    headers.forEach((h, i) => {
      doc.rect(x, y, colWidths[i], rowH, 'F');
      doc.text(h, x + 1, y + 5);
      x += colWidths[i];
    });
    y += rowH;

    // Data rows
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(0, 0, 0);
    completedOrders.forEach((o, idx) => {
      if (y > 270) { doc.addPage(); y = 20; }
      const isEven = idx % 2 === 0;
      doc.setFillColor(isEven ? 245 : 255, isEven ? 245 : 255, isEven ? 245 : 255);
      x = startX;
      const creationDate = o.creation_date ? format(parseISO(o.creation_date), 'dd.MM') : '—';
      const pStatus = o.payment_status || 'Борг';
      const cells = [
        String(idx + 1),
        (o.patient_name || '—').substring(0, 15),
        'Послуга',
        creationDate,
        pStatus,
        `${(o.total_amount || 0).toFixed(2)}`
      ];
      cells.forEach((cell, i) => {
        doc.rect(x, y, colWidths[i], rowH, 'FD');
        doc.setFontSize(7);
        doc.text(cell, x + 1, y + 4.5);
        x += colWidths[i];
      });
      y += rowH;
    });

    // Summary section
    y += 8;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    const summaryX = pageW - 60;
    doc.setTextColor(0, 0, 0);
    doc.text('РАЗОМ ДО ОПЛАТИ:', summaryX, y);
    doc.setFillColor(summaryColor[0], summaryColor[1], summaryColor[2]);
    doc.setTextColor(255, 255, 255);
    doc.rect(summaryX, y + 3, 45, 8, 'F');
    doc.text(`${totalRevenue.toFixed(2)} грн`, summaryX + 2, y + 7.5);

    // Details
    y += 14;
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(`Оплачено: ${totalPaid.toFixed(2)} грн`, 14, y);
    y += 4;
    doc.text(`Частково: ${totalPartial.toFixed(2)} грн`, 14, y);
    y += 4;
    doc.setFont('helvetica', 'bold');
    doc.text(`До сплати: ${totalDebt.toFixed(2)} грн`, 14, y);

    // Footer
    y += 12;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    let footerY = y;
    const footerLines = [invoiceTemplate.company_name];
    if (invoiceTemplate.company_address) footerLines.push(invoiceTemplate.company_address);
    if (invoiceTemplate.show_company_code && invoiceTemplate.company_code) {
      footerLines.push(`КВЕР: ${invoiceTemplate.company_code}`);
    }
    if (invoiceTemplate.company_phone) {
      footerLines.push(`Телефон: ${invoiceTemplate.company_phone}`);
    }
    if (invoiceTemplate.company_email) {
      footerLines.push(`Email: ${invoiceTemplate.company_email}`);
    }
    if (invoiceTemplate.show_bank_details && invoiceTemplate.bank_name) {
      footerLines.push(`${invoiceTemplate.bank_name}${invoiceTemplate.bank_account ? ' | ' + invoiceTemplate.bank_account : ''}`);
    }
    footerLines.forEach(line => {
      if (footerY > 280) { doc.addPage(); footerY = 20; }
      doc.text(line, 14, footerY);
      footerY += 3;
    });
    if (invoiceTemplate.footer_text) {
      if (footerY > 280) { doc.addPage(); footerY = 20; }
      doc.text(invoiceTemplate.footer_text, 14, footerY);
    }

    doc.save(`Рахунок_${clinic.name}_${format(periodStart, 'dd.MM.yyyy')}.pdf`);
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    const pageW = doc.internal.pageSize.getWidth();

    // Header
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text('Отримувач:', 14, 18);
    doc.setFont('helvetica', 'bold');
    doc.text(getFilterLabel() || 'Всі', 14, 24);

    doc.setFont('helvetica', 'normal');
    const periodStr = `Период: ${format(periodStart, 'dd.MM.yyyy')} - ${format(periodEnd, 'dd.MM.yyyy')}`;
    doc.text(periodStr, pageW - 14 - doc.getTextWidth(periodStr), 18);

    // Title
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    const title = 'Виписка по рахунках';
    doc.text(title, (pageW - doc.getTextWidth(title)) / 2, 42);

    // Table
    const headers = ['#', 'Тип', 'Дата виставл.', 'Дата здачі', 'Статус', 'Сума'];
    const colWidths = [12, 20, 30, 30, 28, 28];
    const rowH = 8;
    const startX = 14;
    let y = 52;

    // Header row
    doc.setFillColor(40, 40, 40);
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    let x = startX;
    headers.forEach((h, i) => {
      doc.rect(x, y, colWidths[i], rowH, 'F');
      doc.text(h, x + 2, y + 5.5);
      x += colWidths[i];
    });
    y += rowH;

    // Data rows
    doc.setFont('helvetica', 'normal');
    completedOrders.forEach((o, idx) => {
      if (y > 260) { doc.addPage(); y = 20; }
      const isEven = idx % 2 === 0;
      doc.setFillColor(isEven ? 250 : 255, isEven ? 250 : 255, isEven ? 250 : 255);
      doc.setTextColor(0, 0, 0);
      x = startX;
      const creationDate = o.creation_date ? format(parseISO(o.creation_date), 'dd.MM.yyyy') : '—';
      const dueDate = o.due_date ? format(parseISO(o.due_date), 'dd.MM.yyyy') : creationDate;
      const clinicName = o.clinic_name || '—';
      const pStatus = o.payment_status || 'Борг';
      const cells = [String(idx + 1), 'рахунок', creationDate, dueDate, pStatus, `${(o.total_amount || 0).toFixed(2)} грн`];
      const pStatusColors = { 'Оплачено': [34, 139, 34], 'Частково': [180, 120, 0], 'Борг': [180, 30, 30] };
      cells.forEach((cell, i) => {
        doc.rect(x, y, colWidths[i], rowH, 'FD');
        if (i === 4) { const c = pStatusColors[pStatus] || [180, 30, 30]; doc.setTextColor(c[0], c[1], c[2]); } else { doc.setTextColor(0, 0, 0); }
        doc.text(cell, x + 2, y + 5.5);
        x += colWidths[i];
      });
      y += rowH;
    });

    // Summary
    y += 6;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(0, 0, 0);
    const col1x = 14, col2x = 80, col3x = 150;
    doc.text(`Загалом: ${totalRevenue.toFixed(2)} грн`, col1x, y);
    y += 6;
    doc.setTextColor(34, 139, 34);
    doc.text(`Оплачено: ${totalPaid.toFixed(2)} грн`, col1x, y);
    y += 6;
    doc.setTextColor(180, 120, 0);
    doc.text(`Частково: ${totalPartial.toFixed(2)} грн`, col1x, y);
    y += 6;
    doc.setTextColor(180, 30, 30);
    doc.setFont('helvetica', 'bold');
    doc.text(`Борг: ${totalDebt.toFixed(2)} грн`, col1x, y);
    doc.setTextColor(0, 0, 0);

    // Footer
    y += 10;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text('IMI.Lab', 14, y);
    y += 5;
    doc.text(`Phone: 0669278019`, 14, y);

    doc.save(`Виписка_${getFilterLabel()}_${format(periodStart, 'dd.MM.yyyy')}-${format(periodEnd, 'dd.MM.yyyy')}.pdf`);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-4 border-muted border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold font-heading tracking-tight">Звіти та розрахунки</h1>
          <p className="text-sm text-muted-foreground mt-1">Фільтруйте по клініці, лікарю або техніку</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {filterType === 'clinic' && filterValue && (
            <Button variant="outline" size="sm" onClick={generateInvoice} className="gap-1.5 bg-emerald-50 border-emerald-200 hover:bg-emerald-100">
              <FileText className="w-4 h-4 text-emerald-600" /> Рахунок
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={exportExcel} className="gap-1.5">
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" /> Excel
          </Button>
          <Button variant="outline" size="sm" onClick={exportPDF} className="gap-1.5">
            <FileText className="w-4 h-4 text-red-500" /> PDF
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 space-y-4">
          {/* Period selector */}
          <div className="flex items-center gap-4 pb-4 border-b border-border">
            <Label className="text-sm font-medium min-w-max">Період:</Label>
            {!useCustomDates ? (
              <>
                <div className="flex gap-2">
                  <div>
                    <Label className="text-xs mb-1 block text-muted-foreground">Місяць</Label>
                    <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                      <SelectTrigger className="w-36 capitalize"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {MONTHS.map(m => <SelectItem key={m.value} value={m.value} className="capitalize">{m.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs mb-1 block text-muted-foreground">Рік</Label>
                    <Select value={selectedYear} onValueChange={setSelectedYear}>
                      <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {YEARS.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={() => setUseCustomDates(true)}>
                  Власні дати
                </Button>
              </>
            ) : (
              <>
                <div className="flex gap-2">
                  <div>
                    <Label className="text-xs mb-1 block text-muted-foreground">Від</Label>
                    <Input
                      type="date"
                      value={customDateFrom}
                      onChange={(e) => setCustomDateFrom(e.target.value)}
                      className="w-40"
                    />
                  </div>
                  <div>
                    <Label className="text-xs mb-1 block text-muted-foreground">До</Label>
                    <Input
                      type="date"
                      value={customDateTo}
                      onChange={(e) => setCustomDateTo(e.target.value)}
                      className="w-40"
                    />
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={() => { setUseCustomDates(false); setCustomDateFrom(''); setCustomDateTo(''); }}>
                  <X className="w-4 h-4" />
                </Button>
              </>
            )}
          </div>

          {/* Filters */}
          <div className="flex flex-wrap gap-4 items-end">

            {/* Filter type */}
            <div>
              <Label className="text-xs mb-1 block text-muted-foreground">Фільтр за</Label>
              <Select value={filterType} onValueChange={(v) => { setFilterType(v); setFilterValue(''); }}>
                <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Всі</SelectItem>
                  <SelectItem value="clinic">Клініка</SelectItem>
                  <SelectItem value="doctor">Лікар</SelectItem>
                  <SelectItem value="technician">Технік</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Filter value */}
            {filterType === 'clinic' && (
              <div>
                <Label className="text-xs mb-1 block text-muted-foreground">Клініка</Label>
                <Select value={filterValue} onValueChange={setFilterValue}>
                  <SelectTrigger className="w-48"><SelectValue placeholder="Оберіть клініку" /></SelectTrigger>
                  <SelectContent>
                    {clinics.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            {filterType === 'doctor' && (
              <div>
                <Label className="text-xs mb-1 block text-muted-foreground">Лікар</Label>
                <Select value={filterValue} onValueChange={setFilterValue}>
                  <SelectTrigger className="w-48"><SelectValue placeholder="Оберіть лікаря" /></SelectTrigger>
                  <SelectContent>
                    {doctors.map(d => <SelectItem key={d.id} value={d.id}>{d.full_name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            {filterType === 'technician' && (
              <div>
                <Label className="text-xs mb-1 block text-muted-foreground">Технік</Label>
                <Select value={filterValue} onValueChange={setFilterValue}>
                  <SelectTrigger className="w-48"><SelectValue placeholder="Оберіть техніка" /></SelectTrigger>
                  <SelectContent>
                    {technicians.map(t => <SelectItem key={t.id} value={t.id}>{t.full_name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            </div>
        </CardContent>
      </Card>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Загальна виручка</p>
              <p className="text-2xl font-bold">{totalRevenue.toFixed(2)} грн</p>
              <p className="text-xs text-muted-foreground">{completedOrders.length} зданих нарядів</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Виплати технікам</p>
              <p className="text-2xl font-bold">{totalTechPay.toFixed(2)} грн</p>
              <p className="text-xs text-muted-foreground">{totalRevenue > 0 ? ((totalTechPay / totalRevenue) * 100).toFixed(1) : 0}% від виручки</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
              <DollarSign className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Чистий прибуток</p>
              <p className="text-2xl font-bold text-emerald-600">{netProfit.toFixed(2)} грн</p>
              <p className="text-xs text-muted-foreground">{totalRevenue > 0 ? ((netProfit / totalRevenue) * 100).toFixed(1) : 0}% маржа</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Orders table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            Замовлення за {periodLabel}
            {filterType !== 'all' && filterValue && (
              <span className="ml-2 text-sm font-normal text-muted-foreground">— {getFilterLabel()}</span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {completedOrders.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">Немає зданих нарядів за цей період</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50 text-left">
                    <th className="px-4 py-2.5 font-medium text-muted-foreground">#</th>
                    <th className="px-4 py-2.5 font-medium text-muted-foreground">Тип</th>
                    <th className="px-4 py-2.5 font-medium text-muted-foreground">Пацієнт / Клініка</th>
                    <th className="px-4 py-2.5 font-medium text-muted-foreground">Дата виставл.</th>
                    <th className="px-4 py-2.5 font-medium text-muted-foreground">Дата здачі</th>
                    <th className="px-4 py-2.5 font-medium text-muted-foreground text-right">Статус</th>
                    <th className="px-4 py-2.5 font-medium text-muted-foreground text-right">Сума</th>
                  </tr>
                </thead>
                <tbody>
                  {completedOrders.map((o, idx) => (
                    <tr key={o.id} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="px-4 py-3 text-muted-foreground">{idx + 1}</td>
                      <td className="px-4 py-3 text-muted-foreground">рахунок</td>
                      <td className="px-4 py-3">
                        <div className="font-medium">{o.patient_name || '—'}</div>
                        <div className="text-xs text-muted-foreground">{o.clinic_name} · {o.doctor_name}</div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {o.creation_date ? format(parseISO(o.creation_date), 'dd.MM.yyyy') : '—'}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {o.due_date ? format(parseISO(o.due_date), 'dd.MM.yyyy') : '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className={PAYMENT_STATUS_STYLES[o.payment_status] || 'text-red-600 font-medium'}>
                          {o.payment_status || 'Борг'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">
                        {(o.total_amount || 0).toFixed(2)} ₴
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 bg-muted/20">
                    <td colSpan={5} className="px-4 py-3 text-sm text-muted-foreground">
                      Загалом: <b>{totalRevenue.toFixed(2)} грн</b> &nbsp;|&nbsp;
                      Оплачено: <b className="text-emerald-600">{totalPaid.toFixed(2)} грн</b> &nbsp;|&nbsp;
                      Частково: <b className="text-amber-600">{totalPartial.toFixed(2)} грн</b> &nbsp;|&nbsp;
                      Борг: <b className="text-destructive">{totalDebt.toFixed(2)} грн</b>
                    </td>
                    <td className="px-4 py-3 text-right font-bold" colSpan={2}>{totalRevenue.toFixed(2)} ₴</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Technician breakdown */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Wrench className="w-4 h-4" /> Заробіток техніків
          </CardTitle>
        </CardHeader>
        <CardContent>
          {techBreakdown.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">Немає зданих нарядів за цей місяць</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left">
                    <th className="pb-2 font-medium text-muted-foreground">Технік</th>
                    <th className="pb-2 font-medium text-muted-foreground text-right">Нарядів</th>
                    <th className="pb-2 font-medium text-muted-foreground text-right">Виручка</th>
                    <th className="pb-2 font-medium text-muted-foreground text-right">Заробіток</th>
                    <th className="pb-2 font-medium text-muted-foreground text-right">%</th>
                  </tr>
                </thead>
                <tbody>
                  {techBreakdown.map((t, idx) => (
                    <tr key={idx} className="border-b border-border last:border-0">
                      <td className="py-3 font-medium">{t.name}</td>
                      <td className="py-3 text-right text-muted-foreground">{t.orders}</td>
                      <td className="py-3 text-right">{t.revenue.toFixed(2)} грн</td>
                      <td className="py-3 text-right font-semibold text-accent">{t.pay.toFixed(2)} грн</td>
                      <td className="py-3 text-right text-muted-foreground">
                        {t.revenue > 0 ? ((t.pay / t.revenue) * 100).toFixed(1) : 0}%
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-border font-bold">
                    <td className="pt-3">Разом</td>
                    <td className="pt-3 text-right">{completedOrders.length}</td>
                    <td className="pt-3 text-right">{totalRevenue.toFixed(2)} грн</td>
                    <td className="pt-3 text-right text-accent">{totalTechPay.toFixed(2)} грн</td>
                    <td className="pt-3 text-right">{totalRevenue > 0 ? ((totalTechPay / totalRevenue) * 100).toFixed(1) : 0}%</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Chart */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <BarChart2 className="w-4 h-4" /> Динаміка за 6 місяців
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={monthlyChartData} barCategoryGap="30%">
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v) => `${v} грн`} />
              <Bar dataKey="Виручка" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Техніки" fill="hsl(var(--accent))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}