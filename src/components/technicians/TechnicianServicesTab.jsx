import { useState, useMemo } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Pencil, Trash2 } from 'lucide-react';

const CATEGORIES = [
  'Металокераміка',
  'Безметалова кераміка',
  'Знімне протезування',
  'Ортодонтія',
  'CAD/CAM',
  'Інше',
];

export default function TechnicianServicesTab({ technician }) {
  const qc = useQueryClient();
  const [showDialog, setShowDialog] = useState(false);
  const [editingIdx, setEditingIdx] = useState(null);
  const [formData, setFormData] = useState({ service_name: '', category: '', price: '', technician_pay: '' });

  const servicesByCategory = useMemo(() => {
    const grouped = {};
    if (technician.services) {
      technician.services.forEach((service, idx) => {
        const cat = service.category || 'Інше';
        if (!grouped[cat]) grouped[cat] = [];
        grouped[cat].push({ ...service, _idx: idx });
      });
    }
    return grouped;
  }, [technician.services]);

  const updateMutation = useMutation({
    mutationFn: (data) => base44.entities.Technician.update(technician.id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['technicians'] });
      setShowDialog(false);
      setEditingIdx(null);
      setFormData({ service_name: '', price: '', technician_pay: '' });
    },
  });

  const openAdd = () => {
    setEditingIdx(null);
    setFormData({ service_name: '', category: 'Інше', price: '', technician_pay: '' });
    setShowDialog(true);
  };

  const openEdit = (idx) => {
    const service = technician.services[idx];
    setEditingIdx(idx);
    setFormData({
      service_name: service.service_name,
      category: service.category || 'Інше',
      price: service.price.toString(),
      technician_pay: (service.technician_pay || service.price).toString(),
    });
    setShowDialog(true);
  };

  const saveService = () => {
    if (!formData.service_name || !formData.price) {
      alert('Заповніть назву послуги та ціну');
      return;
    }

    const newService = {
      service_name: formData.service_name,
      category: formData.category,
      price: parseFloat(formData.price),
      technician_pay: parseFloat(formData.technician_pay || formData.price),
    };

    const updatedServices = [...(technician.services || [])];
    if (editingIdx !== null) {
      updatedServices[editingIdx] = newService;
    } else {
      updatedServices.push(newService);
    }

    updateMutation.mutate({
      ...technician,
      services: updatedServices,
    });
  };

  const removeService = (idx) => {
    const updatedServices = (technician.services || []).filter((_, i) => i !== idx);
    updateMutation.mutate({
      ...technician,
      services: updatedServices,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold">Мої послуги</h2>
        <Button onClick={openAdd} className="gap-2">
          <Plus className="w-4 h-4" />
          Додати послугу
        </Button>
      </div>

      {(!technician.services || technician.services.length === 0) ? (
        <div className="text-center py-8 text-muted-foreground">
          <p>Послуги ще не додані</p>
          <p className="text-sm mt-1">Додай свої послуги, щоб їх можна було вибирати в нарядах</p>
        </div>
      ) : (
        <div className="space-y-6">
          {CATEGORIES.map(category => {
            const services = servicesByCategory[category];
            if (!services) return null;
            return (
              <div key={category}>
                <h3 className="font-semibold text-sm text-muted-foreground mb-3 px-1">{category}</h3>
                <div className="space-y-2">
                  {services.map(service => (
                    <Card key={service._idx}>
                      <CardContent className="p-4 flex items-center justify-between">
                        <div className="flex-1">
                          <h4 className="font-semibold">{service.service_name}</h4>
                          <div className="flex gap-4 mt-2 text-sm text-muted-foreground">
                            <span>Ціна: <strong className="text-foreground">{service.price} ₴</strong></span>
                            <span>Твоя оплата: <strong className="text-foreground">{service.technician_pay || service.price} ₴</strong></span>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEdit(service._idx)}
                            className="h-8 w-8"
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => removeService(service._idx)}
                            className="h-8 w-8 text-destructive"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingIdx !== null ? 'Редагувати послугу' : 'Додати нову послугу'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); saveService(); }} className="space-y-4">
            <div>
              <Label>Категорія</Label>
              <Select value={formData.category} onValueChange={(v) => setFormData({ ...formData, category: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map(cat => (
                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Назва послуги *</Label>
              <Input
                value={formData.service_name}
                onChange={(e) => setFormData({ ...formData, service_name: e.target.value })}
                placeholder="Наприклад, Присовка нейлону"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Ціна послуги (₴) *</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                  placeholder="250.00"
                  required
                />
              </div>
              <div>
                <Label>Твоя оплата (₴)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.technician_pay}
                  onChange={(e) => setFormData({ ...formData, technician_pay: e.target.value })}
                  placeholder="250.00"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setShowDialog(false)}>
                Скасувати
              </Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? 'Збереження...' : 'Зберегти'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}