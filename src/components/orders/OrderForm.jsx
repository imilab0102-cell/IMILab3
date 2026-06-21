import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { VITA_COLORS } from '@/lib/constants';
import ToothChart from './ToothChart';
import FileUploader from './FileUploader';
import { format } from 'date-fns';
import { Plus, FileText, Trash2, StickyNote, DollarSign, Tag, Save, Printer, Send, X, Copy, RotateCcw } from 'lucide-react';

const TOOTH_TYPE_COLORS = [
  { label: 'К', title: 'Коронка', color: '#3b82f6' },
  { label: 'КМ', title: 'Коронка металева', color: '#6366f1' },
  { label: 'КК', title: 'Коронка керамічна', color: '#8b5cf6' },
  { label: 'Вк', title: 'Вкладка', color: '#f59e0b' },
  { label: 'Нк', title: 'Накладка', color: '#f97316' },
  { label: 'Фн', title: 'Фанір', color: '#ef4444' },
  { label: 'Мс', title: 'Міст', color: '#ec4899' },
  { label: 'КВ', title: 'Керамічна вкладка', color: '#06b6d4' },
];

export default function OrderForm({ order, onSubmit, onCancel, isSubmitting }) {
  const defaultForm = {
    creation_date: format(new Date(), 'yyyy-MM-dd'),
    due_date: '',
    clinic_id: '',
    doctor_id: '',
    patient_name: '',
    patient_age: '',
    patient_gender: '',
    tooth_color: '',
    technician_id: '',
    status: 'Новий',
    payment_status: 'Борг',
    notes: '',
    items: [],
    file_urls: [],
    selected_teeth: [],
    expenses: '',
    discount: '',
  };

  const [form, setForm] = useState(() => ({
    ...defaultForm,
    ...(order || {}),
    selected_teeth: (order?.selected_teeth) || [],
  }));

  const [selectedTypeColor, setSelectedTypeColor] = useState(TOOTH_TYPE_COLORS[0]);
  const [selectedPriceItemId, setSelectedPriceItemId] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [teethColors, setTeethColors] = useState({});

  const { data: clinics = [], isLoading: clinicsLoading } = useQuery({ queryKey: ['clinics'], queryFn: () => base44.entities.Clinic.list() });
  const { data: allDoctors = [], isLoading: doctorsLoading } = useQuery({ queryKey: ['doctors'], queryFn: () => base44.entities.Doctor.list() });
  const { data: technicians = [], isLoading: techniciansLoading } = useQuery({ queryKey: ['technicians'], queryFn: () => base44.entities.Technician.list() });
  const { data: priceItems = [], isLoading: priceItemsLoading } = useQuery({ queryKey: ['priceItems'], queryFn: () => base44.entities.PriceItem.list() });
  const { data: serviceCosts = [], isLoading: serviceCostsLoading } = useQuery({ queryKey: ['serviceCosts'], queryFn: () => base44.entities.ServiceCost.list() });
  const { data: orderTemplates = [], isLoading: templatesLoading } = useQuery({ queryKey: ['orderTemplates'], queryFn: () => base44.entities.OrderTemplate.list() });

  const isDataLoading = clinicsLoading || doctorsLoading || techniciansLoading || priceItemsLoading || serviceCostsLoading || templatesLoading;

  const filteredDoctors = form.clinic_id
    ? allDoctors.filter(d => d.clinic_id === form.clinic_id)
    : allDoctors;

  const selectedDoctor = allDoctors.find(d => d.id === form.doctor_id);
  const doctorDiscount = selectedDoctor?.discount_percent || 0;

  const categories = [...new Set(priceItems.map(p => p?.category).filter(Boolean))].sort();
  const filteredPriceItems = selectedCategory
    ? priceItems.filter(p => p && p.category === selectedCategory)
    : priceItems;

  useEffect(() => {
    if (form.clinic_id && form.doctor_id) {
      const doc = allDoctors.find(d => d.id === form.doctor_id);
      if (doc && doc.clinic_id !== form.clinic_id) {
        setForm(f => ({ ...f, doctor_id: '' }));
      }
    }
  }, [form.clinic_id]);

  // Items management
  const addItem = () => {
    setForm(f => ({
      ...f,
      items: [...f.items, { price_item_id: '', service_name: '', teeth_numbers: '', quantity: 1, unit_price: 0, technician_pay: 0, total: 0 }]
    }));
  };

  const removeItem = (index) => {
    setForm(f => ({ ...f, items: f.items.filter((_, i) => i !== index) }));
  };

  const updateItem = (index, field, value) => {
    const updated = [...form.items];
    updated[index] = { ...updated[index], [field]: value };
    if (field === 'price_item_id') {
      const pi = priceItems.find(p => p.id === value);
      if (pi) {
        const discountedPrice = pi.client_price * (1 - (doctorDiscount || 0) / 100);
        updated[index].service_name = pi.name;
        updated[index].category = pi.category || '';
        updated[index].unit_price = Math.round(discountedPrice * 100) / 100;
        updated[index].technician_pay = pi.technician_pay || 0;

        // Автоматично підтягаємо витрати з калькулятора
        const cost = serviceCosts.find(c => c.price_item_id === value);
        if (cost) {
          updated[index].service_cost = cost;
          updated[index].cost_info = {
            material_costs: cost.material_costs || 0,
            technician_pay_total: cost.technician_pay || 0,
            fixed_costs: cost.fixed_costs || 0,
            total_cost: cost.total_cost || 0,
            net_profit: cost.net_profit || 0,
            profitability: cost.profitability_percent || 0,
          };
        }
      }
    }
    if (['quantity', 'unit_price', 'price_item_id'].includes(field)) {
      updated[index].total = (updated[index].quantity || 0) * (updated[index].unit_price || 0);
    }
    setForm(f => ({ ...f, items: updated }));
  };

  const subtotal = form.items.reduce((s, i) => s + (i.total || 0), 0);
  // Doctor discount applied per-item already; manual discount field is extra adjustment
  const manualDiscountVal = form.discount ? parseFloat(form.discount) : 0;
  // Positive = surcharge, Negative = extra discount
  const manualDiscountAmount = isNaN(manualDiscountVal) ? 0 : subtotal * manualDiscountVal / 100;
  const finalTotal = subtotal + manualDiscountAmount;

  const handleSubmit = (e) => {
    e.preventDefault();
    const clinic = clinics.find(c => c.id === form.clinic_id);
    const doctor = allDoctors.find(d => d.id === form.doctor_id);
    const technician = technicians.find(t => t.id === form.technician_id);
    const totalAmount = finalTotal;
    const techPay = form.items.reduce((s, i) => s + ((i.technician_pay || 0) * (i.quantity || 0)), 0);
    onSubmit({
      ...form,
      clinic_name: clinic?.name || '',
      doctor_name: doctor?.full_name || '',
      doctor_discount: doctorDiscount,
      technician_name: technician?.full_name || '',
      total_amount: totalAmount,
      technician_total_pay: techPay,
      patient_age: form.patient_age ? Number(form.patient_age) : null,
    });
  };

  const selectedClinic = clinics.find(c => c.id === form.clinic_id);

  if (isDataLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-4 border-muted border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col lg:flex-row gap-0 min-h-[600px]">
      {/* ===== LEFT PANEL ===== */}
      <div className="flex-1 bg-white p-5 space-y-4 border-r border-gray-100">

        {/* Clinic / Doctor / Technician / Patient row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="relative">
            <label className="absolute -top-2 left-2 text-[10px] text-blue-500 bg-white px-1 z-10 font-medium">Оберіть клініку</label>
            <Select value={form.clinic_id} onValueChange={v => setForm({ ...form, clinic_id: v })}>
              <SelectTrigger className="h-10 border-gray-300 text-sm rounded-sm">
                <SelectValue placeholder="Клінік не знайдено" />
              </SelectTrigger>
              <SelectContent>
                {clinics.length === 0 && <SelectItem value="_none" disabled>Клінік не знайдено</SelectItem>}
                {clinics.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="relative">
            <label className="absolute -top-2 left-2 text-[10px] text-blue-500 bg-white px-1 z-10 font-medium">Оберіть лікаря</label>
            <Select value={form.doctor_id} onValueChange={v => setForm({ ...form, doctor_id: v })}>
              <SelectTrigger className="h-10 border-gray-300 text-sm rounded-sm">
                <SelectValue placeholder="N/A" />
              </SelectTrigger>
              <SelectContent>
                {filteredDoctors.map(d => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.full_name} {d.discount_percent > 0 ? `(−${d.discount_percent}%)` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="relative">
            <label className="absolute -top-2 left-2 text-[10px] text-blue-500 bg-white px-1 z-10 font-medium">Оберіть техніка</label>
            <Select value={form.technician_id} onValueChange={v => setForm({ ...form, technician_id: v })}>
              <SelectTrigger className="h-10 border-gray-300 text-sm rounded-sm">
                <SelectValue placeholder="Не вказано" />
              </SelectTrigger>
              <SelectContent>
                {technicians.map(t => (
                  <SelectItem key={t.id} value={t.id}>{t.full_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="relative">
            <Input
              value={form.patient_name}
              onChange={e => setForm({ ...form, patient_name: e.target.value })}
              placeholder="Прізвище та ім'я пацієнта"
              className="h-10 border-gray-300 text-sm rounded-sm"
            />
          </div>
        </div>

        {/* Tooth type selector */}
         <div className="flex items-center gap-2 flex-wrap">
           <span className="text-xs font-semibold text-blue-600">Оберіть тип зуба</span>
           <div className="flex items-center gap-1.5 flex-wrap">
             {TOOTH_TYPE_COLORS.map(tc => (
               <button
                 key={tc.label}
                 type="button"
                 onClick={() => setSelectedTypeColor(tc)}
                 title={tc.title}
                 className="w-7 h-7 rounded-full text-white text-[10px] font-bold flex items-center justify-center transition-all duration-150 shadow-sm"
                 style={{
                   backgroundColor: tc.color,
                   opacity: selectedTypeColor.label === tc.label ? 1 : 0.55,
                   transform: selectedTypeColor.label === tc.label ? 'scale(1.15)' : 'scale(1)',
                   outline: selectedTypeColor.label === tc.label ? `2px solid ${tc.color}` : 'none',
                   outlineOffset: '2px',
                 }}
               >
                 {tc.label}
               </button>
             ))}
           </div>
           <button
             type="button"
             className="ml-auto text-xs text-blue-500 hover:text-blue-700 flex items-center gap-1"
             onClick={() => setForm(f => ({ ...f, selected_teeth: [] }))}
           >
             <RotateCcw className="w-3 h-3" /> Очистити
           </button>
           <div className="flex items-center gap-1 text-xs text-blue-500">
             <span className="w-3 h-3 rounded-full inline-block" style={{ backgroundColor: selectedTypeColor.color }} />
             {selectedTypeColor.title}
           </div>
         </div>

        {/* Tooth Chart */}
        <div className="border border-gray-200 rounded-md py-3 px-2 bg-gray-50/60 flex items-center justify-center">
          <ToothChart
            selectedTeeth={form.selected_teeth || []}
            teethColors={teethColors}
            onChange={(teeth) => {
              setForm(f => {
                const newTeeth = teeth;
                // If a tooth type is selected and a new tooth was added, auto-add work line
                if (newTeeth.length > (f.selected_teeth || []).length) {
                  const addedTooth = newTeeth.find(t => !(f.selected_teeth || []).includes(t));
                  // Store color for this tooth
                  setTeethColors(prev => ({ ...prev, [addedTooth]: selectedTypeColor }));
                  const template = orderTemplates.find(t => t.color_label === selectedTypeColor.label);
                  if (template && addedTooth && template.price_per_unit) {
                    const basePrice = template.price_per_unit;
                    const discountedPrice = basePrice * (1 - (doctorDiscount || 0) / 100);
                    const newItem = {
                      price_item_id: '',
                      service_name: selectedTypeColor.title,
                      category: '',
                      teeth_numbers: String(addedTooth),
                      quantity: 1,
                      unit_price: Math.round(discountedPrice * 100) / 100,
                      technician_pay: 0,
                      total: Math.round(discountedPrice * 100) / 100,
                    };
                    return { ...f, selected_teeth: newTeeth, items: [...f.items, newItem] };
                  }
                } else if (newTeeth.length < (f.selected_teeth || []).length) {
                  // Remove color when tooth is deselected
                  const removedTooth = (f.selected_teeth || []).find(t => !newTeeth.includes(t));
                  setTeethColors(prev => {
                    const newColors = { ...prev };
                    delete newColors[removedTooth];
                    return newColors;
                  });
                }
                return { ...f, selected_teeth: newTeeth };
              });
            }}
            color={selectedTypeColor.color}
          />
        </div>

        {/* Work selector + add button */}
        <div className="space-y-2">
          {/* Category filter */}
          {categories.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedCategory('')}
                className={`px-3 py-1.5 rounded-sm text-xs font-medium transition-colors ${
                  selectedCategory === ''
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Все
              </button>
              {categories.map(cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-sm text-xs font-medium transition-colors ${
                    selectedCategory === cat
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
          
          {/* Service selector */}
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <Select
                value={selectedPriceItemId}
                onValueChange={v => {
                  setSelectedPriceItemId(v);
                }}
              >
                <SelectTrigger className="h-10 border-gray-300 text-sm rounded-sm bg-white">
                  <SelectValue placeholder="Оберіть послугу" />
                </SelectTrigger>
                <SelectContent>
                   {filteredPriceItems && filteredPriceItems.filter(p => p && p.id && p.name).map(p => (
                     <SelectItem key={p.id} value={p.id}>{p.name} — {p.client_price || 0} грн</SelectItem>
                   ))}
                 </SelectContent>
              </Select>
            </div>
            <button
              type="button"
              onClick={() => {
                if (selectedPriceItemId) {
                  const pi = priceItems.find(p => p.id === selectedPriceItemId);
                  if (pi) {
                    const discountedPrice = pi.client_price * (1 - (doctorDiscount || 0) / 100);
                    const newItem = {
                      price_item_id: pi.id,
                      service_name: pi.name,
                      category: pi.category || '',
                      teeth_numbers: '',
                      quantity: 1,
                      unit_price: Math.round(discountedPrice * 100) / 100,
                      technician_pay: pi.technician_pay || 0,
                      total: Math.round(discountedPrice * 100) / 100,
                    };
                    setForm(f => ({ ...f, items: [...f.items, newItem] }));
                  }
                }
              }}
              disabled={!selectedPriceItemId}
              className="h-10 px-3 rounded-sm bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white flex items-center justify-center transition-colors font-medium text-sm"
              title="Додати обрану послугу"
            >
              <Plus className="w-4 h-4 mr-1" /> Додати
            </button>
          </div>
        </div>

        {/* Items list */}
        {form.items.length > 0 && (
          <div className="space-y-1.5">
            {form.items.map((item, idx) => (
              <div key={idx} className="border border-gray-200 rounded-sm p-2 bg-white flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <div className="flex-1 text-sm font-medium text-gray-700 truncate">
                    {item.service_name || <span className="text-gray-400 italic">Послуга не обрана</span>}
                  </div>
                  <button type="button" onClick={() => removeItem(idx)} className="text-red-400 hover:text-red-600">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  <div>
                    <span className="text-[9px] text-gray-400">Зуби</span>
                    <Input
                      value={item.teeth_numbers}
                      onChange={e => updateItem(idx, 'teeth_numbers', e.target.value)}
                      className="h-7 text-xs border-gray-200 rounded-sm px-1.5"
                      placeholder="11,12"
                    />
                  </div>
                  <div>
                    <span className="text-[9px] text-gray-400">К-ть</span>
                    <Input
                      type="number" min="1"
                      value={item.quantity}
                      onChange={e => updateItem(idx, 'quantity', Number(e.target.value))}
                      className="h-7 text-xs border-gray-200 rounded-sm px-1.5"
                    />
                  </div>
                  <div>
                    <span className="text-[9px] text-gray-400">Ціна</span>
                    <Input
                      type="number" min="0" step="0.01"
                      value={item.unit_price}
                      onChange={e => updateItem(idx, 'unit_price', Number(e.target.value))}
                      className="h-7 text-xs border-gray-200 rounded-sm px-1.5"
                    />
                  </div>
                  <div>
                    <span className="text-[9px] text-gray-400">Сума</span>
                    <Input
                      value={item.total?.toFixed(2)}
                      disabled
                      className="h-7 text-xs bg-gray-50 font-semibold border-gray-200 rounded-sm px-1.5"
                    />
                  </div>
                </div>
                {/* Показуємо витрати якщо вони є */}
                {item.cost_info && (
                  <div className="text-[9px] text-gray-500 border-t border-gray-100 pt-1 space-y-0.5">
                    <div className="flex justify-between">
                      <span>Матеріали:</span>
                      <span className="font-medium">{item.cost_info.material_costs?.toFixed(0)} грн</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Сумарна ЗП:</span>
                      <span className="font-medium">{item.cost_info.technician_pay_total?.toFixed(0)} грн</span>
                    </div>
                    <div className="flex justify-between text-amber-600">
                      <span>Собівартість:</span>
                      <span className="font-semibold">{item.cost_info.total_cost?.toFixed(0)} грн</span>
                    </div>
                    <div className="flex justify-between text-emerald-600">
                      <span>Чистий прибуток:</span>
                      <span className="font-semibold">+{item.cost_info.net_profit?.toFixed(0)} грн ({item.cost_info.profitability?.toFixed(1)}%)</span>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Payment status */}
        <div className="relative">
          <label className="absolute -top-2 left-2 text-[10px] text-blue-500 bg-white px-1 z-10 font-medium">Статус оплати</label>
          <Select value={form.payment_status || 'Борг'} onValueChange={v => setForm({ ...form, payment_status: v })}>
            <SelectTrigger className="h-10 border-gray-300 text-sm rounded-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Оплачено">✅ Оплачено</SelectItem>
              <SelectItem value="Частково">🟡 Частково</SelectItem>
              <SelectItem value="Борг">🔴 Борг</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Expenses + Discount */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="relative flex items-center border border-gray-300 rounded-sm h-10 px-3 gap-2 bg-white">
            <DollarSign className="w-4 h-4 text-gray-400 shrink-0" />
            <Input
              value={form.expenses}
              onChange={e => setForm({ ...form, expenses: e.target.value })}
              placeholder="Витрати"
              className="border-0 h-8 p-0 text-sm focus-visible:ring-0 bg-transparent"
            />
          </div>
          <div className="relative flex items-center border border-gray-300 rounded-sm h-10 px-3 gap-2 bg-white">
            <Tag className="w-4 h-4 text-gray-400 shrink-0" />
            <Input
              value={form.discount}
              onChange={e => setForm({ ...form, discount: e.target.value })}
              placeholder="ЗНИЖКА (-) / НАДБАВКА (+) (% АБО СУМА)"
              className="border-0 h-8 p-0 text-xs focus-visible:ring-0 bg-transparent"
            />
          </div>
        </div>

        {/* Notes */}
        <div className="relative flex items-start border border-gray-300 rounded-sm min-h-[40px] px-3 py-2 gap-2 bg-white">
          <StickyNote className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" />
          <Textarea
            value={form.notes}
            onChange={e => setForm({ ...form, notes: e.target.value })}
            placeholder="Замітки до роботи"
            rows={2}
            className="border-0 p-0 text-sm focus-visible:ring-0 resize-none bg-transparent flex-1 min-h-0"
          />
          <button type="button" className="shrink-0 w-7 h-7 rounded-sm bg-blue-100 hover:bg-blue-200 text-blue-500 flex items-center justify-center">
            <FileText className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Files */}
        <FileUploader
          files={form.file_urls || []}
          onChange={file_urls => setForm({ ...form, file_urls })}
        />

        {/* Dates */}
        <div className="grid grid-cols-2 gap-3">
          <div className="relative">
            <label className="absolute -top-2 left-2 text-[10px] text-blue-500 bg-white px-1 z-10 font-medium">Дата створення</label>
            <Input type="date" value={form.creation_date} onChange={e => setForm({ ...form, creation_date: e.target.value })} className="h-10 border-gray-300 rounded-sm text-sm" />
          </div>
          <div className="relative">
            <label className="absolute -top-2 left-2 text-[10px] text-blue-500 bg-white px-1 z-10 font-medium">Дата здачі *</label>
            <Input type="date" value={form.due_date} onChange={e => setForm({ ...form, due_date: e.target.value })} required className="h-10 border-gray-300 rounded-sm text-sm" />
          </div>
        </div>
      </div>

      {/* ===== RIGHT PANEL — Invoice Summary ===== */}
      <div className="hidden lg:flex w-full lg:w-64 xl:w-72 bg-gray-50 border-t lg:border-t-0 lg:border-l border-gray-200 flex-col">
        {/* Header */}
        <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-200">
          <FileText className="w-4 h-4 text-gray-500" />
          <span className="text-sm font-semibold text-gray-700 uppercase tracking-wide">Підсумок інвойсу</span>
        </div>

        {/* Items summary */}
        <div className="flex-1 p-4 space-y-2 overflow-y-auto">
          {form.items.length === 0 && (
            <p className="text-xs text-gray-400 text-center py-8">Додайте послуги до наряду</p>
          )}
          {form.items.map((item, idx) => (
            <div key={idx} className="flex justify-between items-start text-xs">
              <span className="text-gray-600 flex-1 mr-2 leading-tight">{item.service_name || '—'} ×{item.quantity}</span>
              <span className="font-semibold text-gray-800 whitespace-nowrap">{(item.total || 0).toFixed(2)} грн</span>
            </div>
          ))}
        </div>

        {/* Totals */}
        <div className="border-t border-gray-200 px-4 py-3 space-y-2">
          <div className="flex justify-between text-xs text-gray-500">
            <span>Проміжний підсумок:</span>
            <span className="font-medium text-gray-700">₴ {subtotal.toFixed(2)}</span>
          </div>
          {doctorDiscount > 0 && subtotal > 0 && (
            <div className="flex justify-between text-xs">
              <span className="text-amber-500">Знижка лікаря ({doctorDiscount}%):</span>
              <span className="text-amber-600 font-medium">−₴ {(subtotal * doctorDiscount / 100 / (1 - doctorDiscount / 100)).toFixed(2)}</span>
            </div>
          )}
          {form.discount && !isNaN(parseFloat(form.discount)) && parseFloat(form.discount) !== 0 && (
            <div className="flex justify-between text-xs">
              <span className={manualDiscountAmount >= 0 ? 'text-blue-500' : 'text-red-500'}>
                {manualDiscountAmount >= 0 ? `Надбавка (+${form.discount}%):` : `Знижка (${form.discount}%):`}
              </span>
              <span className={`font-medium ${manualDiscountAmount >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                {manualDiscountAmount >= 0 ? '+' : ''}₴ {manualDiscountAmount.toFixed(2)}
              </span>
            </div>
          )}
          <div className="flex justify-between text-sm font-bold pt-1 border-t border-gray-200">
            <span>ЗАГАЛОМ:</span>
            <span className="text-gray-900">₴ {finalTotal.toFixed(2)}</span>
          </div>
        </div>

        {/* Action buttons */}
        <div className="border-t border-gray-200 px-4 py-3">
          <div className="flex justify-between items-center">
            <div className="flex gap-1">
              <button type="button" title="Очистити форму" className="w-8 h-8 rounded-sm border border-gray-200 bg-white hover:bg-gray-100 flex items-center justify-center text-gray-400">
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button type="button" title="Копіювати" className="w-8 h-8 rounded-sm border border-gray-200 bg-white hover:bg-gray-100 flex items-center justify-center text-gray-400">
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button type="button" title="Архів" className="w-8 h-8 rounded-sm border border-gray-200 bg-white hover:bg-gray-100 flex items-center justify-center text-gray-400">
                <FileText className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex gap-1">
              <button
                type="submit"
                disabled={isSubmitting}
                title="Зберегти"
                className="w-8 h-8 rounded-sm bg-blue-600 hover:bg-blue-700 disabled:opacity-60 flex items-center justify-center text-white"
              >
                <Save className="w-3.5 h-3.5" />
              </button>
              <button type="button" title="Друк PDF" className="w-8 h-8 rounded-sm bg-blue-500 hover:bg-blue-600 flex items-center justify-center text-white">
                <Printer className="w-3.5 h-3.5" />
              </button>
              <button type="button" title="Надіслати" className="w-8 h-8 rounded-sm bg-blue-400 hover:bg-blue-500 flex items-center justify-center text-white">
                <Send className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={onCancel} title="Закрити" className="w-8 h-8 rounded-sm bg-red-500 hover:bg-red-600 flex items-center justify-center text-white">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}