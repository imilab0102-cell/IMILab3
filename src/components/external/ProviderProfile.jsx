import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ArrowLeft, Plus, Trash2, Pencil, FlaskConical, User, Phone, Mail } from 'lucide-react';
import { format, parseISO } from 'date-fns';

const PAYMENT_STATUS_STYLES = {
  'Оплачено': 'bg-emerald-100 text-emerald-700',
  'Частково': 'bg-amber-100 text-amber-700',
  'Борг': 'bg-red-100 text-red-700',
};
const STATUS_STYLES = {
  'В роботі': 'bg-blue-100 text-blue-700',
  'Готово': 'bg-emerald-100 text-emerald-700',
  'Відмінено': 'bg-gray-100 text-gray-500',
};

const emptyOrder = {
  order_date: format(new Date(), 'yyyy-MM-dd'),
  patient_name: '', clinic_name: '', notes: '',
  items: [], total_amount: 0,
  payment_status: 'Борг', status: 'В роботі',
};

export default function ProviderProfile({ provider, onBack }) {
  const [orderOpen, setOrderOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState(null);
  const [form, setForm] = useState(emptyOrder);
  const [selectedService, setSelectedService] = useState('');
  const [selectedPriceItem, setSelectedPriceItem] = useState('');
  const [qty, setQty] = useState(1);
  const [serviceOpen, setServiceOpen] = useState(false);
  const [newServiceName, setNewServiceName] = useState('');
  const [newServicePrice, setNewServicePrice] = useState('');
  const qc = useQueryClient();

  const { data: priceItems = [] } = useQuery({
    queryKey: ['priceItems'],
    queryFn: () => base44.entities.PriceItem.list(),
  });

  const { data: orders = [] } = useQuery({
    queryKey: ['externalLabOrders', provider.id],
    queryFn: () => base44.entities.ExternalLabOrder.filter({ provider_id: provider.id }, '-order_date'),
  });

  const { data: providerData } = useQuery({
    queryKey: ['externalProviders', provider.id],
    queryFn: () => base44.entities.ExternalProvider.list(),
    select: (data) => data.find(p => p.id === provider.id) || provider,
  });

  const currentProvider = providerData || provider;
  const services = currentProvider.services || [];

  const updateProviderMutation = useMutation({
    mutationFn: (data) => base44.entities.ExternalProvider.update(provider.id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['externalProviders'] }),
  });

  const saveOrderMutation = useMutation({
    mutationFn: (data) => editingOrder
      ? base44.entities.ExternalLabOrder.update(editingOrder.id, data)
      : base44.entities.ExternalLabOrder.create({ ...data, provider_id: provider.id, lab_name: provider.name }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['externalLabOrders', provider.id] });
      qc.invalidateQueries({ queryKey: ['externalLabOrders'] });
      closeOrder();
    },
  });

  const deleteOrderMutation = useMutation({
    mutationFn: (id) => base44.entities.ExternalLabOrder.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['externalLabOrders', provider.id] });
      qc.invalidateQueries({ queryKey: ['externalLabOrders'] });
    },
  });

  const closeOrder = () => { setOrderOpen(false); setEditingOrder(null); setForm(emptyOrder); setSelectedService(''); setSelectedPriceItem(''); setQty(1); };

  const openEditOrder = (order) => {
    setEditingOrder(order);
    setForm({
      order_date: order.order_date || format(new Date(), 'yyyy-MM-dd'),
      notes: order.notes || '',
      items: order.items || [],
      total_amount: order.total_amount || 0,
      payment_status: order.payment_status || 'Борг',
      status: order.status || 'В роботі',
    });
    setOrderOpen(true);
  };

  const addServiceToProvider = () => {
    if (!newServiceName.trim()) return;
    const updated = [...services, { service_name: newServiceName.trim(), price: Number(newServicePrice) || 0 }];
    updateProviderMutation.mutate({ ...currentProvider, services: updated });
    setNewServiceName('');
    setNewServicePrice('');
    setServiceOpen(false);
  };

  const removeProviderService = (idx) => {
    const updated = services.filter((_, i) => i !== idx);
    updateProviderMutation.mutate({ ...currentProvider, services: updated });
  };

  const addItemFromService = () => {
    const svc = services.find((_, i) => String(i) === selectedService);
    if (!svc) return;
    const newItem = { service_name: svc.service_name, quantity: qty, unit_price: svc.price, total: svc.price * qty };
    const newItems = [...form.items, newItem];
    setForm({ ...form, items: newItems, total_amount: newItems.reduce((s, i) => s + i.total, 0) });
    setSelectedService('');
    setQty(1);
  };

  const addItemFromPriceList = () => {
    const pi = priceItems.find(p => p.id === selectedPriceItem);
    if (!pi) return;
    const newItem = { price_item_id: pi.id, service_name: pi.name, quantity: qty, unit_price: pi.technician_pay || pi.client_price || 0, total: (pi.technician_pay || pi.client_price || 0) * qty };
    const newItems = [...form.items, newItem];
    setForm({ ...form, items: newItems, total_amount: newItems.reduce((s, i) => s + i.total, 0) });
    setSelectedPriceItem('');
    setQty(1);
  };

  const removeItem = (idx) => {
    const newItems = form.items.filter((_, i) => i !== idx);
    setForm({ ...form, items: newItems, total_amount: newItems.reduce((s, i) => s + i.total, 0) });
  };

  const totalDebt = orders.filter(o => o.payment_status === 'Борг').reduce((s, o) => s + (o.total_amount || 0), 0);
  const totalSpent = orders.reduce((s, o) => s + (o.total_amount || 0), 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={onBack}><ArrowLeft className="w-5 h-5" /></Button>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
            {currentProvider.type === 'Лабораторія' ? <FlaskConical className="w-5 h-5" /> : <User className="w-5 h-5" />}
          </div>
          <div>
            <h1 className="text-2xl font-bold">{currentProvider.name}</h1>
            <Badge variant="secondary">{currentProvider.type}</Badge>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Info + Services */}
        <div className="space-y-4">
          {/* Contact info */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground font-medium">Контакти</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {currentProvider.phone && (
                <div className="flex items-center gap-2 text-sm"><Phone className="w-4 h-4 text-muted-foreground" /> {currentProvider.phone}</div>
              )}
              {currentProvider.email && (
                <div className="flex items-center gap-2 text-sm"><Mail className="w-4 h-4 text-muted-foreground" /> {currentProvider.email}</div>
              )}
              {currentProvider.notes && (
                <p className="text-sm text-muted-foreground border-t pt-2 mt-2">{currentProvider.notes}</p>
              )}
              {!currentProvider.phone && !currentProvider.email && !currentProvider.notes && (
                <p className="text-sm text-muted-foreground">Контакти не вказані</p>
              )}
            </CardContent>
          </Card>

          {/* Services */}
          <Card>
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <CardTitle className="text-sm text-muted-foreground font-medium">Послуги</CardTitle>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setServiceOpen(true)}>
                <Plus className="w-4 h-4" />
              </Button>
            </CardHeader>
            <CardContent>
              {services.length === 0 ? (
                <p className="text-sm text-muted-foreground">Немає послуг. Додайте послуги, щоб обирати їх при створенні замовлень.</p>
              ) : (
                <div className="space-y-1">
                  {services.map((s, idx) => (
                    <div key={idx} className="flex items-center justify-between py-1.5 border-b last:border-0 group">
                      <div>
                        <p className="text-sm font-medium">{s.service_name}</p>
                        <p className="text-xs text-muted-foreground">{s.price ? `${s.price.toFixed(2)} ₴` : 'Ціна не вказана'}</p>
                      </div>
                      <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive opacity-0 group-hover:opacity-100" onClick={() => removeProviderService(idx)}>
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Stats */}
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Всього замовлень</span>
                <span className="font-semibold">{orders.length}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Загальна сума</span>
                <span className="font-semibold">{totalSpent.toFixed(2)} ₴</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Борг</span>
                <span className={`font-semibold ${totalDebt > 0 ? 'text-red-600' : 'text-emerald-600'}`}>{totalDebt.toFixed(2)} ₴</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right: Orders */}
        <div className="lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold">Замовлення</h2>
            <Button size="sm" onClick={() => setOrderOpen(true)}><Plus className="w-4 h-4 mr-1" /> Нове замовлення</Button>
          </div>
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead>Дата</TableHead>
                      <TableHead>Поз.</TableHead>
                      <TableHead className="text-right">Сума</TableHead>
                      <TableHead>Оплата</TableHead>
                      <TableHead>Статус</TableHead>
                      <TableHead className="w-16"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orders.length === 0 ? (
                      <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-10">Немає замовлень</TableCell></TableRow>
                    ) : (
                      orders.map(order => (
                        <TableRow key={order.id} className="group">
                          <TableCell className="text-sm">{order.order_date ? format(parseISO(order.order_date), 'dd.MM.yyyy') : '—'}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{(order.items || []).length} поз.</TableCell>
                          <TableCell className="text-right font-semibold text-sm">{(order.total_amount || 0).toFixed(2)} ₴</TableCell>
                          <TableCell><Badge className={PAYMENT_STATUS_STYLES[order.payment_status] || PAYMENT_STATUS_STYLES['Борг']}>{order.payment_status || 'Борг'}</Badge></TableCell>
                          <TableCell><Badge className={STATUS_STYLES[order.status] || STATUS_STYLES['В роботі']}>{order.status || 'В роботі'}</Badge></TableCell>
                          <TableCell>
                            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditOrder(order)}><Pencil className="w-3.5 h-3.5" /></Button>
                              <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteOrderMutation.mutate(order.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Add Service Dialog */}
      <Dialog open={serviceOpen} onOpenChange={setServiceOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Додати послугу</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Назва послуги *</Label>
              <Input value={newServiceName} onChange={e => setNewServiceName(e.target.value)} placeholder="Наприклад: Металокераміка" autoFocus />
            </div>
            <div>
              <Label>Ціна (₴)</Label>
              <Input type="number" min="0" step="0.01" value={newServicePrice} onChange={e => setNewServicePrice(e.target.value)} placeholder="0.00" />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setServiceOpen(false)}>Скасувати</Button>
              <Button onClick={addServiceToProvider} disabled={!newServiceName.trim()}>Додати</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Order Dialog */}
      <Dialog open={orderOpen} onOpenChange={(v) => { if (!v) closeOrder(); else setOrderOpen(true); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingOrder ? 'Редагувати замовлення' : `Нове замовлення — ${provider.name}`}</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); saveOrderMutation.mutate(form); }} className="space-y-4">
            <div>
              <Label>Дата *</Label>
              <Input type="date" value={form.order_date} onChange={e => setForm({ ...form, order_date: e.target.value })} required />
            </div>

            {/* Add services */}
            <div className="border rounded-lg p-4 space-y-3 bg-muted/30">
              <p className="text-sm font-medium">Додати послугу</p>

              {/* From provider's own services */}
              {services.length > 0 && (
                <div className="flex gap-2 flex-wrap items-end">
                  <div className="flex-1 min-w-48">
                    <Label className="text-xs">Послуги техніка / лабораторії</Label>
                    <Select value={selectedService} onValueChange={setSelectedService}>
                      <SelectTrigger><SelectValue placeholder="Оберіть послугу" /></SelectTrigger>
                      <SelectContent>
                        {services.map((s, i) => (
                          <SelectItem key={i} value={String(i)}>{s.service_name} — {s.price} ₴</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="w-20">
                    <Label className="text-xs">К-сть</Label>
                    <Input type="number" min="1" value={qty} onChange={e => setQty(Number(e.target.value))} />
                  </div>
                  <Button type="button" size="sm" onClick={addItemFromService} disabled={!selectedService}>
                    <Plus className="w-4 h-4 mr-1" /> Додати
                  </Button>
                </div>
              )}

              {/* From global price list */}
              <div className="flex gap-2 flex-wrap items-end border-t pt-3">
                <div className="flex-1 min-w-48">
                  <Label className="text-xs">З загального прайс-листа</Label>
                  <Select value={selectedPriceItem} onValueChange={setSelectedPriceItem}>
                    <SelectTrigger><SelectValue placeholder="Оберіть послугу" /></SelectTrigger>
                    <SelectContent>
                      {priceItems.map(p => (
                        <SelectItem key={p.id} value={p.id}>{p.name} — {p.technician_pay || p.client_price} ₴</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="w-20">
                  <Label className="text-xs">К-сть</Label>
                  <Input type="number" min="1" value={qty} onChange={e => setQty(Number(e.target.value))} />
                </div>
                <Button type="button" size="sm" variant="outline" onClick={addItemFromPriceList} disabled={!selectedPriceItem}>
                  <Plus className="w-4 h-4 mr-1" /> Додати
                </Button>
              </div>

              {form.items.length > 0 && (
                <table className="w-full text-sm mt-2">
                  <thead>
                    <tr className="text-muted-foreground text-xs border-b">
                      <th className="text-left pb-1">Послуга</th>
                      <th className="text-right pb-1">К-сть</th>
                      <th className="text-right pb-1">Ціна</th>
                      <th className="text-right pb-1">Сума</th>
                      <th className="w-8"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {form.items.map((item, idx) => (
                      <tr key={idx} className="border-b last:border-0">
                        <td className="py-1.5">{item.service_name}</td>
                        <td className="py-1.5 text-right">{item.quantity}</td>
                        <td className="py-1.5 text-right">{Number(item.unit_price).toFixed(2)} ₴</td>
                        <td className="py-1.5 text-right font-medium">{Number(item.total).toFixed(2)} ₴</td>
                        <td className="py-1.5 text-right">
                          <Button type="button" variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => removeItem(idx)}>
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                    <tr className="font-bold">
                      <td colSpan={3} className="pt-2 text-right">Разом:</td>
                      <td className="pt-2 text-right">{Number(form.total_amount).toFixed(2)} ₴</td>
                      <td></td>
                    </tr>
                  </tbody>
                </table>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Статус оплати</Label>
                <Select value={form.payment_status} onValueChange={v => setForm({ ...form, payment_status: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Оплачено">Оплачено</SelectItem>
                    <SelectItem value="Частково">Частково</SelectItem>
                    <SelectItem value="Борг">Борг</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Статус</Label>
                <Select value={form.status} onValueChange={v => setForm({ ...form, status: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="В роботі">В роботі</SelectItem>
                    <SelectItem value="Готово">Готово</SelectItem>
                    <SelectItem value="Відмінено">Відмінено</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label>Примітки</Label>
              <Input value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={closeOrder}>Скасувати</Button>
              <Button type="submit" disabled={saveOrderMutation.isPending}>{saveOrderMutation.isPending ? 'Збереження...' : 'Зберегти'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}