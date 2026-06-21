import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { UserRound, Phone, Building2, Percent, Pencil, Trash2 } from 'lucide-react';
import PageHeader from '@/components/PageHeader';

export default function Doctors() {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ full_name: '', phone: '', clinic_id: '', discount_percent: 0 });
  const qc = useQueryClient();

  const { data: doctors = [], isLoading } = useQuery({
    queryKey: ['doctors'],
    queryFn: () => base44.entities.Doctor.list(),
  });

  const { data: clinics = [] } = useQuery({
    queryKey: ['clinics'],
    queryFn: () => base44.entities.Clinic.list(),
  });

  const saveMutation = useMutation({
    mutationFn: (data) => {
      const clinic = clinics.find(c => c.id === data.clinic_id);
      const enriched = { ...data, clinic_name: clinic?.name || '', discount_percent: Number(data.discount_percent) || 0 };
      return editing
        ? base44.entities.Doctor.update(editing.id, enriched)
        : base44.entities.Doctor.create(enriched);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['doctors'] }); closeDialog(); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Doctor.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['doctors'] }),
  });

  const closeDialog = () => { setOpen(false); setEditing(null); setForm({ full_name: '', phone: '', clinic_id: '', discount_percent: 0 }); };
  const openEdit = (d) => { setEditing(d); setForm({ full_name: d.full_name, phone: d.phone || '', clinic_id: d.clinic_id, discount_percent: d.discount_percent || 0 }); setOpen(true); };

  return (
    <div>
      <PageHeader title="Лікарі" subtitle={`${doctors.length} лікарів у базі`} onAdd={() => setOpen(true)} addLabel="Додати лікаря" />

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1,2,3].map(i => <div key={i} className="h-32 rounded-xl bg-muted animate-pulse" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {doctors.map(d => (
            <Card key={d.id} className="group hover:shadow-md transition-shadow">
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center flex-shrink-0">
                      <UserRound className="w-5 h-5 text-accent" />
                    </div>
                    <div>
                      <h3 className="font-semibold">{d.full_name}</h3>
                      {d.clinic_name && (
                        <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                          <Building2 className="w-3.5 h-3.5" />{d.clinic_name}
                        </p>
                      )}
                      {d.phone && (
                        <p className="text-sm text-muted-foreground flex items-center gap-1 mt-0.5">
                          <Phone className="w-3.5 h-3.5" />{d.phone}
                        </p>
                      )}
                      {d.discount_percent > 0 && (
                        <p className="text-sm text-accent flex items-center gap-1 mt-0.5">
                          <Percent className="w-3.5 h-3.5" />Знижка: {d.discount_percent}%
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(d)}>
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => deleteMutation.mutate(d.id)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={(v) => { if (!v) closeDialog(); else setOpen(true); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Редагувати лікаря' : 'Новий лікар'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(form); }} className="space-y-4">
            <div>
              <Label>ПІБ *</Label>
              <Input value={form.full_name} onChange={e => setForm({...form, full_name: e.target.value})} required />
            </div>
            <div>
              <Label>Клініка *</Label>
              <Select value={form.clinic_id} onValueChange={v => setForm({...form, clinic_id: v})}>
                <SelectTrigger><SelectValue placeholder="Оберіть клініку" /></SelectTrigger>
                <SelectContent>
                  {clinics.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Телефон</Label>
              <Input value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} />
            </div>
            <div>
              <Label>Знижка (%)</Label>
              <Input type="number" min="0" max="100" value={form.discount_percent} onChange={e => setForm({...form, discount_percent: e.target.value})} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={closeDialog}>Скасувати</Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? 'Збереження...' : 'Зберегти'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}