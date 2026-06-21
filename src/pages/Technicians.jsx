import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Pencil, Plus, X } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import TechnicianSalaryCard from '@/components/technicians/TechnicianSalaryCard';

const SPECIALIZATIONS = ['Кераміст', 'Знімник', 'Ортодонт', 'CAD/CAM', 'Універсал'];

export default function Technicians() {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [servicesOpen, setServicesOpen] = useState(false);
  const [selectedTech, setSelectedTech] = useState(null);
  const [editingServiceIdx, setEditingServiceIdx] = useState(null);
  const [serviceForm, setServiceForm] = useState({ service_name: '', price: '', material_costs: '', technician_pay: '' });
  const [form, setForm] = useState({ full_name: '', specialization: '', phone: '', services: [] });
  const qc = useQueryClient();

  const { data: technicians = [], isLoading } = useQuery({
    queryKey: ['technicians'],
    queryFn: () => base44.entities.Technician.list(),
  });

  const { data: priceItems = [] } = useQuery({
    queryKey: ['priceItems'],
    queryFn: () => base44.entities.PriceItem.list(),
  });

  const { data: serviceCosts = [] } = useQuery({
    queryKey: ['serviceCosts'],
    queryFn: () => base44.entities.ServiceCost.list(),
  });

  const saveMutation = useMutation({
    mutationFn: (data) => editing
      ? base44.entities.Technician.update(editing.id, data)
      : base44.entities.Technician.create(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['technicians'] }); closeDialog(); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Technician.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['technicians'] }),
  });

  const closeDialog = () => { setOpen(false); setEditing(null); setForm({ full_name: '', specialization: '', phone: '', services: [] }); };
  const openEdit = (t) => { 
    setEditing(t); 
    setForm({ 
      full_name: t.full_name, 
      specialization: t.specialization || '', 
      phone: t.phone || '',
      services: t.services || []
    }); 
    setOpen(true); 
  };

  const openServices = (t) => {
    setSelectedTech(t);
    setEditingServiceIdx(null);
    setServiceForm({ service_name: '', price: '', material_costs: '', technician_pay: '' });
    setServicesOpen(true);
  };

  const editService = (idx) => {
    const service = form.services[idx];
    setEditingServiceIdx(idx);
    setServiceForm({
      service_name: service.service_name,
      price: service.price.toString(),
      material_costs: (service.material_costs || 0).toString(),
      technician_pay: (service.technician_pay || 0).toString(),
    });
  };

  const closeServiceForm = () => {
    setServiceForm({ service_name: '', price: '', material_costs: '', technician_pay: '' });
    setEditingServiceIdx(null);
  };

  const saveService = () => {
    if (!serviceForm.service_name || !serviceForm.price) return;
    const newService = { 
      service_name: serviceForm.service_name, 
      price: parseFloat(serviceForm.price),
      material_costs: serviceForm.material_costs ? parseFloat(serviceForm.material_costs) : 0,
      technician_pay: serviceForm.technician_pay ? parseFloat(serviceForm.technician_pay) : 0,
    };
    
    if (editingServiceIdx !== null) {
      setForm(prev => {
        const updated = [...prev.services];
        updated[editingServiceIdx] = newService;
        return {...prev, services: updated};
      });
    } else {
      setForm(prev => ({
        ...prev,
        services: [...(prev.services || []), newService]
      }));
    }
    closeServiceForm();
  };

  const handleServiceNameChange = (name) => {
    setServiceForm({...serviceForm, service_name: name});
    // Автоматично підтягаємо дані з прайс-листу й калькулятора
    const pi = priceItems.find(p => p.name === name);
    const sc = serviceCosts.find(c => c.service_name === name);
    if (pi) {
      setServiceForm(prev => ({...prev, price: pi.client_price || ''}));
    }
    if (sc) {
      setServiceForm(prev => ({
        ...prev, 
        material_costs: sc.material_costs || '',
        technician_pay: sc.technician_pay || '',
      }));
    }
  };

  const removeService = (idx) => {
    setForm(prev => ({
      ...prev,
      services: prev.services.filter((_, i) => i !== idx)
    }));
  };

  return (
    <div>
      <PageHeader title="Техніки" subtitle={`${technicians.length} техніків у базі`} onAdd={() => setOpen(true)} addLabel="Додати техніка" />

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1,2,3].map(i => <div key={i} className="h-32 rounded-xl bg-muted animate-pulse" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
           {technicians.map(t => (
             <TechnicianSalaryCard 
               key={t.id} 
               technician={t}
               onEdit={openEdit}
               onDelete={(id) => deleteMutation.mutate(id)}
               onServices={openServices}
             />
           ))}
         </div>
      )}

      <Dialog open={open} onOpenChange={(v) => { if (!v) closeDialog(); else setOpen(true); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Редагувати техніка' : 'Новий технік'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(form); }} className="space-y-4">
            <div>
              <Label>ПІБ *</Label>
              <Input value={form.full_name} onChange={e => setForm({...form, full_name: e.target.value})} required />
            </div>
            <div>
              <Label>Спеціалізація</Label>
              <Select value={form.specialization} onValueChange={v => setForm({...form, specialization: v})}>
                <SelectTrigger><SelectValue placeholder="Оберіть спеціалізацію" /></SelectTrigger>
                <SelectContent>
                  {SPECIALIZATIONS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Телефон</Label>
              <Input value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} />
            </div>
            {/* Services section */}
            {form.services && form.services.length > 0 && (
              <div className="border-t pt-4">
                <Label className="font-semibold mb-2 block">Послуги ({form.services.length})</Label>
                <div className="space-y-2">
                  {form.services.map((s, idx) => (
                    <div key={idx} className="flex items-center justify-between bg-muted p-2 rounded">
                      <span className="text-sm">{s.service_name} - {s.price} грн</span>
                      <Button 
                        type="button" 
                        variant="ghost" 
                        size="icon" 
                        className="h-6 w-6 text-destructive"
                        onClick={() => removeService(idx)}
                      >
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={closeDialog}>Скасувати</Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? 'Збереження...' : 'Зберегти'}
              </Button>
            </div>
            </form>
            </DialogContent>
            </Dialog>

            {/* Services Dialog */}
            <Dialog open={servicesOpen} onOpenChange={setServicesOpen}>
            <DialogContent>
            <DialogHeader>
            <DialogTitle>Послуги - {selectedTech?.full_name}</DialogTitle>
            </DialogHeader>
            <form onSubmit={(e) => { e.preventDefault(); saveService(); }} className="space-y-4">
            <div>
              <Label>Назва послуги *</Label>
              <Select value={serviceForm.service_name} onValueChange={handleServiceNameChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Оберіть послугу з прайс-листу" />
                </SelectTrigger>
                <SelectContent>
                  {priceItems.map(pi => (
                    <SelectItem key={pi.id} value={pi.name}>{pi.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Ціна (грн)</Label>
              <Input 
                type="number" 
                step="0.01"
                placeholder="0.00"
                value={serviceForm.price} 
                onChange={e => setServiceForm({...serviceForm, price: e.target.value})} 
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Витрати матеріалів (грн)</Label>
                <Input 
                  type="number" 
                  step="0.01"
                  placeholder="0.00"
                  value={serviceForm.material_costs} 
                  onChange={e => setServiceForm({...serviceForm, material_costs: e.target.value})} 
                />
              </div>
              <div>
                <Label>Оплата техніка (грн)</Label>
                <Input 
                  type="number" 
                  step="0.01"
                  placeholder="0.00"
                  value={serviceForm.technician_pay} 
                  onChange={e => setServiceForm({...serviceForm, technician_pay: e.target.value})} 
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={closeServiceForm}>Скасувати</Button>
              <Button type="submit" disabled={!serviceForm.service_name || !serviceForm.price}>
                {editingServiceIdx !== null ? 'Оновити' : 'Додати'}
              </Button>
            </div>
            </form>

            {form.services && form.services.length > 0 && (
            <div className="border-t pt-4">
              <Label className="font-semibold mb-2 block">Послуги техніка</Label>
              <div className="space-y-2">
                {form.services.map((s, idx) => (
                  <div key={idx} className="flex items-center justify-between bg-muted p-3 rounded text-sm">
                    <div>
                      <div className="font-medium">{s.service_name}</div>
                      <div className="text-xs text-muted-foreground flex gap-4 mt-1">
                        <span>Ціна: {s.price} грн</span>
                        {s.material_costs > 0 && <span>Матеріали: {s.material_costs} грн</span>}
                        {s.technician_pay > 0 && <span>Технік: {s.technician_pay} грн</span>}
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <Button 
                        type="button" 
                        variant="ghost" 
                        size="icon" 
                        className="h-6 w-6 flex-shrink-0"
                        onClick={() => editService(idx)}
                      >
                        <Pencil className="w-3 h-3" />
                      </Button>
                      <Button 
                        type="button" 
                        variant="ghost" 
                        size="icon" 
                        className="h-6 w-6 text-destructive flex-shrink-0"
                        onClick={() => removeService(idx)}
                      >
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
              <Button 
                type="button" 
                onClick={() => {
                  setForm(prev => ({ ...prev, services: [] }));
                  saveMutation.mutate(form);
                  setServicesOpen(false);
                }}
                className="w-full mt-4"
             >
               Зберегти послуги
             </Button>
            </div>
            )}
            </DialogContent>
            </Dialog>
            </div>
            );
            }