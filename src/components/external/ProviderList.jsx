import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Pencil, Trash2, FlaskConical, User, Phone, Mail, ChevronRight, Download } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import { useAuth } from '@/lib/AuthContext';

const emptyForm = { name: '', type: 'Технік', phone: '', email: '', notes: '' };

export default function ProviderList({ onSelect }) {
   const { user } = useAuth();
   const isAdmin = user?.role === 'admin';
   const [open, setOpen] = useState(false);
   const [editing, setEditing] = useState(null);
   const [form, setForm] = useState(emptyForm);
   const qc = useQueryClient();

  const { data: providers = [], isLoading } = useQuery({
    queryKey: ['externalProviders'],
    queryFn: () => base44.entities.ExternalProvider.list(),
  });

  const { data: orders = [] } = useQuery({
    queryKey: ['externalLabOrders'],
    queryFn: () => base44.entities.ExternalLabOrder.list(),
  });

  const saveMutation = useMutation({
    mutationFn: (data) => editing
      ? base44.entities.ExternalProvider.update(editing.id, data)
      : base44.entities.ExternalProvider.create(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['externalProviders'] }); close(); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.ExternalProvider.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['externalProviders'] }),
  });

  const backupMutation = useMutation({
    mutationFn: () => base44.functions.invoke('backupData', {}),
    onSuccess: (response) => {
      const dataStr = JSON.stringify(response.data, null, 2);
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    },
  });

  const close = () => { setOpen(false); setEditing(null); setForm(emptyForm); };

  const openEdit = (p) => {
    setEditing(p);
    setForm({ name: p.name || '', type: p.type || 'Технік', phone: p.phone || '', email: p.email || '', notes: p.notes || '' });
    setOpen(true);
  };

  const getOrderCount = (id) => orders.filter(o => o.provider_id === id).length;
  const getDebt = (id) => orders.filter(o => o.provider_id === id && o.payment_status === 'Борг').reduce((s, o) => s + (o.total_amount || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader title="Зовнішні лабораторії" subtitle={`${providers.length} контактів`} onAdd={() => setOpen(true)} addLabel="Додати" />
        {isAdmin && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => backupMutation.mutate()}
            disabled={backupMutation.isPending}
            className="gap-2"
          >
            <Download className="w-4 h-4" />
            {backupMutation.isPending ? 'Резервна копія...' : 'Резервна копія'}
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading ? (
          Array(3).fill(0).map((_, i) => <div key={i} className="h-32 bg-muted rounded-xl animate-pulse" />)
        ) : providers.length === 0 ? (
          <div className="col-span-full rounded-xl border bg-card p-12 text-center text-muted-foreground">
            Додайте першу лабораторію або техніка
          </div>
        ) : (
          providers.map(p => {
            const debt = getDebt(p.id);
            const count = getOrderCount(p.id);
            return (
              <Card key={p.id} className="hover:shadow-md transition-shadow cursor-pointer group" onClick={() => onSelect(p)}>
                <CardContent className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                        {p.type === 'Лабораторія' ? <FlaskConical className="w-5 h-5" /> : <User className="w-5 h-5" />}
                      </div>
                      <div>
                        <p className="font-semibold leading-tight">{p.name}</p>
                        <Badge variant="secondary" className="text-xs mt-0.5">{p.type}</Badge>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors mt-1" />
                  </div>
                  {p.phone && (
                    <div className="flex items-center gap-1.5 text-sm text-muted-foreground mb-1">
                      <Phone className="w-3.5 h-3.5" /> {p.phone}
                    </div>
                  )}
                  {p.email && (
                    <div className="flex items-center gap-1.5 text-sm text-muted-foreground mb-1">
                      <Mail className="w-3.5 h-3.5" /> {p.email}
                    </div>
                  )}
                  <div className="flex items-center justify-between mt-3 pt-3 border-t">
                    <span className="text-xs text-muted-foreground">{count} замовлень</span>
                    {debt > 0 && <span className="text-xs font-semibold text-red-600">Борг: {debt.toFixed(0)} ₴</span>}
                  </div>
                  <div className="flex gap-1 mt-2 opacity-0 group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(p)}><Pencil className="w-3.5 h-3.5" /></Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteMutation.mutate(p.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      <Dialog open={open} onOpenChange={(v) => { if (!v) close(); else setOpen(true); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Редагувати' : 'Новий контакт'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(form); }} className="space-y-4">
            <div>
              <Label>Тип</Label>
              <Select value={form.type} onValueChange={v => setForm({ ...form, type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Технік">Технік</SelectItem>
                  <SelectItem value="Лабораторія">Лабораторія</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Назва / ПІБ *</Label>
              <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Телефон</Label>
                <Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div>
                <Label>Email</Label>
                <Input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
              </div>
            </div>
            <div>
              <Label>Примітки</Label>
              <Input value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={close}>Скасувати</Button>
              <Button type="submit" disabled={saveMutation.isPending}>{saveMutation.isPending ? 'Збереження...' : 'Зберегти'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}